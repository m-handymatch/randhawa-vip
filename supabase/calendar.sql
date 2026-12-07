-- My calendar (Dec 7, 2026): each member's private dates, shown only to them in My page.
-- Row-level security: a member can see, add, change and delete only their own rows.
create table if not exists public.member_calendar (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  at_time text check (at_time is null or char_length(at_time) <= 20),
  title text not null check (char_length(title) between 1 and 120),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists member_calendar_owner_day on public.member_calendar (owner, day);

alter table public.member_calendar enable row level security;

drop policy if exists "own calendar: read" on public.member_calendar;
create policy "own calendar: read" on public.member_calendar for select to authenticated using (owner = (select auth.uid()));
drop policy if exists "own calendar: add" on public.member_calendar;
create policy "own calendar: add" on public.member_calendar for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "own calendar: change" on public.member_calendar;
create policy "own calendar: change" on public.member_calendar for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "own calendar: delete" on public.member_calendar;
create policy "own calendar: delete" on public.member_calendar for delete to authenticated using (owner = (select auth.uid()));

revoke all on public.member_calendar from anon;
grant select, insert, update, delete on public.member_calendar to authenticated;
