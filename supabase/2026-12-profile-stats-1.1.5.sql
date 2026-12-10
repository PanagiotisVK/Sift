-- Sift 1.1.5: a few counts on a profile for friends to see (songs swiped, current
-- streak, badges earned). The app writes {"sw": n, "st": n, "bd": n} and reads nothing
-- from it but numbers.
--
-- Run once in the SQL editor; safe to run again. Until it is run the app behaves as
-- before: the write is tolerant and a friend's panel shows numbers only when they exist.
-- Readable like the rest of a profile ("profiles readable"), writable only by its owner
-- ("update own profile"). The check keeps the field a small object so it can't be used
-- to park arbitrary data.

alter table public.profiles add column if not exists stats jsonb;

alter table public.profiles drop constraint if exists profiles_stats_small;
alter table public.profiles add constraint profiles_stats_small
  check (stats is null or (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 400));

select count(*) = 1 as stats_column_ok
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name = 'stats';
