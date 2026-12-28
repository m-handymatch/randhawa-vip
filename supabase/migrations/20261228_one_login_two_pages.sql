-- Stage 1 (Dec 28, 2026): one login, a page on each site. An account may now have one page on mylocalcircle.us and one on
-- localconnect.site (page addresses stay unique across both for now). Lookups of "my page" now ask for the page on the site
-- the request comes from. Personal profile details only sync to the mylocalcircle page when the account has one.
alter table public.member_sites drop constraint if exists member_sites_user_id_key;
alter table public.member_sites add constraint member_sites_user_site_key unique (user_id, site);

CREATE OR REPLACE FUNCTION public.my_page_stats(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; h text; since timestamptz; prev timestamptz; result jsonb;
  bots text := '(bot|crawl|spider|slurp|curl|wget|python|httpclient|headless|preview|facebookexternalhit|monitor|scan|fetch|axios|java/|go-http|okhttp|lighthouse)';
begin
  if auth.uid() is null then return null; end if;
  select m.slug into s from member_sites m where m.user_id = auth.uid() and m.site = private.req_site();
  if s.slug is null then return null; end if;
  p_days := least(greatest(coalesce(p_days, 30), 1), 180);
  h := s.slug || '.localconnect.site';
  since := date_trunc('day', now()) - make_interval(days => p_days - 1);
  prev := since - make_interval(days => p_days);
  with mine as (select distinct a0.ip from access_log a0 where a0.user_id = auth.uid() and a0.ip is not null),
  v as (
    select a.at, a.ip, a.city, a.region, a.referer
    from access_log a
    where a.event = 'page_view' and a.host = h and a.at >= prev
      and coalesce(a.user_agent, '') !~* bots and coalesce(a.user_agent, '') <> ''
      and (a.ip is null or a.ip not in (select mine.ip from mine))
  ),
  cur as (select * from v where v.at >= since)
  select jsonb_build_object(
    'days', p_days,
    'views', (select count(*) from cur),
    'visitors', (select count(distinct cur.ip) from cur),
    'views_before', (select count(*) from v where v.at < since),
    'messages', (select count(*) from agent_leads l where l.agent_id = auth.uid() and l.created_at >= since),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('d', g.dd::date, 'n', coalesce(c.n, 0)) order by g.dd)
        from generate_series(since, date_trunc('day', now()), interval '1 day') as g(dd)
        left join (select date_trunc('day', cur.at) as dday, count(*) as n from cur group by 1) c on c.dday = g.dd), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('src', x.src, 'n', x.n) order by x.n desc) from (
        select case
          when cur.referer is null or cur.referer = '' then 'Direct, texts and apps'
          when cur.referer ~* '^https?://([a-z0-9-]+\.)?localconnect\.site' then 'localconnect.site'
          else regexp_replace(substring(cur.referer from '^https?://([^/:?#]+)'), '^(www\.|m\.|l\.|lm\.)', '') end as src,
          count(*) as n
        from cur group by 1 order by 2 desc limit 6) x), '[]'::jsonb),
    'places', coalesce((select jsonb_agg(jsonb_build_object('place', y.place, 'n', y.n) order by y.n desc) from (
        select cur.city || coalesce(', ' || cur.region, '') as place, count(*) as n from cur where cur.city is not null
        group by 1 order by 2 desc limit 6) y), '[]'::jsonb)
  ) into result;
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.my_trade_stats(p_days integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare slug text; since timestamptz; base jsonb;
begin
  if auth.uid() is null then return null; end if;
  select m.slug into slug from member_sites m where m.user_id = auth.uid() and m.site = private.req_site();
  if slug is null then return null; end if;
  p_days := least(greatest(coalesce(p_days, 7), 1), 180);
  since := date_trunc('day', now()) - make_interval(days => p_days - 1);
  base := public.my_page_stats(p_days);
  return coalesce(base, '{}'::jsonb) || jsonb_build_object(
    'forms', (select count(*) from agent_leads l where l.agent_id = auth.uid() and l.created_at >= since and l.visitor_token is null),
    'chats', (select count(*) from agent_leads l where l.agent_id = auth.uid() and l.created_at >= since and l.visitor_token is not null),
    'unread', (select count(*) from agent_leads l where l.agent_id = auth.uid() and not coalesce(l.is_read, false)),
    'replies', (select count(*) from lead_replies r join agent_leads l on l.id = r.lead_id where l.agent_id = auth.uid() and r.created_at >= since and r.sender = 'owner'),
    'taps', coalesce((select jsonb_object_agg(e.kind, e.n) from (select kind, count(*) n from page_events where site_slug = slug and at >= since group by kind) e), '{}'::jsonb)
  );
end $function$;

CREATE OR REPLACE FUNCTION private.posts_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; n int; last_at timestamptz;
begin
  if tg_op = 'INSERT' then
    select slug, title, city, state into s from member_sites where user_id = auth.uid() and site = private.req_site();
    if s.slug is null then raise exception 'Create your page first, then you can post.' using errcode = 'P0001'; end if;
    select count(*), max(created_at) into n, last_at from posts where author_id = auth.uid() and created_at > now() - interval '1 day';
    if n >= 10 then raise exception 'You can post up to 10 times a day. Please try again tomorrow.' using errcode = 'P0001'; end if;
    if last_at > now() - interval '30 seconds' then raise exception 'Please wait a few seconds before posting again.' using errcode = 'P0001'; end if;
    new.author_id := auth.uid(); new.site_slug := s.slug; new.author_name := s.title;
    new.city := s.city; new.state := s.state; new.is_hidden := false; new.created_at := now(); new.edited_at := null;
  else
    new.id := old.id; new.author_id := old.author_id; new.site_slug := old.site_slug;
    new.author_name := old.author_name; new.city := old.city; new.state := old.state; new.created_at := old.created_at;
    if not private.can_moderate() then new.is_hidden := old.is_hidden; end if;
    if new.title is distinct from old.title or new.body is distinct from old.body or new.category is distinct from old.category then
      new.edited_at := now();
    end if;
  end if;
  new.title := btrim(new.title); new.body := btrim(new.body);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.replies_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; last_at timestamptz; nm text; sl text;
begin
  if tg_op = 'INSERT' then
    select count(*), max(created_at) into n, last_at from replies where author_id = auth.uid() and created_at > now() - interval '1 day';
    if n >= 60 then raise exception 'You can reply up to 60 times a day. Please try again tomorrow.' using errcode = 'P0001'; end if;
    if last_at > now() - interval '10 seconds' then raise exception 'Please wait a few seconds before replying again.' using errcode = 'P0001'; end if;
    select m.slug, m.title into sl, nm from member_sites m where m.user_id = auth.uid() and m.site = private.req_site();
    if nm is null then select coalesce(nullif(btrim(display_name), ''), 'Neighbor') into nm from profiles where id = auth.uid(); end if;
    new.author_id := auth.uid(); new.author_name := coalesce(nm, 'Neighbor'); new.author_slug := sl;
    new.is_hidden := false; new.created_at := now();
  else
    new.id := old.id; new.post_id := old.post_id; new.author_id := old.author_id;
    new.author_name := old.author_name; new.author_slug := old.author_slug; new.created_at := old.created_at;
    if not private.can_moderate() then new.is_hidden := old.is_hidden; end if;
  end if;
  new.body := btrim(new.body);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.sales_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare z record; n int; p text; agent text;
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
    new.is_hidden := false;
    new.created_at := now();
    if new.starts_on < private.sales_today() then raise exception 'The first day can''t be in the past.'; end if;
    if new.starts_on > private.sales_today() + 60 then raise exception 'Sales can be posted up to 60 days ahead.'; end if;
    if new.kind = 'open_house' then
      select count(*) into n from sales where user_id = new.user_id and kind = 'open_house' and ends_on >= private.sales_today();
      if n >= 10 then raise exception 'You can have up to 10 upcoming open houses. Delete one to post another.'; end if;
    else
      select count(*) into n from sales where user_id = new.user_id and kind <> 'open_house' and ends_on >= private.sales_today();
      if n >= 3 then raise exception 'You can have up to 3 upcoming sales. Delete one to post another.'; end if;
    end if;
  else
    new.user_id := old.user_id; new.created_at := old.created_at;
    if not private.is_admin() then new.is_hidden := old.is_hidden; end if;
    if new.kind is distinct from old.kind and (new.kind = 'open_house' or old.kind = 'open_house') then
      raise exception 'An open house can''t be changed into a sale, or a sale into an open house.';
    end if;
  end if;
  if new.kind = 'open_house' then
    select slug into agent from member_sites
      where user_id = new.user_id and site = 'lc' and is_agent and not is_hidden order by created_at limit 1;
    if agent is null then raise exception 'Open houses are for agents. Make your page an agent page first.'; end if;
    new.site_slug := agent;
    new.show_address := true;
  else
    new.site_slug := null; new.price := null; new.beds := null; new.baths := null; new.sqft := null;
  end if;
  foreach p in array coalesce(new.photos, '{}') loop
    if split_part(p, '/', 1) <> new.user_id::text then raise exception 'Photos must be ones you uploaded.'; end if;
  end loop;
  new.title := btrim(new.title); new.address := btrim(new.address);
  new.details := nullif(btrim(coalesce(new.details, '')), '');
  select initcap(lower(zz.city)) city, zz.state, c.lat, c.lon into z
    from zip_zcta zz left join zcta_centroids c on c.zcta = zz.zcta where zz.zip = new.zip limit 1;
  if z.state is null then raise exception 'That ZIP code wasn''t found.'; end if;
  new.city := z.city; new.state := z.state; new.lat := z.lat; new.lon := z.lon;
  new.updated_at := now();
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.claim_page_on_confirm()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_slug text := lower(trim(coalesce(new.raw_user_meta_data ->> 'page_slug', '')));
  v_name text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
  v_site text := case when new.raw_user_meta_data ->> 'site' = 'mlc' then 'mlc' else 'lc' end;
begin
  if new.email_confirmed_at is null or v_slug = '' then return new; end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then return new; end if;
  begin
    if private.slug_allowed(v_slug)
       and not exists (select 1 from public.member_sites where slug = v_slug or (user_id = new.id and site = v_site)) then
      insert into public.member_sites (slug, user_id, title, about, site)
      values (v_slug, new.id, left(coalesce(v_name, v_slug), 60), '', v_site);
    end if;
  exception when others then
    null; -- a page problem must never stop someone confirming their email
  end;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.sync_public_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.member_sites set public_profile = private.public_profile_of(new) where user_id = new.id and (site = 'mlc' or not exists (select 1 from public.member_sites m2 where m2.user_id = new.id and m2.site = 'mlc'));
  return new;
end $function$;

-- Page names (titles) with guard rails: members may use any name they like, except links, email addresses, phone numbers,
-- names pretending to be the site or its staff, and offensive words. Checked when a name is set or changed.
create or replace function private.title_problem(t text) returns text language plpgsql immutable set search_path to '' as $$
declare s text := lower(coalesce(t, ''));
begin
  if s ~ '(https?://|www\.|\m[a-z0-9-]+\.(com|net|org|us|site|io|co|info|biz)\M)' then return 'Page names can''t include web addresses.'; end if;
  if s ~ '[^[:space:]]+@[^[:space:]]+' then return 'Page names can''t include email addresses.'; end if;
  if s ~ '(\d[\s().-]*){7,}' then return 'Page names can''t include phone numbers.'; end if;
  if s ~ '\m(admin|administrator|moderator|mod team|staff|support team|official|verified)\M' or s ~ '(my\s*local\s*circle|local\s*connect)' then return 'Page names can''t sound official or like the site itself.'; end if;
  if s ~ '\m(fuck\w*|motherfuck\w*|shit|shits|shitty|shithead|bullshit|bitch|bitches|cunt|cunts|asshole|assholes|dickhead|dicks|cock|cocks|cocksucker|pussy|whore|whores|slut|sluts|nigga|niggas|nigger|niggers|fag|fags|faggot|faggots|retard|retards|retarded|rapist|rapists|nazi|nazis)\M' then return 'Please choose a page name without offensive words.'; end if;
  return null;
end $$;
create or replace function private.member_sites_title_guard() returns trigger language plpgsql set search_path to '' as $$
declare why text;
begin
  if tg_op = 'INSERT' or new.title is distinct from old.title then
    why := private.title_problem(new.title);
    if why is not null and not private.is_admin() then raise exception '%', why using errcode = 'check_violation'; end if;
  end if;
  return new;
end $$;
drop trigger if exists member_sites_title_guard on public.member_sites;
create trigger member_sites_title_guard before insert or update of title on public.member_sites for each row execute function private.member_sites_title_guard();
