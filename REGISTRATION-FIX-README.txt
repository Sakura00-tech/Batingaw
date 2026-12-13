BATINGAW REGISTRATION FIX

What was fixed:
- Added the missing window.stAugRegister() function called by public_register.html.
- Validates required fields, password length, and password confirmation.
- Sends the signup request to Supabase Auth with full_name metadata.
- Shows a clear email-confirmation message when Supabase requires confirmation.
- Shows useful errors and restores the Create account button after completion.
- Keeps the existing website layout and Supabase configuration.

Deploy:
1. Back up your GitHub repository first.
2. Replace ONLY supabase-auth.js in the repository with this package's supabase-auth.js.
3. In Supabase Dashboard > SQL Editor, run fix_profiles_registration.sql.
4. Wait for GitHub Pages deployment to finish.
5. Open the registration page in a private/incognito tab and test.

Important:
- Do not publish any Supabase service_role/secret key in GitHub.
- New accounts are created with parishioner role by default; never let users choose admin during registration.
- This package does not create the admin account automatically.
