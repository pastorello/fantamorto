begin;
create extension if not exists pgtap with schema extensions;
select plan(61);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'agnese@example.com'),
  ('00000000-0000-0000-0000-000000000002', 'renzo@example.com'),
  ('00000000-0000-0000-0000-000000000003', 'griso@example.com'),
  ('00000000-0000-0000-0000-000000000004', 'senzanome@example.com');
insert into public.profiles (id, display_name) values
  ('00000000-0000-0000-0000-000000000001', 'Agnese'),
  ('00000000-0000-0000-0000-000000000002', 'Renzo'),
  ('00000000-0000-0000-0000-000000000003', 'Il Griso');

-- Chi parla, e dove i test appuntano lega e codici.
create function pg_temp.act_as(n integer) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims', format(
    '{"sub":"00000000-0000-0000-0000-%s","role":"authenticated"}', lpad(n::text, 12, '0')
  ), true);
$$;
create temp table note (key text primary key, value text);
grant all on note to authenticated, anon;
create function pg_temp.note(k text) returns text language sql as 'select value from note where key = k';
create function pg_temp.league() returns uuid language sql as $$ select pg_temp.note('league')::uuid $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select is(
  (select count(*) from pg_class where relrowsecurity and relnamespace = 'public'::regnamespace
    and relname in ('leagues', 'memberships', 'league_rules', 'league_bonuses', 'league_invites')),
  5::bigint, 'RLS è attiva su ogni tabella nuova'
);

-- Agnese crea la lega
select pg_temp.act_as(1);
insert into note select 'league', public.create_league(
  'I Bravi di Lecco', 10, null, true, true, current_date + 1, current_date + 365,
  '[{"name":"Compleanno","points":5},{"name":"Centenario","points":20}]'
);

select results_eq(
  'select name, phase::text, admin_id from public.leagues',
  $$values ('I Bravi di Lecco', 'preparation', '00000000-0000-0000-0000-000000000001'::uuid)$$,
  'la lega nasce in preparazione e Agnese la amministra'
);
select is((select count(*) from public.memberships), 1::bigint, 'Agnese gioca anche lei');
select results_eq(
  'select version, names_per_team::int, fixed_points::int, captain_doubles, repeated_names from public.league_rules',
  'values (1, 10, null::int, true, true)', 'le regole sono la versione 1'
);
select results_eq(
  'select name, points::int from public.league_bonuses order by position',
  $$values ('Compleanno', 5), ('Centenario', 20)$$, 'i bonus restano in ordine'
);
select is_empty('select * from public.league_invites', 'in preparazione non esiste un codice');
select throws_ok($$select public.renew_invite(pg_temp.league())$$, 'P0001', 'not_enrolling',
  'il codice nasce solo aprendo le iscrizioni');

select throws_ok(
  $$select public.create_league('Lega', 2, null, true, true, current_date + 1, current_date + 2, '[]')$$,
  '23514', null, 'meno di 3 nomi è rifiutato'
);
select throws_ok(
  $$select public.create_league('Lega', 21, null, true, true, current_date + 1, current_date + 2, '[]')$$,
  '23514', null, 'più di 20 nomi è rifiutato'
);
select throws_ok(
  $$select public.create_league('Lega', 10, 0, true, true, current_date + 1, current_date + 2, '[]')$$,
  '23514', null, 'zero punti fissi è rifiutato'
);
select throws_ok(
  $$select public.create_league('Lega', 10, null, true, true, (now() at time zone 'Europe/Rome')::date - 1, current_date + 9, '[]')$$,
  'P0001', 'start_in_past', 'non si inizia nel passato'
);
select throws_ok(
  $$select public.create_league('Lega', 10, null, true, true, current_date + 9, current_date + 9, '[]')$$,
  '23514', null, 'la fine viene dopo l''inizio'
);
select throws_ok(
  $$select public.create_league('Lega', 10, null, true, true, current_date + 1, current_date + 2,
    (select jsonb_agg(jsonb_build_object('name', 'Bonus', 'points', 1)) from generate_series(1, 21)))$$,
  '23514', null, 'il ventunesimo bonus è rifiutato'
);
select throws_ok(
  $$select public.create_league(' L', 10, null, true, true, current_date + 1, current_date + 2, '[]')$$,
  '23514', null, 'un nome non pulito è rifiutato'
);
select is((select count(*) from public.leagues), 1::bigint, 'una creazione rifiutata non lascia tracce');

-- Nessuno scrive senza passare dalle funzioni
select throws_ok($$insert into public.leagues (name, admin_id) values ('X X', auth.uid())$$, '42501', null, 'niente insert su leagues');
select throws_ok($$update public.leagues set phase = 'running', started_on = current_date$$, '42501', null, 'niente update su leagues');
select throws_ok($$delete from public.leagues$$, '42501', null, 'niente delete su leagues');
select throws_ok($$update public.league_rules set names_per_team = 3$$, '42501', null, 'niente update su league_rules');
select throws_ok($$delete from public.league_bonuses$$, '42501', null, 'niente delete su league_bonuses');
select throws_ok($$insert into public.memberships values (pg_temp.league(), '00000000-0000-0000-0000-000000000003')$$, '42501', null, 'niente insert su memberships');
select throws_ok($$insert into public.league_invites values (pg_temp.league(), 'AAAAAAAA')$$, '42501', null, 'niente insert su league_invites');
select throws_ok($$select private.new_invite(pg_temp.league())$$, '42501', null, 'le funzioni interne non si chiamano');

-- Il Griso, estraneo, prima e dopo l'apertura
select pg_temp.act_as(3);
select is_empty('select * from public.leagues', 'un estraneo non vede la lega');

select pg_temp.act_as(1);
select public.open_enrollment(pg_temp.league());
insert into note select 'code', code from public.league_invites;
select matches(pg_temp.note('code'), '^[2-9A-HJ-NP-Z]{8}$', 'aprire le iscrizioni crea il codice');
select lives_ok($$select public.open_enrollment(pg_temp.league())$$, 'riaprirle non è un errore');
select is((select code from public.league_invites), pg_temp.note('code'), 'e il codice resta lo stesso');

select pg_temp.act_as(3);
select is_empty('select * from public.leagues', 'estraneo: niente leghe');
select is_empty('select * from public.memberships', 'estraneo: niente giocatori');
select is_empty('select * from public.league_rules', 'estraneo: niente regole');
select is_empty('select * from public.league_bonuses', 'estraneo: niente bonus');
select is_empty('select * from public.league_invites', 'estraneo: niente codici');
select is_empty($$select * from public.league_players(pg_temp.league())$$, 'estraneo: niente elenco dei giocatori');
select throws_ok($$select public.disable_invite(pg_temp.league())$$, '42501', 'not_admin', 'estraneo: non disattiva il codice');
select is(public.join_league('ZZZZZZZZ'), null, 'un codice inventato non apre niente');

-- Chi non è entrato
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select results_eq(
  $$select league_name, admin_name, names_per_team::int, starts_on, bonuses from public.invite_preview(pg_temp.note('code'))$$,
  $$values ('I Bravi di Lecco', 'Agnese', 10, current_date + 1, '[{"name":"Compleanno","points":5},{"name":"Centenario","points":20}]'::jsonb)$$,
  'con il codice si leggono nome, chi invita, regole e inizio'
);
select is_empty($$select * from public.invite_preview('ZZZZZZZZ')$$, 'con un codice inventato niente');
select throws_ok('select * from public.leagues', '42501', null, 'chi non è entrato non legge le leghe');
select throws_ok('select * from public.league_invites', '42501', null, 'né i codici');
select throws_ok($$select public.join_league(pg_temp.note('code'))$$, '42501', null, 'né entra in una lega');
select throws_ok($$select * from public.league_players(pg_temp.league())$$, '42501', null, 'né vede chi gioca');

-- Renzo entra
select pg_temp.act_as(2);
select is(public.join_league(pg_temp.note('code')), pg_temp.league(), 'Renzo entra col codice');
select is(public.join_league(pg_temp.note('code')), pg_temp.league(), 'entrare due volte non è un errore');
select results_eq(
  $$select display_name, is_admin, ready from public.league_players(pg_temp.league())$$,
  $$values ('Agnese', true, false), ('Renzo', false, false)$$, 'vede chi gioca, una volta sola'
);
select is_empty('select * from public.league_invites', 'ma non il codice');
select is((select count(*) from public.profiles), 1::bigint, 'né i profili degli altri');
select throws_ok(
  $$select public.update_league(pg_temp.league(), 'Mia', 3, null, true, true, current_date + 1, current_date + 9, '[]')$$,
  '42501', 'not_admin', 'non cambia le regole'
);
select throws_ok(
  $$select public.remove_player(pg_temp.league(), '00000000-0000-0000-0000-000000000001')$$,
  '42501', 'not_admin', 'non toglie nessuno'
);
select throws_ok(
  $$select public.transfer_admin(pg_temp.league(), auth.uid())$$, '42501', 'not_admin', 'non si nomina da solo'
);

-- Agnese corregge le regole, disattiva il codice e ne crea uno nuovo
select pg_temp.act_as(1);
select public.update_league(pg_temp.league(), 'I Bravi', 5, 50, false, false, current_date + 1, current_date + 100, '[]');
select results_eq(
  'select version, names_per_team::int, fixed_points::int from public.league_rules order by version desc',
  'values (2, 5, 50), (1, 10, null)', 'ogni modifica è una versione nuova'
);
select public.disable_invite(pg_temp.league());
select is_empty($$select * from public.invite_preview(pg_temp.note('code'))$$, 'il codice disattivato non mostra più niente');
select is(public.join_league(pg_temp.note('code')), null, 'e non fa entrare');
select public.renew_invite(pg_temp.league());
select isnt((select code from public.league_invites), pg_temp.note('code'), 'quello nuovo è diverso');

-- Togliere una persona e passare il ruolo
select throws_ok(
  $$select public.remove_player(pg_temp.league(), auth.uid())$$, 'P0001', 'is_admin', 'chi amministra non si toglie'
);
select throws_ok(
  $$select public.transfer_admin(pg_temp.league(), '00000000-0000-0000-0000-000000000003')$$,
  'P0001', 'not_member', 'il ruolo non va a un estraneo'
);
select public.remove_player(pg_temp.league(), '00000000-0000-0000-0000-000000000002');
select pg_temp.act_as(2);
select is_empty('select * from public.leagues', 'chi è stato tolto non vede più la lega');

reset role;
insert into public.memberships values (pg_temp.league(), '00000000-0000-0000-0000-000000000002');
update public.leagues set phase = 'running', started_on = current_date where id = pg_temp.league();
insert into note select 'code2', code from public.league_invites where league_id = pg_temp.league();

select pg_temp.act_as(1);
select throws_ok(
  $$select public.remove_player(pg_temp.league(), '00000000-0000-0000-0000-000000000002')$$,
  'P0001', 'already_started', 'dopo l''avvio non si toglie nessuno'
);
select throws_ok(
  $$select public.update_league(pg_temp.league(), 'Tardi', 3, null, true, true, current_date + 1, current_date + 9, '[]')$$,
  'P0001', 'already_started', 'dopo l''avvio questa strada è chiusa'
);
select pg_temp.act_as(3);
select is(public.join_league(pg_temp.note('code2')), null, 'dopo l''avvio il codice non fa entrare');

select pg_temp.act_as(1);
select public.transfer_admin(pg_temp.league(), '00000000-0000-0000-0000-000000000002');
select is((select admin_id from public.leagues), '00000000-0000-0000-0000-000000000002'::uuid, 'il ruolo passa a Renzo');

reset role;
set constraints all immediate;
select throws_ok(
  $$delete from public.profiles where id = '00000000-0000-0000-0000-000000000002'$$,
  '23503', null, 'chi amministra non sparisce senza passare il ruolo'
);

select * from finish();
rollback;
