// mylocalcircle.us "How it hits your pocket": the taxes people pay where they live.
// - Property tax: median real estate taxes paid and median home value for the ZIP (Census ACS 5-year, public domain),
//   read keyless from api.census.gov and cached 30 days in private.pocket_tax.
// - Sales tax and state income tax: state rates as of 2026 (state statutes, compiled by the Tax Foundation).
// Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const CENSUS_KEY = Deno.env.get("CENSUS_KEY") || "";
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);

// state rate, average local rate, combined (July 1, 2026)
const SALES: Record<string, [number, number, number]> = {
  AL: [4, 5.46, 9.46], AK: [0, 1.82, 1.82], AZ: [5.6, 2.94, 8.54], AR: [6.5, 2.98, 9.48], CA: [7.25, 1.78, 9.03], CO: [2.9, 4.99, 7.89],
  CT: [6.35, 0, 6.35], DE: [0, 0, 0], DC: [6, 0, 6], FL: [6, 0.98, 6.98], GA: [4, 3.56, 7.56], HI: [4, 0.5, 4.5], ID: [6, 0.03, 6.03],
  IL: [6.25, 2.73, 8.98], IN: [7, 0, 7], IA: [6, 0.94, 6.94], KS: [6.5, 2.21, 8.71], KY: [6, 0, 6], LA: [5, 5.13, 10.13], ME: [5.5, 0, 5.5],
  MD: [6, 0, 6], MA: [6.25, 0, 6.25], MI: [6, 0, 6], MN: [6.88, 1.26, 8.14], MS: [7, 0.06, 7.06], MO: [4.23, 4.22, 8.44], MT: [0, 0, 0],
  NE: [5.5, 1.48, 6.98], NV: [6.85, 1.39, 8.24], NH: [0, 0, 0], NJ: [6.63, 0, 6.6], NM: [4.88, 2.8, 7.68], NY: [4, 4.54, 8.54],
  NC: [4.75, 2.35, 7.1], ND: [5, 2.09, 7.09], OH: [5.75, 1.54, 7.29], OK: [4.5, 4.56, 9.06], OR: [0, 0, 0], PA: [6, 0.34, 6.34],
  RI: [7, 0, 7], SC: [6, 1.49, 7.49], SD: [4.2, 1.91, 6.11], TN: [7, 2.61, 9.61], TX: [6.25, 1.95, 8.2], UT: [6.1, 1.32, 7.42],
  VT: [6, 0.43, 6.43], VA: [5.3, 0.47, 5.77], WA: [6.5, 3.07, 9.57], WV: [6, 0.6, 6.6], WI: [5, 0.72, 5.72], WY: [4, 1.39, 5.39],
};
// lowest rate, highest rate, brackets (single filer, 2026); null = no tax on wages
const INCOME: Record<string, [number, number, number] | null> = {
  AL: [2, 5, 3], AK: null, AZ: [2.5, 2.5, 1], AR: [2, 3.9, 2], CA: [1, 13.3, 10], CO: [4.4, 4.4, 1], CT: [2, 6.99, 7], DE: [2.2, 6.6, 6],
  DC: [4, 10.75, 7], FL: null, GA: [5.19, 5.19, 1], HI: [1.4, 11, 12], ID: [5.3, 5.3, 1], IL: [4.95, 4.95, 1], IN: [2.95, 2.95, 1],
  IA: [3.8, 3.8, 1], KS: [5.2, 5.58, 2], KY: [3.5, 3.5, 1], LA: [3, 3, 1], ME: [5.8, 7.15, 3], MD: [2, 6.5, 10], MA: [5, 9, 2],
  MI: [4.25, 4.25, 1], MN: [5.35, 9.85, 4], MS: [4, 4, 1], MO: [2, 4.7, 7], MT: [4.7, 5.65, 2], NE: [2.46, 4.55, 3], NV: null, NH: null,
  NJ: [1.4, 10.75, 7], NM: [1.5, 5.9, 6], NY: [3.9, 10.9, 9], NC: [3.99, 3.99, 1], ND: [1.95, 2.5, 2], OH: [2.75, 2.75, 1],
  OK: [2.5, 4.5, 3], OR: [4.75, 9.9, 4], PA: [3.07, 3.07, 1], RI: [3.75, 5.99, 3], SC: [0, 6, 3], SD: null, TN: null, TX: null,
  UT: [4.5, 4.5, 1], VT: [3.35, 8.75, 4], VA: [2, 5.75, 4], WA: null, WV: [2.22, 4.82, 4], WI: [3.5, 7.65, 4], WY: null,
};
const NOTE: Record<string, string> = { WA: "Washington taxes only large capital gains, not wages.", NH: "New Hampshire no longer taxes interest and dividends." };

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const json = (b: unknown, origin: string | null, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });

async function property(zip: string) {
  const [row] = await sql`select data from private.pocket_tax where zip = ${zip} and fetched_at > now() - interval '30 days'`;
  if (row) return row.data;
  for (const yr of [2024, 2023]) {
    const u = `https://api.census.gov/data/${yr}/acs/acs5?get=B25103_001E,B25077_001E&for=zip%20code%20tabulation%20area:${zip}` + (CENSUS_KEY ? `&key=${encodeURIComponent(CENSUS_KEY)}` : "");
    const r = await fetch(u, { signal: AbortSignal.timeout(12000) }).catch(() => null);
    if (!r || !r.ok) { console.error("pocket-tax census", yr, r ? r.status + " " + (await r.text()).slice(0, 160) : "no answer"); continue; }
    const txt = await r.text(); let j: unknown = null; try { j = JSON.parse(txt); } catch { /* not JSON */ }
    if (!Array.isArray(j) || j.length < 2) { console.error("pocket-tax census shape", yr, r.url, txt.slice(0, 200).replace(/\s+/g, " ")); continue; }
    const row1 = (j as string[][])[1], tax = Number(row1[0]), val = Number(row1[1]);
    const data = { zip, year: `${yr - 4}–${String(yr).slice(2)}`, median_tax: tax > 0 ? tax : null, median_value: val > 0 ? val : null,
      rate: tax > 0 && val > 0 ? Math.round((tax / val) * 10000) / 100 : null };
    await sql`insert into private.pocket_tax (zip, fetched_at, data) values (${zip}, now(), ${sql.json(data)})
      on conflict (zip) do update set fetched_at = now(), data = excluded.data`;
    return data;
  }
  return null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const q = new URL(req.url).searchParams, zip = q.get("zip") || "", st = (q.get("st") || "").toUpperCase();
  if (!/^\d{5}$/.test(zip) || !/^[A-Z]{2}$/.test(st)) return json({ error: "zip/st" }, origin, 400);
  const s = SALES[st], inc = INCOME[st];
  const prop = await property(zip).catch((e) => { console.error("pocket-tax", String(e)); return null; });
  return json({
    state: st,
    sales: s ? { state: s[0], local_avg: s[1], combined: s[2], as_of: "July 1, 2026" } : null,
    income: st in INCOME ? (inc ? { low: inc[0], high: inc[1], brackets: inc[2] } : { none: true }) : null,
    income_note: NOTE[st] || null,
    property: prop,
    sources: { rates: "State tax laws, compiled by the Tax Foundation (2026)", property: "U.S. Census Bureau, American Community Survey 5-year" },
  }, origin);
});
