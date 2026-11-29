-- Agent pages on name.localconnect.site: license/brokerage details, photos, homes sold, contact form.
-- Applied as migration `agent_pages`.

-- 1) Agent details on the member page ------------------------------------------------------------
alter table public.member_sites
  add column if not exists is_agent     boolean not null default false,
  add column if not exists brokerage    text check (char_length(brokerage) <= 80),
  add column if not exists license_no   text check (char_length(license_no) <= 30),
  add column if not exists phone        text check (char_length(phone) <= 30),
  add column if not exists service_area text check (char_length(service_area) <= 120),
  add column if not exists headshot     text check (char_length(headshot) <= 200);

alter table public.member_sites drop constraint if exists member_sites_agent_needs_license;
alter table public.member_sites add constraint member_sites_agent_needs_license
  check (not is_agent or (coalesce(btrim(license_no), '') <> '' and coalesce(btrim(brokerage), '') <> ''));

-- Photo paths must live in the owner's own storage folder: <user_id>/<file>
create or replace function private.member_sites_agent_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  new.brokerage := nullif(btrim(new.brokerage), '');
  new.license_no := nullif(btrim(new.license_no), '');
  new.phone := nullif(btrim(new.phone), '');
  new.service_area := nullif(btrim(new.service_area), '');
  if new.headshot is not null and split_part(new.headshot, '/', 1) <> new.user_id::text then
    raise exception 'Photo must be one you uploaded.';
  end if;
  return new;
end $$;
drop trigger if exists zz_member_sites_agent_guard on public.member_sites;
create trigger zz_member_sites_agent_guard before insert or update on public.member_sites
  for each row execute function private.member_sites_agent_guard();

-- Helper: is this slug an agent page that the public can see?
create or replace function private.agent_page_visible(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from member_sites m where m.slug = p_slug and m.is_agent and not m.is_hidden);
$$;
create or replace function private.owns_agent_page(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from member_sites m where m.slug = p_slug and m.is_agent and m.user_id = auth.uid());
$$;
revoke all on function private.agent_page_visible(text), private.owns_agent_page(text) from public;
grant execute on function private.agent_page_visible(text), private.owns_agent_page(text) to anon, authenticated;

-- 2) Photos --------------------------------------------------------------------------------------
create table if not exists public.site_photos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  site_slug  text not null references public.member_sites(slug) on delete cascade,
  path       text not null check (char_length(path) <= 200),
  caption    text check (char_length(caption) <= 140),
  sort       int  not null default 0,
  created_at timestamptz not null default now(),
  check (split_part(path, '/', 1) = user_id::text)
);
create index if not exists site_photos_slug on public.site_photos (site_slug, sort, created_at);
create index if not exists site_photos_user on public.site_photos (user_id);

-- 3) Homes sold ----------------------------------------------------------------------------------
create table if not exists public.agent_sales (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  site_slug  text not null references public.member_sites(slug) on delete cascade,
  address    text not null check (char_length(btrim(address)) between 3 and 120),
  city       text check (char_length(city) <= 60),
  sold_on    date check (sold_on between date '1980-01-01' and current_date + 1),
  price      integer check (price between 1 and 999999999),
  beds       numeric(3,1) check (beds between 0 and 50),
  baths      numeric(3,1) check (baths between 0 and 50),
  note       text check (char_length(note) <= 200),
  photo      text check (char_length(photo) <= 200),
  created_at timestamptz not null default now(),
  check (photo is null or split_part(photo, '/', 1) = user_id::text)
);
create index if not exists agent_sales_slug on public.agent_sales (site_slug, sold_on desc nulls last, created_at desc);
create index if not exists agent_sales_user on public.agent_sales (user_id);

-- Owner and caps (24 photos, 100 homes sold per page)
create or replace function private.agent_content_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
    if tg_table_name = 'site_photos' then
      select count(*) into n from site_photos where user_id = new.user_id;
      if n >= 24 then raise exception 'You can show up to 24 photos. Remove one to add another.'; end if;
    else
      select count(*) into n from agent_sales where user_id = new.user_id;
      if n >= 100 then raise exception 'You can list up to 100 homes sold.'; end if;
    end if;
  else
    new.user_id := old.user_id; new.site_slug := old.site_slug; new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists site_photos_guard on public.site_photos;
create trigger site_photos_guard before insert or update on public.site_photos
  for each row execute function private.agent_content_guard();
drop trigger if exists agent_sales_guard on public.agent_sales;
create trigger agent_sales_guard before insert or update on public.agent_sales
  for each row execute function private.agent_content_guard();

alter table public.site_photos enable row level security;
alter table public.agent_sales enable row level security;

drop policy if exists "agent photos are public" on public.site_photos;
create policy "agent photos are public" on public.site_photos for select
  using (private.agent_page_visible(site_slug) or user_id = (select auth.uid()) or private.is_admin());
drop policy if exists "add photos to your agent page" on public.site_photos;
create policy "add photos to your agent page" on public.site_photos for insert to authenticated
  with check (user_id = (select auth.uid()) and private.owns_agent_page(site_slug));
drop policy if exists "edit your photos" on public.site_photos;
create policy "edit your photos" on public.site_photos for update to authenticated
  using (user_id = (select auth.uid())) with check (true);
drop policy if exists "remove your photos" on public.site_photos;
create policy "remove your photos" on public.site_photos for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

drop policy if exists "homes sold are public" on public.agent_sales;
create policy "homes sold are public" on public.agent_sales for select
  using (private.agent_page_visible(site_slug) or user_id = (select auth.uid()) or private.is_admin());
drop policy if exists "add homes to your agent page" on public.agent_sales;
create policy "add homes to your agent page" on public.agent_sales for insert to authenticated
  with check (user_id = (select auth.uid()) and private.owns_agent_page(site_slug));
drop policy if exists "edit your homes sold" on public.agent_sales;
create policy "edit your homes sold" on public.agent_sales for update to authenticated
  using (user_id = (select auth.uid())) with check (true);
drop policy if exists "remove your homes sold" on public.agent_sales;
create policy "remove your homes sold" on public.agent_sales for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

revoke all on public.site_photos, public.agent_sales from anon;
grant select on public.site_photos, public.agent_sales to anon;
grant select, insert, update, delete on public.site_photos, public.agent_sales to authenticated;

-- 4) Contact form messages ("leads") -------------------------------------------------------------
-- Only the agent (and admins) can read them. Visitors send through public.send_lead(), never directly.
create table if not exists public.agent_leads (
  id         uuid primary key default gen_random_uuid(),
  site_slug  text not null references public.member_sites(slug) on delete cascade,
  agent_id   uuid not null references auth.users on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  email      text check (char_length(email) <= 120),
  phone      text check (char_length(phone) <= 30),
  message    text not null check (char_length(message) between 1 and 2000),
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists agent_leads_agent on public.agent_leads (agent_id, created_at desc);
create index if not exists agent_leads_slug_time on public.agent_leads (site_slug, created_at);
alter table public.agent_leads enable row level security;
drop policy if exists "agents read their messages" on public.agent_leads;
create policy "agents read their messages" on public.agent_leads for select to authenticated
  using (agent_id = (select auth.uid()) or private.is_admin());
drop policy if exists "agents mark messages read" on public.agent_leads;
create policy "agents mark messages read" on public.agent_leads for update to authenticated
  using (agent_id = (select auth.uid())) with check (agent_id = (select auth.uid()));
drop policy if exists "agents delete messages" on public.agent_leads;
create policy "agents delete messages" on public.agent_leads for delete to authenticated
  using (agent_id = (select auth.uid()) or private.is_admin());
revoke all on public.agent_leads from anon, authenticated;
grant select, delete on public.agent_leads to authenticated;
grant update (is_read) on public.agent_leads to authenticated;

create or replace function public.send_lead(p_slug text, p_name text, p_email text, p_phone text,
                                            p_message text, p_trap text default null)
returns text language plpgsql security definer set search_path = public as $$
declare a uuid; n int;
begin
  if coalesce(p_trap, '') <> '' then return 'ok'; end if;          -- hidden field filled = bot
  select m.user_id into a from member_sites m where m.slug = p_slug and m.is_agent and not m.is_hidden;
  if a is null then return 'not_found'; end if;
  p_name := btrim(coalesce(p_name, '')); p_email := nullif(btrim(coalesce(p_email, '')), '');
  p_phone := nullif(btrim(coalesce(p_phone, '')), ''); p_message := btrim(coalesce(p_message, ''));
  if p_name = '' or p_message = '' then return 'missing'; end if;
  if p_email is null and p_phone is null then return 'missing_contact'; end if;
  if p_email is not null and p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return 'bad_email'; end if;
  if char_length(p_name) > 80 or char_length(p_message) > 2000 or char_length(coalesce(p_email,'')) > 120
     or char_length(coalesce(p_phone,'')) > 30 then return 'too_long'; end if;
  select count(*) into n from agent_leads where site_slug = p_slug and created_at > now() - interval '1 hour';
  if n >= 10 then return 'busy'; end if;
  if p_email is not null then
    select count(*) into n from agent_leads where lower(email) = lower(p_email) and created_at > now() - interval '1 day';
    if n >= 5 then return 'busy'; end if;
  end if;
  insert into agent_leads (site_slug, agent_id, name, email, phone, message)
    values (p_slug, a, p_name, p_email, p_phone, p_message);
  return 'ok';
end $$;
revoke all on function public.send_lead(text, text, text, text, text, text) from public;
grant execute on function public.send_lead(text, text, text, text, text, text) to anon, authenticated;

-- 5) Photo storage: public bucket, each member writes only to their own folder ----------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "member photos: agents upload to own folder" on storage.objects;
create policy "member photos: agents upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
              and exists (select 1 from public.member_sites m where m.user_id = (select auth.uid()) and m.is_agent));
drop policy if exists "member photos: see own folder" on storage.objects;
create policy "member photos: see own folder" on storage.objects for select to authenticated
  using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "member photos: delete own" on storage.objects;
create policy "member photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Migration `agent_stats_and_market`:
--   member_sites.market_zips (up to 3 ZIPs, comma separated) for the market snapshot;
--   index access_log_host_at; public.my_page_stats(p_days) returns the signed-in member's own page visits
--   (bots and visits from IPs the member signed in from are left out). Definition lives in the database.
