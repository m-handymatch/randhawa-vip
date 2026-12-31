// cslb-import (Dec 30): copies California's free public contractor list (CSLB License Master, updated by the state) into the
// private database, in pieces. The database turns the pieces into rows (private.contractors_load). Called monthly by
// private.contractors_ask() with header x-import-key. Private data: nothing here is served to any site.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const PAGE = "https://www.cslb.ca.gov/onlineservices/dataportal/ContractorList", PART = 3_000_000;
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 });
const note = (s: string) => sql`update private.thumb_sources set note = ${s} where source = 'cslb'`;

const unhtml = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function fields(html: string): URLSearchParams {
  const b = new URLSearchParams();
  for (const m of html.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) { const n = /name="([^"]*)"/.exec(m[0]), v = /value="([^"]*)"/.exec(m[0]); if (n) b.set(n[1], unhtml(v?.[1] || "")); }
  b.set("ctl00$MainContent$ddlStatus", "M"); return b;
}
let jar = "";
async function ask(target?: string, from?: string): Promise<Response> {
  const b = from ? fields(from) : undefined; if (b && target) b.set("__EVENTTARGET", target);
  const r = await fetch(PAGE, { method: b ? "POST" : "GET", body: b, signal: AbortSignal.timeout(130000), headers: { "User-Agent": "contractor-list-import/1.0", ...(jar ? { Cookie: jar } : {}) } });
  const c = r.headers.getSetCookie().map((x) => x.split(";")[0]).join("; "); if (c) jar = jar ? jar + "; " + c : c;
  if (!r.ok) { await r.body?.cancel(); throw new Error("the state's page answered with error " + r.status); } return r;
}

async function work() {
  try {
    const first = await (await ask()).text(), second = await (await ask("ctl00$MainContent$ddlStatus", first)).text();
    const file = await ask("ctl00$MainContent$lbMasterCSV", second);
    if (!/csv/.test(file.headers.get("content-type") || "")) { await file.body?.cancel(); throw new Error("the state's page didn't return the file"); }
    await sql`truncate private.contractors_raw`;
    // read at full speed and save alongside: the state's server drops slow readers, which cuts the file short
    let buf = "", part = 0, bytes = 0, saved: Promise<unknown> = Promise.resolve(); const td = new TextDecoder("windows-1252");
    const save = (s: string) => { const n = part++, t = s.replaceAll("\0", ""); saved = saved.then(() => sql`insert into private.contractors_raw (part, body) values (${n}, ${t})`); saved.catch(() => {}); };
    for await (const c of file.body!) { bytes += c.length; buf += td.decode(c, { stream: true });
      if (buf.length >= PART) { const i = buf.lastIndexOf("\n"); save(buf.slice(0, i)); buf = buf.slice(i + 1); } }
    const whole = buf === "" || buf.endsWith("\n"); if (buf.trim()) save(buf); await saved;
    if (!whole) throw new Error(`the file was cut short after ${bytes} bytes`);
    await note(`copied ${part} pieces, ${bytes} bytes`);
  } catch (e) { await note("failed: " + String((e as Error).message || e).slice(0, 200)); }
}

Deno.serve(async (req) => {
  const [k] = await sql`select value from private.app_settings where key = 'cslb_key'`;
  if (!k?.value || req.headers.get("x-import-key") !== k.value) return new Response("no", { status: 401 });
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime.waitUntil(work()); return new Response("started");
});
