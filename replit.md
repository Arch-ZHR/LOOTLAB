# LOOT LAB

A Kuwait-focused storefront for original gamer and anime merch, locally 3D-printed decor, and personalizable nameplates.

## Run & Operate

- `pnpm --filter @workspace/loot-lab-storefront run dev` — run the LOOT LAB web app
- `pnpm --filter @workspace/loot-lab-storefront run typecheck` — typecheck the storefront
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-server run dev` — run the separate shared API service
- Storefront uses the owner's Supabase project for products, Auth, and user profiles.
- The browser client reads only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; never use Replit's built-in database or a service-role key.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Web: React, Vite, Tailwind CSS, Wouter
- Storefront icons: `lucide-react`
- Shared API server and database packages exist in the workspace but are not used by this storefront.

## Where things live

- `artifacts/loot-lab-storefront/` — runnable LOOT LAB storefront artifact
- `artifacts/loot-lab-storefront/src/` — storefront UI and theme
- `artifacts/loot-lab-storefront/src/products.js` — product catalog (12 original products)
- `artifacts/mockup-sandbox/` — source canvas design retained for reference

## Architecture decisions

- The storefront uses the shared Supabase client for products, profiles, account favorites, and signed-in order history; Row Level Security limits private rows to their owner.
- Cart data stays in browser localStorage. Guest favorites use localStorage; signing in imports them to the account's linked product favorites.
- Checkout remains a local demo confirmation. Signed-in orders are saved as item snapshots; guest orders are not saved. KNET and Cash on Delivery are display choices, not payment integrations.
- Inventory is not synchronized.

## Product

- Browse and search 12 original products, filter by Anime or Gaming, and save favorites.
- Personalize a nameplate, manage cart quantities, and complete a demo checkout.
- The target audience is gamers and anime fans aged 16–30 in Kuwait and the Gulf.

## User preferences

- Preserve the selected LOOT LAB mockup's design system and its clean, bold, playful, crafted personality.
- Keep the slogan “Built Layer by Layer, Loved Level by Level.”
- Keep neon glow to hover states and the primary CTA; keep the hero grid very faint and confined to the hero.

## Gotchas

- Payment selection and order placement are simulated in the browser; do not present them as real payment processing or fulfillment.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
