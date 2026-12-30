-- Homes for sale: refresh each member's home ZIP every 4 days, so the list doesn't wait for someone to sign in.
-- Stops at 30 RentCast requests in a month; the rest of the monthly limit stays free for address reports.
create or replace function private.refresh_home_listings() returns integer
language plpgsql security definer set search_path to '' as $function$
declare z text; n integer := 0; room integer;
begin
  select 30 - coalesce((select requests from private.rentcast_usage where month = to_char(now() at time zone 'America/Los_Angeles', 'YYYY-MM')), 0) into room;
  if room <= 0 then return 0; end if;
  for z in
    select p.zip from (select distinct zip from public.profiles where zip ~ '^[0-9]{5}$') p
    left join private.home_listings_cache c on c.area_key = p.zip || '|10'
    where c.fetched_at is null or c.fetched_at < now() - interval '4 days'
    order by c.fetched_at nulls first limit least(room, 5)
  loop
    perform net.http_post(
      url := 'https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/home-listings',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-load-key', (select value from private.app_settings where key = 'doctor_load_key')),
      body := jsonb_build_object('zip', z), timeout_milliseconds := 60000);
    n := n + 1;
  end loop;
  return n;
end $function$;
revoke all on function private.refresh_home_listings() from public, anon, authenticated;
select cron.schedule('home-listings-refresh', '23 12 * * *', $$select private.refresh_home_listings()$$);
