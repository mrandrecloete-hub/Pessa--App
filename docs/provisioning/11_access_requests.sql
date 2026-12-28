-- Access requests: a new business asks to use Pesa or RoyalStay, the owner of the product approves, and the app opens by itself.
-- Run once in the SQL Editor of the Pesa Supabase project, after 05_licence_admin.sql (it signs the pass with the same key). Safe to run again.
create table if not exists public.access_requests (
  id text primary key, app text not null, business text not null, person text not null, phone text not null default '', email text not null default '',
  channel text not null, terms text not null, lang text not null default 'en', secret_hash text not null, ip_hash text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','refused')),
  days integer, exp text, pass text, open_hash text, open_uses integer not null default 0, open_until timestamptz, note text not null default '',
  created_at timestamptz not null default now(), decided_at timestamptz
);
create index if not exists access_requests_created_idx on public.access_requests (created_at desc);
create index if not exists access_requests_open_idx on public.access_requests (open_hash);
alter table public.access_requests enable row level security;
revoke all on public.access_requests from anon, authenticated;
-- No policies on purpose: only the access function (service role) reads or writes it.

-- a new request, counted and saved in one step so many at once cannot slip past the limits
create or replace function public.access_request_add(p jsonb, p_ip_day int, p_all_day int, p_waiting int) returns text
  language plpgsql security definer set search_path = public as $$
  begin
    perform pg_advisory_xact_lock(73110611);
    if exists (select 1 from access_requests where id = p->>'id') then return 'exists'; end if;
    if coalesce(p->>'ip_hash', '') <> '' and (select count(*) from access_requests where ip_hash = p->>'ip_hash' and created_at > now() - interval '1 day') >= p_ip_day then return 'limit'; end if;
    if (select count(*) from access_requests where created_at > now() - interval '1 day') >= p_all_day then return 'limit'; end if;
    if (select count(*) from access_requests where status = 'pending') >= p_waiting then return 'limit'; end if;
    insert into access_requests (id, app, business, person, phone, email, channel, terms, lang, secret_hash, ip_hash)
      values (p->>'id', p->>'app', p->>'business', p->>'person', p->>'phone', p->>'email', p->>'channel', p->>'terms', p->>'lang', p->>'secret_hash', coalesce(p->>'ip_hash', ''));
    return 'ok';
  end $$;
-- an approval link opens the app a few times only (another browser, the installed app), then it is used up
create or replace function public.access_open(p_hash text, p_max int) returns setof public.access_requests
  language sql security definer set search_path = public as $$
  update access_requests set open_uses = open_uses + 1 where open_hash = p_hash and status = 'approved' and open_uses < p_max and open_until > now() returning * $$;
revoke all on function public.access_request_add(jsonb, int, int, int), public.access_open(text, int) from public, anon, authenticated;
grant execute on function public.access_request_add(jsonb, int, int, int), public.access_open(text, int) to service_role;
