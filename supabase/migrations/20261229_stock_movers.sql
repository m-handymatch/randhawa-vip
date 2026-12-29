create table if not exists private.stock_px (
  sym text primary key, name text not null, price numeric, day numeric, wk numeric, mo numeric,
  t timestamptz, q_at timestamptz, m_at timestamptz
);
alter table private.stock_px enable row level security;
revoke all on private.stock_px from anon, authenticated;
select cron.schedule('stock-movers', '* * * * *', $$select net.http_get('https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/stock-movers?step=1', timeout_milliseconds := 60000)$$);
create table if not exists private.stock_day (d date not null, sym text not null, pct numeric not null, primary key (d, sym));
alter table private.stock_day enable row level security;
revoke all on private.stock_day from anon, authenticated;
