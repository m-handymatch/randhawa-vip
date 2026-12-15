-- ZIP areas for /map (Dec 14, 2026). Applied to zip-zcta as migration "map_zip_shapes".
-- Rows: Census 2020 ZIP Code Tabulation Areas from TIGERweb (PUMA_TAD_TAZ_UGA_ZCTA/MapServer/11),
-- simplified by the server (maxAllowableOffset 0.001, 4 decimals), loaded once by a retired edge function,
-- then trimmed to the ZIPs in map_areas (lower 48, DC and Hawaii): 33,397 rows, about 39 MB.
create table public.map_zip_shapes (
  geoid text primary key,
  cell_lat smallint not null,
  cell_lon smallint not null,
  coords jsonb not null
);
create index map_zip_shapes_cell on public.map_zip_shapes (cell_lat, cell_lon);
alter table public.map_zip_shapes enable row level security;
create policy "map_zip_shapes public read" on public.map_zip_shapes for select to anon, authenticated using (true);
create or replace function public.map_zip_shapes_in_cells(p_lat int[], p_lon int[])
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(s.geoid, s.cell_lat, s.cell_lon, s.coords)), '[]'::jsonb)
  from map_zip_shapes s
  join (select * from unnest(p_lat[1:24], p_lon[1:24]) as c(la, lo)) c on s.cell_lat = c.la and s.cell_lon = c.lo;
$$;
grant execute on function public.map_zip_shapes_in_cells(int[], int[]) to anon, authenticated;
