-- Ment V3.1 Security Review
-- Run this in Supabase SQL Editor after taking a backup.
-- This script does not change RLS policies or function bodies.

-- 1) Inspect SECURITY DEFINER functions and their signatures.
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  p.proconfig as configuration,
  pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'current_profile',
    'current_user_is_admin',
    'current_user_organisation_id',
    'is_current_user_admin'
  )
order by p.proname;

-- 2) Remove direct execution from anonymous/public roles.
-- Keep authenticated access until every RLS policy has been tested.
revoke execute on function public.current_profile() from public, anon;
revoke execute on function public.current_user_is_admin() from public, anon;
revoke execute on function public.current_user_organisation_id() from public, anon;
revoke execute on function public.is_current_user_admin() from public, anon;

grant execute on function public.current_profile() to authenticated;
grant execute on function public.current_user_is_admin() to authenticated;
grant execute on function public.current_user_organisation_id() to authenticated;
grant execute on function public.is_current_user_admin() to authenticated;

-- 3) Inspect active RLS policies before changing any function to SECURITY INVOKER.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- Leaked Password Protection is enabled from:
-- Supabase Dashboard > Authentication > Settings > Password Security.
