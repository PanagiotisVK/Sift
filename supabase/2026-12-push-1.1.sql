-- Sift 1.1: push notifications. NOT APPLIED YET — run with Peter, after the
-- `push` edge function is deployed (supabase/functions/push).
--
-- How it works:
--   1. The app registers its device token through register_push_token().
--   2. An insert into deck_sends, deck_results or friendships fires push_hook(),
--      which posts { table, record } to the push function (pg_net, async: it never
--      slows down or blocks the insert).
--   3. The function does NOT trust that payload. It re-reads the row with the
--      service role, decides who to tell, and logs a key in push_log first, so the
--      same event is never pushed twice even if someone calls the function by hand.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Device tokens. No client policies at all: the app only goes through the two
-- functions below, so nobody can read anyone's tokens.
-- ---------------------------------------------------------------------------
create table if not exists public.push_tokens (
  token      text primary key check (token ~ '^[0-9a-f]{32,200}$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  env        text not null default 'production' check (env in ('sandbox', 'production')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens(user_id);
alter table public.push_tokens enable row level security;

-- A phone that signs into another account moves its token to that account.
create or replace function public.register_push_token(p_token text, p_env text)
returns void language sql security definer set search_path = public as $$
  insert into public.push_tokens (token, user_id, env, updated_at)
  values (lower(p_token), auth.uid(), coalesce(p_env, 'production'), now())
  on conflict (token) do update set user_id = auth.uid(), env = excluded.env, updated_at = now();
$$;
create or replace function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = lower(p_token) and user_id = auth.uid();
$$;
revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------
-- What has been pushed already (dedupe + per-sender rate limit). Service role only.
-- ---------------------------------------------------------------------------
create table if not exists public.push_log (
  key       text primary key,
  sender    uuid,
  recipient uuid,
  at        timestamptz not null default now()
);
create index if not exists push_log_pair on public.push_log(sender, recipient, at);
alter table public.push_log enable row level security;

-- ---------------------------------------------------------------------------
-- The triggers. The project URL is already public (it's in the app), so it's
-- written here directly.
-- ---------------------------------------------------------------------------
create or replace function public.push_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url     := 'https://dqteepkjhnlidjireelt.supabase.co/functions/v1/push',
    body    := jsonb_build_object('table', tg_table_name, 'record', to_jsonb(new)),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000   -- a cold function start plus Apple can take longer than pg_net's 5s default
  );
  return new;
exception when others then
  return new;   -- a notification must never stop a deck or a friend request
end $$;

drop trigger if exists push_on_deck_send on public.deck_sends;
create trigger push_on_deck_send after insert on public.deck_sends
  for each row execute function public.push_hook();

drop trigger if exists push_on_deck_result on public.deck_results;
create trigger push_on_deck_result after insert on public.deck_results
  for each row execute function public.push_hook();

drop trigger if exists push_on_friendship on public.friendships;
create trigger push_on_friendship after insert on public.friendships
  for each row execute function public.push_hook();

-- Sanity check: every column should say true.
select
  to_regclass('public.push_tokens') is not null as tokens_table,
  to_regclass('public.push_log')    is not null as log_table,
  (select count(*) = 3 from pg_trigger where tgname like 'push_on_%') as triggers;
