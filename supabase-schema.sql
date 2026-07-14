
-- Ment Media OS: Supabase schema
create extension if not exists pgcrypto;

create type public.app_role as enum ('Admin', 'Manager', 'Staff', 'Freelancer');

create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  email text not null,
  full_name text not null,
  role public.app_role not null default 'Staff',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.organisation_state (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.organisation_state enable row level security;
alter table public.organisations enable row level security;

create or replace function public.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

create policy "Users can read own organisation"
on public.organisations for select
to authenticated
using (id = (select organisation_id from public.profiles where id = auth.uid()));

create policy "Users can read profiles in own organisation"
on public.profiles for select
to authenticated
using (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
);

create policy "Admins can update profiles in own organisation"
on public.profiles for update
to authenticated
using (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
  and (select role from public.profiles where id = auth.uid()) = 'Admin'
)
with check (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
);

create policy "Authenticated users can read organisation state"
on public.organisation_state for select
to authenticated
using (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
);

create policy "Admin and Manager can insert organisation state"
on public.organisation_state for insert
to authenticated
with check (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
  and (select role from public.profiles where id = auth.uid()) in ('Admin','Manager')
);

create policy "Admin and Manager can update organisation state"
on public.organisation_state for update
to authenticated
using (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
  and (select role from public.profiles where id = auth.uid()) in ('Admin','Manager')
)
with check (
  organisation_id = (select organisation_id from public.profiles where id = auth.uid())
);

-- Create the first organisation:
insert into public.organisations(name)
values ('Ment Ads')
returning id;

-- After creating users from Supabase Authentication > Users,
-- insert a profile for each user. Replace the UUID and organisation UUID:
-- insert into public.profiles(id, organisation_id, email, full_name, role)
-- values ('AUTH_USER_UUID', 'ORGANISATION_UUID', 'admin@mentads.com', 'Karim Abdallah', 'Admin');
