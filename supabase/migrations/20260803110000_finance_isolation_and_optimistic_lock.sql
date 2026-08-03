-- Finance isolation and optimistic locking
-- Adds a role-scoped financial table and RPC-only state writes.
-- Existing JSON state is preserved; financial fields are backfilled.

create table if not exists public.project_financials (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  project_key text not null,
  project_name text not null default '',
  client_price numeric(14,2) not null default 0 check (client_price >= 0),
  company_percent numeric(6,3) not null default 0 check (company_percent >= 0 and company_percent <= 100),
  add_vat boolean not null default false,
  department_cost numeric(14,2) not null default 0 check (department_cost >= 0),
  paid_amount numeric(14,2) not null default 0 check (paid_amount >= 0),
  revision bigint not null default 1 check (revision > 0),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, project_key)
);

alter table public.project_financials enable row level security;

create or replace function private.current_user_can_view_finance()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
      and role in ('Admin','Manager')
  );
$$;

drop policy if exists "finance managers can view" on public.project_financials;
create policy "finance managers can view"
on public.project_financials for select
to authenticated
using (
  organisation_id = private.current_user_organisation_id()
  and private.current_user_can_view_finance()
);

drop policy if exists "finance managers can insert" on public.project_financials;
create policy "finance managers can insert"
on public.project_financials for insert
to authenticated
with check (
  organisation_id = private.current_user_organisation_id()
  and private.current_user_can_view_finance()
);

drop policy if exists "finance managers can update" on public.project_financials;
create policy "finance managers can update"
on public.project_financials for update
to authenticated
using (
  organisation_id = private.current_user_organisation_id()
  and private.current_user_can_view_finance()
)
with check (
  organisation_id = private.current_user_organisation_id()
  and private.current_user_can_view_finance()
);

revoke all on public.project_financials from anon;
grant select, insert, update on public.project_financials to authenticated;

alter table public.organisation_state
  add column if not exists revision bigint not null default 1;

-- Backfill the role-scoped table without deleting or changing the existing state.
insert into public.project_financials (
  organisation_id, project_key, project_name, client_price, company_percent,
  add_vat, department_cost, paid_amount, created_at, updated_at
)
select
  os.organisation_id,
  coalesce(p->>'id', md5(coalesce(p->>'name',''))),
  coalesce(p->>'name',''),
  greatest(0, coalesce(nullif(p->>'clientPrice','')::numeric, nullif(p->>'revenue','')::numeric, 0)),
  greatest(0, least(100, coalesce(nullif(p->>'companyPercent','')::numeric, nullif(p->>'companyMarkupPercent','')::numeric, 0))),
  coalesce((p->>'addVat')::boolean, false),
  greatest(0, coalesce(nullif(p->>'departmentCost','')::numeric, nullif(p->>'cost','')::numeric, 0)),
  greatest(0, coalesce(nullif(p->>'paidAmount','')::numeric, 0)),
  now(), now()
from public.organisation_state os
cross join lateral jsonb_array_elements(coalesce(os.state->'projects','[]'::jsonb)) p
where jsonb_typeof(p) = 'object'
on conflict (organisation_id, project_key) do update set
  project_name = excluded.project_name,
  client_price = excluded.client_price,
  company_percent = excluded.company_percent,
  add_vat = excluded.add_vat,
  department_cost = excluded.department_cost,
  paid_amount = excluded.paid_amount,
  updated_at = now();

-- Lock the shared state table behind the RPCs below.
revoke select, insert, update, delete, truncate, references, trigger on public.organisation_state from authenticated;

create or replace function public.load_organisation_state()
returns table(state jsonb, updated_at timestamptz, revision bigint)
language plpgsql stable security definer
set search_path = public, private, pg_temp
as $$
declare
  v_org uuid := private.current_user_organisation_id();
  v_state jsonb;
  v_updated_at timestamptz;
  v_revision bigint;
  v_privileged boolean := private.current_user_can_view_finance();
  v_projects jsonb;
begin
  if v_org is null then
    raise exception 'No organisation assigned to current user' using errcode = '42501';
  end if;

  select os.state, os.updated_at, os.revision
    into v_state, v_updated_at, v_revision
  from public.organisation_state os
  where os.organisation_id = v_org;

  if v_state is null then
    v_state := '{}'::jsonb;
  end if;

  if not v_privileged then
    select coalesce(jsonb_agg(
      case when jsonb_typeof(p) = 'object'
        then p - array[
          'clientPrice','revenue','companyPercent','companyMarkupPercent',
          'companyFee','addVat','vat','subtotalBeforeVat','totalInvoice',
          'departmentCost','actualCost','cost','paidAmount','outstanding',
          'companyProfit','netProfit'
        ]
        else p
      end
    ), '[]'::jsonb)
    into v_projects
    from jsonb_array_elements(coalesce(v_state->'projects','[]'::jsonb)) p;
    v_state := jsonb_set(v_state, '{projects}', v_projects, true);
  end if;

  return query select v_state, v_updated_at, coalesce(v_revision, 1);
end;
$$;

create or replace function public.save_organisation_state(
  p_state jsonb,
  p_expected_updated_at timestamptz default null
)
returns table(updated_at timestamptz, revision bigint)
language plpgsql security definer
set search_path = public, private, pg_temp
as $$
declare
  v_org uuid := private.current_user_organisation_id();
  v_user uuid := auth.uid();
  v_current jsonb;
  v_safe jsonb := coalesce(p_state, '{}'::jsonb);
  v_current_updated_at timestamptz;
  v_revision bigint;
  v_privileged boolean := private.current_user_can_view_finance();
  v_projects jsonb;
begin
  if v_org is null or v_user is null then
    raise exception 'No organisation assigned to current user' using errcode = '42501';
  end if;
  if not private.current_user_can_edit_state() then
    raise exception 'Current user cannot edit state' using errcode = '42501';
  end if;

  select os.state, os.updated_at, os.revision
    into v_current, v_current_updated_at, v_revision
  from public.organisation_state os
  where os.organisation_id = v_org
  for update;

  if p_expected_updated_at is not null
     and v_current_updated_at is distinct from p_expected_updated_at then
    raise exception 'State changed by another user; reload before saving'
      using errcode = '40001';
  end if;

  -- Staff can edit operations, but cannot erase or write finance fields.
  if not v_privileged then
    select coalesce(jsonb_agg(
      case when jsonb_typeof(p) = 'object'
        then
          (p - array[
            'clientPrice','revenue','companyPercent','companyMarkupPercent',
            'companyFee','addVat','vat','subtotalBeforeVat','totalInvoice',
            'departmentCost','actualCost','cost','paidAmount','outstanding',
            'companyProfit','netProfit'
          ]) ||
          coalesce((
            select old_p - array[
              'id','name','client','type','brief','status','projectDate',
              'paymentDueDate','completedAt','linkedProjectId','tasks',
              'files','notes','createdAt','updatedAt'
            ]
            from jsonb_array_elements(coalesce(v_current->'projects','[]'::jsonb)) old_p
            where (old_p->>'id') = (p->>'id')
            limit 1
          ), '{}'::jsonb)
        else p
      end
    ), '[]'::jsonb)
    into v_projects
    from jsonb_array_elements(coalesce(v_safe->'projects','[]'::jsonb)) p;
    v_safe := jsonb_set(v_safe, '{projects}', v_projects, true);
  end if;

  insert into public.organisation_state (
    organisation_id, state, updated_by, updated_at, revision
  )
  values (v_org, v_safe, v_user, now(), coalesce(v_revision, 0) + 1)
  on conflict (organisation_id) do update set
    state = excluded.state,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at,
    revision = excluded.revision;

  -- Keep the role-scoped financial table synchronized for Admin/Manager edits.
  if v_privileged then
    insert into public.project_financials (
      organisation_id, project_key, project_name, client_price, company_percent,
      add_vat, department_cost, paid_amount, updated_by, updated_at
    )
    select
      v_org,
      coalesce(p->>'id', md5(coalesce(p->>'name',''))),
      coalesce(p->>'name',''),
      greatest(0, coalesce(nullif(p->>'clientPrice','')::numeric, nullif(p->>'revenue','')::numeric, 0)),
      greatest(0, least(100, coalesce(nullif(p->>'companyPercent','')::numeric, nullif(p->>'companyMarkupPercent','')::numeric, 0))),
      coalesce((p->>'addVat')::boolean, false),
      greatest(0, coalesce(nullif(p->>'departmentCost','')::numeric, nullif(p->>'cost','')::numeric, 0)),
      greatest(0, coalesce(nullif(p->>'paidAmount','')::numeric, 0)),
      v_user, now()
    from jsonb_array_elements(coalesce(v_safe->'projects','[]'::jsonb)) p
    where jsonb_typeof(p) = 'object'
    on conflict (organisation_id, project_key) do update set
      project_name = excluded.project_name,
      client_price = excluded.client_price,
      company_percent = excluded.company_percent,
      add_vat = excluded.add_vat,
      department_cost = excluded.department_cost,
      paid_amount = excluded.paid_amount,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at,
      revision = public.project_financials.revision + 1;
  end if;

  return query
  select os.updated_at, os.revision
  from public.organisation_state os
  where os.organisation_id = v_org;
end;
$$;

revoke all on function public.load_organisation_state() from public;
revoke all on function public.save_organisation_state(jsonb, timestamptz) from public;
grant execute on function public.load_organisation_state() to authenticated;
grant execute on function public.save_organisation_state(jsonb, timestamptz) to authenticated;
