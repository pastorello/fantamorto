begin;
select no_plan();

-- Agnese (1) amministra; Renzo (2), Lucia (3) e Tonio (4) giocano; Rodrigo (5) è un estraneo.
insert into auth.users (instance_id, id, aud, role, email)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-0000-0000-00000000000' || n)::uuid,
  'authenticated', 'authenticated', 'giocatore' || n || '@example.com'
from generate_series(1, 5) as n;
insert into public.profiles (id, display_name)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, name
from unnest(array['Agnese', 'Renzo', 'Lucia', 'Tonio', 'Rodrigo']) with ordinality as p (name, n);

create function pg_temp.act_as(n int) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
end;
$$;
create temp table note (key text primary key, value text);
grant all on note to authenticated, anon;
create function pg_temp.league() returns uuid language sql as $$ select value::uuid from note where key = 'league' $$;
create function pg_temp.player(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.save(id text, name text, dead boolean default false) returns void language sql as $$
  select public.save_person('segreto-finto-solo-per-le-prove-in-locale', jsonb_build_object('id', id, 'name', name,
    'occupation', null, 'bornOn', '1990-01-01', 'dead', dead, 'diedOn', null)) $$;
-- Chi chiama dice sì alla squadra di un altro, tranne ai nomi respinti.
create function pg_temp.vote(owner int, variadic rejected text[] default '{}') returns void language sql as $$
  select public.vote_team(pg_temp.league(), pg_temp.player(owner),
    array(select person_id from public.picks where league_id = pg_temp.league() and player_id = pg_temp.player(owner)), rejected) $$;
create function pg_temp.status(owner int, person text) returns text language sql as $$
  select status from public.league_review(pg_temp.league()) where player_id = pg_temp.player(owner) and person_id = person $$;
create function pg_temp.set_voted(voted boolean) returns void language sql as $$
  select public.update_league(pg_temp.league(), 'I Bravi', 3, null, true, true, current_date + 7, current_date + 300, '[]',
    true, false, null, voted) $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select pg_temp.save('Q900000001', 'Griso');
select pg_temp.save('Q900000002', 'Perpetua');
select pg_temp.save('Q900000003', 'Don Ferrante');
select pg_temp.save('Q900000004', 'Nibbio');

select pg_temp.act_as(1);
insert into note select 'league', public.create_league('I Bravi', 3, null, true, true,
  current_date + 7, current_date + 300, '[]', true, false);
select is((select teams_voted from public.league_rules), true, 'se non si dice altro, si vota');
select throws_ok($$select public.reveal_teams(pg_temp.league())$$, 'not_enrolling', 'dalla preparazione non si scoprono squadre');
select public.open_enrollment(pg_temp.league());
insert into note select 'code', code from public.league_invites;
select results_eq($$select teams_voted from public.invite_preview((select value from note where key = 'code'))$$,
  array[true], 'l''invito dice come si approvano le squadre');
select pg_temp.act_as(2); select public.join_league((select value from note where key = 'code'));
select pg_temp.act_as(3); select public.join_league((select value from note where key = 'code'));
select pg_temp.act_as(4); select public.join_league((select value from note where key = 'code'));

select pg_temp.act_as(2);
select public.add_pick(pg_temp.league(), 'Q900000001');
select public.add_pick(pg_temp.league(), 'Q900000002');
select public.choose_captain(pg_temp.league(), 'Q900000001');
select public.choose_cursed(pg_temp.league(), 'Q900000001');
select pg_temp.act_as(3);
select public.add_pick(pg_temp.league(), 'Q900000002');

-- Prima di scoprirle.
select throws_ok($$select pg_temp.vote(2)$$, 'not_reviewing', 'a iscrizioni aperte non si vota');
select is_empty($$select * from public.league_review(pg_temp.league())$$, 'e non si vede niente da giudicare');
select throws_ok($$select public.reveal_teams(pg_temp.league())$$, '42501', 'not_admin', 'un giocatore non scopre le squadre');
select pg_temp.act_as(5);
select throws_ok($$select public.reveal_teams(pg_temp.league())$$, '42501', 'not_admin', 'un estraneo nemmeno');
select pg_temp.act_as(1);
select throws_ok($$select public.start_league(pg_temp.league())$$, 'not_reviewing', 'non si parte senza aver scoperto le squadre');

-- Scoperte.
select public.reveal_teams(pg_temp.league());
select lives_ok($$select public.reveal_teams(pg_temp.league())$$, 'un secondo tocco non è un errore');
select is((select phase::text from public.leagues), 'review', 'comincia l''approvazione');
select is((select count(*) from public.picks), 3::bigint, 'le squadre si vedono');
select is((select count(*) from public.league_invites), 0::bigint, 'il codice non vale più');
select throws_ok($$select public.renew_invite(pg_temp.league())$$, 'not_enrolling', 'e non se ne crea un altro');
select throws_ok($$select public.open_enrollment(pg_temp.league())$$, 'already_started', 'non si torna alle iscrizioni');
select throws_ok($$select public.start_league(pg_temp.league())$$, 'teams_pending', 'non si parte con nomi da approvare');
select throws_ok($$select * from public.pick_votes$$, '42501', null, 'i voti non si leggono');
select throws_ok($$insert into public.pick_votes values (pg_temp.league(), pg_temp.player(2), 'Q900000001', pg_temp.player(1), true)$$,
  '42501', null, 'né si scrivono a mano');

select pg_temp.act_as(5);
select is_empty($$select * from public.picks$$, 'l''estraneo non vede le squadre');
select is_empty($$select * from public.league_review(pg_temp.league())$$, 'né come vanno');
select is_empty($$select * from public.review_voters(pg_temp.league())$$, 'né chi vota');
select throws_ok($$select public.vote_team(pg_temp.league(), pg_temp.player(2), '{Q900000001}', '{}')$$, '42501', 'not_member', 'e non vota');

-- In quattro la maggioranza è tre, e chi ha scelto il nome conta come un sì.
select pg_temp.act_as(2);
select throws_ok($$select pg_temp.vote(2)$$, 'not_voter', 'non si vota la propria squadra');
select throws_ok($$select public.remove_pick(pg_temp.league(), 'Q900000001')$$, 'team_revealed', 'un nome non respinto resta');
select throws_ok($$select public.choose_captain(pg_temp.league(), 'Q900000002')$$, 'team_revealed', 'il capitano non si cambia');
select throws_ok($$select public.choose_cursed(pg_temp.league(), 'Q900000002')$$, 'team_revealed', 'né la morte maledetta');
select pg_temp.act_as(1); select pg_temp.vote(2, 'Q900000001');
select results_eq($$select person_id, status, my_vote from public.league_review(pg_temp.league()) where player_id = pg_temp.player(2) order by 1$$,
  $$values ('Q900000001', 'pending', false), ('Q900000002', 'pending', true)$$, 'un solo no non decide');
select pg_temp.act_as(3); select pg_temp.vote(2);
select is(pg_temp.status(2, 'Q900000001'), 'pending', 'due sì e un no: decide l''ultimo');
select is(pg_temp.status(2, 'Q900000002'), 'approved', 'tre sì su quattro bastano');
select is((select my_vote from public.league_review(pg_temp.league()) where player_id = pg_temp.player(2) and person_id = 'Q900000001'),
  true, 'ognuno rilegge solo la propria risposta');
select pg_temp.act_as(4); select pg_temp.vote(2, 'Q900000001');
select is(pg_temp.status(2, 'Q900000001'), 'rejected', 'con due no la maggioranza non c''è più');
select results_eq($$select player_id, done from public.review_voters(pg_temp.league()) order by 1$$,
  $$values (pg_temp.player(1), false), (pg_temp.player(2), false), (pg_temp.player(3), true), (pg_temp.player(4), false)$$,
  'si sa chi deve ancora guardare');

-- Renzo sostituisce il nome respinto: con lui se ne vanno le cariche e i voti.
select pg_temp.act_as(2);
select public.remove_pick(pg_temp.league(), 'Q900000001');
select public.add_pick(pg_temp.league(), 'Q900000003');
select public.choose_captain(pg_temp.league(), 'Q900000003');
select public.choose_cursed(pg_temp.league(), 'Q900000003');
select is(pg_temp.status(2, 'Q900000003'), 'pending', 'il nome nuovo si vota da capo');
select is(pg_temp.status(2, 'Q900000002'), 'approved', 'gli altri restano approvati');
select pg_temp.act_as(1);
select public.vote_team(pg_temp.league(), pg_temp.player(2), '{Q900000001,Q900000002}', '{}');
select is((select my_vote from public.league_review(pg_temp.league()) where person_id = 'Q900000003'), null,
  'non si approva un nome che non si aveva davanti');

-- Se decide solo chi amministra.
select pg_temp.act_as(2);
select throws_ok($$select pg_temp.set_voted(false)$$, '42501', 'not_admin', 'la regola la cambia solo chi amministra');
select pg_temp.act_as(1); select pg_temp.set_voted(false);
select pg_temp.act_as(3);
select throws_ok($$select pg_temp.vote(2)$$, 'not_voter', 'gli altri non votano più');
select results_eq($$select player_id from public.review_voters(pg_temp.league())$$, $$select pg_temp.player(1)$$, 'vota uno solo');
select pg_temp.act_as(1);
select is(pg_temp.status(2, 'Q900000002'), 'approved', 'le risposte già date valgono');
select pg_temp.vote(2, 'Q900000003');
select is(pg_temp.status(2, 'Q900000003'), 'rejected', 'basta il suo no');
select pg_temp.vote(2);
select is(pg_temp.status(2, 'Q900000003'), 'approved', 'e può cambiare idea');
select pg_temp.vote(3, 'Q900000002');
select results_eq($$select done from public.review_voters(pg_temp.league())$$, array[true], 'ha guardato tutto');

-- Uscire e avviare.
select pg_temp.act_as(4); select public.leave_league(pg_temp.league());
select is_empty($$select * from public.leagues$$, 'durante l''approvazione si può ancora uscire');
reset role;
update public.people set dead = true where id = 'Q900000002';
select pg_temp.act_as(2);
select lives_ok($$select public.remove_pick(pg_temp.league(), 'Q900000002')$$, 'chi muore prima dell''avvio si toglie');
select public.add_pick(pg_temp.league(), 'Q900000004');
select pg_temp.act_as(3); select public.add_pick(pg_temp.league(), 'Q900000004');
select pg_temp.act_as(1);
select throws_ok($$select public.start_league(pg_temp.league())$$, 'teams_pending', 'i nomi nuovi vanno approvati');
select pg_temp.vote(2); select pg_temp.vote(3, 'Q900000004');
select public.start_league(pg_temp.league());
select set_eq($$select player_id, person_id from public.picks$$,
  $$values (pg_temp.player(2), 'Q900000003'), (pg_temp.player(2), 'Q900000004')$$, 'chi è respinto o morto non gioca');
select throws_ok($$select pg_temp.vote(2)$$, 'already_started', 'dopo l''avvio non si vota più');
select is_empty($$select * from public.league_review(pg_temp.league())$$, 'né si giudica');
select is((select count(*) from public.league_rules where teams_voted), 1::bigint, 'le versioni delle regole restano');
select public.change_rules(pg_temp.league(), 50, true, current_date + 300, '[]', 'Prova');
select is((select teams_voted from public.league_rules order by version desc limit 1), false, 'la scelta fatta resta scritta');
reset role;
select is((select relrowsecurity from pg_class where oid = 'public.pick_votes'::regclass), true, 'RLS è attiva');

select * from finish();
rollback;
