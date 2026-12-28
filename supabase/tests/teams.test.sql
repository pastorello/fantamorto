begin;
select plan(38);

-- Agnese (1) amministra, Renzo (2) gioca, don Rodrigo (3) è un estraneo.
insert into auth.users (instance_id, id, aud, role, email)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-0000-0000-00000000000' || n)::uuid,
  'authenticated', 'authenticated', 'giocatore' || n || '@example.com'
from generate_series(1, 3) as n;
insert into public.profiles (id, display_name) values
  ('00000000-0000-0000-0000-000000000001', 'Agnese'),
  ('00000000-0000-0000-0000-000000000002', 'Renzo'),
  ('00000000-0000-0000-0000-000000000003', 'Rodrigo');

create function pg_temp.act_as(n int) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
end;
$$;
create temp table note (key text primary key, value text);
grant all on note to authenticated, anon;
create function pg_temp.league() returns uuid language sql
as $$ select value::uuid from note where key = 'league' $$;
create function pg_temp.person(id text, name text, born date, dead boolean default false) returns void
language sql as $$
  select public.save_person('segreto-finto-solo-per-le-prove-in-locale', jsonb_build_object(
    'id', id, 'name', name, 'occupation', 'personaggio', 'bornOn', born, 'dead', dead,
    'diedOn', case when dead then current_date - 1 end));
$$;
create function pg_temp.names() returns bigint language sql as $$ select count(*) from public.picks $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select is(
  (select count(*) from pg_class where relrowsecurity and relnamespace = 'public'::regnamespace
    and relname in ('people', 'picks')), 2::bigint, 'RLS è attiva su ogni tabella nuova'
);
select is(private.age_on('2004-02-29', '2023-02-28'), 18, 'chi è nato il 29 febbraio non compie gli anni il 28');
select is(private.age_on('2004-02-29', '2023-03-01'), 19, 'li compie il 1° marzo');
select is(private.age_on('1950-05-10', '2026-05-10'), 76, 'il giorno del compleanno gli anni sono compiuti');

select pg_temp.act_as(1);
insert into note select 'league', public.create_league('I Bravi', 3, null, true, true,
  current_date + 7, current_date + 300, '[]');

select throws_ok(
  $$select public.save_person('sbagliato', '{"id":"Q900000001","name":"Finto","bornOn":"1990-01-01","dead":false}')$$,
  '42501', 'not_app', 'senza il segreto dell''app non si scrive un personaggio'
);
select throws_ok($$select public.save_person(null, '{}')$$, '42501', 'not_app', 'nemmeno con un segreto vuoto');
select throws_ok($$insert into public.people (id, name, born_on) values ('Q900000001', 'Finto', '1990-01-01')$$,
  '42501', null, 'né scrivendo nella tabella');
select throws_ok($$insert into public.picks (league_id, player_id, person_id)
  values (pg_temp.league(), '00000000-0000-0000-0000-000000000001', 'Q900000001')$$,
  '42501', null, 'la squadra non si scrive a mano');

select pg_temp.person('Q900000001', 'Don Abbondio', '1950-01-01');
select pg_temp.person('Q900000002', 'Perpetua', '1960-01-01');
select pg_temp.person('Q900000003', 'Donna Prassede', '1940-01-01');
select pg_temp.person('Q900000004', 'Don Ferrante', '1935-01-01');
select pg_temp.person('Q900000005', 'Fra Cristoforo', '1930-01-01', true);
select pg_temp.person('Q900000006', 'Menico', (current_date - interval '18 years' + interval '1 day')::date);
select pg_temp.person('Q900000007', 'Gervaso', (current_date - interval '18 years')::date);

select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000001')$$, 'P0001', 'not_enrolling',
  'in preparazione la squadra non si compone ancora');
select public.open_enrollment(pg_temp.league());
insert into note select 'code', code from public.league_invites;

select is_empty('select * from public.people', 'un personaggio che non è in una squadra visibile non si legge');
select public.add_pick(pg_temp.league(), 'Q900000001');
select results_eq('select name from public.people', $$values ('Don Abbondio')$$, 'quelli della propria squadra sì');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000001')$$, 'P0001', 'already_picked', 'non due volte');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000005')$$, 'P0001', 'person_dead', 'chi è morto no');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000006')$$, 'P0001', 'person_minor',
  'a un giorno dai 18 anni no');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000099')$$, 'P0001', 'unknown_person', 'chi non esiste no');
select lives_ok($$select public.add_pick(pg_temp.league(), 'Q900000007')$$, 'nel giorno dei 18 anni sì');
select public.add_pick(pg_temp.league(), 'Q900000002');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000003')$$, 'P0001', 'team_full', 'non oltre il numero di nomi');

select is((select ready from public.league_players(pg_temp.league())), false, 'senza capitano la squadra non è pronta');
select public.choose_captain(pg_temp.league(), 'Q900000001');
select public.choose_captain(pg_temp.league(), 'Q900000002');
select results_eq('select person_id from public.picks where is_captain', $$values ('Q900000002')$$, 'il capitano è uno solo');
select results_eq('select ready, names_chosen from public.league_players(pg_temp.league())',
  'values (true, 3)', 'con nomi e capitano è pronta');
select throws_ok($$select public.choose_captain(pg_temp.league(), 'Q900000003')$$, 'P0001', 'unknown_person',
  'il capitano deve essere in squadra');

-- Renzo entra: non vede i nomi di Agnese, e Agnese non vede i suoi.
select pg_temp.act_as(2);
select public.join_league((select value from note where key = 'code'));
select is(pg_temp.names(), 0::bigint, 'chi gioca non legge le squadre altrui prima dell''avvio');
select is_empty('select * from public.people', 'né i personaggi che contengono');
select is((select names_chosen from public.league_players(pg_temp.league()) where is_admin), null,
  'né quanti nomi ha scelto un altro');
select public.add_pick(pg_temp.league(), 'Q900000001');
select is_empty($$select public.taken_people(pg_temp.league(), array['Q900000002'])$$,
  'se i nomi ripetuti sono ammessi, non trapela che un altro ne ha uno');

select pg_temp.act_as(1);
select is((select count(*) from public.picks where player_id <> (select auth.uid())), 0::bigint,
  'nemmeno chi amministra legge le squadre altrui');
select is((select names_chosen from public.league_players(pg_temp.league()) where not is_admin), 1,
  'chi amministra vede quanti nomi ha scelto ciascuno');
select throws_ok(
  $$select public.update_league(pg_temp.league(), 'I Bravi', 3, null, true, false, current_date + 7, current_date + 300, '[]')$$,
  'P0001', 'names_repeated', 'non si vietano i nomi ripetuti se ce ne sono già');
select public.remove_pick(pg_temp.league(), 'Q900000001');
select public.update_league(pg_temp.league(), 'I Bravi', 4, null, true, false, current_date + 7, current_date + 300, '[]');
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000001')$$, 'P0001', 'not_available',
  'se sono vietati, il nome resta a chi l''ha scelto per primo');
select results_eq($$select public.taken_people(pg_temp.league(), array['Q900000001', 'Q900000002', 'Q900000003'])$$,
  $$values ('Q900000001')$$, 'e risulta non disponibile, senza dire a chi è');
select public.add_pick(pg_temp.league(), 'Q900000003');
select public.add_pick(pg_temp.league(), 'Q900000004');
select throws_ok(
  $$select public.update_league(pg_temp.league(), 'I Bravi', 3, null, true, false, current_date + 7, current_date + 300, '[]')$$,
  'P0001', 'teams_too_big', 'non si scende sotto i nomi già scelti');

-- Un nome che muore prima dell'avvio libera il posto.
select pg_temp.person('Q900000004', 'Don Ferrante', '1935-01-01', true);
select is((select names_chosen from public.league_players(pg_temp.league()) where is_admin), 3, 'chi muore non conta più');

select pg_temp.act_as(3);
select throws_ok($$select public.add_pick(pg_temp.league(), 'Q900000001')$$, '42501', 'not_member', 'un estraneo non sceglie');
select is(pg_temp.names(), 0::bigint, 'un estraneo non vede squadre');
select is_empty($$select public.taken_people(pg_temp.league(), array['Q900000001'])$$, 'né quali nomi sono presi');

-- Dopo l'avvio.
reset role;
update public.leagues set phase = 'running', started_on = current_date where id = pg_temp.league();
select pg_temp.act_as(2);
select throws_ok($$select public.remove_pick(pg_temp.league(), 'Q900000001')$$, 'P0001', 'already_started',
  'dopo l''avvio la squadra è bloccata');
select is((select count(distinct player_id) from public.picks), 2::bigint, 'e tutta la lega vede tutte le squadre');
select pg_temp.act_as(3);
select is(pg_temp.names(), 0::bigint, 'un estraneo no, nemmeno dopo l''avvio');

reset role;
set constraints all immediate;
select * from finish();
rollback;
