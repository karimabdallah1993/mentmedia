-- Ment Team Chat
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_name text not null,
  body text not null,
  reply_to uuid null references public.chat_messages(id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz null,
  deleted_at timestamptz null,
  constraint chat_messages_body_length check (char_length(btrim(body)) between 1 and 2000)
);

create index if not exists chat_messages_org_created_idx
  on public.chat_messages (organisation_id, created_at desc);
create index if not exists chat_messages_sender_idx
  on public.chat_messages (sender_id);
create index if not exists chat_messages_reply_to_idx
  on public.chat_messages (reply_to)
  where reply_to is not null;

alter table public.chat_messages enable row level security;

revoke all on table public.chat_messages from anon;
grant select, insert on table public.chat_messages to authenticated;

drop policy if exists "active members read organisation chat" on public.chat_messages;
create policy "active members read organisation chat"
on public.chat_messages
for select
to authenticated
using (
  organisation_id = private.current_user_organisation_id()
  and deleted_at is null
);

drop policy if exists "active members send organisation chat" on public.chat_messages;
create policy "active members send organisation chat"
on public.chat_messages
for insert
to authenticated
with check (
  organisation_id = private.current_user_organisation_id()
  and sender_id = (select auth.uid())
  and sender_name = (
    select p.full_name
    from public.profiles p
    where p.id = (select auth.uid())
      and p.active = true
      and p.organisation_id = private.current_user_organisation_id()
  )
  and deleted_at is null
  and edited_at is null
);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end
$$;
