-- Applied as migration `member_pages_builder` (Nov 29, 2026).
-- Personal page builder: page_type (personal | agent | pro | business) and a design JSON with the
-- member's chosen sections, order, text, colors and fonts (rendered by public/assets/pagekit.js).
alter table public.member_sites
  add column if not exists page_type text not null default 'personal',
  add column if not exists design jsonb not null default '{}'::jsonb;
alter table public.member_sites drop constraint if exists member_sites_page_type_check;
alter table public.member_sites add constraint member_sites_page_type_check
  check (page_type in ('personal', 'agent', 'pro', 'business'));
alter table public.member_sites drop constraint if exists member_sites_design_check;
alter table public.member_sites add constraint member_sites_design_check
  check (jsonb_typeof(design) = 'object' and pg_column_size(design) < 60000);
update public.member_sites set page_type = 'agent' where is_agent and page_type = 'personal';

-- is_agent follows the page type (agent-only parts: license line, homes sold, market snapshot).
create or replace function private.member_sites_sync_type() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.page_type is distinct from old.page_type then
    new.is_agent := new.page_type = 'agent';
  elsif new.is_agent is distinct from old.is_agent then
    new.page_type := case when new.is_agent then 'agent' when old.page_type = 'agent' then 'personal' else old.page_type end;
  end if;
  return new;
end $$;
drop trigger if exists member_sites_sync_type on public.member_sites;
create trigger member_sites_sync_type before insert or update on public.member_sites
  for each row execute function private.member_sites_sync_type();

-- Photos and the contact form now work on every page type, not only agent pages.
create or replace function private.agent_page_visible(p_slug text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from member_sites m where m.slug = p_slug and not m.is_hidden);
$$;
create or replace function private.owns_agent_page(p_slug text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from member_sites m where m.slug = p_slug and m.user_id = auth.uid());
$$;
drop policy if exists "member photos: agents upload to own folder" on storage.objects;
drop policy if exists "member photos: members upload to own folder" on storage.objects;
create policy "member photos: members upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.member_sites m where m.user_id = (select auth.uid())));
-- public.send_lead: same as before but accepts any visible page (no "and m.is_agent").
