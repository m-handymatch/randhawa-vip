// hv-census (Dec 30): median home values from the 1990 Census (the Bureau's own CD-ROM files: 3B ZIPs, 3C counties and places)
// and the 2000 Census (its data service) into private.hv_census, to steady home price estimates for the 1990s.
// Same key as hv-import (x-import-key). Totals for areas only: nothing about any person or household.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 }), BASE = "https://www2.census.gov/census_1990/";
type F = { n: string; at: number; len: number };
const txt = new TextDecoder("windows-1252");
function head(b: Uint8Array): { f: F[]; start: number; size: number; rows: number } {
  const d = new DataView(b.buffer, b.byteOffset), start = d.getUint16(8, true), f: F[] = []; let at = 1;
  for (let p = 32; p < start - 1 && b[p] !== 13; p += 32) { const n = txt.decode(b.subarray(p, p + 11)).split("\0")[0].trim(), len = b[p + 16]; f.push({ n, at, len }); at += len; }
  return { f, start, size: d.getUint16(10, true), rows: d.getUint32(4, true) };
}
const file = async (u: string, part = false) => { const r = await fetch(BASE + u, { headers: { "User-Agent": "home-history-import/1.0", ...(part ? { Range: "bytes=0-16383" } : {}) }, signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(u + " " + r.status); return new Uint8Array(await r.arrayBuffer()); };
// deno-lint-ignore no-explicit-any
type R = Record<string, any>;
function* rows(b: Uint8Array, want: string[]): Generator<Record<string, string>> {
  const h = head(b), w = h.f.filter((x) => want.includes(x.n));
  for (let i = 0, p = h.start; i < h.rows && p + h.size <= b.length; i++, p += h.size) { const o: Record<string, string> = {}; for (const x of w) o[x.n] = txt.decode(b.subarray(p + x.at, p + x.at + x.len)).trim(); yield o; }
}
async function put(L: R[]) { for (let i = 0; i < L.length; i += 2000) await sql`insert into private.hv_census ${sql(L.slice(i, i + 2000), "y", "kind", "id", "name", "state", "v", "homes")} on conflict (y, kind, id) do update set v = excluded.v, name = excluded.name, state = excluded.state, homes = excluded.homes`; }

// lines of the one text file inside a .zip, without holding it all in memory
async function* lines(name: string, dir = "0_National"): AsyncGenerator<string> {
  const r = await fetch("https://www2.census.gov/census_2000/datasets/Summary_File_3/" + dir + "/" + name, { headers: { "User-Agent": "home-history-import/1.0" }, signal: AbortSignal.timeout(300000) }); if (!r.ok || !r.body) throw new Error(name + " " + r.status);
  let skip = -1, left = Infinity, first = new Uint8Array(0);
  const raw = r.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(c, k) { if (skip < 0) { const j = new Uint8Array(first.length + c.length); j.set(first); j.set(c, first.length); first = j; if (first.length < 400) return; skip = 30 + (first[26] | first[27] << 8) + (first[28] | first[29] << 8); left = new DataView(first.buffer).getUint32(18, true) || Infinity; c = first.slice(skip); } if (left <= 0) return; const x = c.length > left ? c.slice(0, left) : c; left -= x.length; k.enqueue(x); if (left <= 0) k.terminate(); } }));
  const rd = raw.pipeThrough(new DecompressionStream("deflate-raw")).getReader(); let buf = "";
  try { for (;;) { const { done, value } = await rd.read().catch((e) => { if (/trailing|junk|corrupt|whole buffer/i.test(String(e))) return { done: true, value: undefined }; throw e; }); if (done) break; buf += txt.decode(value, { stream: true }); let i = 0, j; while ((j = buf.indexOf("\n", i)) >= 0) { yield buf.slice(i, j); i = j + 1; } buf = buf.slice(i); } if (buf.trim()) yield buf; }
  finally { await rd.cancel().catch(() => {}); }
}

Deno.serve(async (req) => {
  const out = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "Content-Type": "application/json" } });
  const [k] = await sql`select value from private.app_settings where key = 'hv_key'`;
  if (!k?.value || req.headers.get("x-import-key") !== k.value) return out({ error: "no" }, 401);
  const q = await req.json().catch(() => ({}));
  try {
    if (q.do === "scan") {   // which file holds a field
      const hit: string[] = []; const L: string[] = q.files; for (let i = 0; i < L.length; i += 6) await Promise.all(L.slice(i, i + 6).map(async (u) => { const h = head(await file(u, true)); const f = h.f.map((x) => x.n); hit.push(u + " rows " + h.rows + ": " + (q.find ? f.filter((n) => n.startsWith(q.find)).slice(0, 40) : f).join(",")); }));
      return out(hit.sort());
    }
    if (q.do === "peek") { const b = await file(q.file), h = head(b), L: R[] = [], n = new Map<string, number>(); for (const r of rows(b, h.f.map((x) => x.n))) { n.set(r.SUMLEV, (n.get(r.SUMLEV) || 0) + 1); if (n.get(r.SUMLEV)! <= 2) L.push(Object.fromEntries(Object.entries(r).filter(([, v]) => v))); } return out({ n: Object.fromEntries(n), L: L.slice(0, q.max || 12) }); }
    if (q.do === "load90") {
      const geo = new Map<string, Record<string, string>>(); for (const r of rows(await file(q.geo), ["SUMLEV", "LOGRECNU", "SAC1", "SAC10", "GEOCOMP", "STATEFP", "CNTY", "PLACEFP", "ANPSADPI", "STUSAB"])) if (q.levels.includes(r.SUMLEV) && r.GEOCOMP === "00" && (q.kind !== "zip" || r.SAC10 === "1")) geo.set(r.LOGRECNU, r);
      const L: R[] = [], seen = new Map<string, number>();
      for (const r of rows(await file(q.val), ["LOGRECNU", q.field, ...(q.homes ? [q.homes] : [])])) {
        const g = geo.get(r.LOGRECNU), v = Number(r[q.field]); if (!g || !(v > 9999)) continue; const z = g.SAC1;
        const id = q.kind === "zip" ? z : q.kind === "county" ? g.STATEFP + g.CNTY : g.STATEFP + g.PLACEFP; if (!/^\d{5,7}$/.test(id || "")) continue;
        const key = id; if (seen.has(key)) continue; seen.set(key, v); L.push({ y: 1990, kind: q.kind, id, name: g.ANPSADPI || null, state: g.STUSAB || g.STATEFP || null, v, homes: q.homes ? Number(r[q.homes]) || null : null });
      }
      await put(L); return out({ geo: geo.size, saved: L.length, first: L.slice(0, 3) });
    }
    if (q.do === "find00") {   // where the national figure sits in a segment's first line
      const hit: R[] = []; for (const n of q.segs) { for await (const l of lines(`us000${n}_uf3.zip`)) { const c = l.split(","); c.forEach((v, i) => { if (v.trim() === String(q.want)) hit.push({ n, i, rec: c[4], next: c.slice(i - 1, i + 3) }); }); break; } }
      return out(hit);
    }
    if (q.do === "load00") {
      // deno-lint-ignore no-explicit-any
      (globalThis as any).EdgeRuntime.waitUntil((async () => { const say = (t: string) => sql`update private.hv_sources set note = ${t} where src = 'census'`;
        try {
          const want: Record<string, string> = { "050": "county", "160": "place", "860": "zip", "871": "zip" }, geo = new Map<string, [string, string, string, string]>();
          for await (const l of lines(q.st + "geo_uf3.zip", q.dir)) { const k = want[l.slice(8, 11)]; if (!k || l.slice(11, 13) !== "00") continue; const st = l.slice(29, 31), id = k === "zip" ? l.slice(160, 165) : st + (k === "county" ? l.slice(31, 34) : l.slice(45, 50)); if (/^\d+$/.test(id)) geo.set(l.slice(18, 25), [k, id, l.slice(200, 290).trim(), st.trim()]); }
          const L: R[] = [];
          for await (const l of lines(`${q.st}000${q.seg}_uf3.zip`, q.dir)) { const g = geo.get(l.split(",", 5)[4]); if (!g) continue; const v = Number(l.split(",")[q.col]); if (v > 9999) L.push({ y: 2000, kind: g[0], id: g[1], name: g[2], state: g[3] || null, v, homes: null }); }
          const u = new Map(L.map((x) => [x.kind + x.id, x])); await put([...u.values()]); await sql`insert into private.hv_fetch (k, done) values (${"c00" + q.st}, ${"saved " + u.size}) on conflict (k) do update set done = excluded.done`;
        } catch (e) { await sql`insert into private.hv_fetch (k, done) values (${"c00" + q.st}, ${"failed"}) on conflict (k) do update set done = excluded.done`; await say("census 2000 failed: " + q.st + " " + String((e as Error).message || e).slice(0, 200)); } })());
      return out("started");
    }
    return out({ error: "?" }, 400);
  } catch (e) { return out({ error: String((e as Error).message || e).slice(0, 300) }, 500); }
});
