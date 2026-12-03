-- ============================================================
-- Sift 1.1 social (shipped with Shef's Cookbook): "You put them on" + reactions
-- Written 2026-12-03. NOT APPLIED YET. Run once in Supabase → SQL Editor
-- before 1.1 ships (it is safe to run before: 1.0.x builds
-- never send these fields, and 1.1 builds fall back if they are missing).
--
-- Two columns on the existing deck_results table, so the existing RLS
-- policies already cover them:
--   insert / update: only the swiper writes their own row
--   select:          only the swiper and the deck's owner can read it
-- ============================================================

-- Songs in the deck the swiper already knew ("Heard it"), as track ids.
alter table public.deck_results
  add column if not exists heard jsonb not null default '[]'::jsonb;

-- Reactions to songs they loved: { "<track id>": "🔥" }. The app offers a
-- fixed set (🔥 🤯 😍 🫡) and only ever DISPLAYS values from that set, so
-- nothing typed by one user reaches another (Guideline 1.2).
alter table public.deck_results
  add column if not exists reactions jsonb not null default '{}'::jsonb;

-- Shape and size guards, so the columns can't be used as free storage.
alter table public.deck_results drop constraint if exists deck_results_heard_shape;
alter table public.deck_results add constraint deck_results_heard_shape
  check (jsonb_typeof(heard) = 'array' and pg_column_size(heard) < 8192);

alter table public.deck_results drop constraint if exists deck_results_reactions_shape;
alter table public.deck_results add constraint deck_results_reactions_shape
  check (jsonb_typeof(reactions) = 'object' and pg_column_size(reactions) < 4096);
