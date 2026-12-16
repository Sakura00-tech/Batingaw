# Batingaw — Supabase setup package

This package contains the existing Batingaw parish website files and the added Supabase security foundation.

## Important status
- A Supabase project has NOT yet been created or connected.
- `supabase-config.js` intentionally contains placeholders. Add the Project URL and browser-safe publishable key from your own Supabase project before running the site.
- The first administrator email prepared in `ADMIN-ACCOUNT-SETUP.txt` is `vcy25baliwag0@gmail.com`. You must register that email yourself and then promote its profile using the SQL instructions.
- No password is included or generated.

## Setup order
1. Follow `ADMIN-ACCOUNT-SETUP.txt` to create a Supabase project and configure the website.
2. Run `supabase-production-setup.sql` in Supabase SQL Editor.
3. Register the first admin email, confirm it, and run the admin promotion query.
4. Test with two ordinary accounts and one admin account before entering real client data.
5. Review `README-SUPABASE.md` for the modules that still need migration from localStorage/static content.

## Security
Never expose a Supabase `service_role` key or secret key in frontend code. Use the publishable/anon key with Row Level Security enabled. Existing demo/localStorage data is not automatically migrated.
