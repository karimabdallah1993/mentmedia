# Ment Media OS — Cloud Setup

This version uses Supabase Authentication, PostgreSQL, and Row Level Security.

## 1. Create Supabase project
Create a new Supabase project.

## 2. Create the database
Open **SQL Editor**, paste `supabase-schema.sql`, and run it.
Copy the organisation UUID returned by the final insert.

## 3. Add users
In **Authentication → Users**, create each user with email and password.

Then add each user to `public.profiles` using their Authentication UUID and the organisation UUID:

```sql
insert into public.profiles
(id, organisation_id, email, full_name, role)
values
('AUTH_USER_UUID', 'ORGANISATION_UUID', 'user@mentads.com', 'User Name', 'Staff');
```

Available roles:
- Admin
- Manager
- Staff
- Freelancer

## 4. Configure the website
Open `supabase-config.js` and replace:

- `YOUR_SUPABASE_URL`
- `YOUR_SUPABASE_ANON_KEY`

Find both values in **Project Settings → API**.

Never place the service-role key in the website.

## 5. Deploy
Upload the whole folder to Netlify, Vercel, or another static hosting provider.

## Access model
- Admin: full access and user management
- Manager: operational access
- Staff: limited project/task access
- Freelancer: assigned tasks only

The database uses RLS so users can only access data from their organisation.
