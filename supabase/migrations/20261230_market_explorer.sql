-- Market Explorer (localconnect.site/explore): one row per ZIP with census figures and open-business counts by trade, here and within 6 miles.
-- Business counts are complete only inside the map squares in public.business_areas marked done (Bay Area, New York City, Twin Cities so far). No race, birthplace, age or family figures are kept here (fair housing).
create table if not exists private.market_trades (key text primary key, label text not null, cats text[], rx text, ord int not null);
insert into private.market_trades values
 ('realestate','Real estate',array['real_estate_service'],null,1),('plumb','Plumbers',null,'plumb|drain|rooter',2),('electric','Electricians',null,'\melectric(al|ian|ians|s)?\M',3),
 ('hvac','Heating and air',null,'heating|hvac|air condition|furnace',4),('roof','Roofers',null,'\mroof',5),('paint','Painters',null,'\mpaint(ing|ers?)\M',6),('land','Landscapers',null,'landscap|yardscape|lawn|garden(ing|er)',7),
 ('clean','Cleaners',null,'\mclean(ing|ers?)\M|\mmaids?\M|janitor',8),('build','Builders and remodelers',null,'construction|contract(or|ing)|remodel|builders?\M',9),('home','All home services',array['home_service','building_or_construction_service'],null,10),
 ('auto','Auto repair and services',array['automotive_service'],null,11),('beauty','Salons and beauty',array['personal_or_beauty_service'],null,12),('gym','Gyms and fitness',array['gym','fitness_studio','sport_or_fitness_facility'],null,13),
 ('food','Restaurants',array['restaurant','casual_eatery','fast_food_restaurant'],null,14),('coffee','Coffee shops and cafes',array['coffee_shop','cafe'],null,15),('dentist','Dentists',array['dental_clinic'],null,16),
 ('law','Lawyers',array['attorney_or_law_firm','legal_service'],null,17),('money','Financial services',array['financial_service'],null,18),('pets','Pet and animal services',array['animal_or_pet_service'],null,19),
 ('preschool','Preschools',array['preschool'],null,20),('tutor','Tutors',array['tutoring_service'],null,21),('event','Event and party services',array['event_or_party_service'],null,22) on conflict (key) do nothing;
create table if not exists private.market_zip (zip text primary key, name text not null, state text not null, county text, lat real, lon real, pop int, density real, home_value int, income int, owner_pct real, commute real, broadband real,
  region text, pop_near int, outside real, near jsonb, here jsonb, pr jsonb, updated_at timestamptz not null default now());
create table if not exists private.market_rate (region text, trade text, n int, per numeric, primary key (region, trade));
alter table private.market_trades enable row level security; alter table private.market_zip enable row level security; alter table private.market_rate enable row level security;
revoke all on private.market_trades, private.market_zip, private.market_rate from anon, authenticated;

create or replace function private.refresh_market() returns int language plpgsql security definer set search_path to '' set statement_timeout to '10min' as $f$
declare r int;
begin
  create temp table mz on commit drop as
    select substr(a.geoid, 2) zip, a.name, a.state, c.name county, a.lat::float8 lat, a.lon::float8 lon, coalesce(a.population, 0)::int pop, a.land_sqmi, nullif(greatest(a.median_home_value, 0), 0)::int hv,
      nullif(greatest(x.median_income, 0), 0)::int inc, a.owner_pct, a.mean_commute_min cm, a.broadband_pct bb, exists (select 1 from public.business_areas s where s.status = 'done' and a.lat >= s.south and a.lat < s.south + 0.25 and a.lon >= s.west and a.lon < s.west + 0.25) cov
    from public.map_areas a left join public.map_acs_extra x on x.geoid = a.geoid left join public.map_areas c on c.geoid = a.county_geoid and c.kind = 'county'
    where a.kind = 'zcta' and a.name is not null and a.lat is not null;
  create index on mz (lat, lon); create index on mz (zip);
  create temp table mc on commit drop as
    select z.zcta zip, t.key, count(*)::int n from public.businesses b join public.zip_zcta z on z.zip = left(b.zip, 5)
      join private.market_trades t on b.category = any(t.cats) or (t.rx is not null and b.name ~* t.rx and (b.category is null or b.category in ('home_service', 'building_or_construction_service', 'professional_service', 'technical_service')))
    where b.status = 'open' group by 1, 2;
  create index on mc (zip); analyze mz; analyze mc;
  create temp table mp on commit drop as      -- ZIPs whose centers are within 6 miles, itself included
    select a.zip, b.zip near, b.pop, b.cov from mz a join mz b on b.lat between a.lat - 0.0869 and a.lat + 0.0869 and b.lon between a.lon - 0.0869 / cos(radians(a.lat)) and a.lon + 0.0869 / cos(radians(a.lat))
      and power((b.lat - a.lat) * 69.05, 2) + power((b.lon - a.lon) * 69.17 * cos(radians(a.lat)), 2) <= 36 where a.cov;
  create index on mp (near); analyze mp;
  delete from private.market_zip where true;
  insert into private.market_zip (zip, name, state, county, lat, lon, pop, density, home_value, income, owner_pct, commute, broadband, region, pop_near, outside, near, here, pr)
    select z.zip, z.name, z.state, z.county, z.lat, z.lon, z.pop, case when z.land_sqmi > 0 then z.pop / z.land_sqmi end, z.hv, z.inc, z.owner_pct, z.cm, z.bb, case when not z.cov then null when z.lon < -110 then 'bay' when z.lon > -80 then 'nyc' else 'msp' end, p.pn, p.o,
      case when z.cov then coalesce(n.j, '{}') end, case when z.cov then coalesce(h.j, '{}') end, k.j
    from mz z
      left join (select zip, sum(pop) filter (where cov)::int pn, coalesce(sum(pop) filter (where not cov), 0)::real / nullif(sum(pop), 0) o from mp group by 1) p on p.zip = z.zip
      left join (select zip, jsonb_object_agg(key, n) j from (select mp.zip, mc.key, sum(mc.n)::int n from mp join mc on mc.zip = mp.near where mp.cov group by 1, 2) q group by 1) n on n.zip = z.zip
      left join (select zip, jsonb_object_agg(key, n) j from mc group by 1) h on h.zip = z.zip
      left join (select zip, jsonb_strip_nulls(jsonb_build_object(      -- share of U.S. ZIPs (1,000+ people) with a lower figure
          'home_value', case when hv is not null then round((100 * percent_rank() over (partition by hv is null order by hv))::numeric) end, 'income', case when inc is not null then round((100 * percent_rank() over (partition by inc is null order by inc))::numeric) end,
          'owner_pct', case when owner_pct is not null then round((100 * percent_rank() over (partition by owner_pct is null order by owner_pct))::numeric) end, 'commute', case when cm is not null then round((100 * percent_rank() over (partition by cm is null order by cm))::numeric) end,
          'broadband', case when bb is not null then round((100 * percent_rank() over (partition by bb is null order by bb))::numeric) end)) j from mz where pop >= 1000) k on k.zip = z.zip;
  get diagnostics r = row_count;
  delete from private.market_rate where true;
  insert into private.market_rate select z.region, t.key, sum(coalesce((z.here ->> t.key)::int, 0)), round(sum(z.pop)::numeric / nullif(sum(coalesce((z.here ->> t.key)::int, 0)), 0)) from private.market_zip z cross join private.market_trades t where z.here is not null group by 1, 2;
  return r;
end $f$;
revoke all on function private.refresh_market() from public, anon, authenticated;

-- p: trade, state, near (ZIP), miles, min_pop, max_home, min_home, min_income, min_owner, max_commute, min_broadband, sort, dir
create or replace function public.market_explore(p jsonb) returns jsonb language plpgsql stable security definer set search_path to '' as $f$
declare tr text := nullif(p ->> 'trade', ''); st text := nullif(upper(p ->> 'state'), ''); cla float8; clo float8; mi float8 := least(greatest(coalesce((p ->> 'miles')::float8, 25), 5), 200); nz text := nullif(p ->> 'near', '');
  so text := coalesce(p ->> 'sort', 'pop'); asc_ boolean := (p ->> 'dir') = 'asc'; out jsonb;
begin
  if tr is not null and not exists (select 1 from private.market_trades t where t.key = tr) then raise exception 'unknown trade'; end if;
  if nz is not null then
    select z.lat, z.lon into cla, clo from private.market_zip z where z.zip = nz;
    if cla is null then select z.lat, z.lon into cla, clo from public.zip_zcta x join private.market_zip z on z.zip = x.zcta where x.zip = nz limit 1; end if;
    if cla is null then return jsonb_build_object('error', 'zip'); end if;
  end if;
  with f as (
    select z.*, coalesce((z.near ->> tr)::int, 0) nn, coalesce((z.here ->> tr)::int, 0) nh, r.per,
      case when nz is not null then sqrt(power((z.lat - cla) * 69.05, 2) + power((z.lon - clo) * 69.17 * cos(radians(cla)), 2)) end dist
    from private.market_zip z left join private.market_rate r on r.region = z.region and r.trade = tr
    where z.pop >= greatest(coalesce((p ->> 'min_pop')::int, 1000), 500) and (st is null or z.state = st) and (nullif(p ->> 'region', '') is null or z.region = p ->> 'region')
      and (tr is null or (z.near is not null and z.pop_near >= 5000 and coalesce(z.outside, 0) < 0.15 and r.per > 0))
      and ((p ->> 'max_home') is null or z.home_value <= (p ->> 'max_home')::int) and ((p ->> 'min_home') is null or z.home_value >= (p ->> 'min_home')::int)
      and ((p ->> 'min_income') is null or z.income >= (p ->> 'min_income')::int) and ((p ->> 'min_owner') is null or z.owner_pct >= (p ->> 'min_owner')::float8)
      and ((p ->> 'max_commute') is null or z.commute <= (p ->> 'max_commute')::float8) and ((p ->> 'min_broadband') is null or z.broadband >= (p ->> 'min_broadband')::float8)
  ), g as (select f.*, case when tr is not null then (nn + 2) / (pop_near / per + 2) end ix from f where nz is null or f.dist <= mi),
  k as (select g.*, case when tr is not null then zip else name || state end grp, (case when tr is not null then -ix::float8 else (case so when 'home_value' then home_value when 'income' then income when 'owner_pct' then owner_pct when 'commute' then commute when 'broadband' then broadband when 'density' then density when 'dist' then dist else pop end)::float8 * (case when asc_ then -1 else 1 end) end) s from g),
  d as (select k.*, row_number() over (partition by grp order by s desc nulls last, pop desc) rn, count(*) over (partition by grp) zips from k)      -- one row per town (its best ZIP); with a trade, every ZIP
  select jsonb_build_object('total', (select count(*) from d where rn = 1), 'rows', coalesce(jsonb_agg(to_jsonb(q) order by q.o), '[]')) into out from (
    select row_number() over (order by s desc nulls last, pop desc) o, zip, name, state, county, round(lat::numeric, 4) lat, round(lon::numeric, 4) lon, pop, round(density::numeric) density, home_value, income, owner_pct, commute, broadband, zips, round(dist::numeric, 1) dist,
      case when tr is not null then pop_near end pop_near, case when tr is not null then nn end n_near, case when tr is not null then nh end n_here, case when tr is not null then round(pop_near / per) end typical, case when tr is not null then per end per
    from d where rn = 1 order by s desc nulls last, pop desc limit 60) q;
  return out;
end $f$;

create or replace function public.market_compare(p_zips text[]) returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object('zip', z.zip, 'name', z.name, 'state', z.state, 'county', z.county, 'lat', z.lat, 'lon', z.lon, 'pop', z.pop, 'density', round(z.density::numeric), 'home_value', z.home_value, 'income', z.income, 'owner_pct', z.owner_pct, 'commute', z.commute, 'broadband', z.broadband, 'pr', z.pr,
      'pop_near', z.pop_near, 'edge', coalesce(z.outside, 0) >= 0.15, 'near', z.near, 'per', (select jsonb_object_agg(r.trade, r.per) from private.market_rate r where r.region = z.region)) order by u.o), '[]'))
  from (select distinct on (coalesce(m.zcta, v)) coalesce(m.zcta, v) zip, o from unnest(p_zips[1:4]) with ordinality t(v, o) left join public.zip_zcta m on m.zip = v order by 1, o) u join private.market_zip z on z.zip = u.zip
$f$;
create or replace function public.market_find(q text) returns jsonb language sql stable security definer set search_path to '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('zip', zip, 'name', name, 'state', state, 'county', county, 'pop', pop) order by pop desc), '[]') from (
    select * from private.market_zip where length(trim(q)) >= 2 and pop > 0 and case when trim(q) ~ '^\d+$' then zip like trim(q) || '%' else starts_with(lower(name), lower(trim(split_part(q, ',', 1)))) and (split_part(q, ',', 2) = '' or state ilike trim(split_part(q, ',', 2)) || '%') end order by pop desc limit 10) x
$f$;
create or replace function public.market_meta() returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('trades', (select jsonb_agg(jsonb_build_array(key, label, rx is not null) order by ord) from private.market_trades), 'regions', (select jsonb_agg(jsonb_build_array(region, n, pop) order by region) from (select region, count(*) n, sum(pop) pop from private.market_zip where region is not null group by 1) x), 'counted', (select max(loaded_at)::date from public.businesses))
$f$;
revoke all on function public.market_explore(jsonb), public.market_compare(text[]), public.market_find(text), public.market_meta() from public;
grant execute on function public.market_explore(jsonb), public.market_compare(text[]), public.market_find(text), public.market_meta() to anon, authenticated;
