// mylocalcircle.us: the Your money panel's markets (Dec 26).
//  - Stocks, world markets, bond funds and commodities: Finnhub quotes for the funds (ETFs) that track each market
//    (secret FINNHUB_KEY; free plan, 60 calls a minute). Saved 5 minutes and shared by every visitor.
//  - US Treasury yields: the Treasury's own daily yield curve (home.treasury.gov, public data). Saved 3 hours.
//  - Crypto: CoinGecko's free public API (prices and the whole crypto market). Saved 5 minutes.
//  - Exchange rates (Dec 29): Frankfurter, central banks' daily reference rates, free, no key. Saved 1 hour.
// Nothing about visitors is kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });
// Dec 28: keys saved in the admin page's key manager (encrypted in Supabase Vault) come first, then the Supabase secret of the same name
async function savedKey(name: string): Promise<string> {
  const [v] = await sql`select decrypted_secret s from vault.decrypted_secrets where name = ${"key:" + name}`.catch(() => []);
  return String(v?.s || Deno.env.get(name) || "").trim();
}
const FH = await savedKey("FINNHUB_KEY");
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const memo = new Map<string, { at: number; v: unknown }>();
async function cached<T>(key: string, ms: number, fn: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.v as T;
  const v = await fn().catch(() => (hit ? (hit.v as T) : (null as T)));
  if (v) memo.set(key, { at: Date.now(), v });
  return v;
}

// group, symbol, name, what it tracks
const FUNDS: [string, string, string, string][] = [
  ["us", "SPY", "S&P 500", "500 large US companies"], ["us", "QQQ", "Nasdaq 100", "Big tech-heavy US companies"],
  ["us", "DIA", "Dow Jones", "30 blue-chip US companies"], ["us", "IWM", "Russell 2000", "Small US companies"],
  ["world", "EZU", "Europe", "Eurozone stocks"], ["world", "EWU", "United Kingdom", "UK stocks"], ["world", "EWJ", "Japan", "Japanese stocks"],
  ["world", "FXI", "China", "Large Chinese companies"], ["world", "INDA", "India", "Indian stocks"], ["world", "EWZ", "Brazil", "Brazilian stocks"],
  ["world", "EEM", "Emerging markets", "Stocks in developing economies"],
  ["bonds", "AGG", "US bond market", "Investment-grade US bonds"], ["bonds", "TLT", "Long Treasuries", "US government bonds, 20+ years"],
  ["bonds", "HYG", "High-yield bonds", "Riskier corporate bonds"], ["bonds", "TIP", "Inflation-protected", "TIPS Treasury bonds"],
  ["commod", "GLD", "Gold", "Gold bullion"], ["commod", "SLV", "Silver", "Silver bullion"], ["commod", "USO", "Crude oil", "US oil futures"],
  ["commod", "UNG", "Natural gas", "US natural gas futures"], ["commod", "CPER", "Copper", "Copper futures"], ["commod", "DBA", "Farm goods", "Corn, wheat, soybeans, sugar and more"],
];
async function funds() {
  if (!FH) return null;
  const out = await Promise.all(FUNDS.map(async ([g, sym, name, about]) => {
    const r = await fetch("https://finnhub.io/api/v1/quote?symbol=" + sym, { headers: { "X-Finnhub-Token": FH }, signal: AbortSignal.timeout(10000) }).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    if (!j || !j.c) return null;
    return { g, sym, name, about, price: +j.c, chg: +j.d || 0, pct: +j.dp || 0, prev: +j.pc || null, at: j.t ? j.t * 1000 : null };
  }));
  const list = out.filter(Boolean);
  return list.length ? list : null;
}

// Treasury yields: the latest two days of the daily yield curve
async function treasury() {
  const ym = (d: Date) => d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, "0");
  const now = new Date(), last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15));
  const rows: string[][] = [];
  let head: string[] = [];
  for (const m of [ym(now), ym(last)]) {
    const u = `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/all/${m}?type=daily_treasury_yield_curve&field_tdr_date_value_month=${m}&page&_format=csv`;
    const r = await fetch(u, { signal: AbortSignal.timeout(15000) }).catch(() => null);
    const t = r && r.ok ? await r.text().catch(() => "") : "";
    const lines = t.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) continue;
    head = lines[0].split(",").map((x) => x.replace(/"/g, "").trim());
    for (const ln of lines.slice(1)) rows.push(ln.split(",").map((x) => x.replace(/"/g, "").trim()));
    if (rows.length >= 2) break;
  }
  if (rows.length < 1) return null;
  const col = (n: string) => head.indexOf(n);
  const pick = ["3 Mo", "2 Yr", "5 Yr", "10 Yr", "30 Yr"];
  const label: Record<string, string> = { "3 Mo": "3-month", "2 Yr": "2-year", "5 Yr": "5-year", "10 Yr": "10-year", "30 Yr": "30-year" };
  const a = rows[0], b = rows[1] || null;
  return { date: a[col("Date")] || "", list: pick.filter((p) => col(p) >= 0 && a[col(p)]).map((p) => {
    const v = parseFloat(a[col(p)]), pv = b ? parseFloat(b[col(p)]) : NaN;
    return { name: label[p], yield: v, bps: isFinite(pv) ? Math.round((v - pv) * 100) : null };
  }) };
}

// crypto: top coins and the whole market
async function crypto() {
  const ids = "bitcoin,ethereum,tether,solana,ripple,binancecoin,dogecoin,cardano";
  const [p, g] = await Promise.all([
    fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true`, { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("https://api.coingecko.com/api/v3/global", { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  if (!p) return null;
  const names: Record<string, [string, string]> = { bitcoin: ["Bitcoin", "BTC"], ethereum: ["Ethereum", "ETH"], tether: ["Tether", "USDT"], solana: ["Solana", "SOL"],
    ripple: ["XRP", "XRP"], binancecoin: ["BNB", "BNB"], dogecoin: ["Dogecoin", "DOGE"], cardano: ["Cardano", "ADA"] };
  const list = Object.keys(names).filter((k) => p[k]).map((k) => ({ name: names[k][0], sym: names[k][1], price: +p[k].usd, pct: +p[k].usd_24h_change || 0, cap: +p[k].usd_market_cap || null }))
    .sort((a, b) => (b.cap || 0) - (a.cap || 0));
  const d = g?.data;
  return { list, total: d ? { cap: +d.total_market_cap?.usd || null, pct: +d.market_cap_change_percentage_24h_usd || 0, btcShare: +d.market_cap_percentage?.btc || null } : null };
}

// what one US dollar buys: the latest day and the weekday before it
const FX: [string, string, string][] = [["EUR", "Euro", "€"], ["GBP", "British pound", "£"], ["JPY", "Japanese yen", "¥"], ["CAD", "Canadian dollar", "C$"], ["MXN", "Mexican peso", "MX$"],
  ["CNY", "Chinese yuan", "CN¥"], ["INR", "Indian rupee", "₹"], ["AUD", "Australian dollar", "A$"], ["CHF", "Swiss franc", "CHF "]];
async function fx() {
  const from = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10);
  const r = await fetch(`https://api.frankfurter.dev/v2/rates?base=USD&from=${from}&quotes=${FX.map((f) => f[0]).join(",")}`, { signal: AbortSignal.timeout(10000) });
  const j = r.ok ? await r.json() : null;
  if (!Array.isArray(j)) return null;
  // a new UTC day starts out as a copy of the day before; it counts from 15:00 UTC, once the central banks have published
  const upTo = new Date(Date.now() - 15 * 3600e3).toISOString().slice(0, 10);
  const list = FX.map(([sym, name, sign]) => {
    const L = j.filter((x) => x.quote === sym && x.date <= upTo && +x.rate > 0 && ![0, 6].includes(new Date(x.date + "T12:00:00Z").getUTCDay())).sort((a, b) => (a.date < b.date ? 1 : -1));
    return L.length ? { sym, name, sign, rate: +L[0].rate, date: L[0].date, pct: L[1] ? (L[0].rate / L[1].rate - 1) * 100 : null } : null;
  }).filter(Boolean);
  return list.length ? { date: list.map((x) => x!.date).sort().pop(), list } : null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const [f, t, c, x] = await Promise.all([cached("funds", 5 * 60e3, funds), cached("treasury", 3 * 3600e3, treasury), cached("crypto", 5 * 60e3, crypto), cached("fx", 3600e3, fx)]);
  return new Response(JSON.stringify({ funds: f, finnhub: !!FH, treasury: t, crypto: c, fx: x, at: new Date().toISOString(),
    credit: "Prices: Finnhub (funds that track each market) · Treasury yields: U.S. Department of the Treasury · Crypto: CoinGecko · Exchange rates: Frankfurter" }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=120" } });
});
