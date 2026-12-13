-- Licence admin: signing keys in Vault, requests with the two step flow. Run once in the SQL Editor of YOUR Supabase project
-- (after 03_licence_requests.sql). Safe to run again.

-- 1. the requests table gets the new columns and the new statuses
alter table public.licence_requests add column if not exists app          text;
alter table public.licence_requests add column if not exists confirmed_at timestamptz;
alter table public.licence_requests add column if not exists issued_at    timestamptz;
alter table public.licence_requests add column if not exists closed_at    timestamptz;
alter table public.licence_requests add column if not exists note         text;
update public.licence_requests set status = 'awaiting_payment' where status = 'pending';
update public.licence_requests set status = 'issued', issued_at = coalesce(issued_at, approved_at) where status = 'approved';
update public.licence_requests set app = case when plan in ('lite','starter','standard','premium') then 'royalstay' else 'pesa' end where app is null;
alter table public.licence_requests alter column status set default 'awaiting_payment';
-- awaiting_payment, confirming, ready_to_send, sending, issued, rejected, cancelled
alter table public.licence_requests drop constraint if exists licence_requests_status_check;
alter table public.licence_requests add constraint licence_requests_status_check
  check (status in ('awaiting_payment','confirming','ready_to_send','sending','issued','rejected','cancelled'));

-- 2. the PUBLIC key and its fingerprint. The private key is never in a table: it is in Vault (below).
create table if not exists public.licence_keys (
  id          text primary key,
  public_jwk  jsonb not null,
  fingerprint text not null,
  vault_name  text not null,
  status      text not null default 'active',     -- active, replaced
  created_at  timestamptz not null default now(),
  replaced_at timestamptz
);
alter table public.licence_keys enable row level security;
-- No policies on purpose: the anon key can do nothing here. Only the licence function (service role) reads and writes it.

-- 3. Vault access, for the service role only
create extension if not exists supabase_vault cascade;
create or replace function public.licence_vault_put(p_name text, p_secret text) returns uuid
  language plpgsql security definer set search_path = public, vault as $$
  begin return vault.create_secret(p_secret, p_name, 'Pesa and RoyalStay licence signing key'); end $$;
create or replace function public.licence_vault_get(p_name text) returns text
  language sql security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1 $$;
create or replace function public.licence_vault_delete(p_name text) returns void
  language sql security definer set search_path = public, vault as $$
  delete from vault.secrets where name = p_name $$;
revoke all on function public.licence_vault_put(text, text), public.licence_vault_get(text), public.licence_vault_delete(text) from public, anon, authenticated;
grant execute on function public.licence_vault_put(text, text), public.licence_vault_get(text), public.licence_vault_delete(text) to service_role;
