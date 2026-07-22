-- Ment V4 Foundation
-- Non-destructive relational foundation. Existing organisation_state data remains intact.

create extension if not exists pgcrypto;

create or replace function public.ment_can_access_org(target_organisation uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.organisation_id = target_organisation
      and p.active = true
  );
$$;

revoke all on function public.ment_can_access_org(uuid) from public, anon;
grant execute on function public.ment_can_access_org(uuid) to authenticated;

create table if not exists public.ment_projects (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  client_id uuid null references public.clients(id) on delete set null,
  name text not null,
  client_name text not null default '',
  project_type text not null default '',
  status text not null default 'Planning',
  project_date date,
  brief text not null default '',
  base_revenue numeric(14,2) not null default 0,
  company_percent numeric(7,2) not null default 0,
  vat_enabled boolean not null default false,
  actual_cost numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  payment_due_date date,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, name)
);

create table if not exists public.ment_tasks (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  project_id uuid references public.ment_projects(id) on delete set null,
  legacy_id text,
  title text not null,
  project_name text not null default '',
  owner_id uuid references auth.users(id) on delete set null,
  owner_name text not null default '',
  priority text not null default 'Medium',
  status text not null default 'To Do',
  start_at timestamptz,
  due_at timestamptz,
  description text not null default '',
  creative_brief text not null default '',
  reference_url text not null default '',
  requirements jsonb not null default '[]'::jsonb,
  deliverables jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, legacy_id)
);

create table if not exists public.ment_vendors (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null,
  category text not null default '',
  phone text not null default '',
  email text not null default '',
  day_rate numeric(14,2) not null default 0,
  ratings jsonb not null default '{}'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ment_equipment (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  asset_code text not null,
  name text not null,
  location text not null default '',
  acquisition_date date,
  price numeric(14,2) not null default 0,
  condition text not null default 'Good',
  status text not null default 'Available',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, asset_code)
);

create table if not exists public.ment_payments (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  project_id uuid references public.ment_projects(id) on delete cascade,
  amount numeric(14,2) not null,
  payment_type text not null default 'Client Payment',
  status text not null default 'Pending',
  due_date date,
  paid_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ment_notifications (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  message text not null default '',
  notification_type text not null default 'info',
  priority text not null default 'normal',
  target text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ment_activity_logs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  module text not null,
  action text not null,
  label text not null default '',
  old_value jsonb,
  new_value jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ment_projects_org_status_idx on public.ment_projects(organisation_id, status);
create index if not exists ment_tasks_org_status_due_idx on public.ment_tasks(organisation_id, status, due_at);
create index if not exists ment_notifications_user_read_idx on public.ment_notifications(user_id, is_read, created_at desc);
create index if not exists ment_activity_org_created_idx on public.ment_activity_logs(organisation_id, created_at desc);

do $$
declare table_name text;
begin
  foreach table_name in array array['ment_projects','ment_tasks','ment_vendors','ment_equipment','ment_payments','ment_notifications','ment_activity_logs']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists "Ment members read" on public.%I', table_name);
    execute format('drop policy if exists "Ment members insert" on public.%I', table_name);
    execute format('drop policy if exists "Ment members update" on public.%I', table_name);
    execute format('drop policy if exists "Ment members delete" on public.%I', table_name);
    execute format('create policy "Ment members read" on public.%I for select to authenticated using (public.ment_can_access_org(organisation_id))', table_name);
    execute format('create policy "Ment members insert" on public.%I for insert to authenticated with check (public.ment_can_access_org(organisation_id))', table_name);
    execute format('create policy "Ment members update" on public.%I for update to authenticated using (public.ment_can_access_org(organisation_id)) with check (public.ment_can_access_org(organisation_id))', table_name);
    execute format('create policy "Ment members delete" on public.%I for delete to authenticated using (public.ment_can_access_org(organisation_id))', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
  end loop;
end $$;

-- Optional first migration from organisation_state. Safe to rerun.
insert into public.ment_projects (
  organisation_id, name, client_name, project_type, status, project_date,
  brief, base_revenue, company_percent, vat_enabled, actual_cost, paid_amount,
  payment_due_date, metadata
)
select
  s.organisation_id,
  coalesce(item->>'name','Untitled Project'),
  coalesce(item->>'client',''),
  coalesce(item->>'type',''),
  coalesce(item->>'status','Planning'),
  case when coalesce(item->>'projectDate','') ~ '^\d{4}-\d{2}-\d{2}$' then (item->>'projectDate')::date end,
  coalesce(item->>'brief',''),
  case when coalesce(item->>'revenue','') ~ '^-?\d+(\.\d+)?$' then (item->>'revenue')::numeric else 0 end,
  case when coalesce(item->>'companyPercent','') ~ '^-?\d+(\.\d+)?$' then (item->>'companyPercent')::numeric else 0 end,
  lower(coalesce(item->>'addVat','false')) in ('true','1','yes'),
  case when coalesce(item->>'cost','') ~ '^-?\d+(\.\d+)?$' then (item->>'cost')::numeric else 0 end,
  case when coalesce(item->>'paidAmount','') ~ '^-?\d+(\.\d+)?$' then (item->>'paidAmount')::numeric else 0 end,
  case when coalesce(item->>'paymentDueDate','') ~ '^\d{4}-\d{2}-\d{2}$' then (item->>'paymentDueDate')::date end,
  item
from public.organisation_state s
cross join lateral jsonb_array_elements(coalesce(s.state->'projects','[]'::jsonb)) item
on conflict (organisation_id, name) do nothing;
