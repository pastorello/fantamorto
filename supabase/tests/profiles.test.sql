begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'renzo@example.com'),
  ('00000000-0000-0000-0000-000000000002', 'lucia@example.com');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS è attiva su profiles'
);

-- Renzo, giocatore
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';

select lives_ok(
  $$insert into public.profiles (id, display_name) values ('00000000-0000-0000-0000-000000000001', 'Renzo')$$,
  'crea il proprio profilo'
);
select throws_ok(
  $$insert into public.profiles (id, display_name) values ('00000000-0000-0000-0000-000000000002', 'Finta Lucia')$$,
  '42501', null, 'non crea il profilo di un altro'
);
select lives_ok(
  $$update public.profiles set display_name = 'Renzo T.' where id = '00000000-0000-0000-0000-000000000001'$$,
  'cambia il proprio nome'
);
select lives_ok(
  $$update public.profiles set email_notifications = false where id = '00000000-0000-0000-0000-000000000001'$$,
  'cambia la preferenza sugli avvisi'
);
select throws_ok(
  $$update public.profiles set id = '00000000-0000-0000-0000-000000000002'$$,
  '42501', null, 'non cambia il proprio identificativo'
);
select throws_ok(
  $$update public.profiles set created_at = now()$$,
  '42501', null, 'non cambia le date'
);
select throws_ok($$delete from public.profiles$$, '42501', null, 'non cancella righe');
select throws_ok(
  $$update public.profiles set display_name = 'R'$$,
  '23514', null, 'un nome troppo corto è rifiutato'
);
select throws_ok(
  $$update public.profiles set display_name = '   Renzo'$$,
  '23514', null, 'un nome con spazi intorno è rifiutato'
);
select throws_ok(
  $$update public.profiles set display_name = repeat('a', 31)$$,
  '23514', null, 'un nome troppo lungo è rifiutato'
);

-- Lucia, entrata ma estranea a Renzo
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

select is_empty('select * from public.profiles', 'non legge il profilo di un altro');
select is_empty(
  $$update public.profiles set display_name = 'Rubato' returning id$$,
  'non cambia il profilo di un altro'
);

-- Chi non è entrato
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok('select * from public.profiles', '42501', null, 'chi non è entrato non legge');
select throws_ok(
  $$insert into public.profiles (id, display_name) values ('00000000-0000-0000-0000-000000000002', 'Nessuno')$$,
  '42501', null, 'chi non è entrato non scrive'
);

reset role;
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-000000000001'),
  'Renzo T.', 'il nome di Renzo è rimasto il suo'
);
delete from auth.users where id = '00000000-0000-0000-0000-000000000001';
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-000000000001'),
  'Account cancellato', 'cancellato l''account, il nome non c''è più'
);
select isnt(
  (select deleted_at from public.profiles where id = '00000000-0000-0000-0000-000000000001'), null,
  'la riga vuota resta per le leghe giocate'
);

select * from finish();
rollback;
