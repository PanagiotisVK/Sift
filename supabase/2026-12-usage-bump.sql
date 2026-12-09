-- ============================================================
-- usage_daily: make the counters actually count (2026-12-08)
-- ============================================================
-- The bug: the app inserted the day's row, then UPDATEd it on every later save.
-- usage_daily deliberately has no SELECT policy (clients must never read usage),
-- and an UPDATE whose WHERE reads columns needs the row to be SELECT-visible, so
-- every later save silently changed 0 rows. Only each device-day's FIRST save
-- landed: devices per day were right, but swipes and loves stayed near 0, and
-- updated_at was the first open of the day, not the last.
--
-- The fix: the app calls this one security-definer upsert instead. Counts only
-- go up (greatest), so a stale or replayed save can't lower them. first_at keeps
-- when the device first showed up that day ("anyone new since the post?");
-- updated_at now moves with the last save.
--
-- Safe to run more than once. Old app builds keep using insert/update and still
-- record their first save of the day, exactly as before.

alter table public.usage_daily add column if not exists first_at timestamptz;
-- Until today updated_at WAS the first save, so it is the right backfill.
update public.usage_daily set first_at = updated_at where first_at is null;
alter table public.usage_daily alter column first_at set default now();

create or replace function public.usage_bump(r jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  d    date := (r->>'day')::date;
  dev  text := r->>'device';
  plat text := r->>'platform';
begin
  -- The insert policy already lets any client write a row; these limits keep a
  -- bad or hostile call from writing nonsense through the definer function.
  if d is null or d < current_date - 2 or d > current_date + 2 then return; end if;
  if dev is null or dev !~ '^[A-Za-z0-9_-]{8,64}$' then return; end if;
  if plat is not null and plat not in ('ios', 'web', 'pwa') then plat := null; end if;

  insert into public.usage_daily as u
    (day, device, platform, opens, swipes, loves, heards,
     decks_sent, deck_opens, daily_done, first_at, updated_at)
  values
    (d, dev, plat,
     least(greatest(coalesce((r->>'opens')::int, 0), 0), 100000),
     least(greatest(coalesce((r->>'swipes')::int, 0), 0), 100000),
     least(greatest(coalesce((r->>'loves')::int, 0), 0), 100000),
     least(greatest(coalesce((r->>'heards')::int, 0), 0), 100000),
     least(greatest(coalesce((r->>'decks_sent')::int, 0), 0), 100000),
     least(greatest(coalesce((r->>'deck_opens')::int, 0), 0), 100000),
     least(greatest(coalesce((r->>'daily_done')::int, 0), 0), 100000),
     now(), now())
  on conflict (day, device) do update set
    platform   = coalesce(excluded.platform, u.platform),
    opens      = greatest(u.opens,      excluded.opens),
    swipes     = greatest(u.swipes,     excluded.swipes),
    loves      = greatest(u.loves,      excluded.loves),
    heards     = greatest(u.heards,     excluded.heards),
    decks_sent = greatest(u.decks_sent, excluded.decks_sent),
    deck_opens = greatest(u.deck_opens, excluded.deck_opens),
    daily_done = greatest(u.daily_done, excluded.daily_done),
    updated_at = now();
end;
$$;

grant execute on function public.usage_bump(jsonb) to anon, authenticated;

-- Check: should list usage_bump with security definer = true.
select proname, prosecdef from pg_proc where proname = 'usage_bump';
