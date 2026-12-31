// mylocalcircle.us: page-check (Dec 31). Every morning: opens part of the page list (each page about once a week), notes anything a search engine would
// trip over in private.page_checks, and once a week tells the engines that take notices (IndexNow: Bing and others; not Google) about every page.
// Called by the database (private.kick_page_check) with header x-watch-key. site-watch emails the owner if too many pages are bad. Nothing about visitors is read.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
const SITE = "https://mylocalcircle.us", KEY = "d3a0cca0ebe073d9360e1d78cce05aa6"; // the IndexNow key is public by design: it is a file on the site
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const pick = (h: string, re: RegExp) => (re.exec(h)?.[1] || "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").trim();

async function look(url: string) {
  const t0 = Date.now(), bad: string[] = []; let status = 0, title = "", words = 0;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: "manual", headers: { "User-Agent": "mylocalcircle-page-check" } }), h = await r.text(); status = r.status;
    if (status !== 200) bad.push("answers with " + status);
    else {
      title = pick(h, /<title>([^<]*)/i); const desc = pick(h, /<meta name="description" content="([^"]*)/i), canon = pick(h, /<link rel="canonical" href="([^"]*)/i), body = h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
      words = body.split(/\s+/).filter(Boolean).length;
      if (title.length < 10) bad.push("no title"); if (desc.length < 40) bad.push("no description"); if (canon && canon !== url) bad.push("names another address as its own");
      if (/<meta[^>]+noindex/i.test(h) && !/document\.write/.test(h) || /noindex/i.test(r.headers.get("x-robots-tag") || "")) bad.push("tells search engines to stay out");
      if (url.includes("/town/")) { if (!/<h1>/.test(h)) bad.push("no heading"); if (words < 180) bad.push("very little on it"); if (!/tw-wx/.test(h)) bad.push("no weather"); }
    }
  } catch { bad.push("didn't answer"); }
  return { url, status, title: title.slice(0, 200), words, ms: Date.now() - t0, issues: bad.join("; ") || null, checked: new Date() };
}

Deno.serve(async (req) => {
  const send = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const [k] = await sql`select value from private.app_settings where key = 'watch_key'`;
  if (req.method !== "POST" || !k?.value || req.headers.get("x-watch-key") !== k.value) return send({ error: "not allowed" }, 401);
  const body = await req.json().catch(() => ({})), x = await (await fetch(SITE + "/sitemap-mlc.xml", { signal: AbortSignal.timeout(20000) })).text();
  const all = [...x.matchAll(/<loc>(https:\/\/mylocalcircle\.us\/[^<]*)<\/loc>/g)].map((m) => m[1]); if (all.length < 100) return send({ error: "page list too short", n: all.length }, 500);
  await sql`delete from private.page_checks where not (url = any(${all}))`;
  const seen = new Map((await sql`select url, checked from private.page_checks`).map((r) => [r.url, +new Date(r.checked)])), todo = [...all].sort((a, b) => (seen.get(a) || 0) - (seen.get(b) || 0)).slice(0, Math.min(200, body.n || 160)), t0 = Date.now(), done = [];
  for (let i = 0; i < todo.length && Date.now() - t0 < 100000; i += 4) {
    const rows = await Promise.all(todo.slice(i, i + 4).map(look)); done.push(...rows);
    for (const r of rows) await sql`insert into private.page_checks ${sql(r as never)} on conflict (url) do update set status = excluded.status, title = excluded.title, words = excluded.words, ms = excluded.ms, issues = excluded.issues, checked = excluded.checked`;
  }
  // once a week, the whole list to IndexNow
  let told = null; const [last] = await sql`select value from private.app_settings where key = 'indexnow_at'`;
  if (body.tell || !last || Date.now() - +new Date(last.value) > 6.5 * 864e5) {
    const r = await fetch("https://api.indexnow.org/indexnow", { method: "POST", signal: AbortSignal.timeout(20000), headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: "mylocalcircle.us", key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: all }) }).catch(() => null);
    told = r ? r.status + " " + (await r.text()).slice(0, 200) : "no answer";
    if (r && r.status < 300) await sql`insert into private.app_settings (key, value) values ('indexnow_at', ${new Date().toISOString()}) on conflict (key) do update set value = excluded.value`;
  }
  return send({ pages: all.length, checked: done.length, bad: done.filter((d) => d.issues).map((d) => [d.url, d.issues]).slice(0, 30), slow: done.filter((d) => d.ms > 5000).length, avg_ms: Math.round(done.reduce((a, d) => a + d.ms, 0) / (done.length || 1)), told });
});
