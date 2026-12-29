-- Room calendars: which nights of a RoyalStay room are taken, shared with Airbnb, Booking.com and other sites by a private link. Dates and links only, no guest names.
-- Run once in the SQL Editor of the Pesa Supabase project. Safe to run again.
create table if not exists public.room_calendars (
  token text primary key, owner text not null, room text not null, site text not null, url text not null default '',
  busy jsonb not null default '[]', ev jsonb not null default '[]', sent jsonb not null default '[]',
  at timestamptz, tried_at timestamptz, err text not null default '', seen_at timestamptz,
  ip_hash text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists room_calendars_owner_idx on public.room_calendars (owner);
create index if not exists room_calendars_room_idx on public.room_calendars (room);
alter table public.room_calendars enable row level security;
revoke all on public.room_calendars from anon, authenticated;
-- No policies on purpose: only the calendar function (service role) reads or writes it.

create or replace function public.cal_room_of(p_token text) returns setof public.room_calendars
  language sql stable security definer set search_path = public as $$
  select c.* from room_calendars c where c.room = (select room from room_calendars where token = p_token) $$;

-- the rooms of one lodge in one step; a changed link starts afresh
create or replace function public.cal_save(p_owner text, p_feeds jsonb, p_ip text, p_ip_day int, p_all_day int) returns text
  language plpgsql security definer set search_path = public as $$
  begin
    perform pg_advisory_xact_lock(73110612);
    if exists (select 1 from room_calendars c join jsonb_array_elements(p_feeds) f on f->>'token' = c.token where c.owner <> p_owner) then return 'refused'; end if;
    if jsonb_array_length(p_feeds) > 0 and not exists (select 1 from room_calendars where owner = p_owner) then
      if p_ip <> '' and (select count(distinct owner) from room_calendars where ip_hash = p_ip and created_at > now() - interval '1 day') >= p_ip_day then return 'limit'; end if;
      if (select count(distinct owner) from room_calendars where created_at > now() - interval '1 day') >= p_all_day then return 'limit'; end if;
    end if;
    if (select count(*) from room_calendars where owner = p_owner) > 600 then return 'limit'; end if;
    insert into room_calendars as c (token, owner, room, site, url, busy, ip_hash)
      select f->>'token', p_owner, f->>'room', f->>'site', coalesce(f->>'url', ''), f->'busy', coalesce(p_ip, '') from jsonb_array_elements(p_feeds) f
      on conflict (token) do update set busy = excluded.busy, updated_at = now(), url = excluded.url,
        ev = case when c.url = excluded.url then c.ev else '[]'::jsonb end, at = case when c.url = excluded.url then c.at end,
        tried_at = case when c.url = excluded.url then c.tried_at end, err = case when c.url = excluded.url then c.err else '' end;
    return 'ok';
  end $$;
revoke all on function public.cal_room_of(text), public.cal_save(text, jsonb, text, int, int) from public, anon, authenticated;
grant execute on function public.cal_room_of(text), public.cal_save(text, jsonb, text, int, int) to service_role;
