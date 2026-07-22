-- Ment V3.4 Supabase CRM
-- Run in Supabase SQL Editor while logged in as project owner.

create extension if not exists pgcrypto;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null,
  industry text,
  contact_name text,
  email text,
  phone text,
  website text,
  careers_url text,
  logo_url text,
  logo_text text,
  brand_primary text default '#111827',
  brand_secondary text default '#d4a72c',
  brand_accent text default '#ffffff',
  brand_font text,
  web_font text default 'Arial, Helvetica, sans-serif',
  tagline text,
  brief text,
  careers_brief text,
  notes text,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, name)
);

alter table public.clients enable row level security;

drop policy if exists "clients_select_org" on public.clients;
create policy "clients_select_org"
on public.clients for select
to authenticated
using (organisation_id = public.current_user_organisation_id());

drop policy if exists "clients_insert_org" on public.clients;
create policy "clients_insert_org"
on public.clients for insert
to authenticated
with check (organisation_id = public.current_user_organisation_id());

drop policy if exists "clients_update_org" on public.clients;
create policy "clients_update_org"
on public.clients for update
to authenticated
using (organisation_id = public.current_user_organisation_id())
with check (organisation_id = public.current_user_organisation_id());

drop policy if exists "clients_delete_admin_manager" on public.clients;
create policy "clients_delete_admin_manager"
on public.clients for delete
to authenticated
using (
  organisation_id = public.current_user_organisation_id()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('Admin','Manager')
      and p.active = true
  )
);

create or replace function public.seed_ment_default_clients()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  org_id uuid;
  inserted_count integer := 0;
begin
  org_id := public.current_user_organisation_id();
  if org_id is null then
    raise exception 'No organisation assigned to current user';
  end if;

  insert into public.clients (
    organisation_id,name,industry,website,careers_url,logo_url,
    brand_primary,brand_secondary,brand_accent,brand_font,web_font,
    tagline,brief,careers_brief,notes,created_by,updated_by
  ) values
  (
    org_id,'PepsiCo','Food & Beverage',
    'https://www.pepsico.com','https://www.pepsicojobs.com',
    'https://logo.clearbit.com/pepsico.com',
    '#005CB9','#7AC143','#F5A623','PepsiCo Custom Typeface',
    'Arial, Helvetica, sans-serif',
    'Food. Drinks. Smiles.',
    'PepsiCo is a global food and beverage company with a portfolio spanning snacks and drinks. The profile centralizes brand references, production history and project information for Ment.',
    'Official career opportunities are available through PepsiCo Jobs across business, operations, technology, marketing, supply chain and other functions.',
    'Use approved PepsiCo assets for external-facing deliverables.',
    auth.uid(),auth.uid()
  ),
  (
    org_id,'Club One','Sports & Community Club',
    'https://club1.com.eg','https://club1.com.eg',
    'https://logo.clearbit.com/club1.com.eg',
    '#102A43','#E3B341','#FFFFFF','Brand Typeface',
    'Arial, Helvetica, sans-serif',
    'Sports, wellness and community experiences.',
    'Club One is represented as a sports and community-club client. This profile collects events, campaigns, media coverage, projects and production history.',
    'Use the official website as the current career reference until a dedicated recruitment page is provided.',
    'Replace fallback brand details with the approved client kit when available.',
    auth.uid(),auth.uid()
  ),
  (
    org_id,'90 Apex Mall','Real Estate / Mixed-use Development',
    null,null,null,
    '#171717','#B89B5E','#F5F1E8','Brand Typeface',
    'Montserrat, Arial, sans-serif',
    'A mixed-use commercial, administrative and medical destination.',
    '90 Apex Mall is represented as a mixed-use development profile for commercial, administrative, medical and premium-unit marketing and production work.',
    'No verified standalone careers page is stored yet. Add the official developer recruitment link when supplied.',
    'Logo, colors and typography are controlled placeholders until the approved brand kit is uploaded.',
    auth.uid(),auth.uid()
  )
  on conflict (organisation_id,name) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

grant select, insert, update, delete on public.clients to authenticated;
grant execute on function public.seed_ment_default_clients() to authenticated;

-- Optional verification:
-- select name, industry, careers_url from public.clients order by name;
