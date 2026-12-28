begin;
select no_plan();

-- Agnese (1) amministra, Renzo (2) e Lucia (3) giocano, Rodrigo (4) è un estraneo.
insert into auth.users (instance_id, id, aud, role, email)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-0000-0000-00000000000' || n)::uuid,
  'authenticated', 'authenticated', 'giocatore' || n || '@example.com'
from generate_series(1, 4) as n;
insert into public.profiles (id, display_name) values
  ('00000000-0000-0000-0000-000000000001', 'Agnese'), ('00000000-0000-0000-0000-000000000002', 'Renzo'),
  ('00000000-0000-0000-0000-000000000003', 'Lucia'), ('00000000-0000-0000-0000-000000000004', 'Rodrigo');

create function pg_temp.act_as(n int) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
end;
$$;
create function pg_temp.act_as_job() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end;
$$;
create temp table note (key text primary key, value text);
grant all on note to authenticated, anon;
create function pg_temp.league() returns uuid language sql as $$ select value::uuid from note where key = 'league' $$;
create function pg_temp.secret() returns text language sql as $$ select 'segreto-finto-solo-per-le-prove-in-locale' $$;
-- Il giorno di oggi in Italia, che i test non possono chiedere a private.
insert into note select 'today', private.today()::text;
create function pg_temp.today() returns date language sql as $$ select value::date from note where key = 'today' $$;

create function pg_temp.person(id text, name text, born date, dead boolean default false, died date default null)
returns jsonb language sql as $$
  select jsonb_build_object('id', id, 'name', name, 'occupation', null, 'bornOn', born, 'dead', dead, 'diedOn', died);
$$;
create function pg_temp.save(p jsonb) returns void language sql as $$ select public.save_person(pg_temp.secret(), p) $$;
-- Il controllo giornaliero trova questa persona così.
create function pg_temp.check_finds(p jsonb) returns void language plpgsql as $$
declare
  role text := current_setting('role');
  claims text := current_setting('request.jwt.claims', true);
begin
  perform pg_temp.act_as_job();
  perform public.record_checks(pg_temp.secret(), jsonb_build_array(p));
  perform set_config('role', role, true);
  perform set_config('request.jwt.claims', claims, true);
end;
$$;
create function pg_temp.event(person text) returns uuid language sql as $$
  select id from public.death_events where league_id = pg_temp.league() and person_id = person $$;
create function pg_temp.bonus(bonus text) returns uuid language sql as $$
  select id from public.league_bonuses where league_id = pg_temp.league() and name = bonus $$;
create function pg_temp.years_ago(n int) returns date language sql as $$
  select (pg_temp.today() - make_interval(years => n))::date $$;
create function pg_temp.standings() returns table (line text) language sql as $$
  select format('%s %s %s (%s)', place, display_name, points, deaths) from public.league_standings(pg_temp.league()) $$;
-- Tutti dicono sì a tutti i nomi: l'approvazione si prova in `team_review.test.sql`.
create function pg_temp.approve_all() returns void language sql security definer as $$
  insert into public.pick_votes select k.league_id, k.player_id, k.person_id, m.player_id, true
  from public.picks k join public.memberships m on m.league_id = k.league_id and m.player_id <> k.player_id
  where k.league_id = (select value::uuid from note where key = 'league') $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

create function pg_temp.start_league(repeated boolean default true) returns void language plpgsql as $$ begin
  perform pg_temp.act_as(1);
  insert into note select 'league', public.create_league('I Bravi', 4, 50, true, repeated,
    pg_temp.today() + 7, pg_temp.today() + 100, '[{"name":"Compleanno","points":5}]');
  perform public.open_enrollment(pg_temp.league());
  insert into note select 'code', code from public.league_invites;
end; $$;
-- Sposta la lega nel passato: è finita da `days` giorni.
create function pg_temp.ended(days int) returns void language sql as $$
  update public.leagues set started_on = pg_temp.today() - 200 where id = pg_temp.league();
  update public.league_rules set starts_on = pg_temp.today() - 200, ends_on = pg_temp.today() - days
    where league_id = pg_temp.league() $$;
create function pg_temp.members() returns table (line text) language sql as $$
  select coalesce(display_name, '-') from public.league_players(pg_temp.league()) $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select pg_temp.start_league();
select pg_temp.act_as(2); select public.join_league((select value from note where key = 'code'));
select pg_temp.act_as(3); select public.join_league((select value from note where key = 'code'));
select pg_temp.save(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84)));
select pg_temp.save(pg_temp.person('Q900000004', 'Il Griso', pg_temp.years_ago(50)));

-- Uscire prima dell'avvio.
select public.add_pick(pg_temp.league(), 'Q900000004');
select pg_temp.act_as(4);
select throws_ok($$select public.leave_league(pg_temp.league())$$, '42501', 'not_member', 'un estraneo non esce da ciò che non è suo');
select pg_temp.act_as(1);
select throws_ok($$select public.leave_league(pg_temp.league())$$, 'still_admin', 'chi amministra prima passa il ruolo');
select throws_ok($$select public.delete_account()$$, 'still_admin', 'anche per cancellare l''account');
select pg_temp.act_as(3); select public.leave_league(pg_temp.league());
select is_empty('select * from public.leagues', 'chi esce non vede più la lega');
select pg_temp.act_as(1);
select results_eq('select * from pg_temp.members()', $$values ('Agnese'), ('Renzo')$$, 'prima dell''avvio non resta traccia');
select pg_temp.act_as(3); select public.join_league((select value from note where key = 'code'));
select is((select count(*) from public.picks), 0::bigint, 'la squadra di prima è sparita');

-- Avvio, un decesso a testa per Renzo e Lucia, poi Renzo cancella l'account.
select public.add_pick(pg_temp.league(), 'Q900000004');
select pg_temp.act_as(2); select public.add_pick(pg_temp.league(), 'Q900000001');
select public.choose_captain(pg_temp.league(), 'Q900000001');
select pg_temp.act_as(1); select public.reveal_teams(pg_temp.league());
select pg_temp.approve_all();
select public.start_league(pg_temp.league());
select throws_ok($$select public.repeat_league(pg_temp.league(), pg_temp.today() + 7, pg_temp.today() + 100)$$,
  'not_finished', 'una lega in corso non si ripete');
select public.report_death(pg_temp.league(), 'Q900000001', pg_temp.today(), 'https://example.com', '{}');
select public.transfer_admin(pg_temp.league(), '00000000-0000-0000-0000-000000000002');
select pg_temp.act_as(2);
select public.report_death(pg_temp.league(), 'Q900000004', pg_temp.today(), 'https://example.com', '{}');
select throws_ok($$select public.delete_account()$$, 'still_admin', 'il ruolo ricevuto va ripassato');
select public.transfer_admin(pg_temp.league(), '00000000-0000-0000-0000-000000000001');
select public.delete_account();
select is_empty('select * from public.profiles', 'l''accesso ancora aperto non legge più il profilo');
update public.profiles set display_name = 'Di nuovo Renzo';
select is_empty('select * from public.leagues', 'né le leghe');
reset role;
select is_empty($$select * from auth.users where id = '00000000-0000-0000-0000-000000000002'$$, 'l''email è cancellata');
select results_eq($$select display_name, email_notifications from public.profiles where id = '00000000-0000-0000-0000-000000000002'$$,
  $$values ('Account cancellato', false)$$, 'il nome anche');
select is_empty($$select * from public.notifications where player_id = '00000000-0000-0000-0000-000000000002'$$, 'gli avvisi anche');
select pg_temp.act_as(3);
select results_eq('select * from pg_temp.standings()', $$values ('1  100 (1)'), ('2 Lucia 50 (1)'), ('3 Agnese 0 (0)')$$,
  'la classifica resta, senza il nome');
select results_eq('select * from pg_temp.members()', $$values ('Agnese'), ('-'), ('Lucia')$$, 'e anche i giocatori');
select pg_temp.act_as(1);
select throws_ok($$select public.transfer_admin(pg_temp.league(), '00000000-0000-0000-0000-000000000002')$$,
  'not_member', 'il ruolo non passa a chi è uscito');
select pg_temp.act_as_job();
create temp table notices as select * from public.claim_notifications(pg_temp.secret()) where league_id = pg_temp.league();
select is_empty($$select * from notices where author_name = 'Account cancellato' or email like 'giocatore2%'$$,
  'chi è uscito non riceve e non firma');
select isnt_empty('select * from notices', 'gli altri ricevono ancora');

-- La fine.
reset role;
select pg_temp.ended(7); select private.finish_leagues();
select is((select phase::text from public.leagues where id = pg_temp.league()), 'running', 'al settimo giorno si può ancora confermare');
insert into public.people (id, name, born_on, dead) values ('Q900000005', 'Il Nibbio', '1950-01-01', true) on conflict do nothing;
insert into public.death_events (league_id, person_id) values (pg_temp.league(), 'Q900000005');
select pg_temp.ended(8); select private.finish_leagues(); select private.finish_leagues();
select is((select phase::text from public.leagues where id = pg_temp.league()), 'finished', 'all''ottavo la lega è conclusa');
select is((select status::text from public.death_events where person_id = 'Q900000005' and league_id = pg_temp.league()),
  'withdrawn', 'le proposte senza risposta si chiudono');
select pg_temp.act_as(3);
select results_eq($$select kind, automatic from public.league_log order by id desc limit 1$$, $$values ('finished', true)$$, 'e resta scritto, una volta');
select throws_ok('select private.finish_leagues()', '42501', null, 'la chiusura non la chiama nessuno');
select throws_ok($$select public.repeat_league(pg_temp.league(), pg_temp.today() + 7, pg_temp.today() + 100)$$,
  '42501', 'not_admin', 'ripete la lega solo chi amministra');

-- La nuova lega.
select pg_temp.act_as(1);
insert into note select 'new', public.repeat_league(pg_temp.league(), pg_temp.today() + 7, pg_temp.today() + 100);
select is(public.repeat_league(pg_temp.league(), pg_temp.today() + 7, pg_temp.today() + 100)::text,
  (select value from note where key = 'new'), 'un secondo tocco porta alla stessa lega');
select results_eq($$select l.name, l.phase::text, r.names_per_team::int, r.fixed_points::int, b.name
  from public.leagues l join public.league_rules r on r.league_id = l.id join public.league_bonuses b on b.league_id = l.id
  where l.id::text = (select value from note where key = 'new')$$,
  $$values ('I Bravi', 'preparation', 4, 50, 'Compleanno')$$, 'ha le stesse regole');
select pg_temp.act_as(3);
select is_empty('select * from public.repeated_leagues()', 'prima delle iscrizioni gli altri non la vedono');
select pg_temp.act_as(1); select public.open_enrollment((select value::uuid from note where key = 'new'));
select is_empty('select * from public.repeated_leagues()', 'chi è già dentro non riceve l''invito');
select pg_temp.act_as(4);
select is_empty('select * from public.repeated_leagues()', 'un estraneo nemmeno');
select pg_temp.act_as(3);
select results_eq('select league_name, admin_name from public.repeated_leagues()', $$values ('I Bravi', 'Agnese')$$, 'chi c''era trova l''invito');
select is(public.join_league((select code from public.repeated_leagues()))::text, (select value from note where key = 'new'), 'e con quello entra');

-- Chi resta solo porta via la lega.
select public.leave_league(pg_temp.league());
select pg_temp.act_as(1);
select public.leave_league(pg_temp.league());
reset role;
select is_empty($$select * from public.leagues where id = pg_temp.league()$$, 'una lega senza più nessuno sparisce');
select isnt_empty($$select * from public.leagues where id::text = (select value from note where key = 'new')$$, 'quella ripetuta resta');

select * from finish();
rollback;
