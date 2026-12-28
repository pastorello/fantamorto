create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Il giorno dell'avvio vero. La data di inizio delle regole è solo una previsione.
alter table public.leagues
  add column started_on date,
  add constraint league_started check ((started_on is null) = (phase in ('preparation', 'enrollment')));

create type public.death_status as enum (
  'proposed',   -- trovato su Wikidata, aspetta chi amministra
  'confirmed',  -- vale punti
  'rejected',   -- chi amministra dice che non è vero
  'cancelled',  -- era confermato, poi annullato
  'withdrawn'   -- la data è sparita da Wikidata prima della conferma
);

create table public.death_events (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  person_id text not null references public.people (id),
  status public.death_status not null default 'proposed',
  -- Vuoto solo se Wikidata non dice il giorno e nessuno l'ha ancora scritto.
  died_on date,
  -- Vuoto: la fonte è Wikidata. Altrimenti è una segnalazione di chi amministra.
  source_url text check (source_url ~ '^https?://[^[:space:]]+$' and char_length(source_url) <= 500),
  proposed_at timestamptz not null default now(),
  decided_at timestamptz,
  -- Vuoto con `decided_at`: ha deciso l'app, da sola.
  decided_by uuid references public.profiles (id) on delete set null,
  unique (league_id, person_id),
  check (status <> 'confirmed' or died_on is not null)
);
create index death_events_person on public.death_events (person_id);
create index death_events_decided_by on public.death_events (decided_by);

create table public.event_bonuses (
  event_id uuid not null references public.death_events (id) on delete cascade,
  bonus_id uuid not null references public.league_bonuses (id) on delete cascade,
  primary key (event_id, bonus_id)
);
create index event_bonuses_bonus on public.event_bonuses (bonus_id);

create table public.league_log (
  id bigint generated always as identity primary key,
  league_id uuid not null references public.leagues (id) on delete cascade,
  happened_at timestamptz not null default now(),
  -- `automatic` distingue l'app da un autore che ha cancellato l'account.
  automatic boolean not null,
  author_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('started', 'confirmed', 'rejected', 'cancelled', 'withdrawn')),
  person_id text references public.people (id),
  reason text check (char_length(reason) between 2 and 200),
  details jsonb not null default '{}'
);
create index league_log_league on public.league_log (league_id, id desc);
create index league_log_author on public.league_log (author_id);
create index league_log_person on public.league_log (person_id);

alter table public.death_events enable row level security;
alter table public.event_bonuses enable row level security;
alter table public.league_log enable row level security;
revoke all on public.death_events, public.event_bonuses, public.league_log from anon, authenticated;
grant select on public.death_events, public.event_bonuses, public.league_log to authenticated;

create policy "I decessi confermati li vede la lega, le proposte solo chi amministra"
  on public.death_events for select to authenticated
  using (
    league_id in (select private.my_leagues())
    and (
      status in ('confirmed', 'cancelled')
      or league_id in (select id from public.leagues where admin_id = (select auth.uid()))
    )
  );

create policy "I bonus si vedono con il loro decesso"
  on public.event_bonuses for select to authenticated
  using (event_id in (select id from public.death_events));

create policy "Chi gioca legge la storia della lega"
  on public.league_log for select to authenticated
  using (league_id in (select private.my_leagues()));

-- Funzioni interne.

create function private.write_log(
  p_league uuid, p_kind text, p_person text default null, p_automatic boolean default false,
  p_reason text default null, p_details jsonb default '{}'
)
returns void
language sql set search_path = ''
as $$
  insert into public.league_log (league_id, automatic, author_id, kind, person_id, reason, details)
  values (p_league, p_automatic, case when not p_automatic then (select auth.uid()) end,
    p_kind, p_person, p_reason, p_details);
$$;

-- La lega di chi amministra, se è il momento di decidere sui decessi:
-- dall'avvio fino a 7 giorni dopo la fine.
create function private.own_open_league(p_league uuid)
returns public.leagues
language plpgsql set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  if league.phase <> 'running'
    or private.today() > (private.current_rules(p_league)).ends_on + 7 then
    raise exception 'not_running';
  end if;
  return league;
end;
$$;

create function private.in_season(p_league uuid, p_day date)
returns boolean
language sql stable set search_path = ''
as $$
  select p_day between l.started_on and (private.current_rules(l.id)).ends_on
    and p_day <= private.today()
  from public.leagues l where l.id = p_league;
$$;

create function private.set_event_bonuses(p_event uuid, p_league uuid, p_bonuses uuid[])
returns void
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(p_bonuses) as wanted (id)
    where not exists (select 1 from public.league_bonuses b where b.id = wanted.id and b.league_id = p_league)
  ) then
    raise exception 'unknown_bonus';
  end if;
  delete from public.event_bonuses where event_id = p_event;
  insert into public.event_bonuses (event_id, bonus_id)
    select p_event, id from unnest(p_bonuses) as wanted (id) group by id;
end;
$$;

-- Azioni di chi amministra.

create function private.start_league(p_league uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  perform private.require_before_start(league.phase);
  if league.phase <> 'enrollment' then raise exception 'not_enrolling'; end if;
  if (private.current_rules(p_league)).ends_on <= private.today() then
    raise exception 'end_in_past';
  end if;
  -- Chi è morto prima dell'avvio non gioca.
  delete from public.picks k using public.people p
    where k.league_id = p_league and p.id = k.person_id and p.dead;
  delete from public.league_invites where league_id = p_league;
  update public.leagues set phase = 'running', started_on = private.today() where id = p_league;
  perform private.write_log(p_league, 'started');
end;
$$;

create function private.confirm_death(p_event uuid, p_died_on date, p_bonuses uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  event public.death_events;
begin
  select * into event from public.death_events where id = p_event;
  perform private.own_open_league(event.league_id);
  -- Si rilegge dopo il blocco sulla lega: intanto potrebbe avere già deciso qualcun altro.
  select * into event from public.death_events where id = p_event;
  if event.status <> 'proposed' then raise exception 'already_decided'; end if;
  -- La data di Wikidata non si tocca. Chi amministra la scrive solo se manca.
  event.died_on := coalesce(event.died_on, p_died_on);
  if event.died_on is null then raise exception 'date_missing'; end if;
  if not private.in_season(event.league_id, event.died_on) then raise exception 'out_of_season'; end if;

  update public.death_events
    set status = 'confirmed', died_on = event.died_on, decided_at = now(), decided_by = (select auth.uid())
    where id = p_event;
  perform private.set_event_bonuses(p_event, event.league_id, p_bonuses);
  perform private.write_log(event.league_id, 'confirmed', event.person_id);
end;
$$;

create function private.reject_death(p_event uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  event public.death_events;
begin
  select * into event from public.death_events where id = p_event;
  perform private.own_open_league(event.league_id);
  update public.death_events
    set status = 'rejected', decided_at = now(), decided_by = (select auth.uid())
    where id = p_event and status = 'proposed';
  if not found then raise exception 'already_decided'; end if;
  perform private.write_log(event.league_id, 'rejected', event.person_id);
end;
$$;

-- Una segnalazione è già una conferma: la firma chi amministra, con la sua fonte.
create function private.report_death(
  p_league uuid, p_person text, p_died_on date, p_source text, p_bonuses uuid[]
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  event_id uuid;
begin
  perform private.own_open_league(p_league);
  if not exists (select 1 from public.picks where league_id = p_league and person_id = p_person) then
    raise exception 'unknown_person';
  end if;
  if p_source is null then raise exception 'source_missing'; end if;
  if p_died_on is null then raise exception 'date_missing'; end if;
  if not private.in_season(p_league, p_died_on) then raise exception 'out_of_season'; end if;

  insert into public.death_events as e
    (league_id, person_id, status, died_on, source_url, decided_at, decided_by)
  values (p_league, p_person, 'confirmed', p_died_on, p_source, now(), (select auth.uid()))
  on conflict (league_id, person_id) do update set
    status = excluded.status, died_on = excluded.died_on, source_url = excluded.source_url,
    decided_at = excluded.decided_at, decided_by = excluded.decided_by
    where e.status <> 'confirmed'
  returning id into event_id;
  if event_id is null then raise exception 'already_confirmed'; end if;
  perform private.set_event_bonuses(event_id, p_league, p_bonuses);
  perform private.write_log(p_league, 'confirmed', p_person, p_details => jsonb_build_object('source', p_source));
  return event_id;
end;
$$;

-- Lavoro a orario: il controllo su Wikidata.

-- I nomi in gioco non ancora controllati oggi, dal controllo più vecchio.
create function private.people_to_check(p_secret text)
returns setof text
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_app(p_secret);
  return query
    select p.id from public.people p
    where (p.checked_at at time zone 'Europe/Rome')::date < private.today()
      and exists (
        select 1 from public.picks k join public.leagues l on l.id = k.league_id
        where k.person_id = p.id and l.phase in ('enrollment', 'running')
      )
    order by p.checked_at, p.id
    limit 50;
end;
$$;

-- Salva ciò che Wikidata dice adesso e ne trae le conseguenze in ogni lega in corso.
-- Ripeterlo con gli stessi dati non cambia nulla.
create function private.record_checks(p_secret text, p_people jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  checked jsonb;
  person public.people;
  game record;
  event public.death_events;
begin
  perform private.require_app(p_secret);
  for checked in select value from jsonb_array_elements(p_people) order by value ->> 'id' loop
    update public.people set
      name = coalesce(checked ->> 'name', name),
      occupation = coalesce(checked ->> 'occupation', occupation),
      -- Se Wikidata perde il giorno di nascita vale l'ultimo che si conosceva.
      born_on = coalesce((checked ->> 'bornOn')::date, born_on),
      dead = coalesce((checked ->> 'dead')::boolean, dead),
      -- Una voce che non risponde più non dice nulla: si tiene ciò che si sapeva.
      died_on = case when checked ? 'dead' then (checked ->> 'diedOn')::date else died_on end,
      checked_at = now()
    where id = checked ->> 'id'
    returning * into person;
    continue when not found or not checked ? 'dead';

    for game in
      select l.id, l.started_on, r.ends_on from public.leagues l
      cross join lateral private.current_rules(l.id) r
      where l.phase = 'running' and private.today() <= r.ends_on + 7
        and exists (select 1 from public.picks k where k.league_id = l.id and k.person_id = person.id)
      order by l.id
      for update of l
    loop
      select * into event from public.death_events
        where league_id = game.id and person_id = person.id;

      if person.dead and (person.died_on is null or private.in_season(game.id, person.died_on)) then
        if event.id is null then
          insert into public.death_events (league_id, person_id, died_on)
            values (game.id, person.id, person.died_on);
        elsif event.status = 'withdrawn' then
          update public.death_events
            set status = 'proposed', died_on = person.died_on, proposed_at = now(), decided_at = null
            where id = event.id;
        elsif event.status = 'proposed' then
          if person.died_on is not null and event.proposed_at <= now() - interval '7 days' then
            update public.death_events
              set status = 'confirmed', died_on = person.died_on, decided_at = now()
              where id = event.id;
            perform private.write_log(game.id, 'confirmed', person.id, true);
          else
            update public.death_events set died_on = person.died_on where id = event.id;
          end if;
        end if;

      -- La data è sparita, oppure cade fuori dalla lega.
      elsif event.status = 'proposed'
        and (person.dead or event.proposed_at <= now() - interval '7 days') then
        update public.death_events set status = 'withdrawn', decided_at = now() where id = event.id;
        perform private.write_log(game.id, 'withdrawn', person.id, true);
      end if;
    end loop;
  end loop;
end;
$$;

-- Punti. Questa è l'unica funzione che li calcola: non si salvano mai.
-- Regole e bonus arrivano da fuori, così la stessa funzione serve anche a un'anteprima.
create function private.score(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date,
  p_bonuses jsonb -- {"id del bonus": punti}
)
returns table (
  player_id uuid, event_id uuid, person_id text, died_on date, age integer,
  base integer, captain boolean, bonus integer, points integer
)
language sql stable set search_path = ''
as $$
  select k.player_id, e.id, e.person_id, e.died_on, years.age, value.base, value.captain, extra.bonus,
    value.base * case when value.captain then 2 else 1 end + extra.bonus
  from public.death_events e
  join public.leagues l on l.id = e.league_id
  join public.people p on p.id = e.person_id
  join public.picks k on k.league_id = e.league_id and k.person_id = e.person_id
  cross join lateral (select private.age_on(p.born_on, e.died_on) as age) years
  cross join lateral (
    select coalesce(p_fixed_points, greatest(1, 100 - years.age)) as base,
      k.is_captain and p_captain_doubles as captain
  ) value
  cross join lateral (
    select coalesce(sum((p_bonuses ->> b.bonus_id::text)::integer), 0)::integer as bonus
    from public.event_bonuses b where b.event_id = e.id
  ) extra
  where e.league_id = p_league and e.status = 'confirmed'
    and e.died_on between l.started_on and p_ends_on;
$$;

create function private.bonus_points(p_league uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_object_agg(id, points), '{}') from public.league_bonuses where league_id = p_league;
$$;

create function private.rank_players(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb
)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql stable set search_path = ''
as $$
  with totals as (
    select m.player_id, p.display_name, m.joined_at,
      coalesce(sum(s.points), 0)::integer as points,
      count(s.event_id)::integer as deaths,
      coalesce(max(s.points), 0) as best
    from public.memberships m
    join public.profiles p on p.id = m.player_id
    left join private.score(p_league, p_fixed_points, p_captain_doubles, p_ends_on, p_bonuses) s
      on s.player_id = m.player_id
    where m.league_id = p_league
    group by m.player_id, p.display_name, m.joined_at
  )
  -- A parità di punti: più decessi, poi il punteggio singolo più alto. Se no, pari merito.
  select rank() over (order by t.points desc, t.deaths desc, t.best desc)::integer,
    t.player_id, t.display_name, t.points, t.deaths
  from totals t
  order by 1, t.joined_at, t.player_id;
$$;

create function private.league_points(p_league uuid)
returns table (
  player_id uuid, event_id uuid, person_id text, died_on date, age integer,
  base integer, captain boolean, bonus integer, points integer
)
language sql stable security definer set search_path = ''
as $$
  select s.* from private.current_rules(p_league) r
  cross join lateral private.score(p_league, r.fixed_points, r.captain_doubles, r.ends_on,
    private.bonus_points(p_league)) s
  where p_league in (select private.my_leagues());
$$;

create function private.league_standings(p_league uuid)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql stable security definer set search_path = ''
as $$
  select s.* from private.current_rules(p_league) r
  cross join lateral private.rank_players(p_league, r.fixed_points, r.captain_doubles, r.ends_on,
    private.bonus_points(p_league)) s
  where p_league in (select private.my_leagues());
$$;

-- Porte d'ingresso.

create function public.start_league(p_league uuid)
returns void language sql set search_path = ''
as $$ select private.start_league(p_league); $$;

create function public.confirm_death(p_event uuid, p_died_on date, p_bonuses uuid[])
returns void language sql set search_path = ''
as $$ select private.confirm_death(p_event, p_died_on, p_bonuses); $$;

create function public.reject_death(p_event uuid)
returns void language sql set search_path = ''
as $$ select private.reject_death(p_event); $$;

create function public.report_death(
  p_league uuid, p_person text, p_died_on date, p_source text, p_bonuses uuid[]
)
returns uuid language sql set search_path = ''
as $$ select private.report_death(p_league, p_person, p_died_on, p_source, p_bonuses); $$;

create function public.people_to_check(p_secret text)
returns setof text language sql set search_path = ''
as $$ select private.people_to_check(p_secret); $$;

create function public.record_checks(p_secret text, p_people jsonb)
returns void language sql set search_path = ''
as $$ select private.record_checks(p_secret, p_people); $$;

create function public.league_points(p_league uuid)
returns table (
  player_id uuid, event_id uuid, person_id text, died_on date, age integer,
  base integer, captain boolean, bonus integer, points integer
)
language sql stable set search_path = ''
as $$ select * from private.league_points(p_league); $$;

create function public.league_standings(p_league uuid)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql stable set search_path = ''
as $$ select * from private.league_standings(p_league); $$;

grant execute on function
  private.start_league(uuid), private.confirm_death(uuid, date, uuid[]), private.reject_death(uuid),
  private.report_death(uuid, text, date, text, uuid[]),
  private.league_points(uuid), private.league_standings(uuid),
  public.start_league(uuid), public.confirm_death(uuid, date, uuid[]), public.reject_death(uuid),
  public.report_death(uuid, text, date, text, uuid[]),
  public.league_points(uuid), public.league_standings(uuid)
  to authenticated;

-- I lavori a orario non hanno un account: li apre solo il segreto dell'app.
grant execute on function
  private.people_to_check(text), private.record_checks(text, jsonb),
  public.people_to_check(text), public.record_checks(text, jsonb)
  to anon;

-- Il database sveglia l'app. L'indirizzo sta nel Vault: dove manca non parte nulla.
create function private.call_app(p_path text)
returns void
language sql security definer set search_path = ''
as $$
  select net.http_post(
    url => address.decrypted_secret || p_path,
    headers => jsonb_build_object('Authorization', 'Bearer ' || secret.decrypted_secret),
    timeout_milliseconds => 60000
  )
  from vault.decrypted_secrets address, vault.decrypted_secrets secret
  where address.name = 'app_url' and secret.name = 'app_secret';
$$;

-- Ogni ora di giorno: chi è già stato controllato oggi si salta, così un'ora andata male si recupera.
select cron.schedule('decessi', '7 5-21 * * *', $$select private.call_app('/api/lavori/decessi')$$);
