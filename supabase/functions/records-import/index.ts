// records-import (Jan 1): copies California's free public license lists (Department of Consumer Affairs, refreshed by the state on the
// 1st of each month) into the private database, one board at a time, keeping only the license types listed in private.license_types.
// The database turns the lines into rows (private.records_load). Called by private.records_ask() with header x-import-key.
// Private data: nothing here is served to any site.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { createInflateRaw } from "node:zlib";
import { Readable } from "node:stream";

const B = "https://dca.app.box.com", SH = "oss6hf8jys2bmgxqd2gdz7w4oepm2il9", UA = { "User-Agent": "records-import/1.0" }, PART = 2_500_000;
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });
const note = (src: string, s: string) => sql`update private.record_sources set note = ${s} where src = ${src}`;

// the one board that publishes a real Excel file: find the pieces inside it
function entries(z: Uint8Array) {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength), out: Record<string, Uint8Array> = {}; let e = z.length - 22; while (e > 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(z.subarray(p + 46, p + 46 + n)), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    out[name] = z.subarray(from, from + size); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
// unpacked a little at a time, as fast as it is saved: the whole sheet doesn't fit in memory
function* bits(b: Uint8Array) { for (let i = 0; i < b.length; i += 32768) yield b.subarray(i, i + 32768); }
const open = (b: Uint8Array) => Readable.from(bits(b), { objectMode: false, highWaterMark: 65536 }).pipe(createInflateRaw({ chunkSize: 262144 })) as unknown as AsyncIterable<Uint8Array>;

async function copy(src: string, file: string, kind: string, body: AsyncIterable<Uint8Array>, cut: string, enc: string) {
  let buf = "", part = 0, saved: Promise<unknown> = Promise.resolve(); const td = new TextDecoder(enc);
  const save = (s: string) => { const n = part++, t = s.replaceAll("\0", ""); saved = saved.then(() => sql`select private.records_piece(${src}, ${file}, ${kind}, ${n}, ${t})`); saved.catch(() => {}); };
  for await (const c of body) { buf += td.decode(c, { stream: true });
    if (buf.length >= PART) { const i = buf.lastIndexOf(cut) + cut.length; save(buf.slice(0, i)); buf = buf.slice(i); await saved; } }
  if (buf.trim()) save(buf); await saved; return part;
}

async function work(src: string, folder: string) {
  try {
    const h = await fetch(`${B}/s/${SH}/folder/${folder}`, { headers: UA }), jar = h.headers.getSetCookie().map((x) => x.split(";")[0]).join("; "), t = await h.text();
    const files = [...t.matchAll(/"typedID":"f_(\d+)"[^}]*?"name":"([^"]+)"/g)].filter((m) => /_Data\d+\.xlsx?$/.test(m[2])); if (!files.length) throw new Error("no data file in the state's folder");
    await sql`delete from private.records_raw where src = ${src}`; let parts = 0;
    for (const m of files) {
      const r = await fetch(`${B}/index.php?rm=box_download_shared_file&shared_name=${SH}&file_id=f_${m[1]}`, { headers: { ...UA, Cookie: jar } }); if (!r.ok) throw new Error("the state's file answered " + r.status);
      if (/xlsx$/.test(m[2])) {
        const z = entries(new Uint8Array(await r.arrayBuffer())), sheet = Object.keys(z).find((k) => /worksheets\/sheet1\.xml$/i.test(k)), ss = Object.keys(z).find((k) => /sharedStrings\.xml$/i.test(k)); if (!sheet) throw new Error("no sheet in the Excel file");
        if (ss) parts += await copy(src, m[2], "strings", open(z[ss]), "</si>", "utf-8"); parts += await copy(src, m[2], "sheet", open(z[sheet]), "</row>", "utf-8");
      } else parts += await copy(src, m[2], "text", r.body! as unknown as AsyncIterable<Uint8Array>, "\n", "windows-1252");
    }
    await sql`update private.record_sources set copied_at = now(), note = ${`copied ${files.length} file(s), ${parts} pieces`} where src = ${src}`;
  } catch (e) { await note(src, "failed: " + String((e as Error).message || e).slice(0, 200)); }
}

Deno.serve(async (req) => {
  const [k] = await sql`select value from private.app_settings where key = 'records_key'`;
  if (!k?.value || req.headers.get("x-import-key") !== k.value) return new Response("no", { status: 401 });
  const q = await req.json(), [s] = await sql`select src, folder from private.record_sources where src = ${String(q.src || "")}`; if (!s) return new Response("unknown list", { status: 400 });
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime.waitUntil(work(s.src, s.folder)); return new Response("started");
});
