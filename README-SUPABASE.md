# St. Augustine Parish — Green & White + Supabase Auth foundation

## Included
- Green / white / light-green visual theme and existing page animations.
- Supabase project URL + browser-safe publishable key must be added to `supabase-config.js` after creating your own project.
- Supabase Auth email/password login, parishioner sign-up, and password reset email.
- `supabase-setup.sql` creates `profiles`, assigns new users the `parishioner` role, and enables RLS.
- Existing UI pages remain as they were; not every page's records have been migrated to Supabase.

## Required setup (one time)
1. Open Supabase Dashboard for your project.
2. Go to SQL Editor, create a query, paste `supabase-setup.sql`, and run it.
3. In Authentication > URL Configuration, set your deployed website URL as Site URL and add your local/deployed URLs to Redirect URLs.
4. Register your own account using `public_register.html`.
5. Confirm your email if Supabase email confirmation is enabled.
6. In SQL Editor, promote your account to admin using the commented SQL at the bottom of `supabase-setup.sql`, replacing `YOUR_EMAIL_ADDRESS` with your own email.
7. Deploy the whole folder together. Do not open pages as `file://`; use a local web server or hosting.

## Security notes
- The publishable key is intended for browser use. Never add a `service_role` or secret key to frontend files.
- Admin UI role checks are not a security boundary. Protect every admin data table with RLS policies.
- Cemetery data is NOT yet migrated to Supabase and is NOT made private by this visual/Auth foundation. Do not store real cemetery or personal records in localStorage.
- Existing demo/localStorage content is not automatically imported.

## Admin-only content management
- Admin pages now guard add/save/delete actions to the `admin` role only.
- `viewer` and parishioner-facing public pages are view-only.
- Announcements, events/posts, Mass schedules, and other admin-managed sections are intended to be edited from admin pages only.
- This is a front-end control. Before using real parish data, create/migrate each content table in Supabase and apply RLS policies that allow writes only to admins. Hiding buttons or checking localStorage alone is not database security.


## Password recovery and deployment notes (v2)
- Password recovery is requested from `public_login.html` and uses Supabase Auth `resetPasswordForEmail`.
- Supabase Authentication > URL Configuration must include `https://sakura00-tech.github.io/Batingaw/public_login.html` in Redirect URLs.
- Configure a valid SMTP provider in Supabase if recovery messages are not delivered; the browser cannot force email delivery.
- The recovery link returns to `public_login.html`, where the user can set a new password.
- The Admin dashboard validates the current Supabase session and profile role; it no longer redirects based only on a stale localStorage session.


## Production security update
- Run `supabase-production-setup.sql` in the Supabase SQL Editor. It creates/updates the profiles foundation, a private `cemetery_records` table with owner/admin RLS, and an admin-managed `parish_content` table.
- `cemetery-supabase.js` replaces browser-local cemetery storage on the public Home page and Admin Requests page. A parishioner can insert only their own row and read only their own records; admins can read/update/delete all rows.
- `admin_content.html` is the admin-only content manager for announcements, posts, events, and prayers. Public announcements, events, and prayers are loaded read-only from Supabase.
- New accounts always receive `parishioner`; role escalation is not available in the registration form. Promote the first administrator using `ADMIN-ACCOUNT-SETUP.txt` after the intended account is registered.
- The CSS includes subtle motion and hover polish while retaining the green/white theme and respecting reduced-motion accessibility preferences.

## Before using with real client data
1. Run the production SQL and verify the policies in Supabase.
2. Register and promote the real admin account.
3. Test two separate parishioner accounts: each must see only their own cemetery rows. Test admin access separately.
4. Existing `localStorage` demo data is not automatically migrated. Import only verified records after making a backup.
5. Other modules such as service requests, donations, notifications, gallery, mass schedules, and some admin lists still contain legacy localStorage/static behavior and need their own table migration before those modules can be considered fully production-backed.
6. Test email confirmation, password reset, and GitHub Pages redirects in the actual Supabase project before client handover.
