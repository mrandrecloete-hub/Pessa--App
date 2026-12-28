-- Pesa email: shops send documents from the pesanamibia.com address through the mail function. Run once in the same Supabase project as the licence server. Safe to run again.
-- No customer address and no message is kept here: only which shop sent, and when, so the daily limits can be counted.
create table if not exists public.pesa_mail_shops (
  email      text primary key,                  -- the shop's own confirmed address: replies go there
  shop       text not null default '',
  blocked    boolean not null default false,    -- set this to true to stop a shop from sending
  created_at timestamptz not null default now()
);
create table if not exists public.pesa_mail_tokens (
  token_hash text primary key,                  -- SHA-256 of the private token kept on the device. The token itself is never stored
  email      text not null references public.pesa_mail_shops (email) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists pesa_mail_tokens_email_idx on public.pesa_mail_tokens (email);
create table if not exists public.pesa_mail_codes (
  email      text primary key,
  code_hash  text not null,
  exp        timestamptz not null,
  tries      int not null default 0
);
create table if not exists public.pesa_mail_log (
  id   bigint generated always as identity primary key,
  who  text not null,                           -- a one way hash of the shop's address
  ip   text not null default '',                -- a one way hash of the network address
  kind text not null,                           -- code or send
  at   timestamptz not null default now()
);
create index if not exists pesa_mail_log_at_idx on public.pesa_mail_log (at);
alter table public.pesa_mail_shops  enable row level security;
alter table public.pesa_mail_tokens enable row level security;
alter table public.pesa_mail_codes  enable row level security;
alter table public.pesa_mail_log    enable row level security;
-- No policies on purpose: only the mail function (service role) can read or write these.

-- Takes one place in the limits, or says which limit is full. One at a time, so two sends can never both take the last place.
create or replace function public.pesa_mail_take(p_who text, p_ip text, p_kind text, p_max_who int, p_max_ip int, p_max_day int, p_max_month int)
returns text language plpgsql security definer set search_path = '' as $$
declare d timestamptz := now() - interval '24 hours';
begin
  perform pg_advisory_xact_lock(727401);
  delete from public.pesa_mail_log where at < now() - interval '32 days';
  delete from public.pesa_mail_codes where exp < now() - interval '1 day';
  if (select count(*) from public.pesa_mail_log where at > d) >= p_max_day then return 'service_full'; end if;
  if (select count(*) from public.pesa_mail_log where at > now() - interval '31 days') >= p_max_month then return 'service_full'; end if;
  if (select count(*) from public.pesa_mail_log where at > d and who = p_who and kind = p_kind) >= p_max_who then return 'shop_limit'; end if;
  if p_ip <> '' and (select count(*) from public.pesa_mail_log where at > d and ip = p_ip and kind = p_kind) >= p_max_ip then return 'shop_limit'; end if;
  insert into public.pesa_mail_log (who, ip, kind) values (p_who, p_ip, p_kind);
  return 'ok';
end $$;
-- Counts one try at a code and gives back what it must match. After 5 tries, or when it is too old, nothing comes back.
create or replace function public.pesa_mail_try(p_email text) returns text language sql security definer set search_path = '' as $$
  update public.pesa_mail_codes set tries = tries + 1 where email = p_email and tries < 5 and exp > now() returning code_hash;
$$;
revoke all on function public.pesa_mail_take(text, text, text, int, int, int, int) from public, anon, authenticated;
revoke all on function public.pesa_mail_try(text) from public, anon, authenticated;
grant execute on function public.pesa_mail_take(text, text, text, int, int, int, int) to service_role;
grant execute on function public.pesa_mail_try(text) to service_role;
