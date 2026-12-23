-- Run once in the SQL Editor of the same Supabase project as 07_pesa_orders.sql. Safe to run again.
-- Phone alerts: which phones listen for which shop, and the one key pair the service signs its messages with (made by the service itself on first use).
create table if not exists public.pesa_push (
  slug       text not null,
  endpoint   text not null,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now(),
  primary key (slug, endpoint)
);
-- who: the person signed in on that phone (chat alerts). boss: owner or manager, who also get order, refund and till alerts.
alter table public.pesa_push add column if not exists who text not null default '';
alter table public.pesa_push add column if not exists boss boolean not null default true;
create table if not exists public.pesa_push_state (
  k          text primary key,
  v          jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.pesa_push enable row level security;
alter table public.pesa_push_state enable row level security;
-- No policies on purpose: only the shop function (service role) can read or write these.
