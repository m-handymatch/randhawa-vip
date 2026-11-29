-- Garage and estate sales that members post. Applied as migration `member_sales`.
-- Visitors never read the table directly: public.sales_near() and public.sale_by_id() return sales
-- with the street address left out until the day before the sale (unless the poster chose to show it).

create table if not exists public.sales (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  kind         text not null check (kind in ('garage', 'estate')),
  title        text not null check (char_length(btrim(title)) between 3 and 80),
  details      text check (char_length(details) <= 1500),
  address      text not null check (char_length(btrim(address)) between 3 and 120),
  zip          text not null check (zip ~ '^[0-9]{5}$'),
  city         text,
  state        text,
  lat          double precision,
  lon          double precision,
  starts_on    date not null,
  ends_on      date not null,
  opens        time,
  closes       time,
  show_address boolean not null default false,
  photos       text[] not null default '{}' check (cardinality(photos) <= 6),
  is_hidden    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on <= starts_on + 6),
  check (opens is null or closes is null or closes > opens)
);
create index if not exists sales_upcoming on public.sales (ends_on, starts_on) where not is_hidden;
create index if not exists sales_user on public.sales (user_id);

-- "Today" for sales is Pacific time (most members are on the West Coast).
create or replace function private.sales_today() returns date language sql stable as $$
  select (now() at time zone 'America/Los_Angeles')::date;
$$;

create or replace function private.sales_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare z record; n int; p text;
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
    new.is_hidden := false;
    new.created_at := now();
    if new.starts_on < private.sales_today() then raise exception 'The first day can''t be in the past.'; end if;
    if new.starts_on > private.sales_today() + 60 then raise exception 'Sales can be posted up to 60 days ahead.'; end if;
    select count(*) into n from sales where user_id = new.user_id and ends_on >= private.sales_today();
    if n >= 3 then raise exception 'You can have up to 3 upcoming sales. Delete one to post another.'; end if;
  else
    new.user_id := old.user_id; new.created_at := old.created_at;
    if not private.is_admin() then new.is_hidden := old.is_hidden; end if;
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
end $$;
drop trigger if exists sales_guard on public.sales;
create trigger sales_guard before insert or update on public.sales
  for each row execute function private.sales_guard();

alter table public.sales enable row level security;
drop policy if exists "see your own sales" on public.sales;
create policy "see your own sales" on public.sales for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());
drop policy if exists "post your own sales" on public.sales;
create policy "post your own sales" on public.sales for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "edit your own sales" on public.sales;
create policy "edit your own sales" on public.sales for update to authenticated
  using (user_id = (select auth.uid()) or private.is_admin()) with check (true);
drop policy if exists "delete your own sales" on public.sales;
create policy "delete your own sales" on public.sales for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());
revoke all on public.sales from anon, authenticated;
grant select, insert, update, delete on public.sales to authenticated;

-- One sale as visitors see it (address only from the day before, or when the poster chose to show it)
create or replace function private.sale_public(s public.sales, from_lat double precision, from_lon double precision)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'title', s.title, 'details', s.details,
    'city', s.city, 'state', s.state, 'zip', s.zip,
    'starts_on', s.starts_on, 'ends_on', s.ends_on, 'opens', to_char(s.opens, 'HH24:MI'), 'closes', to_char(s.closes, 'HH24:MI'),
    'photos', to_jsonb(s.photos),
    'address', case when s.show_address or private.sales_today() >= s.starts_on - 1 then s.address end,
    'miles', case when from_lat is null or s.lat is null then null else round((3958.8 * 2 * asin(sqrt(
        power(sin(radians(s.lat - from_lat) / 2), 2) +
        cos(radians(from_lat)) * cos(radians(s.lat)) * power(sin(radians(s.lon - from_lon) / 2), 2))))::numeric, 1) end,
    'mine', s.user_id = auth.uid());
$$;

-- Upcoming sales within p_miles of a ZIP code (default: the signed-in member's ZIP)
create or replace function public.sales_near(p_zip text default null, p_miles int default 15)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
        where not s.is_hidden and s.ends_on >= private.sales_today()
          and s.lat between c.lat - p_miles / 69.0 and c.lat + p_miles / 69.0) x
      where (x.j->>'miles')::numeric <= p_miles
      order by x.starts_on, 3 limit 50) y), '[]'::jsonb);
end $$;

create or replace function public.sale_by_id(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select private.sale_public(s, null, null) from sales s
  where s.id = p_id and (not s.is_hidden or s.user_id = auth.uid() or private.is_admin());
$$;
revoke all on function public.sales_near(text, int), public.sale_by_id(uuid) from public;
grant execute on function public.sales_near(text, int), public.sale_by_id(uuid) to anon, authenticated;
revoke all on function private.sale_public(public.sales, double precision, double precision) from public;

-- Photos: public bucket, any member uploads to their own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sale-photos', 'sale-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "sale photos: members upload to own folder" on storage.objects;
create policy "sale photos: members upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'sale-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "sale photos: see own folder" on storage.objects;
create policy "sale photos: see own folder" on storage.objects for select to authenticated
  using (bucket_id = 'sale-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "sale photos: delete own" on storage.objects;
create policy "sale photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'sale-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Migration `pin_helper_search_paths`: fixed search_path on private.sales_today, private.sale_public
-- and private.access_log_group (Supabase security advisor).

-- Migration `garage_search_cache`: saved Google results (edge function garage-search) per set of towns.
