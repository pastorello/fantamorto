-- Personaggi letti da Wikidata. Li scrive solo il server dell'app, che si fa riconoscere
-- con il segreto `app_secret` del Vault: così nessuno può inventare una data di nascita.
create table public.people (
  id text primary key check (id ~ '^Q[1-9][0-9]{0,11}$'),
  name text not null check (char_length(name) between 1 and 200),
  occupation text check (char_length(occupation) <= 200),
  born_on date not null,
  -- `dead` senza `died_on`: Wikidata lo dà per morto, ma non dice il giorno.
  dead boolean not null default false,
  died_on date,
  checked_at timestamptz not null default now(),
  check (dead or died_on is null)
);

create table public.picks (
  league_id uuid not null,
  player_id uuid not null,
  person_id text not null references public.people (id),
  is_captain boolean not null default false,
  picked_at timestamptz not null default now(),
  primary key (league_id, player_id, person_id),
  foreign key (league_id, player_id)
    references public.memberships (league_id, player_id) on delete cascade
);
create unique index picks_one_captain on public.picks (league_id, player_id) where is_captain;
create index picks_person on public.picks (person_id);

alter table public.people enable row level security;
alter table public.picks enable row level security;
revoke all on public.people, public.picks from anon, authenticated;
grant select on public.people, public.picks to authenticated;

create policy "La propria squadra sempre, le altre dopo l'avvio"
  on public.picks for select to authenticated
  using (
    league_id in (select private.my_leagues())
    and (
      player_id = (select auth.uid())
      or league_id in (select id from public.leagues where phase in ('running', 'finished'))
    )
  );

-- Un personaggio si vede solo attraverso una squadra che si può già vedere:
-- l'elenco completo rivelerebbe i nomi scelti dagli altri.
create policy "Si leggono i personaggi delle squadre visibili"
  on public.people for select to authenticated
  using (id in (select person_id from public.picks));

-- Funzioni interne.

create function private.today()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Europe/Rome')::date; $$;

create function private.age_on(p_born date, p_day date)
returns integer language sql immutable set search_path = ''
as $$ select extract(year from age(p_day, p_born))::integer; $$;

create function private.require_app(p_secret text)
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets
    where name = 'app_secret' and decrypted_secret = p_secret and char_length(p_secret) >= 32
  ) then
    raise exception 'not_app' using errcode = '42501';
  end if;
end;
$$;

create function private.current_rules(p_league uuid)
returns public.league_rules
language sql stable set search_path = ''
as $$
  select * from public.league_rules where league_id = p_league order by version desc limit 1;
$$;

create function private.write_person(p_person jsonb)
returns void
language sql set search_path = ''
as $$
  insert into public.people (id, name, occupation, born_on, dead, died_on, checked_at)
  values (
    p_person ->> 'id', p_person ->> 'name', p_person ->> 'occupation',
    (p_person ->> 'bornOn')::date, (p_person ->> 'dead')::boolean,
    (p_person ->> 'diedOn')::date, now()
  )
  on conflict (id) do update set
    name = excluded.name, occupation = excluded.occupation, born_on = excluded.born_on,
    dead = excluded.dead, died_on = excluded.died_on, checked_at = excluded.checked_at;
$$;

-- Blocca la lega e controlla che chi chiama ne faccia parte e possa ancora cambiare la squadra.
create function private.team_league(p_league uuid)
returns void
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
  if current_phase <> 'enrollment' then raise exception 'not_enrolling'; end if;
end;
$$;

-- Azioni.

create function private.save_person(p_secret text, p_person jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_app(p_secret);
  perform private.write_person(p_person);
end;
$$;

create function private.add_pick(p_league uuid, p_person text)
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
  select * into person from public.people where id = p_person;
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
      where k.league_id = p_league and k.player_id = me and not p.dead) >= rules.names_per_team then
    raise exception 'team_full';
  end if;
  insert into public.picks (league_id, player_id, person_id) values (p_league, me, p_person);
end;
$$;

create function private.remove_pick(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.team_league(p_league);
  delete from public.picks
    where league_id = p_league and player_id = (select auth.uid()) and person_id = p_person;
end;
$$;

create function private.choose_captain(p_league uuid, p_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.team_league(p_league);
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

-- Tra questi personaggi, quali non può prendere chi chiama perché li ha già un altro.
-- Non dice chi, e risponde solo se i nomi ripetuti sono vietati.
create function private.taken_people(p_league uuid, p_people text[])
returns setof text
language sql stable security definer set search_path = ''
as $$
  select distinct k.person_id from public.picks k
  where k.league_id = p_league and p_league in (select private.my_leagues())
    and k.person_id = any (p_people) and k.player_id <> (select auth.uid())
    and not (private.current_rules(p_league)).repeated_names;
$$;

-- Con le squadre già iniziate, una regola nuova non può renderle irregolari.
create function private.check_teams_fit(p_league uuid, p_names_per_team integer, p_repeated_names boolean)
returns void
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from public.picks k join public.people p on p.id = k.person_id
    where k.league_id = p_league and not p.dead
    group by k.player_id having count(*) > p_names_per_team
  ) then
    raise exception 'teams_too_big';
  end if;
  if not p_repeated_names and exists (
    select 1 from public.picks where league_id = p_league group by person_id having count(*) > 1
  ) then
    raise exception 'names_repeated';
  end if;
end;
$$;

create or replace function private.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_starts_on date, p_ends_on date,
  p_bonuses jsonb
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  perform private.require_before_start(league.phase);
  perform private.check_teams_fit(p_league, p_names_per_team, p_repeated_names);
  update public.leagues set name = p_name where id = p_league;
  perform private.save_rules(p_league, p_names_per_team, p_fixed_points,
    p_captain_doubles, p_repeated_names, p_starts_on, p_ends_on, p_bonuses);
end;
$$;

-- Quanti nomi ha scelto ognuno lo sa solo chi amministra. Gli altri leggono «pronta» o «in corso».
drop function public.league_players(uuid);
drop function private.league_players(uuid);

create function private.league_players(p_league uuid)
returns table (
  player_id uuid, display_name text, is_admin boolean, ready boolean, names_chosen integer
)
language sql stable security definer
set search_path = ''
as $$
  select m.player_id, p.display_name, m.player_id = l.admin_id,
    team.names >= r.names_per_team and (team.captain or not r.captain_doubles),
    case when (select auth.uid()) in (l.admin_id, m.player_id) then team.names end
  from public.memberships m
  join public.leagues l on l.id = m.league_id
  join public.profiles p on p.id = m.player_id
  cross join lateral private.current_rules(l.id) r
  cross join lateral (
    select count(*)::integer as names, coalesce(bool_or(k.is_captain), false) as captain
    from public.picks k join public.people on people.id = k.person_id
    where k.league_id = m.league_id and k.player_id = m.player_id and not people.dead
  ) team
  where m.league_id = p_league and p_league in (select private.my_leagues())
  order by m.joined_at, m.player_id;
$$;

-- Porte d'ingresso.

create function public.save_person(p_secret text, p_person jsonb)
returns void language sql set search_path = ''
as $$ select private.save_person(p_secret, p_person); $$;

create function public.add_pick(p_league uuid, p_person text)
returns void language sql set search_path = ''
as $$ select private.add_pick(p_league, p_person); $$;

create function public.remove_pick(p_league uuid, p_person text)
returns void language sql set search_path = ''
as $$ select private.remove_pick(p_league, p_person); $$;

create function public.choose_captain(p_league uuid, p_person text)
returns void language sql set search_path = ''
as $$ select private.choose_captain(p_league, p_person); $$;

create function public.taken_people(p_league uuid, p_people text[])
returns setof text language sql stable set search_path = ''
as $$ select private.taken_people(p_league, p_people); $$;

create function public.league_players(p_league uuid)
returns table (
  player_id uuid, display_name text, is_admin boolean, ready boolean, names_chosen integer
)
language sql stable set search_path = ''
as $$ select * from private.league_players(p_league); $$;

grant execute on function
  private.save_person(text, jsonb), private.add_pick(uuid, text), private.remove_pick(uuid, text),
  private.choose_captain(uuid, text), private.taken_people(uuid, text[]),
  private.league_players(uuid),
  public.save_person(text, jsonb), public.add_pick(uuid, text), public.remove_pick(uuid, text),
  public.choose_captain(uuid, text), public.taken_people(uuid, text[]),
  public.league_players(uuid)
  to authenticated;
