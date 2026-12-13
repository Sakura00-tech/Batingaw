# BATINGAW — Supabase setup and administrator onboarding

This project uses Supabase Auth. The SQL migration in `supabase-setup.sql` creates the profile foundation and application tables for announcements, events, Mass schedules, gallery, parish settings, donations, service requests, sacrament requests, prayer requests, notifications, cemetery requests, and audit logs. Row Level Security (RLS) is enabled with admin-only management policies.

## Important: do not run this against production until backed up
1. In Supabase Dashboard, create a database backup/export first.
2. Open SQL Editor and run the complete `supabase-setup.sql` file.
3. Confirm that the tables exist under Database → Tables and that RLS is enabled.
4. In Authentication → URL Configuration, add `https://sakura00-tech.github.io/Batingaw/public_login.html` to Redirect URLs.
5. Register the intended administrator account through `public_register.html`, verify its email, then run the promotion SQL below using that exact email.

## Promote the existing account to Admin
Run only after the account exists in Supabase Auth and its email is confirmed. Replace the placeholder with the intended login email:

```sql
update public.profiles p
set role = 'admin', updated_at = now()
from auth.users u
where u.id = p.id
  and lower(u.email) = lower('YOUR_LOGIN_EMAIL');

select u.email, p.role, p.id
from auth.users u
join public.profiles p on p.id = u.id
where lower(u.email) = lower('YOUR_LOGIN_EMAIL');
```

Expected role: `admin`. Never store a password in SQL, source code, or this README. The administrator should set their own password through Supabase Auth / password recovery.

## Security notes
- The browser publishable key in `supabase-config.js` is intended for client use. Never put a `service_role` or secret key in frontend files.
- Admin privileges are checked in the database through `public.is_admin()` and RLS, not merely by hiding buttons.
- New registrations are always assigned `parishioner`; users cannot self-select `admin`.
- This migration creates database structures and security policies. It does **not** by itself migrate existing browser `localStorage` records or automatically connect every HTML page to the new tables. Each page's data operations must be updated and tested against its corresponding table before using real parish data.
- The `data` JSONB columns allow page-specific metadata to be stored while the structured columns support common queries. Do not store payment card data or highly sensitive personal documents in these tables.
