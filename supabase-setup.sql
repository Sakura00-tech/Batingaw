-- BATINGAW / St. Augustine Parish - Supabase foundation + application tables
-- Run once in Supabase SQL Editor. Safe to re-run for the tables/policies in this file.
-- Never place a service_role key in browser code.

create extension if not exists pgcrypto;

-- AUTH PROFILES --------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'parishioner' check (role in ('parishioner','viewer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'parishioner')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- PARISH CONTENT: published items can be read publicly; only admins manage.
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(), title text not null,
  content text not null default '', status text not null default 'draft' check (status in ('draft','published','archived')),
  image_url text, publish_at timestamptz, created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(), title text not null,
  description text not null default '', location text, starts_at timestamptz, ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published','cancelled','archived')),
  image_url text, created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.mass_schedules (
  id uuid primary key default gen_random_uuid(), title text not null default 'Mass',
  schedule_date date, starts_at time, ends_at time, location text, language text,
  status text not null default 'published' check (status in ('draft','published','cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(), title text not null default '', description text default '',
  image_url text not null, status text not null default 'published' check (status in ('draft','published','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.parish_settings (
  id uuid primary key default gen_random_uuid(), setting_key text not null unique,
  setting_value jsonb not null default '{}'::jsonb, is_public boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- SUBMISSIONS / PERSONAL RECORDS --------------------------------------------
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  donor_name text, amount numeric(12,2), currency text not null default 'PHP',
  purpose text, payment_method text, reference_no text,
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  request_type text, full_name text, contact_number text, email text, details text,
  status text not null default 'pending' check (status in ('pending','in_progress','approved','rejected','completed','cancelled')),
  admin_notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.sacrament_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  sacrament_type text, applicant_name text, contact_number text, email text, requested_date date,
  status text not null default 'pending' check (status in ('pending','in_review','approved','rejected','completed')),
  admin_notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  requester_name text, intention text not null, is_anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','declined','prayed')),
  is_public boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  title text not null, body text not null default '', read_at timestamptz,
  created_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.cemetery_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  requester_name text, contact_number text, details text,
  status text not null default 'pending' check (status in ('pending','in_progress','approved','rejected','completed')),
  admin_notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), data jsonb not null default '{}'::jsonb
);
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key, actor_id uuid references auth.users(id) on delete set null,
  action text not null, table_name text not null, record_id text, details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- RLS: enable on every application table.
alter table public.profiles enable row level security;
alter table public.announcements enable row level security;
alter table public.events enable row level security;
alter table public.mass_schedules enable row level security;
alter table public.gallery enable row level security;
alter table public.parish_settings enable row level security;
alter table public.donations enable row level security;
alter table public.service_requests enable row level security;
alter table public.sacrament_requests enable row level security;
alter table public.prayer_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.cemetery_requests enable row level security;
alter table public.audit_logs enable row level security;

-- Remove policies by known names first, so rerunning this script is deterministic.
do $$ declare t text; p record; begin
  foreach t in array array['profiles','announcements','events','mass_schedules','gallery','parish_settings','donations','service_requests','sacrament_requests','prayer_requests','notifications','cemetery_requests','audit_logs'] loop
    for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
      execute format('drop policy if exists %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

-- Profiles: users see their own profile; admins can see/manage all profiles.
create policy profiles_read_self_or_admin on public.profiles for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy profiles_admin_update on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Public content: anonymous and signed-in visitors can read published rows.
create policy announcements_public_read on public.announcements for select to anon, authenticated using (status='published' or public.is_admin());
create policy announcements_admin_insert on public.announcements for insert to authenticated with check (public.is_admin());
create policy announcements_admin_update on public.announcements for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy announcements_admin_delete on public.announcements for delete to authenticated using (public.is_admin());

create policy events_public_read on public.events for select to anon, authenticated using (status='published' or public.is_admin());
create policy events_admin_insert on public.events for insert to authenticated with check (public.is_admin());
create policy events_admin_update on public.events for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy events_admin_delete on public.events for delete to authenticated using (public.is_admin());

create policy mass_public_read on public.mass_schedules for select to anon, authenticated using (status='published' or public.is_admin());
create policy mass_admin_insert on public.mass_schedules for insert to authenticated with check (public.is_admin());
create policy mass_admin_update on public.mass_schedules for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy mass_admin_delete on public.mass_schedules for delete to authenticated using (public.is_admin());

create policy gallery_public_read on public.gallery for select to anon, authenticated using (status='published' or public.is_admin());
create policy gallery_admin_insert on public.gallery for insert to authenticated with check (public.is_admin());
create policy gallery_admin_update on public.gallery for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy gallery_admin_delete on public.gallery for delete to authenticated using (public.is_admin());
create policy settings_public_read on public.parish_settings for select to anon, authenticated using (is_public or public.is_admin());
create policy settings_admin_insert on public.parish_settings for insert to authenticated with check (public.is_admin());
create policy settings_admin_update on public.parish_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy settings_admin_delete on public.parish_settings for delete to authenticated using (public.is_admin());

-- Private submissions: submitter can create/read their own; admin can manage all.
create policy donations_owner_or_admin_read on public.donations for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy donations_owner_insert on public.donations for insert to authenticated with check (user_id=(select auth.uid()) or public.is_admin());
create policy donations_admin_update on public.donations for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy donations_admin_delete on public.donations for delete to authenticated using (public.is_admin());

create policy service_owner_or_admin_read on public.service_requests for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy service_owner_insert on public.service_requests for insert to authenticated with check (user_id=(select auth.uid()) or public.is_admin());
create policy service_admin_update on public.service_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy service_admin_delete on public.service_requests for delete to authenticated using (public.is_admin());

create policy sacrament_owner_or_admin_read on public.sacrament_requests for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy sacrament_owner_insert on public.sacrament_requests for insert to authenticated with check (user_id=(select auth.uid()) or public.is_admin());
create policy sacrament_admin_update on public.sacrament_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy sacrament_admin_delete on public.sacrament_requests for delete to authenticated using (public.is_admin());

create policy prayer_owner_or_admin_read on public.prayer_requests for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy prayer_public_approved_read on public.prayer_requests for select to anon, authenticated using (is_public and status='approved');
create policy prayer_owner_insert on public.prayer_requests for insert to authenticated with check (user_id=(select auth.uid()) or public.is_admin());
create policy prayer_admin_update on public.prayer_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy prayer_admin_delete on public.prayer_requests for delete to authenticated using (public.is_admin());

create policy notifications_owner_read on public.notifications for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy notifications_admin_insert on public.notifications for insert to authenticated with check (public.is_admin());
create policy notifications_owner_update_read on public.notifications for update to authenticated using (user_id=(select auth.uid()) or public.is_admin()) with check (user_id=(select auth.uid()) or public.is_admin());
create policy notifications_admin_delete on public.notifications for delete to authenticated using (public.is_admin());

create policy cemetery_owner_or_admin_read on public.cemetery_requests for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy cemetery_owner_insert on public.cemetery_requests for insert to authenticated with check (user_id=(select auth.uid()) or public.is_admin());
create policy cemetery_admin_update on public.cemetery_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy cemetery_admin_delete on public.cemetery_requests for delete to authenticated using (public.is_admin());

create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_admin());
create policy audit_admin_insert on public.audit_logs for insert to authenticated with check (public.is_admin());

-- updated_at triggers
 do $$ declare t text; begin
  foreach t in array array['profiles','announcements','events','mass_schedules','gallery','parish_settings','donations','service_requests','sacrament_requests','prayer_requests','cemetery_requests'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Basic indexes for common filters and ownership checks.
create index if not exists announcements_status_created_idx on public.announcements(status, created_at desc);
create index if not exists events_status_start_idx on public.events(status, starts_at);
create index if not exists mass_schedules_status_date_idx on public.mass_schedules(status, schedule_date);
create index if not exists donations_user_created_idx on public.donations(user_id, created_at desc);
create index if not exists service_requests_user_created_idx on public.service_requests(user_id, created_at desc);
create index if not exists sacrament_requests_user_created_idx on public.sacrament_requests(user_id, created_at desc);
create index if not exists prayer_requests_user_created_idx on public.prayer_requests(user_id, created_at desc);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);
create index if not exists cemetery_requests_user_created_idx on public.cemetery_requests(user_id, created_at desc);

-- ADMIN PROMOTION (run separately after the target account has registered and confirmed email):
-- update public.profiles p set role='admin', updated_at=now()
-- from auth.users u where u.id=p.id and lower(u.email)=lower('YOUR_LOGIN_EMAIL');
