-- St. Augustine Parish: minimal Supabase Auth profile foundation
-- Run this in Supabase Dashboard > SQL Editor.
-- New signups receive the parishioner role. Never allow users to self-assign admin.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'parishioner'
    check (role in ('parishioner','viewer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select to authenticated
using (auth.uid() = id);

-- Profile edits and role changes are intentionally not granted to clients.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'parishioner')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- After creating your own account, promote its profile to admin from SQL Editor:
-- update public.profiles set role = 'admin' where id = (
--   select id from auth.users where email = 'YOUR_EMAIL_ADDRESS'
-- );
--
-- IMPORTANT: This is only the Auth/profile foundation. Cemetery records and all
-- other sensitive tables still need their own schema + strict RLS policies.

-- Example policy template for each admin-managed content table after it exists:
-- Replace public.announcements with the actual table name.
-- Enable RLS on that table, allow public SELECT if the content is public,
-- and restrict INSERT/UPDATE/DELETE to authenticated admins:
--
-- alter table public.announcements enable row level security;
-- create policy "Public can view announcements" on public.announcements
--   for select to anon, authenticated using (true);
-- create policy "Admins can insert announcements" on public.announcements
--   for insert to authenticated with check (
--     exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
--   );
-- create policy "Admins can update announcements" on public.announcements
--   for update to authenticated using (
--     exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
--   ) with check (
--     exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
--   );
-- create policy "Admins can delete announcements" on public.announcements
--   for delete to authenticated using (
--     exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
--   );
