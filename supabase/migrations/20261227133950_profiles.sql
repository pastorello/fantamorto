-- Nessun permesso arriva da solo: ogni migrazione concede quelli che servono.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

-- Funzioni interne: questo schema non è esposto dall'API.
create schema private;

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- La riga nasce quando la persona sceglie il nome. L'email resta solo in auth.users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    constraint display_name_length check (char_length(display_name) between 2 and 30)
    constraint display_name_clean check (
      display_name = btrim(display_name) and display_name !~ '[[:cntrl:]]'
    ),
  email_notifications boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger touch_updated_at
  before update on public.profiles
  for each row execute function private.touch_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;

grant select on public.profiles to authenticated;
grant insert (id, display_name) on public.profiles to authenticated;
grant update (display_name, email_notifications) on public.profiles to authenticated;

create policy "Ognuno legge il proprio profilo"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Ognuno crea il proprio profilo"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Ognuno cambia il proprio profilo"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
