-- Create the product catalog table and limit categories to the store's two categories.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('Anime', 'Gaming')),
  badge text,
  customizable boolean default false,
  price numeric(10, 3) not null,
  description text,
  image_front text,
  image_angle text,
  created_at timestamptz default now()
);

-- Add the 12 products currently shown in the LOOT LAB catalog.
insert into public.products (
  slug,
  name,
  category,
  badge,
  customizable,
  price,
  description,
  image_front,
  image_angle
)
values
  ('neon-controller-stand', 'Neon Controller Stand', 'Gaming', '3D Printed', false, 7.500, 'A clean landing spot for your player-one gear.', '/images/products/neon-controller-stand-front.webp', '/images/products/neon-controller-stand-angle.webp'),
  ('headset-dock-tower', 'Headset Dock Tower', 'Gaming', '3D Printed', false, 9.250, 'Give your headset its own place in the party.', '/images/products/headset-dock-tower-front.webp', '/images/products/headset-dock-tower-angle.webp'),
  ('sakura-figure-base', 'Sakura Figure Base', 'Anime', '3D Printed', false, 6.750, 'A layered display base for a favorite figure.', '/images/products/sakura-figure-base-front.webp', '/images/products/sakura-figure-base-angle.webp'),
  ('pixel-keycap-set', 'Pixel Keycap Set', 'Gaming', null, false, 4.500, 'A little extra pixel energy for your keyboard.', '/images/products/pixel-keycap-set-front.webp', '/images/products/pixel-keycap-set-angle.webp'),
  ('custom-gamer-nameplate', 'Custom Gamer Nameplate', 'Gaming', 'Customizable', true, 6.000, 'Your tag, built into a one-of-one desk piece.', '/images/products/custom-gamer-nameplate-front.webp', '/images/products/custom-gamer-nameplate-angle.webp'),
  ('lithophane-moon-lamp', 'Lithophane Moon Lamp', 'Anime', '3D Printed', false, 12.750, 'A soft-lit moon with detail in every layer.', '/images/products/lithophane-moon-lamp-front.webp', '/images/products/lithophane-moon-lamp-angle.webp'),
  ('dungeon-desk-diorama', 'Dungeon Desk Diorama', 'Gaming', '3D Printed', false, 14.500, 'A tiny world for the edge of your setup.', '/images/products/dungeon-desk-diorama-front.webp', '/images/products/dungeon-desk-diorama-angle.webp'),
  ('ronin-hoodie', 'Ronin Hoodie', 'Anime', null, false, 18.000, 'A heavyweight layer for late-night quests.', '/images/products/ronin-hoodie-front.webp', '/images/products/ronin-hoodie-angle.webp'),
  ('arcade-pin-pack', 'Arcade Pin Pack', 'Gaming', null, false, 3.750, 'Three little wins for your jacket or bag.', '/images/products/arcade-pin-pack-front.webp', '/images/products/arcade-pin-pack-angle.webp'),
  ('spirit-fox-poster', 'Spirit Fox Poster', 'Anime', null, false, 5.500, 'A vivid original illustration for your wall.', '/images/products/spirit-fox-poster-front.webp', '/images/products/spirit-fox-poster-angle.webp'),
  ('cable-dragon-organizer', 'Cable Dragon Organizer', 'Gaming', '3D Printed', false, 6.250, 'Tame the wires without losing the magic.', '/images/products/cable-dragon-organizer-front.webp', '/images/products/cable-dragon-organizer-angle.webp'),
  ('mana-potion-mug', 'Mana Potion Mug', 'Anime', null, false, 7.000, 'A playful refill for your next long session.', '/images/products/mana-potion-mug-front.webp', '/images/products/mana-potion-mug-angle.webp')
on conflict (slug) do nothing;

-- Let signed-out and signed-in visitors read products through the Supabase API.
grant select on table public.products to anon, authenticated;

-- Turn on row-level security so access follows the policy below.
alter table public.products enable row level security;

-- Allow everyone to read products, but add no write policies.
create policy "Anyone can read products"
  on public.products
  for select
  to anon, authenticated
  using (true);
