-- Le policy e le funzioni qui sotto usano lo schema private: resta fuori dall'API,
-- e ogni funzione si può chiamare solo se il permesso è concesso in fondo a questo file.
grant usage on schema private to anon, authenticated;

create type public.league_phase as enum ('preparation', 'enrollment', 'running', 'finished');

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null
    constraint league_name_length check (char_length(name) between 2 and 40)
    constraint league_name_clean check (name = btrim(name) and name !~ '[[:cntrl:]]'),
  phase public.league_phase not null default 'preparation',
  admin_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  league_id uuid not null references public.leagues (id) on delete cascade,
  player_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, player_id)
);
create index memberships_player on public.memberships (player_id);

-- L'amministratore è sempre uno dei giocatori: per andarsene deve prima passare il ruolo.
alter table public.leagues
  add constraint admin_is_member foreign key (id, admin_id)
  references public.memberships (league_id, player_id)
  deferrable initially deferred;
create index leagues_admin on public.leagues (id, admin_id);

-- Vale la versione più alta. Le precedenti restano come storia.
create table public.league_rules (
  league_id uuid not null references public.leagues (id) on delete cascade,
  version integer not null check (version > 0),
  names_per_team smallint not null check (names_per_team between 3 and 20),
  -- Vuoto: 100 meno l'età. Altrimenti i punti di ogni decesso.
  fixed_points smallint check (fixed_points between 1 and 1000),
  captain_doubles boolean not null,
  repeated_names boolean not null,
  ends_on date not null,
  author_id uuid references public.profiles (id) on delete set null,
  reason text check (char_length(reason) between 2 and 200),
  created_at timestamptz not null default now(),
  primary key (league_id, version)
);
create index league_rules_author on public.league_rules (author_id);

create table public.league_bonuses (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  position smallint not null check (position between 1 and 10),
  name text not null
    constraint bonus_name_length check (char_length(name) between 2 and 40)
    constraint bonus_name_clean check (name = btrim(name) and name !~ '[[:cntrl:]]'),
  points smallint not null check (points between 1 and 1000),
  unique (league_id, position)
);

-- La riga esiste solo finché il codice è attivo. Disattivarlo lo cancella: non torna più valido.
create table public.league_invites (
  league_id uuid primary key references public.leagues (id) on delete cascade,
  code text not null unique check (code ~ '^[2-9A-HJ-NP-Z]{8}$'),
  created_at timestamptz not null default now()
);

create trigger touch_updated_at
  before update on public.leagues
  for each row execute function private.touch_updated_at();

-- Permessi: si legge ciò che riguarda le proprie leghe, si scrive solo con le funzioni.

alter table public.leagues enable row level security;
alter table public.memberships enable row level security;
alter table public.league_rules enable row level security;
alter table public.league_bonuses enable row level security;
alter table public.league_invites enable row level security;

revoke all on public.leagues, public.memberships, public.league_rules,
  public.league_bonuses, public.league_invites from anon, authenticated;
grant select on public.leagues, public.memberships, public.league_rules,
  public.league_bonuses, public.league_invites to authenticated;

-- Con i permessi di chi l'ha scritta, altrimenti la policy di memberships richiamerebbe sé stessa.
create function private.my_leagues()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select league_id from public.memberships where player_id = (select auth.uid());
$$;

create policy "Chi gioca legge la lega"
  on public.leagues for select to authenticated
  using (id in (select private.my_leagues()));

create policy "Chi gioca vede chi altro gioca"
  on public.memberships for select to authenticated
  using (league_id in (select private.my_leagues()));

create policy "Chi gioca legge le regole"
  on public.league_rules for select to authenticated
  using (league_id in (select private.my_leagues()));

create policy "Chi gioca legge i bonus"
  on public.league_bonuses for select to authenticated
  using (league_id in (select private.my_leagues()));

create policy "Solo chi amministra legge il codice"
  on public.league_invites for select to authenticated
  using (league_id in (select id from public.leagues where admin_id = (select auth.uid())));

-- Funzioni interne.

-- Blocca la lega fino a fine transazione. Chi non la amministra riceve lo stesso errore
-- che la lega esista o no.
create function private.own_league(p_league uuid)
returns public.leagues
language plpgsql
set search_path = ''
as $$
declare
  league public.leagues;
begin
  select * into league from public.leagues
    where id = p_league and admin_id = (select auth.uid())
    for update;
  if not found then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return league;
end;
$$;

create function private.require_before_start(p_phase public.league_phase)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_phase not in ('preparation', 'enrollment') then
    raise exception 'already_started';
  end if;
end;
$$;

create function private.save_rules(
  p_league uuid, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_ends_on date, p_bonuses jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_ends_on <= (now() at time zone 'Europe/Rome')::date then
    raise exception 'end_in_past';
  end if;

  insert into public.league_rules
    (league_id, version, names_per_team, fixed_points, captain_doubles, repeated_names, ends_on, author_id)
  select p_league, coalesce(max(version), 0) + 1, p_names_per_team, p_fixed_points,
    p_captain_doubles, p_repeated_names, p_ends_on, (select auth.uid())
  from public.league_rules where league_id = p_league;

  delete from public.league_bonuses where league_id = p_league;
  insert into public.league_bonuses (league_id, position, name, points)
  select p_league, position, bonus ->> 'name', (bonus ->> 'points')::smallint
  from jsonb_array_elements(p_bonuses) with ordinality as b (bonus, position);
end;
$$;

-- 8 caratteri su 32, senza quelli che si confondono a voce o a mano: 0, 1, I, O.
create function private.new_invite(p_league uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.league_invites (league_id, code)
  select p_league, string_agg(
    substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', get_byte(bytes, i) % 32 + 1, 1), ''
  )
  from extensions.gen_random_bytes(8) as bytes, generate_series(0, 7) as i;
$$;

-- Azioni. Ognuna controlla da sé chi la chiama e in quale fase è la lega.

create function private.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_ends_on date, p_bonuses jsonb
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
  perform private.save_rules(new_id, p_names_per_team, p_fixed_points,
    p_captain_doubles, p_repeated_names, p_ends_on, p_bonuses);
  return new_id;
end;
$$;

create function private.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_ends_on date, p_bonuses jsonb
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  perform private.require_before_start(league.phase);
  update public.leagues set name = p_name where id = p_league;
  perform private.save_rules(p_league, p_names_per_team, p_fixed_points,
    p_captain_doubles, p_repeated_names, p_ends_on, p_bonuses);
end;
$$;

create function private.open_enrollment(p_league uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  -- Un secondo tocco sul bottone non è un errore.
  if league.phase = 'enrollment' then return; end if;
  if league.phase <> 'preparation' then raise exception 'already_started'; end if;
  update public.leagues set phase = 'enrollment' where id = p_league;
  perform private.new_invite(p_league);
end;
$$;

create function private.disable_invite(p_league uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.own_league(p_league);
  delete from public.league_invites where league_id = p_league;
end;
$$;

create function private.renew_invite(p_league uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  if league.phase <> 'enrollment' then raise exception 'not_enrolling'; end if;
  delete from public.league_invites where league_id = p_league;
  perform private.new_invite(p_league);
end;
$$;

create function private.remove_player(p_league uuid, p_player uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  league public.leagues := private.own_league(p_league);
begin
  perform private.require_before_start(league.phase);
  if p_player = league.admin_id then raise exception 'is_admin'; end if;
  delete from public.memberships where league_id = p_league and player_id = p_player;
end;
$$;

create function private.transfer_admin(p_league uuid, p_player uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.own_league(p_league);
  perform 1 from public.memberships
    where league_id = p_league and player_id = p_player for update;
  if not found then raise exception 'not_member'; end if;
  update public.leagues set admin_id = p_player where id = p_league;
end;
$$;

-- Senza accesso: solo nome della lega, chi invita e regole. Niente righe se il codice non vale.
create function private.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, ends_on date, bonuses jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select l.name, p.display_name, r.names_per_team, r.fixed_points,
    r.captain_doubles, r.repeated_names, r.ends_on,
    coalesce((
      select jsonb_agg(jsonb_build_object('name', b.name, 'points', b.points) order by b.position)
      from public.league_bonuses b where b.league_id = l.id
    ), '[]'::jsonb)
  from public.league_invites i
  join public.leagues l on l.id = i.league_id and l.phase = 'enrollment'
  join public.profiles p on p.id = l.admin_id
  join lateral (
    select * from public.league_rules where league_id = l.id order by version desc limit 1
  ) r on true
  where i.code = p_code;
$$;

-- Restituisce la lega, o null se il codice non vale. Chi è già dentro resta dentro.
create function private.join_league(p_code text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  found_id uuid;
begin
  -- Il blocco fa aspettare chi, nello stesso momento, disattiva il codice o avvia la lega.
  select l.id into found_id
    from public.leagues l join public.league_invites i on i.league_id = l.id
    where i.code = p_code and l.phase = 'enrollment'
    for share;
  if found_id is not null then
    insert into public.memberships (league_id, player_id)
      values (found_id, (select auth.uid())) on conflict do nothing;
  end if;
  return found_id;
end;
$$;

-- `ready` diventerà vero nella tappa 3, quando si comporranno le squadre.
create function private.league_players(p_league uuid)
returns table (player_id uuid, display_name text, is_admin boolean, ready boolean)
language sql stable security definer
set search_path = ''
as $$
  select m.player_id, p.display_name, m.player_id = l.admin_id, false
  from public.memberships m
  join public.leagues l on l.id = m.league_id
  join public.profiles p on p.id = m.player_id
  where m.league_id = p_league and p_league in (select private.my_leagues())
  order by m.joined_at, m.player_id;
$$;

-- Le porte d'ingresso visibili dall'API: passano la richiesta e nient'altro.

create function public.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_ends_on date, p_bonuses jsonb
) returns uuid language sql set search_path = ''
as $$ select private.create_league(p_name, p_names_per_team, p_fixed_points,
  p_captain_doubles, p_repeated_names, p_ends_on, p_bonuses); $$;

create function public.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_ends_on date, p_bonuses jsonb
) returns void language sql set search_path = ''
as $$ select private.update_league(p_league, p_name, p_names_per_team, p_fixed_points,
  p_captain_doubles, p_repeated_names, p_ends_on, p_bonuses); $$;

create function public.open_enrollment(p_league uuid)
returns void language sql set search_path = ''
as $$ select private.open_enrollment(p_league); $$;

create function public.disable_invite(p_league uuid)
returns void language sql set search_path = ''
as $$ select private.disable_invite(p_league); $$;

create function public.renew_invite(p_league uuid)
returns void language sql set search_path = ''
as $$ select private.renew_invite(p_league); $$;

create function public.remove_player(p_league uuid, p_player uuid)
returns void language sql set search_path = ''
as $$ select private.remove_player(p_league, p_player); $$;

create function public.transfer_admin(p_league uuid, p_player uuid)
returns void language sql set search_path = ''
as $$ select private.transfer_admin(p_league, p_player); $$;

create function public.join_league(p_code text)
returns uuid language sql set search_path = ''
as $$ select private.join_league(p_code); $$;

create function public.league_players(p_league uuid)
returns table (player_id uuid, display_name text, is_admin boolean, ready boolean)
language sql stable set search_path = ''
as $$ select * from private.league_players(p_league); $$;

create function public.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, ends_on date, bonuses jsonb
) language sql stable set search_path = ''
as $$ select * from private.invite_preview(p_code); $$;

grant execute on function
  private.my_leagues(),
  private.create_league(text, integer, integer, boolean, boolean, date, jsonb),
  private.update_league(uuid, text, integer, integer, boolean, boolean, date, jsonb),
  private.open_enrollment(uuid), private.disable_invite(uuid), private.renew_invite(uuid),
  private.remove_player(uuid, uuid), private.transfer_admin(uuid, uuid),
  private.join_league(text), private.league_players(uuid), private.invite_preview(text),
  public.create_league(text, integer, integer, boolean, boolean, date, jsonb),
  public.update_league(uuid, text, integer, integer, boolean, boolean, date, jsonb),
  public.open_enrollment(uuid), public.disable_invite(uuid), public.renew_invite(uuid),
  public.remove_player(uuid, uuid), public.transfer_admin(uuid, uuid),
  public.join_league(text), public.league_players(uuid), public.invite_preview(text)
  to authenticated;

-- L'unica cosa che può fare chi non è entrato: leggere un invito di cui ha il codice.
grant execute on function private.invite_preview(text), public.invite_preview(text) to anon;
