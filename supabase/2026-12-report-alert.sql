-- Sift 1.1: email the owner when someone files a report (Terms of Use: reviewed within
-- 24 hours). Deploy supabase/functions/report-alert first. Same pattern as push_hook:
-- async through pg_net, so it never slows down or blocks the report itself.

create or replace function public.report_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url     := 'https://dqteepkjhnlidjireelt.supabase.co/functions/v1/report-alert',
    body    := jsonb_build_object('table', tg_table_name, 'record', to_jsonb(new)),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000
  );
  return new;
exception when others then
  return new;   -- an email problem must never stop a report from being filed
end $$;

drop trigger if exists report_alert on public.reports;
create trigger report_alert after insert on public.reports
  for each row execute function public.report_hook();

select count(*) = 1 as trigger_ok from pg_trigger where tgname = 'report_alert';
