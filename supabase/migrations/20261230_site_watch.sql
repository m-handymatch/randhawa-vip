-- site-watch: one row per thing checked; the email address is kept in private.app_settings (watch_to), not here
create table if not exists private.site_watch (id text primary key, name text not null, fails int not null default 0, since timestamptz, alerted boolean not null default false, why text, last_ok timestamptz, checked timestamptz);
alter table private.site_watch enable row level security;
revoke all on private.site_watch from anon, authenticated;
insert into private.app_settings (key, value) select 'watch_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where not exists (select 1 from private.app_settings where key = 'watch_key');
create or replace function private.kick_site_watch(p_test boolean default false) returns bigint language plpgsql security definer set search_path to '' as $f$
begin
  return net.http_post(url := 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/site-watch',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-watch-key', (select value from private.app_settings where key = 'watch_key')),
    body := jsonb_build_object('test', p_test), timeout_milliseconds := 140000);
end $f$;
revoke all on function private.kick_site_watch(boolean) from public, anon, authenticated;
select cron.schedule('site-watch', '12,42 * * * *', $$select private.kick_site_watch()$$);
