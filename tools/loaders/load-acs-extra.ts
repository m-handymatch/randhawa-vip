// One-off loader: ACS 2020-2024 5-year extras into public.map_acs_extra, from the Census Bureau's
// table-based summary files (www2.census.gov, no key). One table per call: ?token=...&table=b01002
// Keeps ZIPs (860Z200US), counties (0500000US), states (0400000US) and the U.S. (0100000US).
// Retired afterwards (redeployed as a 410 stub).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { TextLineStream } from "jsr:@std/streams@1/text-line-stream";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const TOKEN = "__TOKEN__";
const FILE = (t: string) => `https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-${t}.dat`;
const FIPS: Record<string, string> = { "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD", "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI", "56": "WY", "72": "PR" };

const n = (v: string | undefined) => { if (v == null || v === "") return null; const x = Number(v); return isFinite(x) && x > -1e8 ? x : null; };
const share = (a: number | null, b: number | null) => a == null || b == null || b <= 0 ? null : Math.round(a / b * 1000) / 10;
const sum = (a: (number | null)[]) => a.some((x) => x == null) ? null : a.reduce((s, x) => s + (x as number), 0);

// table -> columns it needs and how they become our fields
const T: Record<string, { cols: string[]; f: (g: (c: string) => number | null) => Record<string, number | null> }> = {
  b01002: { cols: ["E001"], f: (g) => ({ median_age: g("E001") }) },
  b05002: { cols: ["E001", "E013"], f: (g) => ({ foreign_born_pct: share(g("E013"), g("E001")) }) },
  b19013: { cols: ["E001"], f: (g) => ({ median_income: g("E001") == null ? null : Math.round(g("E001") as number) }) },
  b17001: { cols: ["E001", "E002"], f: (g) => ({ poverty_pct: share(g("E002"), g("E001")) }) },
  b27010: { cols: ["E001", "E017", "E033", "E050", "E066"], f: (g) => ({ uninsured_pct: share(sum([g("E017"), g("E033"), g("E050"), g("E066")]), g("E001")) }) },
  b15003: { cols: ["E001", "E022", "E023", "E024", "E025"], f: (g) => ({ bachelors_pct: share(sum([g("E022"), g("E023"), g("E024"), g("E025")]), g("E001")) }) },
  b21001: { cols: ["E001", "E002"], f: (g) => ({ veterans: g("E002"), veterans_pct: share(g("E002"), g("E001")) }) },
  b23025: { cols: ["E001", "E006"], f: (g) => ({ armed_forces: g("E006"), armed_forces_pct: share(g("E006"), g("E001")) }) },
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (url.searchParams.get("token") !== TOKEN) return new Response("no", { status: 403 });
  const t = (url.searchParams.get("table") || "").toLowerCase(), spec = T[t];
  if (!spec) return new Response("table?", { status: 400 });
  const r = await fetch(FILE(t), { headers: { "User-Agent": "localconnect.site data loader" } });
  if (!r.ok || !r.body) return new Response(`census ${r.status} for ${t}`, { status: 502 });
  const lines = r.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TextLineStream());
  let idx: number[] = [], geoCol = 0, out: Record<string, unknown>[] = [], seen = 0;
  const T0 = t.toUpperCase() + "_";
  for await (const line of lines) {
    if (!idx.length) {
      const h = line.split("|"); geoCol = h.indexOf("GEO_ID");
      idx = spec.cols.map((c) => h.indexOf(T0 + c));
      if (geoCol < 0 || idx.some((i) => i < 0)) return new Response(`columns not found in ${t}: ${h.slice(0, 8).join("|")}`, { status: 500 });
      continue;
    }
    seen++;
    // the GEO_ID comes first; skip everything except ZIPs, counties, states and the nation without splitting the line
    const p = geoCol === 0 ? line.slice(0, 9) : (line.split("|")[geoCol] || "").slice(0, 9);
    if (p !== "860Z200US" && p !== "0500000US" && p !== "0400000US" && p !== "0100000US") continue;
    const parts = line.split("|"), id = parts[geoCol], vals: Record<string, number | null> = {};
    spec.cols.forEach((c, k) => { vals[c] = n(parts[idx[k]]); });
    let geoid = "", kind = "", state: string | null = null;
    if (id.startsWith("860Z200US")) { geoid = "Z" + id.slice(9); kind = "zcta"; }
    else if (id.startsWith("0500000US")) { geoid = id.slice(9); kind = "county"; state = FIPS[geoid.slice(0, 2)] || null; }
    else if (id.startsWith("0400000US")) { state = FIPS[id.slice(9)] || null; geoid = state || "S" + id.slice(9); kind = "state"; }
    else { geoid = "US"; kind = "us"; }
    out.push({ geoid, kind, state, ...spec.f((c) => vals[c]), updated_at: new Date().toISOString() });
  }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let done = 0;
  for (let i = 0; i < out.length; i += 2000) {
    const { error } = await db.from("map_acs_extra").upsert(out.slice(i, i + 2000), { onConflict: "geoid" });
    if (error) return new Response(`db after ${done}: ${error.message}`, { status: 500 });
    done += Math.min(2000, out.length - i);
  }
  return new Response(JSON.stringify({ table: t, lines: seen, rows: done, sample: out.find((o) => o.geoid === "Z95110") || out[0] }), { headers: { "content-type": "application/json" } });
});
