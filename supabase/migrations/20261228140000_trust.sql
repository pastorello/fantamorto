alter table public.league_log drop constraint league_log_kind_check;
alter table public.league_log add constraint league_log_kind_check
  check (kind in ('started', 'confirmed', 'rejected', 'cancelled', 'withdrawn', 'bonuses', 'rules'));

-- Avvisi via email. Si scrivono qui insieme a ciò che è successo, e un lavoro li spedisce dopo.
-- Un avviso preso in carico non riparte mai da solo: meglio un'email persa che una doppia.
-- Riparte solo se Brevo ha risposto che non l'ha accettata.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete cascade,
  -- Uno dei due: una proposta da decidere, oppure una riga della storia.
  event_id uuid references public.death_events (id) on delete cascade,
  log_id bigint references public.league_log (id) on delete cascade,
  created_at timestamptz not null default now(),
  attempts smallint not null default 0,
  next_try_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  check (num_nonnulls(event_id, log_id) = 1),
  unique (player_id, log_id)
);
create index notifications_waiting on public.notifications (next_try_at) where claimed_at is null;
create index notifications_league on public.notifications (league_id);
create index notifications_event on public.notifications (event_id);
create index notifications_log on public.notifications (log_id);

-- Nessuna policy e nessun permesso: li leggono e li scrivono solo le funzioni qui sotto.
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

create function private.notify_from_log()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Chi ha appena fatto la modifica la conosce già.
  insert into public.notifications (player_id, league_id, log_id)
  select m.player_id, new.league_id, new.id
  from public.memberships m join public.profiles p on p.id = m.player_id
  where m.league_id = new.league_id and p.email_notifications
    and m.player_id is distinct from new.author_id;
  return null;
end;
$$;
create trigger notify_from_log
  after insert on public.league_log
  for each row when (new.kind in ('confirmed', 'cancelled', 'bonuses', 'rules'))
  execute function private.notify_from_log();

create function private.notify_admin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.status = 'proposed' then return null; end if;
  insert into public.notifications (player_id, league_id, event_id)
  select l.admin_id, l.id, new.id
  from public.leagues l join public.profiles p on p.id = l.admin_id
  where l.id = new.league_id and p.email_notifications;
  return null;
end;
$$;
create trigger notify_admin
  after insert or update of status on public.death_events
  for each row when (new.status = 'proposed')
  execute function private.notify_admin();

-- Gli avvisi ancora attuali. Chi li ha spenti nel frattempo non riceve più nulla,
-- e dopo due giorni una notizia è vecchia.
create function private.is_current(n public.notifications)
returns boolean
language sql stable set search_path = ''
as $$
  select n.created_at > now() - interval '2 days'
    and (select p.email_notifications from public.profiles p where p.id = n.player_id)
    and exists (select 1 from public.memberships m
      where m.league_id = n.league_id and m.player_id = n.player_id)
    and (n.event_id is null
      or exists (select 1 from public.death_events e where e.id = n.event_id and e.status = 'proposed'));
$$;

create function private.claim_notifications(p_secret text)
returns table (
  id uuid, email text, league_id uuid, league_name text, kind text, person_name text,
  died_on date, automatic boolean, author_name text, reason text, details jsonb
)
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_app(p_secret);
  return query
    with claimed as (
      update public.notifications n
      set claimed_at = now(), attempts = n.attempts + 1
      where n.id in (
        select w.id from public.notifications w
        where w.claimed_at is null and w.next_try_at <= now() and private.is_current(w)
        order by w.created_at limit 20
        for update skip locked
      )
      returning n.*
    )
    select c.id, u.email::text, l.id, l.name, coalesce(g.kind, 'proposed'), p.name,
      e.died_on, g.automatic, a.display_name, g.reason, g.details
    from claimed c
    join auth.users u on u.id = c.player_id
    join public.leagues l on l.id = c.league_id
    left join public.league_log g on g.id = c.log_id
    left join public.death_events e
      on e.id = c.event_id or (e.league_id = g.league_id and e.person_id = g.person_id)
    left join public.people p on p.id = coalesce(g.person_id, e.person_id)
    left join public.profiles a on a.id = g.author_id
    where u.email is not null;
end;
$$;

-- `p_sent`: accettati da Brevo. `p_refused`: rifiutati, si riprovano fino a 5 volte.
-- Chi non compare in nessuno dei due elenchi resta com'è: non si sa se è partito.
create function private.settle_notifications(p_secret text, p_sent uuid[], p_refused uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_app(p_secret);
  update public.notifications set sent_at = now()
    where id = any (p_sent) and claimed_at is not null and sent_at is null;
  update public.notifications
    set claimed_at = null, next_try_at = now() + attempts * interval '10 minutes'
    where id = any (p_refused) and claimed_at is not null and sent_at is null and attempts < 5;
end;
$$;

-- Correzioni di chi amministra.

create function private.cancel_death(p_event uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  event public.death_events;
begin
  select * into event from public.death_events where id = p_event;
  perform private.own_open_league(event.league_id);
  if p_reason is null then raise exception 'reason_missing'; end if;
  update public.death_events
    set status = 'cancelled', decided_at = now(), decided_by = (select auth.uid())
    where id = p_event and status = 'confirmed';
  if not found then raise exception 'already_decided'; end if;
  delete from public.event_bonuses where event_id = p_event;
  perform private.write_log(event.league_id, 'cancelled', event.person_id, p_reason => p_reason);
end;
$$;

create function private.change_bonuses(p_event uuid, p_bonuses uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  event public.death_events;
  before uuid[];
  added jsonb;
  removed jsonb;
begin
  select * into event from public.death_events where id = p_event;
  perform private.own_open_league(event.league_id);
  perform 1 from public.death_events where id = p_event and status = 'confirmed';
  if not found then raise exception 'already_decided'; end if;
  before := array(select bonus_id from public.event_bonuses where event_id = p_event);
  perform private.set_event_bonuses(p_event, event.league_id, p_bonuses);

  select coalesce(jsonb_agg(name order by position) filter (where id <> all (before)), '[]'),
    coalesce(jsonb_agg(name order by position) filter (where id <> all (p_bonuses)), '[]')
    into added, removed
    from public.league_bonuses
    where league_id = event.league_id and (id = any (before)) <> (id = any (p_bonuses));
  if added = '[]' and removed = '[]' then raise exception 'nothing_changed'; end if;
  perform private.write_log(event.league_id, 'bonuses', event.person_id,
    p_details => jsonb_build_object('added', added, 'removed', removed));
end;
$$;

-- Le regole che contano dopo l'avvio, com'erano in un certo momento.
create function private.rules_snapshot(p_league uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'fixedPoints', r.fixed_points, 'captainDoubles', r.captain_doubles, 'endsOn', r.ends_on,
    'bonuses', coalesce((
      select jsonb_agg(jsonb_build_object('name', b.name, 'points', b.points) order by b.position)
      from public.league_bonuses b where b.league_id = p_league
    ), '[]')
  )
  from private.current_rules(p_league) r;
$$;

create function private.require_valid_end(p_league public.leagues, p_ends_on date)
returns void
language plpgsql set search_path = ''
as $$
begin
  -- La fine già passata si può lasciare com'è, ma non se ne può scegliere un'altra nel passato.
  if p_ends_on <> (private.current_rules(p_league.id)).ends_on
    and p_ends_on < greatest(private.today(), p_league.started_on + 1) then
    raise exception 'end_in_past';
  end if;
end;
$$;

-- Come sarebbe la classifica con queste regole. Non salva nulla.
create function private.preview_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb
)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_valid_end(private.own_open_league(p_league), p_ends_on);
  return query select * from private.rank_players(p_league, p_fixed_points, p_captain_doubles, p_ends_on, (
    select coalesce(jsonb_object_agg(bonus ->> 'id', bonus -> 'points'), '{}')
    from jsonb_array_elements(p_bonuses) as bonus where bonus ->> 'id' is not null
  ));
end;
$$;

-- `p_bonuses`: [{"id", "name", "points"}]. Un bonus senza id è nuovo; uno che manca si toglie,
-- anche dai decessi a cui era stato assegnato.
-- Numero di nomi e nomi ripetuti non sono tra gli argomenti: dopo l'avvio non si toccano.
create function private.change_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date,
  p_bonuses jsonb, p_reason text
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
    repeated_names, starts_on, ends_on, author_id, reason)
  select p_league, version + 1, names_per_team, p_fixed_points, p_captain_doubles,
    repeated_names, league.started_on, p_ends_on, (select auth.uid()), p_reason
  from private.current_rules(p_league);

  delete from public.league_bonuses b where b.league_id = p_league
    and not exists (select 1 from jsonb_array_elements(p_bonuses) kept where kept ->> 'id' = b.id::text);
  update public.league_bonuses b
    set name = kept ->> 'name', points = (kept ->> 'points')::smallint
    from jsonb_array_elements(p_bonuses) kept
    where b.league_id = p_league and kept ->> 'id' = b.id::text;
  -- I posti liberi si riempiono: i bonus nuovi vanno in coda, e in tutto non superano i 10.
  for slot in 1..10 loop
    update public.league_bonuses set position = slot where id = (
      select id from public.league_bonuses
      where league_id = p_league and position >= slot order by position limit 1
    ) and position <> slot;
  end loop;
  select count(*) into last_place from public.league_bonuses where league_id = p_league;
  insert into public.league_bonuses (league_id, position, name, points)
  select p_league, last_place + row_number() over (order by place),
    bonus ->> 'name', (bonus ->> 'points')::smallint
  from jsonb_array_elements(p_bonuses) with ordinality as b (bonus, place)
  where bonus ->> 'id' is null;

  after := private.rules_snapshot(p_league);
  if after = before then raise exception 'nothing_changed'; end if;
  perform private.write_log(p_league, 'rules', p_reason => p_reason,
    p_details => jsonb_build_object('before', before, 'after', after));
end;
$$;

-- Porte d'ingresso.

create function public.cancel_death(p_event uuid, p_reason text)
returns void language sql set search_path = ''
as $$ select private.cancel_death(p_event, p_reason); $$;

create function public.change_bonuses(p_event uuid, p_bonuses uuid[])
returns void language sql set search_path = ''
as $$ select private.change_bonuses(p_event, p_bonuses); $$;

create function public.preview_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb
)
returns table (place integer, player_id uuid, display_name text, points integer, deaths integer)
language sql set search_path = ''
as $$ select * from private.preview_rules(p_league, p_fixed_points, p_captain_doubles, p_ends_on, p_bonuses); $$;

create function public.change_rules(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date,
  p_bonuses jsonb, p_reason text
)
returns void language sql set search_path = ''
as $$ select private.change_rules(p_league, p_fixed_points, p_captain_doubles, p_ends_on, p_bonuses, p_reason); $$;

create function public.claim_notifications(p_secret text)
returns table (
  id uuid, email text, league_id uuid, league_name text, kind text, person_name text,
  died_on date, automatic boolean, author_name text, reason text, details jsonb
)
language sql set search_path = ''
as $$ select * from private.claim_notifications(p_secret); $$;

create function public.settle_notifications(p_secret text, p_sent uuid[], p_refused uuid[])
returns void language sql set search_path = ''
as $$ select private.settle_notifications(p_secret, p_sent, p_refused); $$;

grant execute on function
  private.cancel_death(uuid, text), private.change_bonuses(uuid, uuid[]),
  private.preview_rules(uuid, integer, boolean, date, jsonb),
  private.change_rules(uuid, integer, boolean, date, jsonb, text),
  public.cancel_death(uuid, text), public.change_bonuses(uuid, uuid[]),
  public.preview_rules(uuid, integer, boolean, date, jsonb),
  public.change_rules(uuid, integer, boolean, date, jsonb, text)
  to authenticated;
grant execute on function
  private.claim_notifications(text), private.settle_notifications(text, uuid[], uuid[]),
  public.claim_notifications(text), public.settle_notifications(text, uuid[], uuid[])
  to anon;

-- Ogni 5 minuti, ma l'app si sveglia solo se c'è qualcosa da spedire.
select cron.schedule('avvisi', '*/5 * * * *', $$
  select private.call_app('/api/lavori/avvisi')
  where exists (
    select 1 from public.notifications n
    where n.claimed_at is null and n.next_try_at <= now() and private.is_current(n)
  )
$$);
