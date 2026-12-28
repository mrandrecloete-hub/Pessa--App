-- Pesa log in from any device. Run once in the Pesa Supabase project, after 01_pesa_sync_table.sql and 09_pesa_mail.sql. Safe to run again.
-- The server never gets a password or a sync code. "vault" is the shop's connection, locked on the owner's device with a key made from the password.
create table if not exists public.pesa_accounts (
  email        text not null,
  name_key     text not null default '',        -- empty for the owner, the employee's name in small letters for staff
  salt         text not null,
  iters        int  not null,
  auth_hash    text not null,                   -- hash of a proof made from the password, never the password
  vault        jsonb not null,
  proof_hash   text not null,                   -- shows that a caller holds this shop's sync code
  user_id      text not null default '',
  fails        int not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (email, name_key)
);
create table if not exists public.pesa_account_codes (
  email text primary key, code_hash text not null, exp timestamptz not null, tries int not null default 0
);
create table if not exists public.pesa_account_log (
  id bigint generated always as identity primary key, who text not null, ip text not null default '', kind text not null, at timestamptz not null default now()
);
create index if not exists pesa_account_log_at_idx on public.pesa_account_log (at);
alter table public.pesa_accounts      enable row level security;
alter table public.pesa_account_codes enable row level security;
alter table public.pesa_account_log   enable row level security;
-- No policies on purpose: only the account function (service role) can read or write these.
revoke all on public.pesa_accounts, public.pesa_account_codes, public.pesa_account_log from anon, authenticated;

create or replace function public.pesa_account_take(p_who text, p_ip text, p_kind text, p_max_who int, p_max_ip int, p_max_day int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare d timestamptz := now() - interval '24 hours';
begin
  perform pg_advisory_xact_lock(727402);
  delete from public.pesa_account_log where at < now() - interval '2 days';
  delete from public.pesa_account_codes where exp < now() - interval '1 day';
  if (select count(*) from public.pesa_account_log where at > d and kind = p_kind) >= p_max_day then return false; end if;
  if (select count(*) from public.pesa_account_log where at > d and who = p_who and kind = p_kind) >= p_max_who then return false; end if;
  if p_ip <> '' and (select count(*) from public.pesa_account_log where at > d and ip = p_ip and kind = p_kind) >= p_max_ip then return false; end if;
  insert into public.pesa_account_log (who, ip, kind) values (p_who, p_ip, p_kind);
  return true;
end $$;
create or replace function public.pesa_account_code_try(p_email text) returns text language sql security definer set search_path = '' as $$
  update public.pesa_account_codes set tries = tries + 1 where email = p_email and tries < 5 and exp > now() returning code_hash;
$$;
-- One try at a password: counted before it is checked, so tries sent together cannot slip past. 8 tries, then 15 minutes' wait.
create or replace function public.pesa_account_try(p_email text, p_name text)
returns setof public.pesa_accounts language plpgsql security definer set search_path = '' as $$
begin
  update public.pesa_accounts set fails = 0, locked_until = null where email = p_email and name_key = p_name and locked_until < now();
  return query update public.pesa_accounts set fails = fails + 1, locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' else locked_until end
    where email = p_email and name_key = p_name and locked_until is null returning *;
end $$;
revoke all on function public.pesa_account_take(text, text, text, int, int, int) from public, anon, authenticated;
revoke all on function public.pesa_account_code_try(text) from public, anon, authenticated;
revoke all on function public.pesa_account_try(text, text) from public, anon, authenticated;
grant execute on function public.pesa_account_take(text, text, text, int, int, int) to service_role;
grant execute on function public.pesa_account_code_try(text) to service_role;
grant execute on function public.pesa_account_try(text, text) to service_role;
