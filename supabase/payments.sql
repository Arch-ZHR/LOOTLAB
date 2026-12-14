-- Store the Stripe Checkout Session used for each paid card order.
-- A unique index prevents the same payment from being saved twice.
alter table public.orders
  add column if not exists stripe_session_id text;

-- PostgreSQL allows multiple NULL values, so existing Cash on Delivery orders remain valid.
create unique index if not exists orders_stripe_session_id_unique
  on public.orders (stripe_session_id);
