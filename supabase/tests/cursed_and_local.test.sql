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
grant execute on all functions in schema pg_temp to authenticated, anon;

-- Regole: 3 nomi, capitano, morte maledetta e local.
select pg_temp.act_as(1);
insert into note select 'league', public.create_league('I Bravi', 3, null, true, true,
  pg_temp.today(), pg_temp.today() + 300,
  '[{"name":"Peste","points":5,"description":"Se muore di peste"}]', true, true, 'Niente parenti.');
select results_eq($$select name, points::int, description from public.league_bonuses$$,
  $$values ('Peste', 5, 'Se muore di peste')$$, 'il bonus dice quando si assegna');
select throws_ok($$select public.propose_local(pg_temp.league(), 'Gervaso', '1960-01-01')$$,
  'P0001', 'not_enrolling', 'il local si propone a iscrizioni aperte');
select public.open_enrollment(pg_temp.league());
insert into note select 'code', code from public.league_invites;

select pg_temp.act_as_job();
select results_eq($$select cursed_under_40, local_person from public.invite_preview((select value from note where key = 'code'))$$,
  $$values (true, true)$$, 'l''invito mostra le due regole');
select throws_ok($$select public.propose_local(pg_temp.league(), 'Gervaso', '1960-01-01')$$, '42501', null, 'senza account non si propone');
select throws_ok($$select * from public.league_locals(pg_temp.league())$$, '42501', null, 'né si leggono i local');

select pg_temp.act_as(2);
select public.join_league((select value from note where key = 'code'));
select pg_temp.act_as(3);
select public.join_league((select value from note where key = 'code'));

-- Proporre.
select pg_temp.act_as(2);
select throws_ok($$select public.propose_local(pg_temp.league(), 'Gervaso', pg_temp.today() - 6000)$$,
  'P0001', 'person_minor', 'solo maggiorenni');
select throws_ok($$select public.propose_local(pg_temp.league(), ' ', '1960-01-01')$$, 'P0001', 'invalid_local', 'serve un nome');
select throws_ok($$select public.propose_local(pg_temp.league(), 'Gervaso', null)$$, 'P0001', 'invalid_local', 'serve la data di nascita');
select public.propose_local(pg_temp.league(), 'Gervaso', '1960-01-01');
select throws_ok($$select public.propose_local(pg_temp.league(), 'Tonio', '1960-01-01')$$, 'P0001', 'local_already', 'uno solo a testa');
insert into note select 'local', person_id from public.league_locals(pg_temp.league());
select throws_ok($$select public.vote_local(pg_temp.league(), (select value from note where key = 'local'), true)$$,
  'P0001', 'unknown_person', 'non si approva il proprio');
select throws_ok($$select public.add_pick(pg_temp.league(), (select value from note where key = 'local'))$$,
  'P0001', 'unknown_person', 'il local non passa dalla scelta normale');
select results_eq($$select mine, approvals, voters, refused from public.league_locals(pg_temp.league())$$,
  $$values (true, 0, 2, false)$$, 'chi propone vede quanti hanno risposto');
select throws_ok($$select * from public.local_votes$$, '42501', null, 'i voti non si leggono');
select throws_ok($$insert into public.local_votes values ('Q1', pg_temp.league(), '00000000-0000-0000-0000-000000000002', true)$$,
  '42501', null, 'né si scrivono a mano');

-- L'estraneo.
select pg_temp.act_as(4);
select is_empty($$select * from public.league_locals(pg_temp.league())$$, 'l''estraneo non vede i local');
select is_empty($$select * from public.people where id like 'L%'$$, 'nemmeno nella tabella');
select throws_ok($$select public.vote_local(pg_temp.league(), (select value from note where key = 'local'), true)$$, '42501', 'not_member', 'né li approva');
select throws_ok($$select public.propose_local(pg_temp.league(), 'Tonio', '1960-01-01')$$, '42501', 'not_member', 'né ne propone');

-- Approvare: tutti gli altri, chi amministra compreso.
select pg_temp.act_as(1);
select results_eq($$select name, mine, my_vote, approvals, voters, refused from public.league_locals(pg_temp.league())$$,
  $$values ('Gervaso', false, null::boolean, null::int, null::int, null::boolean)$$, 'gli altri vedono solo il nome, non i voti');
select is_empty($$select * from public.picks where player_id <> '00000000-0000-0000-0000-000000000001'$$, 'né di chi è');
select public.vote_local(pg_temp.league(), (select value from note where key = 'local'), true);
select pg_temp.act_as(3);
select public.vote_local(pg_temp.league(), (select value from note where key = 'local'), false);
select pg_temp.act_as(2);
select results_eq($$select approvals, refused from public.league_locals(pg_temp.league())$$, $$values (1, true)$$, 'un no si vede, senza dire di chi');

-- La squadra di Renzo: tre nomi, capitano e morte maledetta sulla stessa persona di 35 anni.
select pg_temp.save(pg_temp.person('Q900000001', 'Griso', (pg_temp.today() - interval '35 years')::date));
select pg_temp.save(pg_temp.person('Q900000002', 'Perpetua', '1960-01-01'));
select pg_temp.save(pg_temp.person('Q900000003', 'Don Ferrante', '1950-01-01'));
select public.add_pick(pg_temp.league(), 'Q900000001');
select public.add_pick(pg_temp.league(), 'Q900000002');
select lives_ok($$select public.add_pick(pg_temp.league(), 'Q900000003')$$, 'il local non occupa un posto normale');
select throws_ok($$select public.choose_cursed(pg_temp.league(), 'Q900000002')$$, 'P0001', 'not_under_40', 'la morte maledetta ha meno di 40 anni');
select public.choose_captain(pg_temp.league(), 'Q900000001');
select public.choose_cursed(pg_temp.league(), 'Q900000001');
select results_eq($$select ready, names_chosen from public.league_players(pg_temp.league()) where player_id = '00000000-0000-0000-0000-000000000002'$$,
  $$values (false, 3)$$, 'con il local respinto la squadra non è pronta');
select pg_temp.act_as(3);
select public.vote_local(pg_temp.league(), (select value from note where key = 'local'), true);
select results_eq($$select ready, names_chosen from public.league_players(pg_temp.league()) where player_id = '00000000-0000-0000-0000-000000000002'$$,
  $$values (true, null::int)$$, 'si può cambiare idea, e con tutti i sì la squadra è pronta');

-- Lucia: solo la morte maledetta, e un local che nessuno approva.
select public.add_pick(pg_temp.league(), 'Q900000001');
select public.choose_cursed(pg_temp.league(), 'Q900000001');
select public.propose_local(pg_temp.league(), 'Tonio', '1970-01-01');
select throws_ok($$select public.choose_cursed(pg_temp.league(), 'Q900000003')$$, 'P0001', 'unknown_person', 'solo tra i propri nomi');

select pg_temp.act_as(1);
select throws_ok($$select public.update_league(pg_temp.league(), 'I Bravi', 3, null, true, true,
  pg_temp.today(), pg_temp.today() + 300, '[]', true, false)$$, 'P0001', 'local_chosen', 'la regola del local non si toglie se qualcuno l''ha già proposto');
select public.start_league(pg_temp.league());
select set_eq($$select name from public.people where id like 'L%'$$, array['Gervaso'], 'parte solo il local approvato');
select is_empty($$select * from public.league_locals(pg_temp.league())$$, 'dopo l''avvio non c''è più niente da approvare');
select throws_ok($$select public.vote_local(pg_temp.league(), (select value from note where key = 'local'), false)$$, 'P0001', 'already_started', 'né si cambia idea');
reset role;
select is((select count(*) from public.people where name = 'Tonio'), 0::bigint, 'i dati del local non approvato si cancellano');
update public.people set checked_at = now() - interval '2 days';
select pg_temp.act_as_job();
select set_eq($$select public.people_to_check(pg_temp.secret())$$, array['Q900000001', 'Q900000002', 'Q900000003'],
  'il local non si cerca su Wikidata');

-- Punti: 65 di base. Prima il 50% in più, poi il doppio; il mezzo punto si arrotonda in su.
select pg_temp.act_as(1);
insert into note select 'death', public.report_death(pg_temp.league(), 'Q900000001', pg_temp.today(), 'https://example.com',
  array(select id from public.league_bonuses));
select set_eq($$select player_id::text, base, captain, cursed, bonus, points from public.league_points(pg_temp.league())$$,
  $$values ('00000000-0000-0000-0000-000000000002', 65, true, true, 5, 200),
    ('00000000-0000-0000-0000-000000000003', 65, false, true, 5, 103)$$, 'il 50% viene prima del doppio, e il bonus non si moltiplica');
select throws_ok($$select public.report_death(pg_temp.league(), 'Q900000002', pg_temp.today(), null, '{}')$$,
  'P0001', 'source_missing', 'per un personaggio serve la fonte');
select lives_ok($$select public.report_death(pg_temp.league(), (select value from note where key = 'local'), pg_temp.today(), null, '{}')$$,
  'per il local basta la firma di chi amministra');
select is((select points > 0 and not captain from public.league_points(pg_temp.league()) where person_id like 'L%'), true, 'e dà punti a chi l''ha proposto');

-- Dopo l'avvio.
select results_eq($$select points from public.preview_rules(pg_temp.league(), null, true, pg_temp.today() + 300, '[]', false)
  where player_id = '00000000-0000-0000-0000-000000000003'$$, array[65], 'l''anteprima toglie la morte maledetta');
select public.change_rules(pg_temp.league(), null, true, pg_temp.today() + 300,
  (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'points', points, 'description', description)) from public.league_bonuses),
  'Ci abbiamo ripensato', false, 'Niente parenti.');
select is((select points from public.league_standings(pg_temp.league()) where player_id = '00000000-0000-0000-0000-000000000003'), 70, 'e il cambio vale per tutti');
select is((select local_person from public.league_rules where version = 2), true, 'il local resta come all''avvio');
select is((select details -> 'before' ->> 'cursedUnder40' from public.league_log where kind = 'rules'), 'true', 'la storia ricorda la regola di prima');

select pg_temp.act_as(4);
select is_empty($$select * from public.people$$, 'l''estraneo non vede nessun nome');

-- Con la lega spariscono anche i dati del local.
reset role;
delete from public.leagues where id = pg_temp.league();
select is((select count(*) from public.people where league_id is not null), 0::bigint, 'cancellata la lega, il local non resta da nessuna parte');
select is((select count(*) from public.people where id like 'Q90000000%'), 3::bigint, 'i personaggi di Wikidata restano');
select is((select relrowsecurity from pg_class where oid = 'public.local_votes'::regclass), true, 'RLS è attiva');

select * from finish();
rollback;
