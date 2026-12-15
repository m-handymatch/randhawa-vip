-- Open houses (Dec 14, 2026): a third kind of post in `sales`, for members with an agent page.
-- Applied to zip-zcta (pipzvzxcfvsxyiwmqpyv) as migration "open_houses".

-- 1. The kind and the home's details
alter table public.sales drop constraint sales_kind_check;
alter table public.sales add constraint sales_kind_check check (kind in ('garage', 'estate', 'open_house'));
alter table public.sales
  add column price int check (price is null or price between 1000 and 200000000),
  add column beds numeric(3,1) check (beds is null or beds between 0 and 50),
  add column baths numeric(3,1) check (baths is null or baths between 0 and 50),
  add column sqft int check (sqft is null or sqft between 100 and 100000),
  add column site_slug text references public.member_sites(slug) on delete set null;
comment on column public.sales.site_slug is 'Open houses: the posting agent''s page (<slug>.localconnect.site), set by sales_guard.';

-- 2. The guard: open houses need an agent page, always show the address, up to 10 upcoming
create or replace function private.sales_guard()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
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
      where user_id = new.user_id and is_agent and not is_hidden order by created_at limit 1;
    if agent is null then raise exception 'Open houses are for agents. Make your page an agent page first.'; end if;
    new.site_slug := agent;
    new.show_address := true; -- an open house is public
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

-- 3. What the public sees (adds the home and the agent for open houses)
create or replace function private.sale_public(s sales, from_lat double precision, from_lon double precision)
 returns jsonb language sql stable set search_path to 'public'
as $function$
  select jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'title', s.title, 'details', s.details,
    'city', s.city, 'state', s.state, 'zip', s.zip,
    'starts_on', s.starts_on, 'ends_on', s.ends_on, 'opens', to_char(s.opens, 'HH24:MI'), 'closes', to_char(s.closes, 'HH24:MI'),
    'photos', to_jsonb(s.photos),
    'address', case when s.show_address or private.sales_today() >= s.starts_on - 1 then s.address end,
    'miles', case when from_lat is null or s.lat is null then null else round((3958.8 * 2 * asin(sqrt(
        power(sin(radians(s.lat - from_lat) / 2), 2) +
        cos(radians(from_lat)) * cos(radians(s.lat)) * power(sin(radians(s.lon - from_lon) / 2), 2))))::numeric, 1) end,
    'mine', s.user_id = auth.uid())
  || case when s.kind = 'open_house' then jsonb_build_object(
    'price', s.price, 'beds', s.beds, 'baths', s.baths, 'sqft', s.sqft,
    'agent', (select jsonb_build_object('slug', m.slug, 'name', m.title, 'brokerage', m.brokerage)
              from member_sites m where m.slug = s.site_slug and not m.is_hidden))
  else '{}'::jsonb end;
$function$;

-- 4. The neighbors' sales box keeps showing garage and estate sales only
create or replace function public.sales_near(p_zip text default null, p_miles integer default 15)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare z text := p_zip; c record;
begin
  if z is null and auth.uid() is not null then select zip into z from profiles where id = auth.uid(); end if;
  if z is null or z !~ '^[0-9]{5}$' then return '[]'::jsonb; end if;
  select cc.lat, cc.lon into c from zip_zcta zz join zcta_centroids cc on cc.zcta = zz.zcta where zz.zip = z limit 1;
  if c.lat is null then return '[]'::jsonb; end if;
  p_miles := least(greatest(coalesce(p_miles, 15), 1), 50);
  return coalesce((select jsonb_agg(y.j order by y.starts_on, y.miles) from (
      select x.starts_on, x.j, (x.j->>'miles')::numeric miles from (
        select s.starts_on, private.sale_public(s, c.lat, c.lon) j from sales s
        where not s.is_hidden and s.kind <> 'open_house' and s.ends_on >= private.sales_today()
          and s.lat between c.lat - p_miles / 69.0 and c.lat + p_miles / 69.0) x
      where (x.j->>'miles')::numeric <= p_miles
      order by x.starts_on, 3 limit 50) y), '[]'::jsonb);
end $function$;

-- 5. Open houses on the map: upcoming ones in the visible area. Positions are the ZIP's center
--    (the address is shown in the card, not geocoded).
create index if not exists sales_open_house_map on public.sales (lat, lon) where kind = 'open_house' and not is_hidden;
create or replace function public.open_houses_in_view(min_lat float8, min_lon float8, max_lat float8, max_lon float8, p_limit int default 300)
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select coalesce(jsonb_agg(private.sale_public(s, null, null) || jsonb_build_object('lat', s.lat, 'lon', s.lon) order by s.starts_on, s.opens), '[]'::jsonb)
  from (select * from sales s
        where s.kind = 'open_house' and not s.is_hidden and s.ends_on >= private.sales_today()
          and s.lat between min_lat and max_lat and s.lon between min_lon and max_lon
        order by s.starts_on limit least(coalesce(p_limit, 300), 1000)) s;
$function$;
grant execute on function public.open_houses_in_view(float8, float8, float8, float8, int) to anon, authenticated;
