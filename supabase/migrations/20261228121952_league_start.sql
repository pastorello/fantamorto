-- La data di inizio dice a tutta la lega entro quando comporre la squadra.
alter table public.league_rules add column starts_on date;

-- Alle leghe già create ne serve una: una settimana dopo la creazione, ma sempre prima della fine.
update public.league_rules
  set starts_on = least((created_at at time zone 'Europe/Rome')::date + 7, ends_on - 1);

alter table public.league_rules
  alter column starts_on set not null,
  add constraint league_rules_dates check (starts_on < ends_on);

-- Le funzioni ricevono o restituiscono una data in più, quindi si ricreano con i loro permessi.
drop function public.create_league(text, integer, integer, boolean, boolean, date, jsonb);
drop function public.update_league(uuid, text, integer, integer, boolean, boolean, date, jsonb);
drop function public.invite_preview(text);
drop function private.create_league(text, integer, integer, boolean, boolean, date, jsonb);
drop function private.update_league(uuid, text, integer, integer, boolean, boolean, date, jsonb);
drop function private.invite_preview(text);
drop function private.save_rules(uuid, integer, integer, boolean, boolean, date, jsonb);

create function private.save_rules(
  p_league uuid, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_starts_on < (now() at time zone 'Europe/Rome')::date then
    raise exception 'start_in_past';
  end if;

  insert into public.league_rules (league_id, version, names_per_team, fixed_points,
    captain_doubles, repeated_names, starts_on, ends_on, author_id)
  select p_league, coalesce(max(version), 0) + 1, p_names_per_team, p_fixed_points,
    p_captain_doubles, p_repeated_names, p_starts_on, p_ends_on, (select auth.uid())
  from public.league_rules where league_id = p_league;

  delete from public.league_bonuses where league_id = p_league;
  insert into public.league_bonuses (league_id, position, name, points)
  select p_league, position, bonus ->> 'name', (bonus ->> 'points')::smallint
  from jsonb_array_elements(p_bonuses) with ordinality as b (bonus, position);
end;
$$;

create function private.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb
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
    p_captain_doubles, p_repeated_names, p_starts_on, p_ends_on, p_bonuses);
  return new_id;
end;
$$;

create function private.update_league(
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
  update public.leagues set name = p_name where id = p_league;
  perform private.save_rules(p_league, p_names_per_team, p_fixed_points,
    p_captain_doubles, p_repeated_names, p_starts_on, p_ends_on, p_bonuses);
end;
$$;

-- Senza accesso: solo nome della lega, chi invita e regole. Niente righe se il codice non vale.
create function private.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, starts_on date, ends_on date, bonuses jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select l.name, p.display_name, r.names_per_team, r.fixed_points,
    r.captain_doubles, r.repeated_names, r.starts_on, r.ends_on,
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

create function public.create_league(
  p_name text, p_names_per_team integer, p_fixed_points integer, p_captain_doubles boolean,
  p_repeated_names boolean, p_starts_on date, p_ends_on date, p_bonuses jsonb
) returns uuid language sql set search_path = ''
as $$ select private.create_league(p_name, p_names_per_team, p_fixed_points,
  p_captain_doubles, p_repeated_names, p_starts_on, p_ends_on, p_bonuses); $$;

create function public.update_league(
  p_league uuid, p_name text, p_names_per_team integer, p_fixed_points integer,
  p_captain_doubles boolean, p_repeated_names boolean, p_starts_on date, p_ends_on date,
  p_bonuses jsonb
) returns void language sql set search_path = ''
as $$ select private.update_league(p_league, p_name, p_names_per_team, p_fixed_points,
  p_captain_doubles, p_repeated_names, p_starts_on, p_ends_on, p_bonuses); $$;

create function public.invite_preview(p_code text)
returns table (
  league_name text, admin_name text, names_per_team smallint, fixed_points smallint,
  captain_doubles boolean, repeated_names boolean, starts_on date, ends_on date, bonuses jsonb
) language sql stable set search_path = ''
as $$ select * from private.invite_preview(p_code); $$;

grant execute on function
  private.create_league(text, integer, integer, boolean, boolean, date, date, jsonb),
  private.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb),
  public.create_league(text, integer, integer, boolean, boolean, date, date, jsonb),
  public.update_league(uuid, text, integer, integer, boolean, boolean, date, date, jsonb)
  to authenticated;
grant execute on function private.invite_preview(text), public.invite_preview(text)
  to anon, authenticated;
