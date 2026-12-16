-- BATINGAW / ST. AUGUSTINE PARISH — production security foundation
-- Run in Supabase Dashboard > SQL Editor after reviewing existing tables.
-- New signups are parishioners by default. Never expose service_role keys in the browser.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'parishioner' check (role in ('parishioner','viewer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
grant select on public.profiles to authenticated;
drop policy if exists "Profiles: read own" on public.profiles;
create policy "Profiles: read own" on public.profiles for select to authenticated using (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,full_name,role)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),'parishioner')
  on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- SECURITY DEFINER avoids RLS recursion when checking an admin's role.
create or replace function public.is_batingaw_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function public.is_batingaw_admin() from public;
grant execute on function public.is_batingaw_admin() to anon, authenticated;

-- Cemetery: private per account. Admin can view/edit/delete every row.
create table if not exists public.cemetery_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  reference text not null unique,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cemetery_records_owner_created_idx on public.cemetery_records(owner_id,created_at desc);
alter table public.cemetery_records enable row level security;
revoke all on public.cemetery_records from anon;
grant select,insert,update,delete on public.cemetery_records to authenticated;
drop policy if exists "Cemetery: owner or admin reads" on public.cemetery_records;
create policy "Cemetery: owner or admin reads" on public.cemetery_records for select to authenticated
using (owner_id = (select auth.uid()) or public.is_batingaw_admin());
drop policy if exists "Cemetery: owner creates own" on public.cemetery_records;
create policy "Cemetery: owner creates own" on public.cemetery_records for insert to authenticated
with check (owner_id = (select auth.uid()));
drop policy if exists "Cemetery: admin updates" on public.cemetery_records;
create policy "Cemetery: admin updates" on public.cemetery_records for update to authenticated
using (public.is_batingaw_admin()) with check (public.is_batingaw_admin());
drop policy if exists "Cemetery: admin deletes" on public.cemetery_records;
create policy "Cemetery: admin deletes" on public.cemetery_records for delete to authenticated
using (public.is_batingaw_admin());

-- Public-facing content. Anyone can read published content; only admins can write.
create table if not exists public.parish_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('announcement','post','event','prayer')),
  title text not null,
  body text not null default '',
  image_url text,
  event_date timestamptz,
  is_published boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists parish_content_type_date_idx on public.parish_content(content_type,is_published,created_at desc);
alter table public.parish_content enable row level security;
grant select on public.parish_content to anon, authenticated;
grant insert,update,delete on public.parish_content to authenticated;
drop policy if exists "Parish content: public reads published" on public.parish_content;
create policy "Parish content: public reads published" on public.parish_content for select to anon,authenticated
using (is_published = true or public.is_batingaw_admin());
drop policy if exists "Parish content: admins insert" on public.parish_content;
create policy "Parish content: admins insert" on public.parish_content for insert to authenticated
with check (public.is_batingaw_admin() and (created_by is null or created_by = (select auth.uid())));
drop policy if exists "Parish content: admins update" on public.parish_content;
create policy "Parish content: admins update" on public.parish_content for update to authenticated
using (public.is_batingaw_admin()) with check (public.is_batingaw_admin());
drop policy if exists "Parish content: admins delete" on public.parish_content;
create policy "Parish content: admins delete" on public.parish_content for delete to authenticated
using (public.is_batingaw_admin());

-- After the intended owner has registered and confirmed email, replace the email below.
-- This is the only step that grants the first administrator.
-- update public.profiles p set role='admin', updated_at=now()
-- from auth.users u where p.id=u.id and lower(u.email)=lower('YOUR_ADMIN_EMAIL');

-- IMPORTANT: Existing localStorage demo data is not migrated automatically.
-- Back up and manually import verified production records before launch.
