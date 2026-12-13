-- Save a signed-in user's favorite products.
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  product_id uuid not null
    references public.products(id) on delete cascade,
  created_at timestamptz default now(),
  unique (user_id, product_id)
);

-- Save a copy of each order so later product changes do not change past orders.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  order_ref text not null,
  items jsonb not null,
  subtotal numeric(10, 3) not null,
  area text,
  delivery_method text,
  payment_method text,
  status text default 'Received',
  created_at timestamptz default now()
);

-- Clear any older table permissions before granting the exact access below.
revoke all on table public.favorites from public, anon, authenticated;
revoke all on table public.orders from public, anon, authenticated;

-- Turn on row-level security so each user's rows stay private.
alter table public.favorites enable row level security;
alter table public.orders enable row level security;

-- Let signed-in users read only their own favorites.
drop policy if exists "Users can read their own favorites" on public.favorites;
create policy "Users can read their own favorites"
  on public.favorites
  for select
  to authenticated
  using (user_id = auth.uid());

-- Let signed-in users add favorites only for themselves.
drop policy if exists "Users can add their own favorites" on public.favorites;
create policy "Users can add their own favorites"
  on public.favorites
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- Let signed-in users remove only their own favorites.
drop policy if exists "Users can delete their own favorites" on public.favorites;
create policy "Users can delete their own favorites"
  on public.favorites
  for delete
  to authenticated
  using (user_id = auth.uid());

-- Let signed-in users read only their own orders.
drop policy if exists "Users can read their own orders" on public.orders;
create policy "Users can read their own orders"
  on public.orders
  for select
  to authenticated
  using (user_id = auth.uid());

-- Let signed-in users add orders only for themselves.
drop policy if exists "Users can add their own orders" on public.orders;
create policy "Users can add their own orders"
  on public.orders
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- Grant only the actions allowed by the policies above.
grant select, insert, delete on table public.favorites to authenticated;
grant select, insert on table public.orders to authenticated;
