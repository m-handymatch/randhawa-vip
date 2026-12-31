// school-import (Dec 30): copies free public files (California school test results, the state's school list, the national library list)
// into the private database, keeping only the lines we need. Only the addresses in private.sch_sources are fetched.
// Called by private.sch_ask() with header x-import-key. Nothing here is served to any site.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });

function inside(zip: Uint8Array, re: RegExp): ReadableStream<Uint8Array> {
  const d = new DataView(zip.buffer, zip.byteOffset, zip.byteLength), names: string[] = []; let e = zip.length - 22; while (e > 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e <= 0) throw new Error("not a zip");
  let p = d.getUint32(e + 16, true);
  for (let i = d.getUint16(e + 10, true); i > 0; i--) {
    const nl = d.getUint16(p + 28, true), n = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + nl)); names.push(n);
    if (re.test(n)) {
      const o = d.getUint32(p + 42, true), at = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true), end = at + d.getUint32(p + 20, true); let i = at;
      const body = new ReadableStream<Uint8Array>({ pull(c) { if (i >= end) return c.close(); c.enqueue(zip.slice(i, Math.min(end, i + 32768))); i += 32768; } });
      return d.getUint16(p + 10, true) ? body.pipeThrough(new DecompressionStream("deflate-raw")) : body;
    }
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  throw new Error("not in the zip: " + names.join(", "));
}

type Src = { src: string; url: string; entry: string | null; keep: string | null; enc: string | null };
async function work(s: Src) {
  const note = (t: string) => sql`update private.sch_sources set note = ${t}, at = now() where src = ${s.src}`;
  try {
    const r = await fetch(s.url, { signal: AbortSignal.timeout(120000), headers: { "User-Agent": "Mozilla/5.0 (school-import)" } });
    if (!r.ok || !r.body) { await r.body?.cancel(); throw new Error("answered with error " + r.status); }
    const body = s.entry ? inside(new Uint8Array(await r.arrayBuffer()), new RegExp(s.entry, "i")) : r.body;
    const keep = s.keep ? new RegExp(s.keep) : null, td = new TextDecoder(s.enc ?? "utf-8");
    let rest = "", out: string[] = [], n = 0, part = 0, first = true;
    await sql`delete from private.sch_raw where src = ${s.src}`;
    const save = async () => { if (!out.length) return; const t = out.join("\n").replaceAll("\0", ""); out = []; await sql`insert into private.sch_raw (src, part, body) values (${s.src}, ${part++}, ${t})`; };
    const take = (l: string) => { l = l.replace(/\r$/, ""); if (first || (l && (!keep || keep.test(l)))) { out.push(l); n++; first = false; } };
    for await (const c of body) { const a = (rest + td.decode(c, { stream: true })).split("\n"); rest = a.pop()!; for (const l of a) take(l); if (out.length >= 5000) await save(); }
    if (rest) take(rest);
    await save(); await note(`copied ${n} lines in ${part} pieces`);
  } catch (e) { await note("failed: " + String((e as Error).message || e).slice(0, 300)); }
}

Deno.serve(async (req) => {
  const [k] = await sql`select value from private.app_settings where key = 'hv_key'`;
  if (!k?.value || req.headers.get("x-import-key") !== k.value) return new Response("no", { status: 401 });
  const { src } = await req.json().catch(() => ({})), [s] = await sql<Src[]>`select src, url, entry, keep, enc from private.sch_sources where src = ${String(src)}`;
  if (!s) return new Response("unknown", { status: 400 });
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime.waitUntil(work(s)); return new Response("started");
});
