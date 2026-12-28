-- Due regole facoltative. La «morte maledetta»: un nome sotto i 40 anni vale il 50% in più.
-- Il local: un posto in più per una persona conosciuta solo dal gruppo, approvata da tutti gli altri.
alter table public.league_rules
  add column cursed_under_40 boolean not null default false,
  add column local_person boolean not null default false,
  -- I patti scritti a parole, che l'app non fa rispettare.
  add column notes text check (char_length(notes) between 1 and 2000);

alter table public.league_bonuses
  drop constraint league_bonuses_position_check,
  add constraint league_bonuses_position_check check (position between 1 and 20),
  -- Quando si assegna.
  add column description text check (char_length(description) between 1 and 200);

alter table public.picks add column is_cursed boolean not null default false;
create unique index picks_one_cursed on public.picks (league_id, player_id) where is_cursed;

-- Il local sta tra i personaggi, così squadre, decessi e punti valgono anche per lui,
-- ma appartiene a una lega sola e sparisce con lei. Wikidata non lo conosce.
alter table public.people
  add column league_id uuid references public.leagues (id) on delete cascade,
  drop constraint people_id_check,
  add constraint people_id_check check (
    case when league_id is null then id ~ '^Q[1-9][0-9]{0,11}$' else id ~ '^L[0-9a-f]{32}$' end
  );
create index people_league on public.people (league_id) where league_id is not null;

alter table public.picks
  drop constraint picks_person_id_fkey,
  add constraint picks_person_id_fkey foreign key (person_id) references public.people (id) on delete cascade;
alter table public.death_events
  drop constraint death_events_person_id_fkey,
  add constraint death_events_person_id_fkey foreign key (person_id) references public.people (id) on delete cascade;
alter table public.league_log
  drop constraint league_log_person_id_fkey,
  add constraint league_log_person_id_fkey foreign key (person_id) references public.people (id) on delete cascade;

create table public.local_votes (
  person_id text not null references public.people (id) on delete cascade,
  league_id uuid not null,
  player_id uuid not null,
  approves boolean not null,
  primary key (person_id, player_id),
  foreign key (league_id, player_id)
    references public.memberships (league_id, player_id) on delete cascade
);
create index local_votes_member on public.local_votes (league_id, player_id);

-- Nessuna policy e nessun permesso: chi ha votato cosa non lo legge nessuno.
alter table public.local_votes enable row level security;
revoke all on public.local_votes from anon, authenticated;

-- Un local fuori da ogni squadra non serve più: i suoi dati si cancellano subito.
create function private.forget_local()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.people where id = old.person_id and league_id is not null;
  return null;
end;
$$;
create trigger forget_local
  after delete on public.picks
  for each row when (old.person_id like 'L%')
  execute function private.forget_local();

-- Approvato: hanno detto sì tutti, tranne chi l'ha proposto.
create function private.local_approved(p_league uuid, p_person text, p_owner uuid)
returns boolean
language sql stable set search_path = ''
as $$
  select not exists (
    select 1 from public.memberships m
    where m.league_id = p_league and m.player_id <> p_owner and m.left_at is null
      and not exists (select 1 from public.local_votes v
        where v.person_id = p_person and v.player_id = m.player_id and v.approves)
  );
$$;

create function private.propose_local(p_league uuid, p_name text, p_born_on date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  new_id text := 'L' || replace(gen_random_uuid()::text, '-', '');
begin
  perform private.team_league(p_league);
  if not (private.current_rules(p_league)).local_person then raise exception 'local_off'; end if;
  if p_name is null or p_born_on is null or char_length(p_name) not between 2 and 60
    or p_name <> btrim(p_name) or p_name ~ '[[:cntrl:]]' or p_born_on < date '1900-01-01' then
    raise exception 'invalid_local';
  end if;
  if private.age_on(p_born_on, private.today()) < 18 then raise exception 'person_minor'; end if;
  if exists (select 1 from public.picks
    where league_id = p_league and player_id = me and person_id like 'L%') then
    raise exception 'local_already';
  end if;
  insert into public.people (id, name, born_on, league_id) values (new_id, p_name, p_born_on, p_league);
  insert into public.picks (league_id, player_id, person_id) values (p_league, me, new_id);
end;
$$;

create function private.vote_local(p_league uuid, p_person text, p_approves boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.team_league(p_league);
  if p_approves is null or not exists (select 1 from public.picks
    where league_id = p_league and person_id = p_person and person_id like 'L%'
      and player_id <> (select auth.uid())) then
    raise exception 'unknown_person';
  end if;
  insert into public.local_votes (person_id, league_id, player_id, approves)
    values (p_person, p_league, (select auth.uid()), p_approves)
    on conflict (person_id, player_id) do update set approves = excluded.approves;
end;
$$;

-- I local proposti, prima dell'avvio. Degli altri si vede il nome ma non di chi è:
-- le squadre sono ancora nascoste. Del proprio si vede quanti hanno detto sì.
create function private.league_locals(p_league uuid)
returns table (
  person_id text, name text, born_on date, mine boolean, my_vote boolean,
  approvals integer, voters integer, refused boolean
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.name, p.born_on, own.mine,
    (select v.approves from public.local_votes v
      where v.person_id = p.id and v.player_id = (select auth.uid())),
    case when own.mine then votes.approvals end,
    case when own.mine then (select count(*)::integer from public.memberships m
      where m.league_id = p_league and m.left_at is null and m.player_id <> k.player_id) end,
    case when own.mine then votes.refused end
  from public.picks k
  join public.people p on p.id = k.person_id and p.league_id is not null
  join public.leagues l on l.id = k.league_id and l.phase = 'enrollment'
  cross join lateral (select k.player_id = (select auth.uid()) as mine) own
  cross join lateral (
    select count(*) filter (where v.approves)::integer as approvals,
      coalesce(bool_or(not v.approves), false) as refused
    from public.local_votes v where v.person_id = p.id
  ) votes
  where k.league_id = p_league and p_league in (select private.my_leagues())
  order by p.name, p.id;
$$;

create function private.choose_cursed(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  person public.people;
begin
  perform private.team_league(p_league);
  select p.* into person from public.picks k join public.people p on p.id = k.person_id
    where k.league_id = p_league and k.player_id = (select auth.uid())
      and k.person_id = p_person and not p.dead;
  if not found then raise exception 'unknown_person'; end if;
  if private.age_on(person.born_on, private.today()) >= 40 then raise exception 'not_under_40'; end if;
  update public.picks set is_cursed = false
    where league_id = p_league and player_id = (select auth.uid()) and is_cursed;
  update public.picks set is_cursed = true
    where league_id = p_league and player_id = (select auth.uid()) and person_id = p_person;
end;
$$;

-- Da qui in poi, funzioni che c'erano già.

-- Il local non occupa uno dei posti normali, e si propone solo con `propose_local`.
create or replace function private.add_pick(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  person public.people;
  rules public.league_rules;
begin
  -- Il blocco sulla lega mette in fila due giocatori che scelgono lo stesso nome insieme.
  perform private.team_league(p_league);
  select * into person from public.people where id = p_person and league_id is null;
  if not found then raise exception 'unknown_person'; end if;
  if person.dead then raise exception 'person_dead'; end if;
  if private.age_on(person.born_on, private.today()) < 18 then raise exception 'person_minor'; end if;

  if exists (select 1 from public.picks
    where league_id = p_league and player_id = me and person_id = p_person) then
    raise exception 'already_picked';
  end if;
  rules := private.current_rules(p_league);
  if not rules.repeated_names and exists (select 1 from public.picks
    where league_id = p_league and person_id = p_person) then
    raise exception 'not_available';
  end if;
  -- Chi è morto prima dell'avvio non occupa più un posto.
  if (select count(*) from public.picks k join public.people p on p.id = k.person_id
      where k.league_id = p_league and k.player_id = me and not p.dead and p.league_id is null
    ) >= rules.names_per_team then
    raise exception 'team_full';
  end if;
  insert into public.picks (league_id, player_id, person_id) values (p_league, me, p_person);
end;
$$;

drop function private.check_teams_fit(uuid, integer, boolean);
create function private.check_teams_fit(
  p_league uuid, p_names_per_team integer, p_repeated_names boolean, p_local_person boolean
)
returns void
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from public.picks k join public.people p on p.id = k.person_id
    where k.league_id = p_league and not p.dead and p.league_id is null
    group by k.player_id having count(*) > p_names_per_team
  ) then
    raise exception 'teams_too_big';
  end if;
  if not p_repeated_names and exists (
    select 1 from public.picks where league_id = p_league group by person_id having count(*) > 1
  ) then
    raise exception 'names_repeated';
  end if;
  if not p_local_person and exists (
    select 1 from public.picks where league_id = p_league and person_id like 'L%'
  ) then
    raise exception 'local_chosen';
  end if;
end;
$$;

create or replace function private.league_players(p_league uuid)
returns table (
  player_id uuid, display_name text, is_admin boolean, ready boolean, names_chosen integer
)
language sql stable security definer
set search_path = ''
as $$
  select m.player_id, case when m.left_at is null then p.display_name end, m.player_id = l.admin_id,
    team.names >= r.names_per_team and (team.captain or not r.captain_doubles)
      and (team.cursed or not r.cursed_under_40) and (team.local or not r.local_person),
    case when (select auth.uid()) in (l.admin_id, m.player_id) then team.names end
  from public.memberships m
  join public.leagues l on l.id = m.league_id
  join public.profiles p on p.id = m.player_id
  cross join lateral private.current_rules(l.id) r
  cross join lateral (
    select count(*) filter (where people.league_id is null)::integer as names,
      coalesce(bool_or(k.is_captain), false) as captain,
      coalesce(bool_or(k.is_cursed), false) as cursed,
      coalesce(bool_or(people.league_id is not null
        and private.local_approved(k.league_id, k.person_id, k.player_id)), false) as local
    from public.picks k join public.people on people.id = k.person_id
    where k.league_id = m.league_id and k.player_id = m.player_id and not people.dead
  ) team
  where m.league_id = p_league and p_league in (select private.my_leagues())
  order by m.joined_at, m.player_id;
$$;

create or replace function private.start_league(p_league uuid)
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
  -- Chi è morto prima dell'avvio non gioca, e nemmeno un local che non hanno approvato tutti.
  delete from public.picks k using public.people p
    where k.league_id = p_league and p.id = k.person_id
      and (p.dead or (p.league_id is not null
        and not private.local_approved(k.league_id, k.person_id, k.player_id)));
  delete from public.league_invites where league_id = p_league;
  update public.leagues set phase = 'running', started_on = private.today() where id = p_league;
  perform private.write_log(p_league, 'started');
end;
$$;

-- Per un local non c'è sempre una pagina da citare: basta la firma di chi amministra.
create or replace function private.report_death(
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
  if p_source is null and p_person not like 'L%' then raise exception 'source_missing'; end if;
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

create or replace function private.people_to_check(p_secret text)
returns setof text
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_app(p_secret);
  return query
    select p.id from public.people p
    where p.league_id is null and (p.checked_at at time zone 'Europe/Rome')::date < private.today()
      and exists (
        select 1 from public.picks k join public.leagues l on l.id = k.league_id
        where k.person_id = p.id and l.phase in ('enrollment', 'running')
      )
    order by p.checked_at, p.id
    limit 50;
end;
$$;

-- Le funzioni che ricevono o restituiscono le regole nuove si ricreano con i loro permessi.
drop function public.create_league(text, integer, integer, boolean, boolean, date, date, jsonb);
drop function public.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb);
drop function public.invite_preview(text);
drop function public.preview_rules(uuid, integer, boolean, date, jsonb);
drop function public.change_rules(uuid, integer, boolean, date, jsonb, text);
drop function public.league_points(uuid);
drop function private.create_league(text, integer, integer, boolean, boolean, date, date, jsonb);
drop function private.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb);
drop function private.save_rules(uuid, integer, integer, boolean, boolean, date, date, jsonb);
drop function private.invite_preview(text);
drop function private.preview_rules(uuid, integer, boolean, date, jsonb);
drop function private.change_rules(uuid, integer, boolean, date, jsonb, text);
drop function private.league_points(uuid);
drop function private.rank_players(uuid, integer, boolean, date, jsonb);
drop function private.score(uuid, integer, boolean, date, jsonb);

create function private.save_rules(
  p_league uuid, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean, p_local_person boolean, p_notes text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_starts_on < (now() at time zone 'Europe/Rome')::date then
    raise exception 'start_in_past';
  end if;

  insert into public.league_rules (league_id, version, names_per_team, fixed_points, captain_doubles,
    repeated_names, starts_on, ends_on, cursed_under_40, local_person, notes, author_id)
  select p_league, coalesce(max(version), 0) + 1, p_names_per_team, p_fixed_points, p_captain_doubles,
    p_repeated_names, p_starts_on, p_ends_on, p_cursed_under_40, p_local_person, p_notes, (select auth.uid())
  from public.league_rules where league_id = p_league;

  delete from public.league_bonuses where league_id = p_league;
  insert into public.league_bonuses (league_id, position, name, points, description)
  select p_league, position, bonus ->> 'name', (bonus ->> 'points')::smallint, bonus ->> 'description'
  from jsonb_array_elements(p_bonuses) with ordinality as b (bonus, position);
end;
$$;

create function private.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean, p_local_person boolean, p_notes text
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.leagues (name, admin_id)
    values (p_name, (select auth.uid())) returning id into new_id;
  insert into public.memberships (league_id, player_id) values (new_id, (select auth.uid()));
  perform private.save_rules(new_id, p_names_per_team, p_fixed_points, p_captain_doubles,
    p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes);
  return new_id;
end;
$$;

create function private.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_starts_on date, p_ends_on date,
  p_bonuses jsonb, p_cursed_under_40 boolean, p_local_person boolean, p_notes text
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  perform private.require_before_start(league.phase);
  perform private.check_teams_fit(p_league, p_names_per_team, p_repeated_names, p_local_person);
  update public.leagues set name = p_name where id = p_league;
  perform private.save_rules(p_league, p_names_per_team, p_fixed_points, p_captain_doubles,
    p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes);
end;
$$;

create or replace function private.repeat_league(p_league uuid, p_starts_on date, p_ends_on date)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  old public.leagues := private.own_league(p_league);
  rules public.league_rules := private.current_rules(p_league);
  new_id uuid;
begin
  if old.phase <> 'finished' then raise exception 'not_finished'; end if;
  -- Un secondo tocco porta alla lega già creata.
  select id into new_id from public.leagues where previous_id = p_league;
  if new_id is not null then
    if new_id not in (select private.my_leagues()) then raise exception 'already_repeated'; end if;
    return new_id;
  end if;

  new_id := private.create_league(old.name, rules.names_per_team, rules.fixed_points,
    rules.captain_doubles, rules.repeated_names, p_starts_on, p_ends_on, (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', name, 'points', points, 'description', description) order by position), '[]')
      from public.league_bonuses where league_id = p_league
    ), rules.cursed_under_40, rules.local_person, rules.notes);
  update public.leagues set previous_id = p_league where id = new_id;
  return new_id;
end;
$$;

-- Senza accesso: solo nome della lega, chi invita e regole in breve. Niente righe se il codice non vale.
create function private.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, starts_on date, ends_on date, bonuses jsonb,
  cursed_under_40 boolean, local_person boolean
)
language sql stable security definer
set search_path = ''
as $$
  select l.name, p.display_name, r.names_per_team, r.fixed_points,
    r.captain_doubles, r.repeated_names, r.starts_on, r.ends_on,
    coalesce((
      select jsonb_agg(jsonb_build_object('name', b.name, 'points', b.points) order by b.position)
      from public.league_bonuses b where b.league_id = l.id
    ), '[]'::jsonb),
    r.cursed_under_40, r.local_person
  from public.league_invites i
  join public.leagues l on l.id = i.league_id and l.phase = 'enrollment'
  join public.profiles p on p.id = l.admin_id
  join lateral private.current_rules(l.id) r on true
  where i.code = p_code;
$$;

-- Punti. Questa è l'unica funzione che li calcola: non si salvano mai.
-- Regole e bonus arrivano da fuori, così la stessa funzione serve anche a un'anteprima.
create function private.score(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date,
  p_bonuses jsonb, -- {"id del bonus": punti}
  p_cursed_under_40 boolean
)
returns table (
  player_id uuid, event_id uuid, person_id text, died_on date, age integer,
  base integer, captain boolean, cursed boolean, bonus integer, points integer
)
language sql stable set search_path = ''
as $$
  select k.player_id, e.id, e.person_id, e.died_on, years.age,
    value.base, value.captain, value.cursed, extra.bonus,
    -- Prima il 50% in più, poi il doppio. L'eventuale mezzo punto si arrotonda in su, alla fine.
    ceil(value.base * case when value.cursed then 1.5 else 1 end
      * case when value.captain then 2 else 1 end)::integer + extra.bonus
  from public.death_events e
  join public.leagues l on l.id = e.league_id
  join public.people p on p.id = e.person_id
  join public.picks k on k.league_id = e.league_id and k.person_id = e.person_id
  cross join lateral (select private.age_on(p.born_on, e.died_on) as age) years
  cross join lateral (
    select coalesce(p_fixed_points, greatest(1, 100 - years.age)) as base,
      k.is_captain and p_captain_doubles as captain,
      k.is_cursed and p_cursed_under_40 as cursed
  ) value
  cross join lateral (
    select coalesce(sum((p_bonuses ->> b.bonus_id::text)::integer), 0)::integer as bonus
    from public.event_bonuses b where b.event_id = e.id
  ) extra
  where e.league_id = p_league and e.status = 'confirmed'
    and e.died_on between l.started_on and p_ends_on;
$$;

create function private.rank_players(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean
)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql stable set search_path = ''
as $$
  with totals as (
    select m.player_id, case when m.left_at is null then p.display_name end as display_name, m.joined_at,
      coalesce(sum(s.points), 0)::integer as points,
      count(s.event_id)::integer as deaths,
      coalesce(max(s.points), 0) as best
    from public.memberships m
    join public.profiles p on p.id = m.player_id
    left join private.score(p_league, p_fixed_points, p_captain_doubles, p_ends_on, p_bonuses,
      p_cursed_under_40) s on s.player_id = m.player_id
    where m.league_id = p_league
    group by m.league_id, m.player_id, p.display_name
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
  base integer, captain boolean, cursed boolean, bonus integer, points integer
)
language sql stable security definer set search_path = ''
as $$
  select s.* from private.current_rules(p_league) r
  cross join lateral private.score(p_league, r.fixed_points, r.captain_doubles, r.ends_on,
    private.bonus_points(p_league), r.cursed_under_40) s
  where p_league in (select private.my_leagues());
$$;

create or replace function private.league_standings(p_league uuid)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql stable security definer set search_path = ''
as $$
  select s.* from private.current_rules(p_league) r
  cross join lateral private.rank_players(p_league, r.fixed_points, r.captain_doubles, r.ends_on,
    private.bonus_points(p_league), r.cursed_under_40) s
  where p_league in (select private.my_leagues());
$$;

create or replace function private.rules_snapshot(p_league uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'fixedPoints', r.fixed_points, 'captainDoubles', r.captain_doubles, 'endsOn', r.ends_on,
    'cursedUnder40', r.cursed_under_40, 'notes', r.notes,
    'bonuses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', b.name, 'points', b.points, 'description', b.description) order by b.position)
      from public.league_bonuses b where b.league_id = p_league
    ), '[]')
  )
  from private.current_rules(p_league) r;
$$;

create function private.preview_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean
)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_valid_end(private.own_open_league(p_league), p_ends_on);
  return query select * from private.rank_players(p_league, p_fixed_points, p_captain_doubles, p_ends_on, (
    select coalesce(jsonb_object_agg(bonus ->> 'id', bonus -> 'points'), '{}')
    from jsonb_array_elements(p_bonuses) as bonus where bonus ->> 'id' is not null
  ), p_cursed_under_40);
end;
$$;

-- `p_bonuses`: [{"id", "name", "points", "description"}]. Un bonus senza id è nuovo; uno che manca
-- si toglie, anche dai decessi a cui era stato assegnato.
-- Numero di nomi, nomi ripetuti e local non sono tra gli argomenti: dopo l'avvio non si toccano.
create function private.change_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date,
  p_bonuses jsonb, p_reason text, p_cursed_under_40 boolean, p_notes text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  league public.leagues := private.own_open_league(p_league);
  before jsonb := private.rules_snapshot(p_league);
  after jsonb;
  last_place integer;
begin
  perform private.require_valid_end(league, p_ends_on);
  if p_reason is null then raise exception 'reason_missing'; end if;

  insert into public.league_rules (league_id, version, names_per_team, fixed_points, captain_doubles,
    repeated_names, starts_on, ends_on, cursed_under_40, local_person, notes, author_id, reason)
  select p_league, version + 1, names_per_team, p_fixed_points, p_captain_doubles, repeated_names,
    league.started_on, p_ends_on, p_cursed_under_40, local_person, p_notes, (select auth.uid()), p_reason
  from private.current_rules(p_league);

  delete from public.league_bonuses b where b.league_id = p_league
    and not exists (select 1 from jsonb_array_elements(p_bonuses) kept where kept ->> 'id' = b.id::text);
  update public.league_bonuses b
    set name = kept ->> 'name', points = (kept ->> 'points')::smallint, description = kept ->> 'description'
    from jsonb_array_elements(p_bonuses) kept
    where b.league_id = p_league and kept ->> 'id' = b.id::text;
  -- I posti liberi si riempiono: i bonus nuovi vanno in coda, e in tutto non superano i 20.
  for slot in 1..20 loop
    update public.league_bonuses set position = slot where id = (
      select id from public.league_bonuses
      where league_id = p_league and position >= slot order by position limit 1
    ) and position <> slot;
  end loop;
  select count(*) into last_place from public.league_bonuses where league_id = p_league;
  insert into public.league_bonuses (league_id, position, name, points, description)
  select p_league, last_place + row_number() over (order by place),
    bonus ->> 'name', (bonus ->> 'points')::smallint, bonus ->> 'description'
  from jsonb_array_elements(p_bonuses) with ordinality as b (bonus, place)
  where bonus ->> 'id' is null;

  after := private.rules_snapshot(p_league);
  if after = before then raise exception 'nothing_changed'; end if;
  perform private.write_log(p_league, 'rules', p_reason => p_reason,
    p_details => jsonb_build_object('before', before, 'after', after));
end;
$$;

-- Porte d'ingresso. Le regole nuove hanno un valore predefinito, così l'app già pubblicata
-- continua a funzionare mentre si aggiorna.

create function public.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean default false, p_local_person boolean default false, p_notes text default null
) returns uuid language sql set search_path = ''
as $$ select private.create_league(p_name, p_names_per_team, p_fixed_points, p_captain_doubles,
  p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes); $$;

create function public.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_starts_on date, p_ends_on date,
  p_bonuses jsonb,
  p_cursed_under_40 boolean default false, p_local_person boolean default false, p_notes text default null
) returns void language sql set search_path = ''
as $$ select private.update_league(p_league, p_name, p_names_per_team, p_fixed_points, p_captain_doubles,
  p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes); $$;

create function public.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, starts_on date, ends_on date, bonuses jsonb,
  cursed_under_40 boolean, local_person boolean
) language sql stable set search_path = ''
as $$ select * from private.invite_preview(p_code); $$;

create function public.preview_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean default false
)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql set search_path = ''
as $$ select * from private.preview_rules(p_league, p_fixed_points, p_captain_doubles, p_ends_on,
  p_bonuses, p_cursed_under_40); $$;

create function public.change_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date,
  p_bonuses jsonb, p_reason text, p_cursed_under_40 boolean default false, p_notes text default null
)
returns void language sql set search_path = ''
as $$ select private.change_rules(p_league, p_fixed_points, p_captain_doubles, p_ends_on, p_bonuses,
  p_reason, p_cursed_under_40, p_notes); $$;

create function public.league_points(p_league uuid)
returns table (
  player_id uuid, event_id uuid, person_id text, died_on date, age integer,
  base integer, captain boolean, cursed boolean, bonus integer, points integer
)
language sql stable set search_path = ''
as $$ select * from private.league_points(p_league); $$;

create function public.propose_local(p_league uuid, p_name text, p_born_on date)
returns void language sql set search_path = ''
as $$ select private.propose_local(p_league, p_name, p_born_on); $$;

create function public.vote_local(p_league uuid, p_person text, p_approves boolean)
returns void language sql set search_path = ''
as $$ select private.vote_local(p_league, p_person, p_approves); $$;

create function public.league_locals(p_league uuid)
returns table (
  person_id text, name text, born_on date, mine boolean, my_vote boolean,
  approvals integer, voters integer, refused boolean
)
language sql stable set search_path = ''
as $$ select * from private.league_locals(p_league); $$;

create function public.choose_cursed(p_league uuid, p_person text)
returns void language sql set search_path = ''
as $$ select private.choose_cursed(p_league, p_person); $$;

grant execute on function
  private.create_league(text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text),
  private.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text),
  private.preview_rules(uuid, integer, boolean, date, jsonb, boolean),
  private.change_rules(uuid, integer, boolean, date, jsonb, text, boolean, text),
  private.league_points(uuid), private.propose_local(uuid, text, date),
  private.vote_local(uuid, text, boolean), private.league_locals(uuid), private.choose_cursed(uuid, text),
  public.create_league(text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text),
  public.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text),
  public.preview_rules(uuid, integer, boolean, date, jsonb, boolean),
  public.change_rules(uuid, integer, boolean, date, jsonb, text, boolean, text),
  public.league_points(uuid), public.propose_local(uuid, text, date),
  public.vote_local(uuid, text, boolean), public.league_locals(uuid), public.choose_cursed(uuid, text)
  to authenticated;
grant execute on function private.invite_preview(text), public.invite_preview(text)
  to anon, authenticated;
