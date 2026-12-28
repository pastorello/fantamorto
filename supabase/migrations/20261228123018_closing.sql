alter table public.league_log drop constraint league_log_kind_check;
alter table public.league_log add constraint league_log_kind_check check (
  kind in ('started', 'confirmed', 'rejected', 'cancelled', 'withdrawn', 'bonuses', 'rules', 'finished')
);

-- Una lega si ripete una volta sola: da lì in poi si ripete quella nuova.
alter table public.leagues
  add column previous_id uuid unique references public.leagues (id) on delete set null;

-- Chi esce da una lega avviata resta in classifica senza nome: togliere la riga cambierebbe i conti.
alter table public.memberships add column left_at timestamptz;

-- Il profilo sopravvive all'account, svuotato, perché le leghe giocate lo citano.
alter table public.profiles
  drop constraint profiles_id_fkey,
  add column deleted_at timestamptz;

alter policy "Ognuno legge il proprio profilo" on public.profiles
  using ((select auth.uid()) = id and deleted_at is null);
alter policy "Ognuno cambia il proprio profilo" on public.profiles
  using ((select auth.uid()) = id and deleted_at is null);

create or replace function private.my_leagues()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select league_id from public.memberships where player_id = (select auth.uid()) and left_at is null;
$$;

-- Le funzioni che mostrano i giocatori: chi è uscito c'è ancora, ma il suo nome è vuoto.

create or replace function private.league_players(p_league uuid)
returns table (
  player_id uuid, display_name text, is_admin boolean, ready boolean, names_chosen integer
)
language sql stable security definer
set search_path = ''
as $$
  select m.player_id, case when m.left_at is null then p.display_name end, m.player_id = l.admin_id,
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

create or replace function private.rank_players(
  p_league uuid, p_fixed_points integer, p_captain_doubles boolean, p_ends_on date, p_bonuses jsonb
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
    left join private.score(p_league, p_fixed_points, p_captain_doubles, p_ends_on, p_bonuses) s
      on s.player_id = m.player_id
    where m.league_id = p_league
    group by m.league_id, m.player_id, p.display_name
  )
  -- A parità di punti: più decessi, poi il punteggio singolo più alto. Se no, pari merito.
  select rank() over (order by t.points desc, t.deaths desc, t.best desc)::integer,
    t.player_id, t.display_name, t.points, t.deaths
  from totals t
  order by 1, t.joined_at, t.player_id;
$$;

create or replace function private.transfer_admin(p_league uuid, p_player uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.own_league(p_league);
  perform 1 from public.memberships
    where league_id = p_league and player_id = p_player and left_at is null for update;
  if not found then raise exception 'not_member'; end if;
  update public.leagues set admin_id = p_player where id = p_league;
end;
$$;

-- Gli avvisi non seguono chi è uscito.
create or replace function private.is_current(n public.notifications)
returns boolean
language sql stable set search_path = ''
as $$
  select n.created_at > now() - interval '2 days'
    and (select p.email_notifications from public.profiles p where p.id = n.player_id)
    and exists (select 1 from public.memberships m
      where m.league_id = n.league_id and m.player_id = n.player_id and m.left_at is null)
    and (n.event_id is null
      or exists (select 1 from public.death_events e where e.id = n.event_id and e.status = 'proposed'));
$$;

-- Come prima, ma chi è uscito non compare più come autore.
create or replace function private.claim_notifications(p_secret text)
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
    left join public.memberships author
      on author.league_id = g.league_id and author.player_id = g.author_id and author.left_at is null
    left join public.profiles a on a.id = author.player_id
    where u.email is not null;
end;
$$;

-- Chiusura: 7 giorni dopo la fine, quando le ultime conferme non sono più possibili.
create function private.finish_leagues()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  finished uuid;
begin
  for finished in
    update public.leagues l set phase = 'finished'
    where l.phase = 'running' and private.today() > (private.current_rules(l.id)).ends_on + 7
    returning l.id
  loop
    -- Le proposte rimaste senza risposta non contano più.
    update public.death_events set status = 'withdrawn', decided_at = now()
      where league_id = finished and status = 'proposed';
    perform private.write_log(finished, 'finished', p_automatic => true);
  end loop;
end;
$$;
select cron.schedule('chiusura', '3 * * * *', 'select private.finish_leagues()');

create function private.repeat_league(p_league uuid, p_starts_on date, p_ends_on date)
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
      select coalesce(jsonb_agg(jsonb_build_object('name', name, 'points', points) order by position), '[]')
      from public.league_bonuses where league_id = p_league
    ));
  update public.leagues set previous_id = p_league where id = new_id;
  return new_id;
end;
$$;

-- Le leghe ripetute che aspettano chi c'era già: con le iscrizioni aperte e il codice attivo.
create function private.repeated_leagues()
returns table (league_name text, admin_name text, code text)
language sql stable security definer set search_path = ''
as $$
  select l.name, p.display_name, i.code
  from public.leagues l
  join public.league_invites i on i.league_id = l.id
  join public.profiles p on p.id = l.admin_id
  where l.phase = 'enrollment'
    and l.previous_id in (select private.my_leagues())
    and l.id not in (select private.my_leagues())
  order by l.created_at desc;
$$;

-- Uscire.

-- Se chi chiama amministra ancora una di queste leghe e c'è qualcun altro, deve prima passare il ruolo.
-- Se è solo, la lega sparisce con lui: non la leggerebbe più nessuno.
create function private.let_go_of(p_leagues uuid[])
returns void
language plpgsql set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  perform 1 from public.leagues where id = any (p_leagues) and admin_id = me order by id for update;
  if exists (
    select 1 from public.leagues l join public.memberships m on m.league_id = l.id
    where l.id = any (p_leagues) and l.admin_id = me and m.player_id <> me and m.left_at is null
  ) then
    raise exception 'still_admin';
  end if;
  delete from public.leagues where id = any (p_leagues) and admin_id = me;
end;
$$;

-- Prima dell'avvio la squadra sparisce. Dopo resta, senza nome.
create function private.end_memberships(p_player uuid, p_leagues uuid[])
returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.memberships m using public.leagues l
    where m.player_id = p_player and l.id = m.league_id and l.id = any (p_leagues)
      and l.phase in ('preparation', 'enrollment');
  update public.memberships set left_at = now()
    where player_id = p_player and league_id = any (p_leagues) and left_at is null;
end;
$$;

create function private.leave_league(p_league uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_league not in (select private.my_leagues()) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  perform private.let_go_of(array[p_league]);
  -- Il blocco fa aspettare l'avvio della lega nello stesso momento.
  perform 1 from public.leagues where id = p_league for update;
  perform private.end_memberships((select auth.uid()), array[p_league]);
end;
$$;

create function private.delete_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform private.let_go_of(array(select private.my_leagues()));
  delete from auth.users where id = me;
end;
$$;

-- Vale anche se l'account si cancella dal pannello di Supabase.
create function private.forget_player()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.leagues where id in (
    select league_id from public.memberships where player_id = old.id
  ) order by id for update;
  perform private.end_memberships(old.id, array(select league_id from public.memberships where player_id = old.id));
  delete from public.notifications where player_id = old.id;
  update public.profiles
    set display_name = 'Account cancellato', email_notifications = false, deleted_at = now()
    where id = old.id;
  return null;
end;
$$;
create trigger forget_player
  after delete on auth.users
  for each row execute function private.forget_player();

-- Porte d'ingresso.

create function public.repeat_league(p_league uuid, p_starts_on date, p_ends_on date)
returns uuid language sql set search_path = ''
as $$ select private.repeat_league(p_league, p_starts_on, p_ends_on); $$;

create function public.repeated_leagues()
returns table (league_name text, admin_name text, code text)
language sql stable set search_path = ''
as $$ select * from private.repeated_leagues(); $$;

create function public.leave_league(p_league uuid)
returns void language sql set search_path = ''
as $$ select private.leave_league(p_league); $$;

create function public.delete_account()
returns void language sql set search_path = ''
as $$ select private.delete_account(); $$;

grant execute on function
  private.repeat_league(uuid, date, date), private.repeated_leagues(),
  private.leave_league(uuid), private.delete_account(),
  public.repeat_league(uuid, date, date), public.repeated_leagues(),
  public.leave_league(uuid), public.delete_account()
  to authenticated;
