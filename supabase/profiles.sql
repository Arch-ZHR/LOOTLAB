-- Create one profile row for each user, with safe choices for mascot and badge settings.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_pose text default 'welcome'
    check (avatar_pose in ('welcome', 'thinking', 'correct', 'wrong', 'loading', 'results')),
  glow_color text default 'magenta'
    check (glow_color in ('magenta', 'cyan', 'gold', 'purple', 'green')),
  badge_shape text default 'circle'
    check (badge_shape in ('circle', 'hexagon', 'pixel')),
  title text default 'Loot Hunter',
  checkout_name text,
  checkout_phone text,
  checkout_area text,
  checkout_delivery text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Turn on row-level security so profile access is controlled by the policies below.
alter table public.profiles enable row level security;

-- Let signed-in users read only their own profile.
create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid());

-- Let signed-in users update only their own profile and keep its owner ID unchanged.
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Give signed-in users only the table permissions needed for reading and updating.
grant select, update on table public.profiles to authenticated;

-- Create a function that adds a profile when Supabase creates a new auth user.
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name')
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Run the profile function after each new user is added to auth.users.
drop trigger if exists on_auth_user_created_create_profile on auth.users;
create trigger on_auth_user_created_create_profile
  after insert on auth.users
  for each row
  execute function public.create_profile_for_new_user();
