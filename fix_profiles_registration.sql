-- Batingaw: verify/fix profile creation and self-read access.
-- Run in Supabase SQL Editor. Does not delete users or profile rows.
begin;

grant usage on schema public to authenticated;
grant select on table public.profiles to authenticated;
alter table public.profiles enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles'
      and policyname='Users can read own profile'
  ) then
    create policy "Users can read own profile"
      on public.profiles for select to authenticated
      using (auth.uid() = id);
  end if;
end $$;

-- Signup trigger: creates a parishioner profile for each new Auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'parishioner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Recreate only this named trigger; existing users and profiles remain untouched.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

commit;

-- Verify the trigger exists and profile table grants/policies.
select trigger_name, event_manipulation
from information_schema.triggers
where event_object_schema='auth'
  and event_object_table='users'
  and trigger_name='on_auth_user_created';

select grantee, privilege_type
from information_schema.role_table_grants
where table_schema='public' and table_name='profiles'
  and grantee='authenticated';

select policyname, cmd, roles, qual
from pg_policies
where schemaname='public' and tablename='profiles';
