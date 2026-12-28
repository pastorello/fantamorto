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

create function pg_temp.waiting() returns table (line text) language sql as $$
  select format('%s %s %s', email, kind, coalesce(person_name, '')) from public.claim_notifications(pg_temp.secret()) order by 1 $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select ok((select relrowsecurity from pg_class where oid = 'public.notifications'::regclass), 'RLS è attiva sugli avvisi');

-- Una lega avviata: Agnese ha don Abbondio capitano, Renzo lo ha senza fascia. Lucia ha il Griso.
select pg_temp.act_as(1);
insert into note select 'league', public.create_league('I Bravi', 4, null, true, true,
  pg_temp.today() + 7, pg_temp.today() + 100,
  '[{"name":"Compleanno","points":5},{"name":"In diretta","points":10},{"name":"In scena","points":20}]');
select public.open_enrollment(pg_temp.league());
insert into note select 'code', code from public.league_invites;
select pg_temp.act_as(2); select public.join_league((select value from note where key = 'code'));
select pg_temp.act_as(3); select public.join_league((select value from note where key = 'code'));
select pg_temp.save(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84)));
select pg_temp.save(pg_temp.person('Q900000004', 'Il Griso', pg_temp.years_ago(50)));
select public.add_pick(pg_temp.league(), 'Q900000004');
select pg_temp.act_as(2); select public.add_pick(pg_temp.league(), 'Q900000001');
select pg_temp.act_as(1); select public.add_pick(pg_temp.league(), 'Q900000001');
select public.choose_captain(pg_temp.league(), 'Q900000001');
select throws_ok($$select public.change_rules(pg_temp.league(), 50, true, pg_temp.today() + 100, '[]', 'Prova')$$,
  'not_running', 'prima dell''avvio le regole passano dall''altra strada');
select public.reveal_teams(pg_temp.league());
select pg_temp.approve_all();
select public.start_league(pg_temp.league());

-- Avvisi. Gli altri test possono averne lasciati: contano solo quelli di questa lega.
reset role; delete from public.notifications where league_id <> pg_temp.league();

select pg_temp.check_finds(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84), true, pg_temp.today()));
select pg_temp.check_finds(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84), true, pg_temp.today()));
select pg_temp.act_as(1);
select throws_ok('select * from public.notifications', '42501', null, 'gli avvisi non li legge nessuno');
select throws_ok($$select public.claim_notifications(pg_temp.secret())$$, '42501', null, 'nemmeno con il segreto, da un account');
select pg_temp.act_as_job();
select throws_ok($$select public.claim_notifications('sbagliato')$$, '42501', 'not_app', 'senza segreto niente email');
select throws_ok($$select public.settle_notifications('sbagliato', '{}', '{}')$$, '42501', 'not_app', 'né esiti');
select results_eq('select * from pg_temp.waiting()', $$values ('giocatore1@example.com proposed Don Abbondio')$$,
  'una proposta avvisa solo chi amministra, una volta sola');
select is_empty('select * from pg_temp.waiting()', 'un avviso preso in carico non riparte');

select pg_temp.act_as(1);
select public.confirm_death(pg_temp.event('Q900000001'), null, array[pg_temp.bonus('Compleanno')]);
reset role; update public.profiles set email_notifications = false where display_name = 'Lucia';
select pg_temp.act_as_job();
create temp table claimed as select * from public.claim_notifications(pg_temp.secret());
select results_eq('select email, kind, person_name, author_name, automatic from claimed',
  $$values ('giocatore2@example.com', 'confirmed', 'Don Abbondio', 'Agnese', false)$$,
  'una conferma avvisa gli altri, tranne chi ha spento gli avvisi');
select public.settle_notifications(pg_temp.secret(), '{}', array(select id from claimed));
select is_empty('select * from pg_temp.waiting()', 'un invio rifiutato aspetta prima di riprovare');
reset role; update public.notifications set next_try_at = now();
select pg_temp.act_as_job();
select results_eq('select * from pg_temp.waiting()', $$values ('giocatore2@example.com confirmed Don Abbondio')$$, 'poi riparte');
select public.settle_notifications(pg_temp.secret(), array(select id from claimed), '{}');
select public.settle_notifications(pg_temp.secret(), '{}', array(select id from claimed));
reset role; update public.notifications set next_try_at = now();
select pg_temp.act_as_job();
select is_empty('select * from pg_temp.waiting()', 'un avviso inviato non riparte più');
reset role; update public.notifications set claimed_at = null, attempts = 5, sent_at = null where log_id is not null;
select pg_temp.act_as_job();
create temp table last_try as select * from public.claim_notifications(pg_temp.secret());
select public.settle_notifications(pg_temp.secret(), '{}', array(select id from last_try));
reset role; update public.notifications set next_try_at = now();
select pg_temp.act_as_job();
select is_empty('select * from pg_temp.waiting()', 'dopo 5 tentativi si smette');
reset role; update public.notifications set claimed_at = null, attempts = 0, sent_at = null, created_at = now() - interval '3 days';
select pg_temp.act_as_job();
select is_empty('select * from pg_temp.waiting()', 'una notizia vecchia non parte');

-- Bonus in seguito.
select pg_temp.act_as(2);
select throws_ok($$select public.change_bonuses(pg_temp.event('Q900000001'), '{}')$$, '42501', 'not_admin', 'chi gioca non tocca i bonus');
select throws_ok($$select public.cancel_death(pg_temp.event('Q900000001'), 'Era vivo')$$, '42501', 'not_admin', 'né le conferme');
select throws_ok($$select public.change_rules(pg_temp.league(), 50, true, pg_temp.today() + 100, '[]', 'Mi conviene')$$, '42501', 'not_admin', 'né le regole');
select throws_ok($$select public.preview_rules(pg_temp.league(), 50, true, pg_temp.today() + 100, '[]')$$, '42501', 'not_admin', 'nemmeno in anteprima');
select pg_temp.act_as(1);
select throws_ok($$select public.change_bonuses(pg_temp.event('Q900000001'), array[pg_temp.bonus('Compleanno')])$$,
  'nothing_changed', 'gli stessi bonus non sono una modifica');
select public.change_bonuses(pg_temp.event('Q900000001'), array[pg_temp.bonus('In diretta'), pg_temp.bonus('In scena')]);
select results_eq('select * from pg_temp.standings()', $$values ('1 Agnese 62 (1)'), ('2 Renzo 46 (1)'), ('3 Lucia 0 (0)')$$, 'i punti seguono i bonus');
select pg_temp.act_as(3);
select is((select details from public.league_log where kind = 'bonuses'),
  '{"added":["In diretta","In scena"],"removed":["Compleanno"]}'::jsonb, 'tutti leggono cosa è cambiato');

-- Regole.
select pg_temp.act_as(1);
create function pg_temp.new_bonuses() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', pg_temp.bonus('Compleanno'), 'name', 'Compleanno', 'points', 5),
    jsonb_build_object('id', null, 'name', 'A Ferragosto', 'points', 7),
    jsonb_build_object('id', pg_temp.bonus('In scena'), 'name', 'Sul palco', 'points', 30)) $$;
insert into note select 'preview', jsonb_agg(p)::text from public.preview_rules(pg_temp.league(), 50, false, pg_temp.today() + 10, pg_temp.new_bonuses()) p;
select results_eq('select * from pg_temp.standings()', $$values ('1 Agnese 62 (1)'), ('2 Renzo 46 (1)'), ('3 Lucia 0 (0)')$$, 'l''anteprima non cambia nulla');
select throws_ok($$select public.change_rules(pg_temp.league(), 50, false, pg_temp.today() + 10, '[]', null)$$, 'reason_missing', 'serve un motivo');
select throws_ok($$select public.change_rules(pg_temp.league(), 50, false, pg_temp.today() - 1, '[]', 'Prova')$$, 'end_in_past', 'la fine non va nel passato');
select throws_ok($$select public.preview_rules(pg_temp.league(), 50, false, pg_temp.today() - 1, '[]')$$, 'end_in_past', 'nemmeno in anteprima');
select throws_ok($$select public.change_rules(pg_temp.league(), null, true, pg_temp.today() + 100,
  (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'points', points)) from public.league_bonuses), 'Prova')$$,
  'nothing_changed', 'senza differenze non si salva');
select public.change_rules(pg_temp.league(), 50, false, pg_temp.today() + 10, pg_temp.new_bonuses(), 'Avevamo deciso così');
select is((select jsonb_agg(p) from public.league_standings(pg_temp.league()) p), (select value::jsonb from note where key = 'preview'),
  'la classifica coincide con l''anteprima');
select results_eq('select * from pg_temp.standings()', $$values ('1 Agnese 80 (1)'), ('1 Renzo 80 (1)'), ('3 Lucia 0 (0)')$$, 'con i punti attesi');
select results_eq($$select name, points::int, position::int from public.league_bonuses order by position$$,
  $$values ('Compleanno', 5, 1), ('Sul palco', 30, 2), ('A Ferragosto', 7, 3)$$, 'i bonus tenuti restano, i nuovi vanno in coda');
select results_eq($$select names_per_team::int, repeated_names, reason from public.league_rules order by version desc limit 1$$,
  $$values (4, true, 'Avevamo deciso così')$$, 'numero di nomi e nomi ripetuti restano quelli');
select throws_ok($$select public.update_league(pg_temp.league(), 'I Bravi', 10, 50, true, false,
  pg_temp.today() + 7, pg_temp.today() + 100, '[]')$$, 'already_started', 'e non c''è un''altra strada per cambiarli');
select pg_temp.act_as(3);
select results_eq($$select reason, details #>> '{before,endsOn}', details #>> '{after,fixedPoints}', details #>> '{after,bonuses,1,name}'
  from public.league_log where kind = 'rules'$$,
  $$select 'Avevamo deciso così', (pg_temp.today() + 100)::text, '50', 'Sul palco'$$, 'tutti leggono regola vecchia, nuova e motivo');
reset role; delete from public.notifications where log_id not in (select id from public.league_log where kind = 'rules');
select pg_temp.act_as_job();
select results_eq('select * from pg_temp.waiting()', $$values ('giocatore2@example.com rules ')$$, 'e gli altri ricevono l''avviso');

-- Annullare una conferma.
select pg_temp.act_as(1);
select throws_ok($$select public.cancel_death(pg_temp.event('Q900000001'), null)$$, 'reason_missing', 'anche qui serve un motivo');
select public.cancel_death(pg_temp.event('Q900000001'), 'Era un omonimo');
select results_eq('select * from pg_temp.standings()', $$values ('1 Agnese 0 (0)'), ('1 Renzo 0 (0)'), ('1 Lucia 0 (0)')$$, 'i punti spariscono');
select throws_ok($$select public.cancel_death(pg_temp.event('Q900000001'), 'Ancora')$$, 'already_decided', 'non si annulla due volte');
select pg_temp.check_finds(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84), true, pg_temp.today()));
select is((select status::text from public.death_events), 'cancelled', 'il controllo giornaliero non la ripropone');
select pg_temp.act_as(2);
select is((select reason from public.league_log where kind = 'cancelled'), 'Era un omonimo', 'tutti leggono il motivo');
select pg_temp.act_as(1);
select lives_ok($$select public.report_death(pg_temp.league(), 'Q900000001', pg_temp.today(), 'https://example.com', '{}')$$,
  'chi ha sbagliato ad annullare può segnalare di nuovo');
select pg_temp.act_as(4);
select is((select count(*) from public.league_log), 0::bigint, 'un estraneo non legge la storia');

select * from finish();
rollback;
