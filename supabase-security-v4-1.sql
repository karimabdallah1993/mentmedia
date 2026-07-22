-- Ment V4.1 security hardening
-- Back up the database and test in staging before production.
-- This script is idempotent and does not delete business records.

create or replace function public.ment_current_role()
returns text
language sql
security definer
stable
set search_path = ''
as $$
  select p.role::text
  from public.profiles p
  where p.id = auth.uid()
    and p.active = true
  limit 1;
$$;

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

create or replace function public.ment_can_write_org(target_organisation uuid, allowed_roles text[])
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
      and p.role::text = any(allowed_roles)
  );
$$;

revoke all on function public.ment_current_role() from public, anon;
revoke all on function public.ment_can_access_org(uuid) from public, anon;
revoke all on function public.ment_can_write_org(uuid,text[]) from public, anon;
grant execute on function public.ment_current_role() to authenticated;
grant execute on function public.ment_can_access_org(uuid) to authenticated;
grant execute on function public.ment_can_write_org(uuid,text[]) to authenticated;

-- Remove direct anonymous access to legacy helper functions without changing
-- their bodies. Keep authenticated access because existing RLS may use them.
do $$
declare function_name text;
begin
  foreach function_name in array array[
    'current_profile',
    'current_user_is_admin',
    'current_user_organisation_id',
    'is_current_user_admin'
  ] loop
    if to_regprocedure(format('public.%I()', function_name)) is not null then
      execute format('revoke execute on function public.%I() from public, anon', function_name);
      execute format('grant execute on function public.%I() to authenticated', function_name);
    end if;
  end loop;
end $$;

-- CRM: active members can read; only Admin and Manager can change records.
alter table if exists public.clients enable row level security;
drop policy if exists "clients_select_org" on public.clients;
drop policy if exists "clients_insert_org" on public.clients;
drop policy if exists "clients_update_org" on public.clients;
drop policy if exists "clients_delete_admin_manager" on public.clients;
drop policy if exists "clients_v41_read" on public.clients;
drop policy if exists "clients_v41_insert" on public.clients;
drop policy if exists "clients_v41_update" on public.clients;
drop policy if exists "clients_v41_delete" on public.clients;
create policy "clients_v41_read" on public.clients for select to authenticated
  using (public.ment_can_access_org(organisation_id));
create policy "clients_v41_insert" on public.clients for insert to authenticated
  with check (public.ment_can_write_org(organisation_id,array['Admin','Manager']));
create policy "clients_v41_update" on public.clients for update to authenticated
  using (public.ment_can_write_org(organisation_id,array['Admin','Manager']))
  with check (public.ment_can_write_org(organisation_id,array['Admin','Manager']));
create policy "clients_v41_delete" on public.clients for delete to authenticated
  using (public.ment_can_write_org(organisation_id,array['Admin','Manager']));

-- Relational V4 modules. Only tables that already exist are changed.
do $$
declare table_name text;
begin
  foreach table_name in array array['ment_projects','ment_vendors','ment_equipment'] loop
    if to_regclass('public.'||table_name) is not null then
      execute format('alter table public.%I enable row level security',table_name);
      execute format('drop policy if exists "Ment members read" on public.%I',table_name);
      execute format('drop policy if exists "Ment members insert" on public.%I',table_name);
      execute format('drop policy if exists "Ment members update" on public.%I',table_name);
      execute format('drop policy if exists "Ment members delete" on public.%I',table_name);
      execute format('drop policy if exists "Ment V41 read" on public.%I',table_name);
      execute format('drop policy if exists "Ment V41 insert" on public.%I',table_name);
      execute format('drop policy if exists "Ment V41 update" on public.%I',table_name);
      execute format('drop policy if exists "Ment V41 delete" on public.%I',table_name);
      execute format('create policy "Ment V41 read" on public.%I for select to authenticated using (public.ment_can_access_org(organisation_id))',table_name);
      execute format('create policy "Ment V41 insert" on public.%I for insert to authenticated with check (public.ment_can_write_org(organisation_id,array[''Admin'',''Manager'']))',table_name);
      execute format('create policy "Ment V41 update" on public.%I for update to authenticated using (public.ment_can_write_org(organisation_id,array[''Admin'',''Manager''])) with check (public.ment_can_write_org(organisation_id,array[''Admin'',''Manager'']))',table_name);
      execute format('create policy "Ment V41 delete" on public.%I for delete to authenticated using (public.ment_can_write_org(organisation_id,array[''Admin'',''Manager'']))',table_name);
    end if;
  end loop;
end $$;

-- Tasks: all active roles can update workflow tasks in their organisation.
do $$
begin
  if to_regclass('public.ment_tasks') is not null then
    alter table public.ment_tasks enable row level security;
    drop policy if exists "Ment members read" on public.ment_tasks;
    drop policy if exists "Ment members insert" on public.ment_tasks;
    drop policy if exists "Ment members update" on public.ment_tasks;
    drop policy if exists "Ment members delete" on public.ment_tasks;
    drop policy if exists "Ment V41 tasks read" on public.ment_tasks;
    drop policy if exists "Ment V41 tasks write" on public.ment_tasks;
    drop policy if exists "Ment V41 tasks insert" on public.ment_tasks;
    drop policy if exists "Ment V41 tasks update" on public.ment_tasks;
    drop policy if exists "Ment V41 tasks delete" on public.ment_tasks;
    create policy "Ment V41 tasks read" on public.ment_tasks for select to authenticated
      using (public.ment_can_access_org(organisation_id));
    create policy "Ment V41 tasks insert" on public.ment_tasks for insert to authenticated
      with check (public.ment_can_write_org(organisation_id,array['Admin','Manager','Staff','Freelancer']));
    create policy "Ment V41 tasks update" on public.ment_tasks for update to authenticated
      using (public.ment_can_write_org(organisation_id,array['Admin','Manager','Staff','Freelancer']))
      with check (public.ment_can_write_org(organisation_id,array['Admin','Manager','Staff','Freelancer']));
    create policy "Ment V41 tasks delete" on public.ment_tasks for delete to authenticated
      using (public.ment_can_write_org(organisation_id,array['Admin','Manager']));
  end if;
end $$;

-- Payments are finance-only: Admin reads and changes them.
do $$
begin
  if to_regclass('public.ment_payments') is not null then
    alter table public.ment_payments enable row level security;
    drop policy if exists "Ment members read" on public.ment_payments;
    drop policy if exists "Ment members insert" on public.ment_payments;
    drop policy if exists "Ment members update" on public.ment_payments;
    drop policy if exists "Ment members delete" on public.ment_payments;
    drop policy if exists "Ment V41 finance" on public.ment_payments;
    create policy "Ment V41 finance" on public.ment_payments for all to authenticated
      using (public.ment_can_write_org(organisation_id,array['Admin']))
      with check (public.ment_can_write_org(organisation_id,array['Admin']));
  end if;
end $$;

-- Verify after running:
-- select schemaname,tablename,policyname,cmd,roles from pg_policies
-- where schemaname='public' order by tablename,policyname;
