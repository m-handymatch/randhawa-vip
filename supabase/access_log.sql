-- Access log for the admin page ("People and access").
-- Applied to the zip-zcta project as migrations access_log, access_summary_last_logged
-- and access_admin_revoke_anon (Nov 28, 2026).
--
-- The Worker writes entries through log_access() with the secret LOG_KEY; the database
-- stores only the key's SHA-256 (set it with the statement below, never commit the key).
--   insert into private.app_settings (key, value) values ('access_log_key_sha256', '<sha256 hex of LOG_KEY>')
--   on conflict (key) do update set value = excluded.value;

create table if not exists private.app_settings (key text primary key, value text not null);
revoke all on private.app_settings from public, anon, authenticated;

create table public.access_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  event       text not null check (event in (
                'page_view', 'blocked', 'admin_page_view', 'admin_blocked',
                'sign_in', 'sign_in_failed', 'sign_up', 'sign_up_failed', 'sign_out',
                'password_reset_requested', 'password_changed',
                'admin_sign_in', 'admin_sign_in_failed',
                'account_created', 'email_confirmed', 'account_deleted')),
  outcome     text not null default 'ok' check (outcome in ('ok', 'failed', 'blocked')),
  user_id     uuid,
  email       text,
  ip          inet,
  country     text,
  region      text,
  city        text,
  postal      text,
  latitude    numeric(8,4),
  longitude   numeric(8,4),
  timezone    text,
  asn         integer,
  network     text,
  user_agent  text,
  host        text,
  path        text,
  referer     text,
  detail      text
);
create index access_log_at_idx on public.access_log (at desc);
create index access_log_user_idx on public.access_log (user_id, at desc);
create index access_log_email_idx on public.access_log (lower(email), at desc);
create index access_log_ip_idx on public.access_log (ip, at desc);
alter table public.access_log enable row level security;
revoke all on public.access_log from anon, authenticated;

-- Called by the Worker. Rejects anything not signed with LOG_KEY.
create or replace function public.log_access(
  p_key text, p_event text, p_outcome text default 'ok', p_email text default null,
  p_ip text default null, p_geo jsonb default '{}'::jsonb, p_user_agent text default null,
  p_host text default null, p_path text default null, p_referer text default null, p_detail text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_email text := nullif(lower(left(trim(p_email), 254)), '');
  v_ip inet;
begin
  if p_key is null or encode(extensions.digest(p_key, 'sha256'), 'hex') is distinct from
     (select value from private.app_settings where key = 'access_log_key_sha256') then
    raise exception 'Not allowed';
  end if;
  begin v_ip := nullif(p_ip, '')::inet; exception when others then v_ip := null; end;
  if v_user is null and v_email is not null then
    select id into v_user from auth.users where lower(email) = v_email limit 1;
  end if;
  if v_email is null and v_user is not null then
    select lower(email) into v_email from auth.users where id = v_user;
  end if;
  insert into public.access_log (event, outcome, user_id, email, ip, country, region, city, postal,
    latitude, longitude, timezone, asn, network, user_agent, host, path, referer, detail)
  values (p_event, coalesce(p_outcome, 'ok'), v_user, v_email, v_ip,
    left(p_geo->>'country', 8), left(p_geo->>'region', 80), left(p_geo->>'city', 80), left(p_geo->>'postal', 16),
    nullif(p_geo->>'latitude', '')::numeric, nullif(p_geo->>'longitude', '')::numeric,
    left(p_geo->>'timezone', 60), nullif(p_geo->>'asn', '')::integer, left(p_geo->>'network', 120),
    left(p_user_agent, 400), left(p_host, 120), left(p_path, 300), left(p_referer, 300), left(p_detail, 300));
end $$;
revoke all on function public.log_access(text, text, text, text, text, jsonb, text, text, text, text, text) from public;
grant execute on function public.log_access(text, text, text, text, text, jsonb, text, text, text, text, text) to anon, authenticated;

-- "Account created" and "Email confirmed" straight from the auth tables.
create or replace function private.log_auth_user_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.access_log (event, user_id, email, detail)
    values ('account_created', new.id, lower(new.email),
            nullif(concat_ws(' · ', new.raw_user_meta_data->>'display_name', 'ZIP ' || (new.raw_user_meta_data->>'zip')), ''));
  elsif new.email_confirmed_at is not null and old.email_confirmed_at is null then
    insert into public.access_log (event, user_id, email) values ('email_confirmed', new.id, lower(new.email));
  end if;
  return new;
end $$;
create trigger log_auth_user_change after insert or update of email_confirmed_at on auth.users
  for each row execute function private.log_auth_user_change();

-- ---------- admin readers (each checks private.is_admin()) ----------
create or replace function public.admin_access_summary() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  delete from public.access_log where at < now() - interval '180 days';
  return jsonb_build_object(
    'members',     (select count(*) from auth.users),
    'new_7d',      (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'unconfirmed', (select count(*) from auth.users where email_confirmed_at is null),
    'sign_ins_7d', (select count(*) from public.access_log where event in ('sign_in','admin_sign_in') and at > now() - interval '7 days'),
    'failed_7d',   (select count(*) from public.access_log where event in ('sign_in_failed','admin_sign_in_failed','sign_up_failed') and at > now() - interval '7 days'),
    'blocked_7d',  (select count(*) from public.access_log where event in ('blocked','admin_blocked') and at > now() - interval '7 days'),
    'visits_7d',   (select count(*) from public.access_log where event = 'page_view' and at > now() - interval '7 days'),
    'ips_7d',      (select count(distinct ip) from public.access_log where at > now() - interval '7 days'),
    'last_logged', (select max(at) from public.access_log where event not in ('account_created','email_confirmed')),
    'oldest',      (select min(at) from public.access_log)
  );
end $$;

create or replace function public.admin_people() returns table (
  user_id uuid, email text, display_name text, zip text, zip_place text, created_at timestamptz,
  email_confirmed_at timestamptz, last_sign_in_at timestamptz, is_admin boolean, has_page text,
  sign_ins bigint, failed bigint, visits bigint, devices bigint,
  last_ip inet, last_city text, last_region text, last_postal text, last_country text, last_network text,
  last_user_agent text, last_seen timestamptz
)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
  select u.id, lower(u.email)::text, p.display_name, p.zip,
         (select z.city || ', ' || z.state from public.zip_zcta z where z.zip = p.zip limit 1),
         u.created_at, u.email_confirmed_at, u.last_sign_in_at,
         exists (select 1 from public.admins a where a.user_id = u.id),
         (select m.slug from public.member_sites m where m.user_id = u.id limit 1),
         (select count(*) from public.access_log l where l.user_id = u.id and l.event in ('sign_in','admin_sign_in')),
         (select count(*) from public.access_log l where (l.user_id = u.id or lower(l.email) = lower(u.email)) and l.outcome = 'failed'),
         (select count(*) from public.access_log l where l.user_id = u.id and l.event = 'page_view'),
         (select count(distinct coalesce(s.user_agent, '') || coalesce(host(s.ip), '')) from auth.sessions s where s.user_id = u.id),
         last.ip, last.city, last.region, last.postal, last.country, last.network, last.user_agent, last.at
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join lateral (
    select l.ip, l.city, l.region, l.postal, l.country, l.network, l.user_agent, l.at
    from public.access_log l where l.user_id = u.id and l.ip is not null
    order by l.at desc limit 1
  ) last on true
  order by u.created_at desc;
end $$;

create or replace function public.admin_access_log(p_limit int default 100, p_before bigint default null,
  p_filter text default 'all', p_search text default null)
returns setof public.access_log
language plpgsql security definer set search_path = '' as $$
declare q text := nullif(lower(trim(p_search)), '');
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
  select * from public.access_log l
  where (p_before is null or l.id < p_before)
    and case coalesce(p_filter, 'all')
          when 'failed'   then l.outcome in ('failed', 'blocked')
          when 'sign_ins' then l.event in ('sign_in','sign_in_failed','admin_sign_in','admin_sign_in_failed','sign_out','password_reset_requested','password_changed')
          when 'accounts' then l.event in ('account_created','email_confirmed','sign_up','sign_up_failed')
          when 'visits'   then l.event in ('page_view','admin_page_view')
          when 'blocked'  then l.event in ('blocked','admin_blocked')
          else true end
    and (q is null or lower(coalesce(l.email,'')) like '%' || q || '%' or host(l.ip) like '%' || q || '%'
         or lower(coalesce(l.city,'')) like '%' || q || '%' or coalesce(l.postal,'') like q || '%')
  order by l.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end $$;

create or replace function public.admin_access_ips(p_days int default 30) returns table (
  ip inet, attempts bigint, failed bigint, blocked bigint, sign_ins bigint, emails text[],
  city text, region text, postal text, country text, network text, first_seen timestamptz, last_seen timestamptz
)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
  select l.ip, count(*),
         count(*) filter (where l.outcome = 'failed'),
         count(*) filter (where l.outcome = 'blocked'),
         count(*) filter (where l.event in ('sign_in','admin_sign_in')),
         array_remove(array_agg(distinct l.email), null),
         (array_agg(l.city order by l.at desc))[1], (array_agg(l.region order by l.at desc))[1],
         (array_agg(l.postal order by l.at desc))[1], (array_agg(l.country order by l.at desc))[1],
         (array_agg(l.network order by l.at desc))[1],
         min(l.at), max(l.at)
  from public.access_log l
  where l.ip is not null and l.at > now() - make_interval(days => greatest(coalesce(p_days, 30), 1))
  group by l.ip
  order by count(*) filter (where l.outcome in ('failed','blocked')) desc, max(l.at) desc
  limit 200;
end $$;

revoke all on function public.admin_access_summary() from public, anon;
revoke all on function public.admin_people() from public, anon;
revoke all on function public.admin_access_log(int, bigint, text, text) from public, anon;
revoke all on function public.admin_access_ips(int) from public, anon;
grant execute on function public.admin_access_summary(), public.admin_people(),
  public.admin_access_log(int, bigint, text, text), public.admin_access_ips(int) to authenticated;

-- ---------------------------------------------------------------------
-- Member page names (migration member_page_reserved_names_and_signup_claim, Nov 28, 2026)
-- private.slug_allowed(p): format + reserved system names + brand/scam words
--   (any dash-separated part equal to a blocked token, or a brand word anywhere).
-- public.slug_status(p) -> 'ok' | 'taken' | 'reserved' | 'invalid', used by the Join form and "Your page".
-- private.claim_page_on_confirm(): trigger z_claim_page_on_confirm on auth.users creates the page
--   picked at sign-up (raw_user_meta_data.page_slug) once the email is confirmed; skips silently if taken.
-- private.member_sites_guard(): signed-in inserts are always owned by the signed-in member; inserts
--   with no signed-in user (the trigger above) keep the user_id they were given.
-- Definitions live in the database; see Supabase -> Database -> Functions.

-- Member page designs (migration member_sites_theme):
-- alter table public.member_sites add column theme text not null default 'neighborhood'
--   check (theme in ('neighborhood','garden','coast','sunset','porch'));

-- public.admin_clear_access_log(): admins only; deletes every access_log entry and returns how many
-- (the "Clear log" button on the admin page). Migration `admin_clear_access_log`.
-- Migration `admin_clear_access_log_choices`: admin_clear_access_log(p_groups text[], p_older_days int) and
-- admin_access_log_counts(p_older_days) let the admin pick groups (visits, admin_visits, blocked, sign_ins,
-- failed, accounts; see private.access_log_group) and an age before clearing.

-- ---------- Owner's own addresses left out of the activity log ----------
-- private.app_settings 'activity_exclude_ips': comma-separated IPs or ranges (CIDR), e.g. a home IPv6 /56.
-- log_access() returns early for these addresses (see migration access_log_exclude_owner_ips).
-- Past entries from them were moved to private.access_log_owner (kept, not shown on the admin page).
create or replace function private.ip_excluded(p_ip inet) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_ip is not null and exists (
    select 1 from unnest(string_to_array(coalesce((select value from private.app_settings where key = 'activity_exclude_ips'), ''), ',')) r
    where trim(r) <> '' and family(trim(r)::inet) = family(p_ip) and p_ip <<= trim(r)::inet);
$$;

-- 2026-11-30: log_access now stamps private.app_settings 'log_last_seen' on every valid call (before the owner-IP
-- check), and admin_access_summary.last_logged uses it too. Without this, the admin page warned "LOG_KEY isn't set"
-- whenever the only recent visits came from the owner's excluded addresses.
