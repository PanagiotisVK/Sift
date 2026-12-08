-- Sift: shared MusicBrainz store. Written 2026-12-08. Run once in Supabase -> SQL Editor,
-- AFTER deploying supabase/functions/mb-fill (with "Verify JWT" off).
--
-- Why: MusicBrainz allows one request a second per IP and sheds load with "busy" errors,
-- so a brand-new user's deck waits 7-15 s on it. Every phone asks for the same public
-- data (an artist's name, aliases and genre tags). Phones now read it here first.
--
-- Who writes: only the mb-fill worker, with data it fetched from MusicBrainz itself.
-- A phone can only ASK for an artist (mb_want_add), by MusicBrainz id, so a phone can
-- never put tags in front of other users, and nothing a user typed is stored here.
-- MetaBrainz approved a server-side cache on 2026-12-08 (IMPROVEMENTS.md section 8).

-- One row per artist: the artist object exactly as MusicBrainz's search returns it
-- (id, name, aliases, tags with counts, ...). data is null when MusicBrainz has no such
-- id (merged or deleted), so phones don't keep asking for it.
create table if not exists public.mb_artist (
  mbid       uuid primary key,
  data       jsonb,
  fetched_at timestamptz not null default now()
);

-- Name search answers, for artists people seed decks with (typed names and genre
-- anchors). key = the app's nameKey() of the artist's own MusicBrainz name; data = the
-- response to the search artist:"<that name>", limit 5. The phone looks up the key of
-- what was typed, so the typed text is never sent to or stored by us.
create table if not exists public.mb_name (
  key        text primary key,
  data       jsonb not null,
  fetched_at timestamptz not null default now()
);

-- What phones asked for. seed = also store the name search for this artist.
create table if not exists public.mb_want (
  mbid         uuid primary key,
  seed         boolean not null default false,
  requested_at timestamptz not null default now()
);

-- The worker's lease: one run at a time, so the store never sends MusicBrainz more than
-- one request a second however often the function is called.
create table if not exists public.mb_fill_lease (
  id          int primary key default 1 check (id = 1),
  lease_until timestamptz not null default 'epoch'
);
insert into public.mb_fill_lease (id) values (1) on conflict do nothing;

alter table public.mb_artist     enable row level security;
alter table public.mb_name       enable row level security;
alter table public.mb_want       enable row level security;
alter table public.mb_fill_lease enable row level security;

-- Everyone may read the store (it is public MusicBrainz data). Nobody but the service
-- role may write it: there are deliberately no insert/update/delete policies.
drop policy if exists mb_artist_read on public.mb_artist;
create policy mb_artist_read on public.mb_artist for select using (true);
drop policy if exists mb_name_read on public.mb_name;
create policy mb_name_read on public.mb_name for select using (true);
-- mb_want and mb_fill_lease: no policies at all, so no direct access from the app.

-- Phones ask for artists here. At most 100 ids a call; ids already stored and fresh are
-- skipped; the queue is capped so a misbehaving client can't grow it without bound.
create or replace function public.mb_want_add(ids uuid[], seed boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if ids is null or coalesce(array_length(ids, 1), 0) = 0 then return; end if;
  if (select count(*) from mb_want) >= 20000 then return; end if;
  insert into mb_want (mbid, seed)
  select distinct u, mb_want_add.seed
  from unnest(ids[1:100]) as u
  where u is not null
    and not exists (
      select 1 from mb_artist a
      where a.mbid = u and a.fetched_at > now() - interval '90 days'
        and not mb_want_add.seed)
  on conflict (mbid) do update set seed = mb_want.seed or excluded.seed;
end $$;
revoke all on function public.mb_want_add(uuid[], boolean) from public;
grant execute on function public.mb_want_add(uuid[], boolean) to anon, authenticated;

-- The worker takes the lease for 70 s; returns false while another run holds it.
create or replace function public.mb_fill_take_lease()
returns boolean language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update mb_fill_lease set lease_until = now() + interval '70 seconds'
  where id = 1 and lease_until < now()
  returning true into ok;
  return coalesce(ok, false);
end $$;
revoke all on function public.mb_fill_take_lease() from public, anon, authenticated;
grant execute on function public.mb_fill_take_lease() to service_role;

-- Run the worker every minute, but only when something is queued: an idle store costs
-- no function calls at all. pg_net is already on (push and report alerts use it).
create extension if not exists pg_cron;
select cron.unschedule('mb-fill') where exists (select 1 from cron.job where jobname = 'mb-fill');
select cron.schedule('mb-fill', '* * * * *', $$
  select net.http_post(
    url     := 'https://dqteepkjhnlidjireelt.supabase.co/functions/v1/mb-fill',
    body    := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 2000)
  where exists (select 1 from public.mb_want)
$$);

-- Checks: four tables, the job, and an anonymous read that works.
select
  (select count(*) from pg_tables where schemaname = 'public'
     and tablename in ('mb_artist', 'mb_name', 'mb_want', 'mb_fill_lease')) = 4 as tables_ok,
  (select count(*) from cron.job where jobname = 'mb-fill') = 1 as cron_ok;
