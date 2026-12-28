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

select is(
  (select count(*) from pg_class where relrowsecurity and relnamespace = 'public'::regnamespace
    and relname in ('death_events', 'event_bonuses', 'league_log')), 3::bigint, 'RLS è attiva su ogni tabella nuova'
);

-- Prima dell'avvio.

select pg_temp.act_as(1);
insert into note select 'league', public.create_league('I Bravi', 4, null, true, true,
  pg_temp.today() + 7, pg_temp.today() + 100,
  '[{"name":"Compleanno","points":5},{"name":"In diretta","points":10}]');
select throws_ok($$select public.start_league(pg_temp.league())$$, 'not_reviewing', 'non si parte dalla preparazione');
select public.open_enrollment(pg_temp.league());
insert into note select 'code', code from public.league_invites;

select pg_temp.act_as(2); select public.join_league((select value from note where key = 'code'));
select pg_temp.act_as(3); select public.join_league((select value from note where key = 'code'));

select pg_temp.save(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84)));
select pg_temp.save(pg_temp.person('Q900000002', 'Perpetua', (pg_temp.years_ago(70) + 1)));
select pg_temp.save(pg_temp.person('Q900000003', 'Fra Cristoforo', pg_temp.years_ago(104)));
select pg_temp.save(pg_temp.person('Q900000004', 'Il Griso', pg_temp.years_ago(50)));
select pg_temp.save(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60)));
select pg_temp.save(pg_temp.person('Q900000006', 'Conte Attilio', pg_temp.years_ago(40)));

select pg_temp.act_as(1);
select public.add_pick(pg_temp.league(), 'Q900000001');
select public.add_pick(pg_temp.league(), 'Q900000003');
select public.add_pick(pg_temp.league(), 'Q900000006');
select public.choose_captain(pg_temp.league(), 'Q900000001');
select pg_temp.act_as(2);
select public.add_pick(pg_temp.league(), 'Q900000001');
select public.add_pick(pg_temp.league(), 'Q900000002');
select public.add_pick(pg_temp.league(), 'Q900000004');
select pg_temp.act_as(3);
select public.add_pick(pg_temp.league(), 'Q900000004');
select public.add_pick(pg_temp.league(), 'Q900000005');

select pg_temp.check_finds(pg_temp.person('Q900000006', 'Conte Attilio', pg_temp.years_ago(40), true, pg_temp.today() - 1));
select throws_ok($$select public.start_league(pg_temp.league())$$, '42501', 'not_admin', 'un giocatore non avvia la lega');
select pg_temp.act_as(4);
select throws_ok($$select public.start_league(pg_temp.league())$$, '42501', 'not_admin', 'un estraneo nemmeno');
select pg_temp.act_as(1);
select is((select count(*) from public.death_events), 0::bigint, 'prima dell''avvio nessun decesso si propone');
select public.reveal_teams(pg_temp.league());
select pg_temp.approve_all();
select public.start_league(pg_temp.league());
select results_eq($$select phase::text, started_on from public.leagues$$,
  $$select 'running', pg_temp.today()$$, 'la lega è in corso da oggi');
select is((select count(*) from public.picks), 7::bigint, 'le squadre si vedono tutte, senza chi è morto prima');
select is((select count(*) from public.league_invites), 0::bigint, 'il codice non vale più');
select throws_ok($$select public.start_league(pg_temp.league())$$, 'already_started', 'non si avvia due volte');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000005')$$, 'already_started', 'le squadre sono bloccate');
select throws_ok($$select public.remove_pick(pg_temp.league(), 'Q900000001')$$, 'already_started', 'anche in uscita');
select pg_temp.act_as(3);
select is((select count(*) from public.picks), 7::bigint, 'ogni giocatore vede le squadre di tutti');
select results_eq('select * from pg_temp.standings()',
  $$values ('1 Agnese 0 (0)'), ('1 Renzo 0 (0)'), ('1 Lucia 0 (0)')$$, 'si parte tutti pari');
select pg_temp.act_as(4);
select is((select count(*) from public.picks), 0::bigint, 'un estraneo non vede squadre');
select is((select count(*) from public.league_standings(pg_temp.league())), 0::bigint, 'né classifica');
select is((select count(*) from public.league_log), 0::bigint, 'né storia');

-- La lega è partita 30 giorni fa.
reset role;
update public.leagues set started_on = private.today() - 30 where id = pg_temp.league();
update public.people set checked_at = case when id like 'Q90000000%' then now() - interval '1 day' else now() end;

-- Il controllo giornaliero.

select pg_temp.act_as_job();
select throws_ok($$select public.people_to_check('sbagliato')$$, '42501', 'not_app', 'senza segreto niente elenco');
select throws_ok($$select public.record_checks('sbagliato', '[]')$$, '42501', 'not_app', 'né salvataggi');
select set_eq($$select public.people_to_check(pg_temp.secret())$$,
  $$select 'Q90000000' || n from generate_series(1, 5) n$$, 'si controllano i nomi in gioco, non chi è uscito');
select pg_temp.check_finds(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84), true, pg_temp.today()));
select pg_temp.check_finds(pg_temp.person('Q900000001', 'Don Abbondio', pg_temp.years_ago(84), true, pg_temp.today()));
select set_eq($$select public.people_to_check(pg_temp.secret())$$,
  $$select 'Q90000000' || n from generate_series(2, 5) n$$, 'chi è già stato controllato oggi si salta');
select pg_temp.check_finds('{"id":"Q900000002"}');
select throws_ok('select * from public.people', '42501', null, 'chi non ha un account non legge i personaggi');

select pg_temp.act_as(2);
select is((select count(*) from public.death_events), 0::bigint, 'una proposta non la vede chi gioca');
select throws_ok($$select public.confirm_death((select id from public.death_events), null, '{}')$$,
  '42501', 'not_admin', 'e non può confermarla');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000004', pg_temp.today(), 'https://example.com', '{}')$$,
  '42501', 'not_admin', 'né segnalare');
select throws_ok($$insert into public.league_log (league_id, automatic, kind) values (pg_temp.league(), true, 'started')$$,
  '42501', null, 'né scrivere nella storia');

select pg_temp.act_as(1);
select results_eq($$select person_id, status::text, died_on from public.death_events$$,
  $$values ('Q900000001', 'proposed', pg_temp.today())$$, 'due controlli, una sola proposta per chi amministra');
select results_eq('select * from pg_temp.standings()',
  $$values ('1 Agnese 0 (0)'), ('1 Renzo 0 (0)'), ('1 Lucia 0 (0)')$$, 'una proposta non vale punti');
select throws_ok($$select public.confirm_death(pg_temp.event('Q900000001'), null, array[gen_random_uuid()])$$,
  'unknown_bonus', 'un bonus di un''altra lega non vale');

-- Capitano, compleanno, bonus.

select public.confirm_death(pg_temp.event('Q900000001'), pg_temp.today() - 3, array[pg_temp.bonus('Compleanno')]);
select is((select died_on from public.death_events), pg_temp.today(), 'la data di Wikidata non si cambia');
select results_eq(
  $$select p.display_name, age, base, captain, bonus, points from public.league_points(pg_temp.league())
    join public.league_standings(pg_temp.league()) p using (player_id, points) order by 1$$,
  $$values ('Agnese', 84, 16, true, 5, 37), ('Renzo', 84, 16, false, 5, 21)$$,
  'il capitano raddoppia la base e non il bonus; il giorno del compleanno conta l''età nuova'
);
select throws_ok($$select public.confirm_death(pg_temp.event('Q900000001'), null, '{}')$$,
  'already_decided', 'non si conferma due volte');
select pg_temp.act_as(3);
select results_eq('select * from pg_temp.standings()',
  $$values ('1 Agnese 37 (1)'), ('2 Renzo 21 (1)'), ('3 Lucia 0 (0)')$$, 'la classifica cambia per tutti');
select is((select count(*) from public.event_bonuses), 1::bigint, 'il bonus assegnato lo vede tutta la lega');
select results_eq($$select kind, automatic, author_id from public.league_log where person_id = 'Q900000001'$$,
  $$values ('confirmed', false, '00000000-0000-0000-0000-000000000001'::uuid)$$, 'la conferma resta firmata');

-- Oltre 100 anni, giorno prima del compleanno, segnalazioni.

select pg_temp.act_as(1);
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000006', pg_temp.today(), 'https://example.com', '{}')$$,
  'unknown_person', 'si segnala solo chi è in gioco');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today(), null, '{}')$$,
  'source_missing', 'serve una fonte');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today(), 'javascript:alert(1)', '{}')$$,
  '23514', null, 'che sia un indirizzo web');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today() - 31, 'https://example.com', '{}')$$,
  'out_of_season', 'non prima dell''avvio');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today() + 1, 'https://example.com', '{}')$$,
  'out_of_season', 'non nel futuro');
select lives_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today() - 30, 'https://example.com/lutto', '{}')$$,
  'il giorno dell''avvio conta');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today(), 'https://example.com', '{}')$$,
  'already_confirmed', 'chi è già confermato non si segnala di nuovo');
select is((select base from public.league_points(pg_temp.league()) where person_id = 'Q900000003'), 1,
  'oltre 100 anni vale 1');
select public.report_death(pg_temp.league(), 'Q900000002', pg_temp.today(), 'https://example.com', '{}');
select results_eq($$select age, base from public.league_points(pg_temp.league()) where person_id = 'Q900000002'$$,
  $$values (69, 31)$$, 'il giorno prima del compleanno conta l''età vecchia');
select results_eq('select * from pg_temp.standings()',
  $$values ('1 Renzo 52 (2)'), ('2 Agnese 38 (2)'), ('3 Lucia 0 (0)')$$, 'i punti si sommano');

-- Rifiuto, data incompleta, data sparita.

select pg_temp.check_finds(pg_temp.person('Q900000004', 'Il Griso', pg_temp.years_ago(50), true, pg_temp.today() - 2));
select public.reject_death(pg_temp.event('Q900000004'));
select pg_temp.check_finds(pg_temp.person('Q900000004', 'Il Griso', pg_temp.years_ago(50), true, pg_temp.today() - 2));
select is((select status::text from public.death_events where person_id = 'Q900000004'), 'rejected',
  'una proposta respinta non torna');
select throws_ok($$select public.reject_death(pg_temp.event('Q900000004'))$$, 'already_decided', 'non si respinge due volte');
select public.report_death(pg_temp.league(), 'Q900000004', pg_temp.today(), 'https://example.com', '{}');
select is((select status::text from public.death_events where person_id = 'Q900000004'), 'confirmed',
  'ma si può segnalare a mano');

select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60), true, null));
select throws_ok($$select public.confirm_death(pg_temp.event('Q900000005'), null, '{}')$$, 'date_missing',
  'senza giorno serve la data');
reset role; update public.death_events set proposed_at = now() - interval '8 days' where person_id = 'Q900000005';
select pg_temp.act_as(1);
select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60), true, null));
select is((select status::text from public.death_events where person_id = 'Q900000005'), 'proposed',
  'dopo 7 giorni, se manca il giorno, decide chi amministra');
select pg_temp.check_finds('{"id":"Q900000005"}');
select is((select status::text from public.death_events where person_id = 'Q900000005'), 'proposed',
  'una voce che non risponde non cambia nulla');
select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60)));
select is((select status::text from public.death_events where person_id = 'Q900000005'), 'withdrawn',
  'se la data è sparita, la proposta si chiude');
select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60), true, pg_temp.today() - 40));
select is((select status::text from public.death_events where person_id = 'Q900000005'), 'withdrawn',
  'una data prima dell''avvio non riapre la proposta');
select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60), true, pg_temp.today() - 4));
select is((select status::text from public.death_events where person_id = 'Q900000005'), 'proposed', 'una data buona sì');
reset role; update public.death_events set proposed_at = now() - interval '6 days 23 hours' where person_id = 'Q900000005';
select pg_temp.act_as(1);
select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60), true, pg_temp.today() - 4));
select is((select status::text from public.death_events where person_id = 'Q900000005'), 'proposed', 'prima di 7 giorni si aspetta');
reset role; update public.death_events set proposed_at = now() - interval '7 days' where person_id = 'Q900000005';
select pg_temp.act_as(3);
select pg_temp.check_finds(pg_temp.person('Q900000005', 'Don Ferrante', pg_temp.years_ago(60), true, pg_temp.today() - 4));
select results_eq($$select status::text, decided_by from public.death_events where person_id = 'Q900000005'$$,
  $$values ('confirmed', null::uuid)$$, 'dopo 7 giorni senza risposta si conferma da sola');
select results_eq($$select automatic, author_id from public.league_log where person_id = 'Q900000005' and kind = 'confirmed'$$,
  $$values (true, null::uuid)$$, 'e la storia dice che è stata l''app');

-- Pareggi. La regola di chi vince si prova sui punti fissi, dove è facile pareggiare.
-- Renzo ha 3 decessi, Agnese 2, Lucia 2.

reset role;
select results_eq(
  $$select place, display_name, points from private.rank_players(pg_temp.league(), 50, false, private.today(), '{}', false)$$,
  $$values (1, 'Renzo', 150), (2, 'Agnese', 100), (2, 'Lucia', 100)$$, 'pari in tutto: stesso posto'
);
update public.league_bonuses set points = 50 where name = 'Compleanno';
delete from public.death_events where person_id in ('Q900000002', 'Q900000004');
select results_eq(
  $$select place, display_name, points, deaths from private.rank_players(pg_temp.league(), 50, true, private.today(), '{}', false)$$,
  $$values (1, 'Agnese', 150, 2), (2, 'Renzo', 50, 1), (2, 'Lucia', 50, 1)$$, 'con punti fissi il capitano raddoppia'
);
-- Agnese: 1 + 50 in due decessi. Lucia: 51 in uno solo.
select results_eq(
  $$select place, display_name, points, deaths from private.rank_players(pg_temp.league(), 1, false, private.today(),
    jsonb_build_object(pg_temp.bonus('Compleanno'), 49, pg_temp.bonus('In diretta'), 50), false)$$,
  $$values (1, 'Agnese', 51, 2), (2, 'Renzo', 50, 1), (3, 'Lucia', 1, 1)$$, 'i bonus arrivano da fuori, per l''anteprima'
);
insert into public.event_bonuses select id, pg_temp.bonus('In diretta') from public.death_events where person_id = 'Q900000005';
select results_eq(
  $$select place, display_name, points, deaths from private.rank_players(pg_temp.league(), 1, false, private.today(),
    jsonb_build_object(pg_temp.bonus('Compleanno'), 49, pg_temp.bonus('In diretta'), 50), false)$$,
  $$values (1, 'Agnese', 51, 2), (2, 'Lucia', 51, 1), (3, 'Renzo', 50, 1)$$, 'a pari punti vince chi ha più decessi'
);
insert into public.death_events (league_id, person_id, status, died_on)
  values (pg_temp.league(), 'Q900000004', 'confirmed', private.today());
-- Renzo: 50 e 1. Lucia: 1 e 50, poi 2 e 49 cambiando i bonus.
select results_eq(
  $$select place, display_name, points, deaths from private.rank_players(pg_temp.league(), null, false, private.today() - 1, '{}', false)$$,
  $$values (1, 'Lucia', 41, 1), (2, 'Agnese', 1, 1), (3, 'Renzo', 0, 0)$$, 'dopo la fine non si contano'
);
-- Renzo: 50+50 in due. Agnese: 51 e 49 in due.
delete from public.event_bonuses;
insert into public.event_bonuses select id, pg_temp.bonus('Compleanno') from public.death_events where person_id = 'Q900000001';
update public.picks set is_captain = false;
delete from public.picks where person_id = 'Q900000001' and player_id = '00000000-0000-0000-0000-000000000002';
insert into public.picks (league_id, player_id, person_id)
  values (pg_temp.league(), '00000000-0000-0000-0000-000000000002', 'Q900000005');
select results_eq(
  $$select place, display_name, points, deaths from private.rank_players(pg_temp.league(), 50, false, private.today(), '{}', false)$$,
  $$values (1, 'Agnese', 100, 2), (1, 'Renzo', 100, 2), (1, 'Lucia', 100, 2)$$, 'stessi punti, decessi e massimo: pari'
);
insert into public.event_bonuses select id, pg_temp.bonus('In diretta') from public.death_events
  where person_id in ('Q900000004', 'Q900000005');
select results_eq(
  $$select place, display_name, points, deaths from private.rank_players(pg_temp.league(), 50, false, private.today(),
    jsonb_build_object(pg_temp.bonus('Compleanno'), 20, pg_temp.bonus('In diretta'), 10), false)$$,
  $$values (1, 'Agnese', 120, 2), (2, 'Renzo', 120, 2), (2, 'Lucia', 120, 2)$$,
  'pari anche nei decessi: vince il punteggio singolo più alto'
);

-- Finestra di 7 giorni dopo la fine.
update public.league_rules set starts_on = private.today() - 30, ends_on = private.today() - 7
  where league_id = pg_temp.league();
delete from public.death_events where league_id = pg_temp.league();
select pg_temp.act_as(1);
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today() - 6, 'https://example.com', '{}')$$,
  'out_of_season', 'chi muore dopo la fine non conta');
select lives_ok($$select public.report_death(pg_temp.league(), 'Q900000003', pg_temp.today() - 7, 'https://example.com', '{}')$$,
  'l''ultimo giorno conta, e si conferma fino a 7 giorni dopo');
reset role; update public.league_rules set ends_on = private.today() - 8 where league_id = pg_temp.league();
select pg_temp.act_as(1);
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000001', pg_temp.today() - 9, 'https://example.com', '{}')$$,
  'not_running', 'poi è tardi');

-- Nati il 29 febbraio.
reset role;
update public.leagues set started_on = '2024-01-01' where id = pg_temp.league();
update public.league_rules set starts_on = '2024-01-01', ends_on = private.today() where league_id = pg_temp.league();
update public.people set born_on = '1944-02-29' where id = 'Q900000001';
delete from public.death_events where league_id = pg_temp.league();
insert into public.death_events (league_id, person_id, status, died_on) values (pg_temp.league(), 'Q900000001', 'confirmed', '2025-02-28');
select is((select distinct age from private.score(pg_temp.league(), null, true, private.today(), '{}', false)), 80, 'il 28 febbraio non ha ancora compiuto gli anni');
update public.death_events set died_on = '2025-03-01' where league_id = pg_temp.league();
select is((select distinct age from private.score(pg_temp.league(), null, true, private.today(), '{}', false)), 81, 'il 1° marzo sì');

select * from finish();
rollback;
