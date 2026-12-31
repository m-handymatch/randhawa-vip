// hv-import (Dec 30): copies free home price files (FHFA index, Zillow Research values, inflation, Census) into the private
// database in pieces; the database turns them into yearly series. Only the addresses in private.hv_sources are fetched.
// Called by private.hv_ask() with header x-import-key. Nothing here is served to any site.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const PART = 3_000_000;
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });

// a file inside an .xlsx (a zip), still as a stream
function inside(zip: Uint8Array, name: string): ReadableStream<Uint8Array> {
  const d = new DataView(zip.buffer, zip.byteOffset, zip.byteLength); let e = zip.length - 22; while (e > 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  let p = d.getUint32(e + 16, true);
  for (let i = d.getUint16(e + 10, true); i > 0; i--) {
    const nl = d.getUint16(p + 28, true), n = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + nl));
    if (n === name) {
      const o = d.getUint32(p + 42, true), at = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true), end = at + d.getUint32(p + 20, true); let i = at;
      // small bites: handed over whole, a big sheet unpacks into memory all at once
      const body = new ReadableStream<Uint8Array>({ pull(c) { if (i >= end) return c.close(); c.enqueue(zip.slice(i, Math.min(end, i + 32768))); i += 32768; } });
      return d.getUint16(p + 10, true) ? body.pipeThrough(new DecompressionStream("deflate-raw")) : body;
    }
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  throw new Error("no " + name + " in the file");
}

async function work(src: string, url: string) {
  const note = (s: string) => sql`update private.hv_sources set note = ${s} where src = ${src}`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(300000), headers: { "User-Agent": "home-history-import/1.0" } });
    if (!r.ok || !r.body) { await r.body?.cancel(); throw new Error("answered with error " + r.status); }
    await sql`delete from private.hv_raw where src = ${src} or src = ${src + ":s"}`;
    let part = 0, chars = 0, wait = 0, saved: Promise<unknown> = Promise.resolve();
    const save = (as: string, s: string) => { const n = part++, t = s.replaceAll("\0", ""); chars += t.length; wait++; saved = saved.then(() => sql`insert into private.hv_raw (src, part, body) values (${as}, ${n}, ${t})`).then(() => { wait--; }); saved.catch(() => {}); };
    const copy = async (as: string, body: ReadableStream<Uint8Array>, cut: string) => {
      const td = new TextDecoder(); let buf: string[] = [], n = 0;
      for await (const c of body) { if (wait > 8) await saved; const s = td.decode(c, { stream: true }); buf.push(s); n += s.length;
        if (n >= PART) { const all = buf.join(""), i = all.lastIndexOf(cut); if (i > 0) { save(as, all.slice(0, i + cut.length)); buf = [all.slice(i + cut.length)]; n = buf[0].length; } } }
      const rest = buf.join(""); if (rest.trim()) save(as, rest);
    };
    if (/\.xlsx$/.test(url)) {
      const zip = new Uint8Array(await r.arrayBuffer());
      try { await copy(src + ":s", inside(zip, "xl/sharedStrings.xml"), "</si>"); } catch { /* some files keep text in the cells */ }
      await copy(src, inside(zip, "xl/worksheets/sheet1.xml"), "</row>");
    } else await copy(src, r.body, "\n");
    await saved; await note(`copied ${part} pieces, ${chars} characters`);
  } catch (e) { await note("failed: " + String((e as Error).message || e).slice(0, 200)); }
}

Deno.serve(async (req) => {
  const [k] = await sql`select value from private.app_settings where key = 'hv_key'`;
  if (!k?.value || req.headers.get("x-import-key") !== k.value) return new Response("no", { status: 401 });
  const { src } = await req.json().catch(() => ({})), [s] = await sql`select url from private.hv_sources where src = ${String(src)}`;
  if (!s) return new Response("unknown", { status: 400 });
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime.waitUntil(work(String(src), s.url)); return new Response("started");
});
