# Ment Media OS Security & Backup Runbook

Last reviewed: 2026-08-03

## Applied

- Revoked unnecessary authenticated privileges (including TRUNCATE/REFERENCES/TRIGGER).
- Blocked direct authenticated writes to organisations and direct deletes from organisation_state.
- Blocked authenticated updates/deletes/truncates on chat_messages.
- Added indexes for organisation membership and client/state audit columns.
- Enabled a daily in-database state backup job and retained 90 days.
- Created an immediate backup after the hardening migration.
- Escaped roadmap task titles before rendering them into HTML.
- Fixed password-change payload mapping in the client.
- Removed demo-account wording from the production login screen.

## Backup schedule

- Job: `ment-daily-state-backup`
- Schedule: 00:15 UTC daily (03:15 Africa/Cairo)
- Retention: 90 days
- Storage: private Supabase schema `private.daily_state_backups`

This is an in-database recovery layer. It is not a substitute for Supabase PITR or an external encrypted backup.

## Remaining production hardening

1. **Leaked password protection**: enable it from Supabase Auth settings on a Pro plan or higher.
2. **State-level access control**: the current JSON state table is shared by organization members. Move sensitive finance data into role-scoped tables or role-aware RPCs before granting non-manager access to financial records.
3. **Concurrent writes**: add optimistic locking/revision checks so two users cannot overwrite each other's JSON snapshot.
4. **Task notifications**: the authenticated `send-task-notification` Edge Function is deployed. Add `RESEND_API_KEY` and `RESEND_FROM_EMAIL` secrets before relying on email alerts.
5. **CSP**: a strict policy is now running in Report-Only mode; remove `unsafe-inline` and pin third-party script dependencies with SRI after migrating inline handlers.
6. **Disaster recovery**: enable Supabase PITR/external encrypted backups for production.

## Recovery checklist

1. Confirm the affected organisation and target backup timestamp.
2. Export the current state before restoring.
3. Restore only from a verified backup.
4. Validate projects, tasks, clients, finance, and permissions.
5. Record the incident and notify affected users.
