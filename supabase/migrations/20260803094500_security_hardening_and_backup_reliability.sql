-- Security hardening and backup reliability
-- Safe, additive migration: no application rows are deleted or rewritten.

revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke update, delete, truncate, references, trigger on public.chat_messages from authenticated;
revoke insert, update, delete on public.organisations from authenticated;
revoke delete on public.organisation_state from authenticated;

revoke execute on function private.backup_organisation_state() from public;
revoke execute on function private.protect_profile_security_fields() from public;

create index if not exists clients_created_by_idx
  on public.clients (created_by);
create index if not exists clients_updated_by_idx
  on public.clients (updated_by);
create index if not exists organisation_state_updated_by_idx
  on public.organisation_state (updated_by);
create index if not exists profiles_organisation_id_idx
  on public.profiles (organisation_id);

delete from private.daily_state_backups
where backed_up_at < now() - interval '90 days';

select private.take_daily_state_backup();
