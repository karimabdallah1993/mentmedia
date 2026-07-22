# Ment V4 Foundation

This release starts the organized V4 upgrade without removing or overwriting the current Supabase state.

## Included now

- Navigation grouped into Overview, Operations, Resources, Finance & Insights, and Management.
- Dashboard command center with role-aware quick actions.
- Clickable KPIs that open the relevant module.
- Projects needing attention and next deadlines panels.
- Existing CRM-to-project-workspace flow retained and improved.
- Responsive dashboard and navigation improvements.
- Optional relational Supabase foundation in `supabase-v4-foundation.sql`.

## Database approach

The current app continues to use `organisation_state`, so existing production data and workflows remain compatible.

`supabase-v4-foundation.sql` creates new relational tables with the `ment_` prefix and migrates project rows without deleting the JSON state. This is the first safe step toward replacing whole-state JSON saves with independent module records.

Before running the SQL:

1. Export a JSON backup from Ment.
2. Create a Supabase database backup.
3. Run the SQL in a staging or test project first.
4. Verify RLS with Admin, Manager, and Staff accounts.

Do not remove `organisation_state` yet. A later V4 data-adapter release will switch Projects and Tasks to the relational tables module by module.

## Deploy

Replace `index.html`, `app.js`, `styles.css`, and `cloud.js` in the existing repository. Keep the existing `supabase-config.js` and `assets/` folder.

