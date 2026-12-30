-- Bank details on request: a customer asks, the owner of the product releases, and only that customer's device can see the account, for a limited time.
-- Run once in the SQL Editor of the Pesa Supabase project, after 05_licence_admin.sql. Safe to run again.
-- The account itself is NEVER in this file, in the code or in a table. It is one encrypted Vault secret named mula_bank_details, saved by hand on the server:
--   {"accountName":"","bankName":"","accountNumber":"","branchCode":"","accountType":""}
create table if not exists public.bank_requests (
  id text primary key, app text not null, business text not null, person text not null, phone text not null default '', email text not null default '', ref text not null default '',
  secret_hash text not null, ip_hash text not null default '', status text not null default 'pending' check (status in ('pending','released','refused','locked')),
  until timestamptz, seen integer not null default 0, seen_at timestamptz, created_at timestamptz not null default now(), decided_at timestamptz
);
create index if not exists bank_requests_created_idx on public.bank_requests (created_at desc);
alter table public.bank_requests enable row level security;
revoke all on public.bank_requests from anon, authenticated;
-- No policies on purpose: only the bank function (service role) reads or writes it.
create or replace function public.bank_request_add(p jsonb, p_ip_day int, p_all_day int, p_waiting int) returns text
  language plpgsql security definer set search_path = public as $$
  begin
    perform pg_advisory_xact_lock(73110613);
    if exists (select 1 from bank_requests where id = p->>'id') then return 'exists'; end if;
    if coalesce(p->>'ip_hash', '') <> '' and (select count(*) from bank_requests where ip_hash = p->>'ip_hash' and created_at > now() - interval '1 day') >= p_ip_day then return 'limit'; end if;
    if (select count(*) from bank_requests where created_at > now() - interval '1 day') >= p_all_day then return 'limit'; end if;
    if (select count(*) from bank_requests where status = 'pending') >= p_waiting then return 'limit'; end if;
    insert into bank_requests (id, app, business, person, phone, email, ref, secret_hash, ip_hash)
      values (p->>'id', p->>'app', p->>'business', p->>'person', p->>'phone', p->>'email', p->>'ref', p->>'secret_hash', coalesce(p->>'ip_hash', ''));
    return 'ok';
  end $$;
revoke all on function public.bank_request_add(jsonb, int, int, int) from public, anon, authenticated;
grant execute on function public.bank_request_add(jsonb, int, int, int) to service_role;
