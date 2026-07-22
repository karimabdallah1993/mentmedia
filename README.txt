MENT V3.1 FOUNDATION

Included:
- Project Workspace with Overview, Tasks, Finance, and Activity tabs.
- Task assignment and task status notifications.
- Due-within-24-hours and overdue reminders.
- Login and logout activity logging.
- Explicit equipment deletion activity logging.
- Notification priorities.
- Mobile workspace improvements.
- Security review SQL file.

Deployment:
1. Back up the current project.
2. Replace app.js, cloud.js, index.html, and styles.css.
3. Redeploy on Vercel.
4. Test Admin and Manager accounts.
5. Run security-review.sql separately in Supabase only after reviewing it.
6. Enable Leaked Password Protection from the Supabase dashboard.


MENT V3.2 ADDITIONS
- CRM page with clients, contacts, projects, revenue, and outstanding balances.
- Client profile modal.
- Executive Dashboard summary.
- Professional vendor rating dimensions.
- Clients included in backup, restore, local storage, and cloud state.


MENT V3.3 BRANDED CRM
- Added PepsiCo, Club One and 90 Apex Mall as default CRM clients without deleting existing data.
- Added logo, identity colors, brand font, tagline, company brief and Careers section.
- Added editable website, Careers URL, logo URL and branding fields.
- 90 Apex Mall uses a controlled placeholder identity until the approved client kit is supplied.
- Club One uses a fallback identity until its approved guidelines are supplied.
- PepsiCo points to the official careers website; approved public assets should still be used for external delivery.


MENT V3.4 SUPABASE CRM
1. Run supabase-crm.sql in Supabase SQL Editor.
2. Deploy index.html, app.js, cloud.js and styles.css to Vercel.
3. Sign in as Admin and open CRM.
4. Press Sync CRM once. The three default clients will be inserted into Supabase and shown to all organisation users.
5. Future client create/edit/delete actions are saved directly in the clients table.
6. Existing project/task/equipment data is not deleted.
