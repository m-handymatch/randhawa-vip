-- mylocalcircle.us "My circle" (Dec 27, 2026): friends, private chat between friends, photos & videos (private or shared
-- with friends) and saved links. Only mylocalcircle members (member_sites.site = 'mlc') can use it. Every table has
-- row-level security: people only ever see their own rows, or rows a friend chose to share with them.

-- friends: one row per pair (a < b); pending until the other person accepts
create table if not exists public.mlc_friends (
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
alter table public.mlc_friends enable row level security;
create policy "friends: see my own" on public.mlc_friends for select to authenticated
  using ((select auth.uid()) in (a, b));

create or replace function public.mlc_are_friends(u1 uuid, u2 uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.mlc_friends f where f.a = least(u1, u2) and f.b = greatest(u1, u2) and f.status = 'accepted');
$$;
revoke all on function public.mlc_are_friends(uuid, uuid) from public, anon;
grant execute on function public.mlc_are_friends(uuid, uuid) to authenticated;

create or replace function public.mlc_is_member(u uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.member_sites s where s.user_id = u and s.site = 'mlc');
$$;
revoke all on function public.mlc_is_member(uuid) from public, anon;
grant execute on function public.mlc_is_member(uuid) to authenticated;

-- ask someone to be friends by their page name (yourname.mylocalcircle.us); if they already asked you, it's accepted
create or replace function public.mlc_friend_request(p_slug text) returns text
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); them uuid; row public.mlc_friends;
begin
  if me is null or not public.mlc_is_member(me) then return 'not-member'; end if;
  select s.user_id into them from public.member_sites s where s.slug = lower(trim(coalesce(p_slug, ''))) and s.site = 'mlc' limit 1;
  if them is null then return 'not-found'; end if;
  if them = me then return 'self'; end if;
  select * into row from public.mlc_friends f where f.a = least(me, them) and f.b = greatest(me, them);
  if found then
    if row.status = 'accepted' then return 'already'; end if;
    if row.requested_by = them then
      update public.mlc_friends set status = 'accepted' where a = row.a and b = row.b; return 'accepted';
    end if;
    return 'pending';
  end if;
  if (select count(*) from public.mlc_friends f where f.requested_by = me and f.status = 'pending' and f.created_at > now() - interval '1 day') >= 30 then return 'slow-down'; end if;
  insert into public.mlc_friends (a, b, requested_by) values (least(me, them), greatest(me, them), me);
  return 'sent';
end $$;

create or replace function public.mlc_friend_respond(p_other uuid, p_accept boolean) returns text
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'no'; end if;
  if p_accept then
    update public.mlc_friends set status = 'accepted' where a = least(me, p_other) and b = greatest(me, p_other) and requested_by = p_other and status = 'pending';
  else
    delete from public.mlc_friends where a = least(me, p_other) and b = greatest(me, p_other) and status = 'pending';
  end if;
  return 'ok';
end $$;

-- unfriend (or cancel a request); shared photos stop being visible right away because every check needs an accepted friendship
create or replace function public.mlc_friend_remove(p_other uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'no'; end if;
  delete from public.mlc_friends where a = least(me, p_other) and b = greatest(me, p_other);
  return 'ok';
end $$;

-- chat between friends
create table if not exists public.mlc_messages (
  id bigint generated always as identity primary key,
  sender uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists mlc_messages_pair on public.mlc_messages (least(sender, recipient), greatest(sender, recipient), created_at desc);
create index if not exists mlc_messages_unread on public.mlc_messages (recipient) where read_at is null;
alter table public.mlc_messages enable row level security;
create policy "chat: read my own conversations" on public.mlc_messages for select to authenticated
  using ((select auth.uid()) in (sender, recipient));
create policy "chat: send to friends" on public.mlc_messages for insert to authenticated
  with check (sender = (select auth.uid()) and read_at is null and public.mlc_are_friends(sender, recipient));
create policy "chat: delete what I sent" on public.mlc_messages for delete to authenticated
  using (sender = (select auth.uid()));

create or replace function private.mlc_message_rate() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if (select count(*) from public.mlc_messages m where m.sender = new.sender and m.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Too many messages; wait a minute.';
  end if;
  return new;
end $$;
drop trigger if exists mlc_message_rate on public.mlc_messages;
create trigger mlc_message_rate before insert on public.mlc_messages for each row execute function private.mlc_message_rate();

create or replace function public.mlc_mark_read(p_other uuid) returns void
language sql security definer set search_path to '' as $$
  update public.mlc_messages set read_at = now() where recipient = auth.uid() and sender = p_other and read_at is null;
$$;

alter publication supabase_realtime add table public.mlc_messages;

-- my friends and requests, with their page name and title
create or replace function public.mlc_friends_list() returns table (other uuid, slug text, title text, status text, incoming boolean, unread int)
language sql stable security definer set search_path to '' as $$
  select o.other, s.slug, s.title, f.status, (f.status = 'pending' and f.requested_by <> auth.uid()) as incoming,
    (select count(*)::int from public.mlc_messages m where m.sender = o.other and m.recipient = auth.uid() and m.read_at is null) as unread
  from public.mlc_friends f
  cross join lateral (select case when f.a = auth.uid() then f.b else f.a end as other) o
  left join lateral (select ms.slug, ms.title from public.member_sites ms where ms.user_id = o.other and ms.site = 'mlc' limit 1) s on true
  where auth.uid() in (f.a, f.b)
  order by f.status, s.title;
$$;

-- photos & videos: private unless shared with friends
create table if not exists public.mlc_media (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null unique,
  kind text not null check (kind in ('photo', 'video')),
  caption text check (char_length(caption) <= 300),
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists mlc_media_owner on public.mlc_media (owner, created_at desc);
alter table public.mlc_media enable row level security;
create policy "media: mine" on public.mlc_media for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()) and path like (select auth.uid())::text || '/%');
create policy "media: friends see shared" on public.mlc_media for select to authenticated
  using (shared and public.mlc_are_friends(owner, (select auth.uid())));

create or replace function private.mlc_media_cap() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if (select count(*) from public.mlc_media m where m.owner = new.owner) >= 1000 then raise exception 'You can keep up to 1,000 photos and videos.'; end if;
  return new;
end $$;
drop trigger if exists mlc_media_cap on public.mlc_media;
create trigger mlc_media_cap before insert on public.mlc_media for each row execute function private.mlc_media_cap();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mlc-media', 'mlc-media', false, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

create policy "mlc-media: upload to my folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'mlc-media' and (storage.foldername(name))[1] = (select auth.uid())::text and public.mlc_is_member((select auth.uid())));
create policy "mlc-media: read mine or friends' shared" on storage.objects for select to authenticated
  using (bucket_id = 'mlc-media' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.mlc_media m where m.path = name and m.shared and public.mlc_are_friends(m.owner, (select auth.uid())))));
create policy "mlc-media: delete mine" on storage.objects for delete to authenticated
  using (bucket_id = 'mlc-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- saved links: only the owner
create table if not exists public.mlc_links (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (url ~* '^https?://' and char_length(url) <= 2000),
  title text check (char_length(title) <= 200),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
alter table public.mlc_links enable row level security;
create policy "links: mine" on public.mlc_links for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

revoke all on function public.mlc_friend_request(text), public.mlc_friend_respond(uuid, boolean), public.mlc_friend_remove(uuid),
  public.mlc_friends_list(), public.mlc_mark_read(uuid) from public, anon;
grant execute on function public.mlc_friend_request(text), public.mlc_friend_respond(uuid, boolean), public.mlc_friend_remove(uuid),
  public.mlc_friends_list(), public.mlc_mark_read(uuid) to authenticated;
