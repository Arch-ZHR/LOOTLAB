-- Store one cart row for each signed-in user.
create table if not exists public.carts (
  user_id uuid primary key default auth.uid()
    references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now()
);

-- Clear older access before granting only the cart actions listed below.
revoke all on table public.carts from public, anon, authenticated;

-- Turn on row-level security so each cart stays private.
alter table public.carts enable row level security;

-- Let signed-in users read only their own cart.
drop policy if exists "Users can read their own cart" on public.carts;
create policy "Users can read their own cart"
  on public.carts
  for select
  to authenticated
  using (user_id = auth.uid());

-- Let signed-in users create only their own cart.
drop policy if exists "Users can create their own cart" on public.carts;
create policy "Users can create their own cart"
  on public.carts
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- Let signed-in users update only their own cart.
drop policy if exists "Users can update their own cart" on public.carts;
create policy "Users can update their own cart"
  on public.carts
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Grant only read, create, and update access to signed-in users.
grant select, insert, update on table public.carts to authenticated;

-- Add the table to Supabase Realtime so open devices receive cart changes.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'carts'
  ) then
    alter publication supabase_realtime add table public.carts;
  end if;
  end;
$$;
