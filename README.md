# St. Augustine Parish — Flat Public + Admin Project

All page files are placed directly in this package root — no `admin/` or `public/` folders.

Public pages use the `public_` prefix. Admin pages use the `admin_` prefix so every HTML file can appear together without filename collisions.

Admin: `admin_admin-login.html`
Admin History: `admin_history.html`
Public: `public_index.html`

This is a front-end/UI project. Demo content is intentionally non-official.

Typography: Arial for general UI; Times New Roman for formal/serif headings.


Login/Logout History: Admin Login records the login time in browser localStorage. The Sign Out link records logout time. Open Admin > History to view the records.


## Updated Login Accounts
Only one login page is used: `public_login.html`.

- Public/User: `parishioner@staaugustine.com` / `Parishioner123`
- Admin: `admin` / `admin123` — full admin access
- View Only: `viewer` / `viewer123` — can open admin pages but editing controls are disabled

This remains a front-end prototype using browser localStorage.
