-- Extra Census figures for the mylocalcircle.us Facts picker (and anything else that wants them).
-- ACS 5-year 2020-2024 (U.S. Census Bureau), loaded once by a one-off Supabase function.
-- One row per ZIP (geoid 'Z' + ZIP, like map_areas), county (5-digit FIPS), state (two-letter code)
-- and the U.S. ('US'). Public read, like the other map_* tables.
create table if not exists public.map_acs_extra (
  geoid text primary key,
  kind text not null check (kind in ('zcta', 'county', 'state', 'us')),
  name text,
  state text,                    -- two-letter code (counties, states); null for ZIPs and the U.S.
  median_age numeric,            -- B01002_001
  foreign_born_pct numeric,      -- B05002_013 / B05002_001
  median_income integer,         -- B19013_001, median household income (2024 dollars)
  poverty_pct numeric,           -- B17001_002 / B17001_001
  uninsured_pct numeric,         -- B27010 no coverage (017+033+050+066) / B27010_001
  bachelors_pct numeric,         -- B15003_022..025 / B15003_001 (age 25+)
  veterans integer,              -- B21001_002
  veterans_pct numeric,          -- B21001_002 / B21001_001 (civilians 18+)
  armed_forces integer,          -- B23025_006
  armed_forces_pct numeric,      -- B23025_006 / B23025_001 (age 16+)
  updated_at timestamptz not null default now()
);
create index if not exists map_acs_extra_kind_state on public.map_acs_extra (kind, state);
alter table public.map_acs_extra enable row level security;
drop policy if exists "map_acs_extra public read" on public.map_acs_extra;
create policy "map_acs_extra public read" on public.map_acs_extra for select to anon, authenticated using (true);
comment on table public.map_acs_extra is 'ACS 2020-24 5-year extras by ZIP (Z+zip), county (FIPS), state (code) and US: median age, born abroad, household income, poverty, uninsured, bachelor''s+, veterans, armed forces. U.S. Census Bureau; public domain.';
