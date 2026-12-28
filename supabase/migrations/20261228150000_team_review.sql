-- Una fase in più, tra le iscrizioni e l'avvio: le squadre si scoprono e si approvano.
-- Il valore nuovo non si può usare nella transazione che lo crea: per questo, qui sotto,
-- le espressioni controllate subito dal database citano solo le fasi che c'erano già.
alter type public.league_phase add value 'review' before 'running';

-- Chi approva: tutti, a maggioranza, oppure solo chi amministra.
alter table public.league_rules add column teams_voted boolean not null default true;

alter table public.leagues
  drop constraint league_started,
  add constraint league_started check ((started_on is not null) = (phase in ('running', 'finished')));

alter policy "La propria squadra sempre, le altre dopo l'avvio" on public.picks using (
  league_id in (select private.my_leagues())
  and (
    player_id = (select auth.uid())
    or league_id in (select id from public.leagues where phase not in ('preparation', 'enrollment'))
  )
);

-- Il local non ha più un'approvazione sua: si guarda insieme al resto della squadra.
drop function public.vote_local(uuid, text, boolean);
drop function public.league_locals(uuid);
drop function private.vote_local(uuid, text, boolean);
drop function private.league_locals(uuid);
drop table public.local_votes;

-- Una risposta per ogni nome. Se il nome si sostituisce, le sue risposte spariscono con lui.
create table public.pick_votes (
  league_id uuid not null,
  player_id uuid not null,
  person_id text not null,
  voter_id uuid not null,
  approves boolean not null,
  primary key (league_id, player_id, person_id, voter_id),
  foreign key (league_id, player_id, person_id)
    references public.picks (league_id, player_id, person_id) on delete cascade,
  foreign key (league_id, voter_id)
    references public.memberships (league_id, player_id) on delete cascade
);
create index pick_votes_voter on public.pick_votes (league_id, voter_id);

-- Nessuna policy e nessun permesso: chi ha votato cosa non lo legge nessuno.
alter table public.pick_votes enable row level security;
revoke all on public.pick_votes from anon, authenticated;

create function private.team_voters(p_league uuid)
returns setof uuid
language sql stable set search_path = ''
as $$
  select m.player_id from public.memberships m
  join public.leagues l on l.id = m.league_id
  where m.league_id = p_league and m.left_at is null
    and ((private.current_rules(p_league)).teams_voted or m.player_id = l.admin_id);
$$;

-- Un nome è approvato quando dice sì più della metà di chi vota, ed è respinto quando quella
-- maggioranza non si può più raggiungere. Chi l'ha scelto, se vota, conta come un sì.
-- Chi è già morto non si giudica: va sostituito e basta.
create function private.review_picks(p_league uuid)
returns table (player_id uuid, person_id text, status text)
language sql stable set search_path = ''
as $$
  with voters as (select voter from private.team_voters(p_league) as voter),
  counts as (
    select k.player_id, k.person_id,
      count(*) as total,
      count(*) filter (where w.voter = k.player_id or v.approves) as yes,
      count(*) filter (where w.voter <> k.player_id and not v.approves) as no
    from public.picks k
    join public.people p on p.id = k.person_id and not p.dead
    cross join voters w
    left join public.pick_votes v on v.league_id = k.league_id and v.player_id = k.player_id
      and v.person_id = k.person_id and v.voter_id = w.voter
    where k.league_id = p_league
    group by k.player_id, k.person_id
  )
  select c.player_id, c.person_id, case
    when c.yes * 2 > c.total then 'approved'
    when (c.total - c.no) * 2 <= c.total then 'rejected'
    else 'pending' end
  from counts c;
$$;

-- Com'è messo ogni nome, e cosa ha risposto chi guarda.
create function private.league_review(p_league uuid)
returns table (player_id uuid, person_id text, status text, my_vote boolean)
language sql stable security definer set search_path = ''
as $$
  select r.player_id, r.person_id, r.status, v.approves
  from private.review_picks(p_league) r
  left join public.pick_votes v on v.league_id = p_league and v.player_id = r.player_id
    and v.person_id = r.person_id and v.voter_id = (select auth.uid())
  where p_league in (select private.my_leagues())
    and exists (select 1 from public.leagues where id = p_league and phase::text = 'review');
$$;

-- Chi deve rispondere, e se ha già guardato tutte le squadre degli altri. Non dice come ha risposto.
create function private.review_voters(p_league uuid)
returns table (player_id uuid, done boolean)
language sql stable security definer set search_path = ''
as $$
  select w.voter, not exists (
    select 1 from public.picks k join public.people p on p.id = k.person_id and not p.dead
    where k.league_id = p_league and k.player_id <> w.voter
      and not exists (select 1 from public.pick_votes v
        where v.league_id = p_league and v.player_id = k.player_id
          and v.person_id = k.person_id and v.voter_id = w.voter)
  )
  from private.team_voters(p_league) as w (voter)
  where p_league in (select private.my_leagues())
    and exists (select 1 from public.leagues where id = p_league and phase::text = 'review');
$$;

-- Le iscrizioni si chiudono e le squadre si vedono. Da qui si cambiano solo i nomi respinti.
create function private.reveal_teams(p_league uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  -- Un secondo tocco sul bottone non è un errore.
  if league.phase = 'review' then return; end if;
  perform private.require_before_start(league.phase);
  if league.phase <> 'enrollment' then raise exception 'not_enrolling'; end if;
  delete from public.league_invites where league_id = p_league;
  update public.leagues set phase = 'review' where id = p_league;
end;
$$;

-- Un'unica risposta per la squadra intera: `p_people` sono i nomi che chi vota aveva davanti,
-- `p_rejected` quelli che non gli vanno bene. Un nome arrivato nel frattempo resta da guardare.
create function private.vote_team(p_league uuid, p_player uuid, p_people text[], p_rejected text[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if private.team_league(p_league) <> 'review' then raise exception 'not_reviewing'; end if;
  if p_player = me or me not in (select private.team_voters(p_league)) then
    raise exception 'not_voter';
  end if;
  insert into public.pick_votes (league_id, player_id, person_id, voter_id, approves)
  select p_league, p_player, k.person_id, me, not (k.person_id = any (coalesce(p_rejected, '{}')))
  from public.picks k
  where k.league_id = p_league and k.player_id = p_player and k.person_id = any (p_people)
  on conflict (league_id, player_id, person_id, voter_id) do update set approves = excluded.approves;
end;
$$;

-- Da qui in poi, funzioni che c'erano già.

create or replace function private.require_before_start(p_phase public.league_phase)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_phase in ('running', 'finished') then
    raise exception 'already_started';
  end if;
end;
$$;

-- La squadra si compone a iscrizioni aperte, e si ritocca durante l'approvazione.
drop function private.team_league(uuid);
create function private.team_league(p_league uuid)
returns public.league_phase
language plpgsql set search_path = ''
as $$
declare
  current_phase public.league_phase;
begin
  select l.phase into current_phase from public.leagues l
    where l.id = p_league and l.id in (select private.my_leagues())
    for update;
  if not found then raise exception 'not_member' using errcode = '42501'; end if;
  perform private.require_before_start(current_phase);
  if current_phase = 'preparation' then raise exception 'not_enrolling'; end if;
  return current_phase;
end;
$$;

create or replace function private.remove_pick(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  -- A squadre scoperte si toglie solo un nome respinto, o chi nel frattempo è morto.
  if private.team_league(p_league) = 'review' and exists (
    select 1 from private.review_picks(p_league) r
    where r.player_id = me and r.person_id = p_person and r.status <> 'rejected'
  ) then
    raise exception 'team_revealed';
  end if;
  delete from public.picks
    where league_id = p_league and player_id = me and person_id = p_person;
end;
$$;

-- A squadre scoperte una carica si assegna solo se è rimasta libera.
create function private.require_free_role(p_league uuid, p_captain boolean)
returns void
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from public.picks k join public.people p on p.id = k.person_id
    where k.league_id = p_league and k.player_id = (select auth.uid()) and not p.dead
      and case when p_captain then k.is_captain else k.is_cursed end
  ) then
    raise exception 'team_revealed';
  end if;
end;
$$;

create or replace function private.choose_captain(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if private.team_league(p_league) = 'review' then
    perform private.require_free_role(p_league, true);
  end if;
  perform 1 from public.picks k join public.people p on p.id = k.person_id
    where k.league_id = p_league and k.player_id = (select auth.uid())
      and k.person_id = p_person and not p.dead;
  if not found then raise exception 'unknown_person'; end if;
  update public.picks set is_captain = false
    where league_id = p_league and player_id = (select auth.uid()) and is_captain;
  update public.picks set is_captain = true
    where league_id = p_league and player_id = (select auth.uid()) and person_id = p_person;
end;
$$;

create or replace function private.choose_cursed(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  person public.people;
begin
  if private.team_league(p_league) = 'review' then
    perform private.require_free_role(p_league, false);
  end if;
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

create or replace function private.start_league(p_league uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  perform private.require_before_start(league.phase);
  if league.phase <> 'review' then raise exception 'not_reviewing'; end if;
  if (private.current_rules(p_league)).ends_on <= private.today() then
    raise exception 'end_in_past';
  end if;
  if exists (select 1 from private.review_picks(p_league) where status = 'pending') then
    raise exception 'teams_pending';
  end if;
  -- Chi è morto prima dell'avvio non gioca, e nemmeno un nome respinto e mai sostituito.
  delete from public.picks k using public.people p
    where k.league_id = p_league and p.id = k.person_id
      and (p.dead or (k.player_id, k.person_id) in (
        select r.player_id, r.person_id from private.review_picks(p_league) r where r.status = 'rejected'
      ));
  update public.leagues set phase = 'running', started_on = private.today() where id = p_league;
  perform private.write_log(p_league, 'started');
end;
$$;

-- Prima dell'avvio la squadra sparisce. Dopo resta, senza nome.
create or replace function private.end_memberships(p_player uuid, p_leagues uuid[])
returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.memberships m using public.leagues l
    where m.player_id = p_player and l.id = m.league_id and l.id = any (p_leagues)
      and l.phase not in ('running', 'finished');
  update public.memberships set left_at = now()
    where player_id = p_player and league_id = any (p_leagues) and left_at is null;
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
      coalesce(bool_or(people.league_id is not null), false) as local
    from public.picks k join public.people on people.id = k.person_id
    where k.league_id = m.league_id and k.player_id = m.player_id and not people.dead
  ) team
  where m.league_id = p_league and p_league in (select private.my_leagues())
  order by m.joined_at, m.player_id;
$$;

drop function private.local_approved(uuid, text, uuid);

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
        where k.person_id = p.id and l.phase not in ('preparation', 'finished')
      )
    order by p.checked_at, p.id
    limit 50;
end;
$$;

-- La regola nuova passa dalle stesse funzioni, che si ricreano con i loro permessi.
drop function public.create_league(text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text);
drop function public.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text);
drop function public.invite_preview(text);
drop function private.create_league(text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text);
drop function private.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text);
drop function private.save_rules(uuid, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text);
drop function private.invite_preview(text);

create function private.save_rules(
  p_league uuid, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean, p_local_person boolean, p_notes text, p_teams_voted boolean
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
    repeated_names, starts_on, ends_on, cursed_under_40, local_person, notes, teams_voted, author_id)
  select p_league, coalesce(max(version), 0) + 1, p_names_per_team, p_fixed_points, p_captain_doubles,
    p_repeated_names, p_starts_on, p_ends_on, p_cursed_under_40, p_local_person, p_notes, p_teams_voted, (select auth.uid())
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
  p_cursed_under_40 boolean, p_local_person boolean, p_notes text, p_teams_voted boolean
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
    p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes, p_teams_voted);
  return new_id;
end;
$$;

create function private.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_starts_on date, p_ends_on date,
  p_bonuses jsonb, p_cursed_under_40 boolean, p_local_person boolean, p_notes text, p_teams_voted boolean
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
    p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes, p_teams_voted);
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
    ), rules.cursed_under_40, rules.local_person, rules.notes, rules.teams_voted);
  update public.leagues set previous_id = p_league where id = new_id;
  return new_id;
end;
$$;

create function private.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, starts_on date, ends_on date, bonuses jsonb,
  cursed_under_40 boolean, local_person boolean, teams_voted boolean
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
    r.cursed_under_40, r.local_person, r.teams_voted
  from public.league_invites i
  join public.leagues l on l.id = i.league_id and l.phase = 'enrollment'
  join public.profiles p on p.id = l.admin_id
  join lateral private.current_rules(l.id) r on true
  where i.code = p_code;
$$;

create or replace function private.change_rules(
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
    repeated_names, starts_on, ends_on, cursed_under_40, local_person, notes, teams_voted, author_id, reason)
  select p_league, version + 1, names_per_team, p_fixed_points, p_captain_doubles, repeated_names,
    league.started_on, p_ends_on, p_cursed_under_40, local_person, p_notes, teams_voted, (select auth.uid()), p_reason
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

-- Porte d'ingresso.

create function public.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb,
  p_cursed_under_40 boolean default false, p_local_person boolean default false, p_notes text default null,
  p_teams_voted boolean default true
) returns uuid language sql set search_path = ''
as $$ select private.create_league(p_name, p_names_per_team, p_fixed_points, p_captain_doubles,
  p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes, p_teams_voted); $$;

create function public.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_starts_on date, p_ends_on date,
  p_bonuses jsonb,
  p_cursed_under_40 boolean default false, p_local_person boolean default false, p_notes text default null,
  p_teams_voted boolean default true
) returns void language sql set search_path = ''
as $$ select private.update_league(p_league, p_name, p_names_per_team, p_fixed_points, p_captain_doubles,
  p_repeated_names, p_starts_on, p_ends_on, p_bonuses, p_cursed_under_40, p_local_person, p_notes, p_teams_voted); $$;

create function public.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, starts_on date, ends_on date, bonuses jsonb,
  cursed_under_40 boolean, local_person boolean, teams_voted boolean
) language sql stable set search_path = ''
as $$ select * from private.invite_preview(p_code); $$;

create function public.reveal_teams(p_league uuid)
returns void language sql set search_path = ''
as $$ select private.reveal_teams(p_league); $$;

create function public.vote_team(p_league uuid, p_player uuid, p_people text[], p_rejected text[])
returns void language sql set search_path = ''
as $$ select private.vote_team(p_league, p_player, p_people, p_rejected); $$;

create function public.league_review(p_league uuid)
returns table (player_id uuid, person_id text, status text, my_vote boolean)
language sql stable set search_path = ''
as $$ select * from private.league_review(p_league); $$;

create function public.review_voters(p_league uuid)
returns table (player_id uuid, done boolean)
language sql stable set search_path = ''
as $$ select * from private.review_voters(p_league); $$;

grant execute on function
  private.create_league(text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text, boolean),
  private.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text, boolean),
  private.reveal_teams(uuid), private.vote_team(uuid, uuid, text[], text[]),
  private.league_review(uuid), private.review_voters(uuid),
  public.create_league(text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text, boolean),
  public.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb, boolean, boolean, text, boolean),
  public.reveal_teams(uuid), public.vote_team(uuid, uuid, text[], text[]),
  public.league_review(uuid), public.review_voters(uuid)
  to authenticated;
grant execute on function private.invite_preview(text), public.invite_preview(text)
  to anon, authenticated;
