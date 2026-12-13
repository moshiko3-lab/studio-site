-- What the privacy page promises (content/shared.json `retention`): form requests are kept for up to 24
-- months and preview texts for up to 90 days, then deleted. Supabase Cron (pg_cron) deletes them every night
-- at 03:17 UTC. cron.schedule() with a job name replaces a job of that name, so this can run again safely.
-- If the retention in content/shared.json changes, change the intervals here and push a new migration.

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.schedule('delete-old-leads', '17 3 * * *',
  $$ delete from public.leads where created_at < now() - interval '24 months' $$);

select cron.schedule('delete-old-previews', '17 3 * * *',
  $$ delete from public.previews where created_at < now() - interval '90 days' $$);
