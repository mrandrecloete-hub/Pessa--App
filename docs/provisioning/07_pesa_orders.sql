-- Run once in the SQL Editor of the same Supabase project as 04_pesa_shops.sql. Safe to run again.
-- Orders placed on live Pesa Shop pages, the customers' optional PIN accounts, and the shop's pay link.
alter table public.pesa_shops add column if not exists payurl text not null default '';
create table if not exists public.pesa_orders (
  slug        text not null,
  ref         text not null,
  name        text not null,
  phone       text not null,
  items       jsonb not null default '[]'::jsonb,
  total       numeric not null default 0,
  get_how     text not null default '',
  pay         text not null default '',
  area        text not null default '',
  fee         numeric not null default 0,
  note        text not null default '',
  status      text not null default 'received',
  history     jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (slug, ref)
);
create index if not exists pesa_orders_phone_idx on public.pesa_orders (slug, phone, created_at);
alter table public.pesa_orders enable row level security;
create table if not exists public.pesa_customers (
  slug         text not null,
  phone        text not null,
  pin_hash     text not null,
  fails        int not null default 0,
  locked_until timestamptz,
  created_at   timestamptz not null default now(),
  primary key (slug, phone)
);
alter table public.pesa_customers enable row level security;
-- No policies on purpose: only the shop function (service role) can read or write these.
