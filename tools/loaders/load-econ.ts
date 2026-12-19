// One-off loader for mylocalcircle.us: jobs & wages (BLS QCEW), county GDP (BEA CAGDP2), airports (FAA + OurAirports).
// Call: ?job=probe|qcew|gdp|airports   It only re-loads public government data, and refuses to re-run a job
// within 10 minutes of the last load, so it needs no secret. Retired afterwards (redeployed as a 410 stub).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { Unzip, UnzipInflate } from "npm:fflate@0.8.2";
import * as XLSX from "npm:xlsx@0.18.5";

const UA = { "User-Agent": "Mozilla/5.0 (compatible; mylocalcircle.us data loader; contact via mylocalcircle.us)" };
const CORS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const num = (v: unknown) => { if (v == null) return null; const s = String(v).replace(/[",\s$]/g, ""); if (s === "" || /^\(|^[A-Z]/.test(s)) return null; const x = Number(s); return isFinite(x) ? x : null; };

function csvSplit(line: string): string[] {
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ",") { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur); return out.map((s) => s.trim());
}
async function upsert(table: string, rows: Record<string, unknown>[], key: string) {
  const c = db(); let n = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await c.from(table).upsert(rows.slice(i, i + 500), { onConflict: key });
    if (error) throw new Error(`${table}: ${error.message}`);
    n += Math.min(500, rows.length - i);
  }
  return n;
}
async function firstOk(urls: string[]) {
  for (const u of urls) { const r = await fetch(u, { headers: UA }); if (r.ok) return { url: u, res: r }; await r.body?.cancel(); }
  return null;
}

// ---- BLS QCEW: annual averages, industry 10 (all industries), every area in one CSV ----
const qcewUrl = (y: number) => `https://data.bls.gov/cew/data/api/${y}/a/industry/10.csv`;
async function qcew() {
  const got = await firstOk([qcewUrl(2025), qcewUrl(2024)]);
  if (!got) throw new Error("QCEW file not found for 2025 or 2024");
  const lines = (await got.res.text()).split(/\r?\n/).filter(Boolean);
  const h = csvSplit(lines[0]), ix = (k: string) => h.indexOf(k);
  const rows: Record<string, unknown>[] = [];
  for (const line of lines.slice(1)) {
    const c = csvSplit(line);
    if (c[ix("own_code")] !== "0") continue;
    const lvl = c[ix("agglvl_code")], fips = c[ix("area_fips")];
    const kind = lvl === "70" ? "county" : lvl === "50" ? "state" : lvl === "10" ? "us" : "";
    if (!kind) continue;
    if (kind === "county" && (fips.endsWith("999") || !/^\d{5}$/.test(fips))) continue;   // "statewide, unknown county"
    rows.push({
      geoid: kind === "county" ? fips : kind === "state" ? fips.slice(0, 2) : "US", kind,
      year: Number(c[ix("year")]),
      establishments: num(c[ix("annual_avg_estabs")]), employment: num(c[ix("annual_avg_emplvl")]),
      total_wages: num(c[ix("total_annual_wages")]), avg_weekly_wage: num(c[ix("annual_avg_wkly_wage")]),
      avg_annual_pay: num(c[ix("avg_annual_pay")]), emp_change_pct: num(c[ix("oty_annual_avg_emplvl_pct_chg")]),
      updated_at: new Date().toISOString(),
    });
  }
  return { source: got.url, rows: await upsert("map_jobs", rows, "geoid") };
}

// ---- BEA CAGDP2: GDP by county and industry (zip of CSVs; read the all-areas file as a stream) ----
const SECTORS: Record<string, string> = { "3": "Agriculture, forestry & fishing", "6": "Mining, oil & gas", "10": "Utilities", "11": "Construction",
  "12": "Manufacturing", "34": "Wholesale trade", "35": "Retail trade", "36": "Transportation & warehousing", "45": "Information", "51": "Finance & insurance",
  "56": "Real estate", "60": "Professional & technical services", "64": "Management of companies", "65": "Administrative & support services",
  "69": "Education", "70": "Health care & social assistance", "76": "Arts & recreation", "79": "Hotels & food services", "82": "Other services", "83": "Government" };
async function gdp() {
  const r = await fetch("https://apps.bea.gov/regional/zip/CAGDP2.zip", { headers: UA });
  if (!r.ok || !r.body) throw new Error(`BEA ${r.status}`);
  const areas = new Map<string, { name: string; total?: number | null; prev?: number | null; sec: { name: string; k: number }[] }>();
  let header: string[] = [], yearCol = -1, year = 0, buf = "", fileName = "";
  const dec = new TextDecoder();
  const handle = (line: string) => {
    if (!line.trim()) return;
    const c = csvSplit(line);
    if (!header.length) {
      header = c;
      for (let i = header.length - 1; i >= 0; i--) if (/^\d{4}$/.test(header[i])) { yearCol = i; year = Number(header[i]); break; }
      return;
    }
    const fips = (c[0] || "").replace(/\D/g, ""); if (!/^\d{5}$/.test(fips)) return;
    const line_ = c[header.indexOf("LineCode")];
    const a = areas.get(fips) || { name: c[1], sec: [] }; areas.set(fips, a);
    const v = num(c[yearCol]), pv = num(c[yearCol - 1]);
    if (line_ === "1") { a.total = v; a.prev = pv; }
    else if (SECTORS[line_] && v != null && v > 0) a.sec.push({ name: SECTORS[line_], k: v });
  };
  await new Promise<void>((resolve, reject) => {
    const uz = new Unzip((file) => {
      if (!/ALL_AREAS/i.test(file.name) || !/\.csv$/i.test(file.name)) return;
      fileName = file.name;
      file.ondata = (err, chunk, final) => {
        if (err) return reject(err);
        buf += dec.decode(chunk, { stream: !final });
        const parts = buf.split(/\r?\n/); buf = parts.pop() || "";
        for (const p of parts) handle(p);
        if (final) { if (buf) handle(buf); resolve(); }
      };
      file.start();
    });
    uz.register(UnzipInflate);
    (async () => {
      const rd = r.body!.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) { uz.push(new Uint8Array(0), true); break; } uz.push(value); }
      if (!fileName) reject(new Error("no ALL_AREAS csv in the zip"));
    })().catch(reject);
  });
  const rows: Record<string, unknown>[] = [];
  areas.forEach((a, fips) => {
    const kind = fips === "00000" ? "us" : fips.endsWith("000") ? "state" : "county";
    const geoid = kind === "us" ? "US" : kind === "state" ? fips.slice(0, 2) : fips;
    const tot = a.total ?? null;
    const top = a.sec.sort((x, y) => y.k - x.k).slice(0, 4).map((s) => ({ name: s.name, k: s.k, pct: tot ? Math.round(s.k / tot * 1000) / 10 : null }));
    rows.push({ geoid, kind, name: a.name.replace(/\*+$/, "").trim(), year, gdp_k: tot, gdp_prev_k: a.prev ?? null, top, updated_at: new Date().toISOString() });
  });
  return { source: fileName, year, rows: await upsert("map_gdp", rows, "geoid") };
}

// ---- FAA commercial-service enplanements + OurAirports locations ----
async function airports() {
  const base = "https://www.faa.gov/airports/planning_capacity/passenger_allcargo_stats/passenger/";
  const got = await firstOk([base + "arp-cy2025-commercial-service-enplanements.xlsx", base + "arp-cy2024-commercial-service-enplanements.xlsx"]);
  if (!got) throw new Error("FAA enplanements file not found for CY2025 or CY2024");
  const yy = Number(got.url.match(/cy20(\d\d)-/)![1]), year = 2000 + yy;
  const wb = XLSX.read(new Uint8Array(await got.res.arrayBuffer()), { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const table: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true });
  const hi = table.findIndex((r) => (r as unknown[]).some((c) => /locid/i.test(String(c))));
  const H = (table[hi] as unknown[]).map((c) => String(c ?? "").trim());
  const col = (re: RegExp) => H.findIndex((c) => re.test(c));
  const cId = col(/locid/i), cCity = col(/^city/i), cName = col(/airport name/i), cSt = col(/^st$/i), cHub = col(/^hub/i);
  const cNow = col(new RegExp(`CY\\s*${yy}\\s*Enplanements`, "i")), cPrev = col(new RegExp(`CY\\s*${yy - 1}\\s*Enplanements`, "i"));
  const oa = await fetch("https://davidmegginson.github.io/ourairports-data/airports.csv", { headers: UA });
  if (!oa.ok) throw new Error(`OurAirports ${oa.status}`);
  const L = (await oa.text()).split(/\r?\n/), OH = csvSplit(L[0]), oi = (k: string) => OH.indexOf(k);
  const loc = new Map<string, [number, number]>();
  for (const line of L.slice(1)) {
    const c = csvSplit(line); if (c[oi("iso_country")] !== "US" && c[oi("iso_country")] !== "PR" && c[oi("iso_country")] !== "VI" && c[oi("iso_country")] !== "GU") continue;
    const ll: [number, number] = [Number(c[oi("latitude_deg")]), Number(c[oi("longitude_deg")])];
    for (const k of [c[oi("local_code")], c[oi("iata_code")]]) if (k && !loc.has(k)) loc.set(k, ll);
  }
  const rows: Record<string, unknown>[] = []; let unplaced = 0;
  for (const r of table.slice(hi + 1) as unknown[][]) {
    const id = String(r[cId] ?? "").trim(); if (!/^[A-Z0-9]{3,4}$/.test(id)) continue;
    const ll = loc.get(id); if (!ll) unplaced++;
    rows.push({ code: id, name: String(r[cName] ?? "").trim(), city: String(r[cCity] ?? "").trim(), state: String(r[cSt] ?? "").trim(),
      lat: ll ? ll[0] : null, lon: ll ? ll[1] : null, hub: String(r[cHub] ?? "").trim() || null, year,
      enplanements: num(r[cNow]), enplanements_prev: cPrev >= 0 ? num(r[cPrev]) : null, updated_at: new Date().toISOString() });
  }
  return { source: got.url, year, columns: { cId, cNow, cPrev, cHub }, unplaced, rows: await upsert("map_airports", rows, "code") };
}

async function probe() {
  const urls = [qcewUrl(2025), qcewUrl(2024), "https://apps.bea.gov/regional/zip/CAGDP2.zip",
    "https://www.faa.gov/airports/planning_capacity/passenger_allcargo_stats/passenger/arp-cy2025-commercial-service-enplanements.xlsx",
    "https://davidmegginson.github.io/ourairports-data/airports.csv"];
  const out: Record<string, string> = {};
  for (const u of urls) { try { const r = await fetch(u, { method: "GET", headers: { ...UA, Range: "bytes=0-200" } }); out[u] = `${r.status} ${r.headers.get("content-type") || ""} ${r.headers.get("content-length") || r.headers.get("content-range") || ""}`; await r.body?.cancel(); } catch (e) { out[u] = String(e); } }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: { ...CORS, "Access-Control-Allow-Headers": "*" } });
  const url = new URL(req.url);
  const job = url.searchParams.get("job") || "";
  const table = { qcew: "map_jobs", gdp: "map_gdp", airports: "map_airports" }[job];
  if (table) {                                    // at most one load per job every 10 minutes
    const { data } = await db().from(table).select("updated_at").order("updated_at", { ascending: false }).limit(1);
    const last = data && data[0] ? Date.parse(data[0].updated_at as string) : 0;
    if (Date.now() - last < 10 * 60 * 1000) return new Response(JSON.stringify({ skipped: "loaded less than 10 minutes ago" }), { status: 429, headers: CORS });
  }
  try {
    const result = job === "probe" ? await probe() : job === "qcew" ? await qcew() : job === "gdp" ? await gdp() : job === "airports" ? await airports() : { error: "job?" };
    return new Response(JSON.stringify(result), { headers: CORS });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: CORS });
  }
});
