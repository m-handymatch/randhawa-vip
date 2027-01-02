// mylocalcircle.us and localconnect.site: site-watch (Dec 30): checks both sites, their feeds, live TV and Google set-up every 30 minutes and emails
// the site owner when something stays broken (two checks in a row) and again when it works. Called by the database
// (private.kick_site_watch) with header x-watch-key. The address it writes to is in private.app_settings (watch_to).
// Only free or saved feeds are asked: nothing here starts a paid search. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const SITE = "https://mylocalcircle.us", LC = "https://localconnect.site", PUB = Deno.env.get("SUPABASE_ANON_KEY") || "", FN = Deno.env.get("SUPABASE_URL")! + "/functions/v1/", YT = Deno.env.get("YOUTUBE_KEY") || "";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
type Res = { ok: boolean | null; why?: string };      // null: couldn't tell this time, so nothing changes
type Check = { id: string; name: string; run: () => Promise<Res> };
// deno-lint-ignore no-explicit-any
type J = any;
const len = (x: unknown) => Array.isArray(x) ? x.length : 0;

async function get(u: string): Promise<Response> { return await fetch(u, { signal: AbortSignal.timeout(25000), headers: { "User-Agent": "mylocalcircle-site-watch", ...(u.startsWith(FN) && PUB ? { apikey: PUB } : {}) } }); }
// a database lookup, asked the way a visitor's page asks it (same key, same time limit)
const lookup = (id: string, name: string, fn: string, args: J, good: (j: J) => boolean): Check => ({ id, name, run: async () => {
  if (!PUB) return { ok: null }; const r = await fetch(Deno.env.get("SUPABASE_URL")! + "/rest/v1/rpc/" + fn, { method: "POST", signal: AbortSignal.timeout(25000), headers: { apikey: PUB, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null); if (!r.ok) return { ok: false, why: j?.code === "57014" ? "takes too long, so visitors get an error" : `answered with error ${r.status}` };
  return good(j) ? { ok: true } : { ok: false, why: "answered, but with nothing to show" };
} });
const page = (id: string, name: string, path: string, title: RegExp): Check => ({ id, name, run: async () => {
  const r = await get(LC + path), t = await r.text(); return !r.ok ? { ok: false, why: `answered with error ${r.status}` } : title.test(t) ? { ok: true } : { ok: false, why: "opened, but the page looks wrong" };
} });
const feed = (id: string, name: string, url: string, good: (j: J) => boolean): Check => ({ id, name, run: async () => {
  const r = await get(url); if (!r.ok) { await r.body?.cancel(); return { ok: false, why: `answered with error ${r.status}` }; }
  const j = await r.json().catch(() => null); return j && good(j) ? { ok: true } : { ok: false, why: "answered, but with nothing to show" };
} });
const text = (id: string, name: string, path: string, good: (t: string) => string): Check => ({ id, name, run: async () => {
  const r = await get(SITE + path), t = await r.text(); if (!r.ok) return { ok: false, why: `answered with error ${r.status}` };
  const why = good(t); return why ? { ok: false, why } : { ok: true };
} });

// live TV: YouTube's official API says whether a stream is live and may play on other sites
// The site asks the live-tv service which stream to play, so the check asks it too and then looks at that exact stream.
const TV: [string, string][] = [["UCIALMKvObZNtJ6AmdCLP7Lg", "Bloomberg"], ["UCEAZeUIeJs0IjQiqTCdVSIg", "Yahoo Finance"], ["UCeY0bbntWzzVIaj2z3QigXg", "NBC News"], ["UCknLrEdhRCp1aegoMqRaCZg", "DW"], ["UCQfwfsi5VrQ8yKZ-UWmAEFg", "France 24"], ["UCNye-wNBqNL5ZzHSJj3l8Bg", "Al Jazeera"], ["UCVhtkN7-c8mA8GXEoxS4YQw", "KTVU FOX 2"]];
async function yt(path: string): Promise<J | null> {
  if (!YT) return null; const r = await get("https://www.googleapis.com/youtube/v3/" + path + "&key=" + encodeURIComponent(YT)).catch(() => null);
  if (!r?.ok) { await r?.body?.cancel(); return null; } return await r.json().catch(() => null);
}
async function tv(): Promise<Map<string, Res>> {
  const out = new Map<string, Res>(), r = await get(FN + "live-tv?ch=" + TV.map((x) => x[0]).join(",")).catch(() => null), a = r?.ok ? await r.json().catch(() => null) : null; if (r && !r.ok) await r.body?.cancel();
  if (!a?.live) { for (const [ch] of TV) out.set(ch, { ok: false, why: "the live stream finder didn't answer" }); return out; }
  const ids = Object.values(a.live).filter(Boolean) as string[], j = ids.length ? await yt("videos?part=snippet,status,contentDetails&maxResults=50&id=" + ids.join(",")) : { items: [] }, by = new Map<string, J>((j?.items || []).map((v: J) => [v.id, v]));
  for (const [ch] of TV) { const id = a.live[ch], v = by.get(id), g = v?.contentDetails?.regionRestriction;
    out.set(ch, !id ? { ok: false, why: "has no live stream right now, so its newest clip plays instead" } : !j ? { ok: null } : v?.snippet?.liveBroadcastContent !== "live" ? { ok: false, why: "the stream your site plays has ended" } : !v.status?.embeddable ? { ok: false, why: "no longer lets its live stream play on other sites" } : g && ((g.allowed && !g.allowed.includes("US")) || g.blocked?.includes("US")) ? { ok: false, why: "is blocked in the US" } : { ok: true }); }
  return out;
}
// every radio station on the site's own list: does its stream answer with sound? A station that never answered our server is never reported.
async function radio(): Promise<Check[]> {
  const r = await get(SITE + "/assets/mlc/radio.js").catch(() => null), t = r?.ok ? await r.text() : "", seen = new Set<string>();
  const L = [...t.matchAll(/\['([^']+)', [\d.]+, '[^']*', '(https:[^']+)'/g)].map((m) => [m[1], m[2]]).filter(([n, u]) => !/christmas/i.test(n) && !seen.has(u) && seen.add(u)), res = new Map<string, Res>();
  for (let i = 0; i < L.length; i += 12) await Promise.all(L.slice(i, i + 12).map(async ([, u]) => {
    const c = new AbortController(), to = setTimeout(() => c.abort(), 9000);
    try { const x = await fetch(u, { signal: c.signal, headers: { "User-Agent": "Mozilla/5.0 (mylocalcircle.us stream check)" } }), ty = x.headers.get("content-type") || ""; res.set(u, !x.ok ? { ok: false, why: `stream answered with error ${x.status}` } : /audio|mpegurl|ogg|octet-stream/i.test(ty) ? { ok: true } : { ok: false, why: "stream isn't sending sound" }); } catch { res.set(u, { ok: false, why: "stream didn't answer" }); } finally { clearTimeout(to); c.abort(); } }));
  return L.map(([n, u]) => ({ id: "rd-" + n.toLowerCase().replace(/\W+/g, "").slice(0, 40), name: n + " (radio)", run: () => Promise.resolve(res.get(u) || { ok: null }) }));
}

function checks(): Check[] {
  let t: Promise<Map<string, Res>> | null = null;
  return [
    text("site-home", "Home page", "/", (h) => /My Local Circle/.test(h) ? "" : "opened, but the page looks wrong"),
    text("g-robots", "Google access (robots.txt)", "/robots.txt", (x) => /^\s*disallow:\s*\/\s*$/im.test(x) ? "tells Google to stay out of the whole site" : ""),
    text("g-sitemap", "Google page list (sitemap-mlc.xml)", "/sitemap-mlc.xml", (x) => (x.match(/<loc>https:\/\/mylocalcircle\.us\//g) || []).length >= 5 ? "" : "is missing its pages"),
    text("g-desc", "Google description on the home page", "/", (h) => /<meta name="description" content="[^"]*My Local Circle/.test(h) ? "" : "is missing"),
    { id: "g-pages", name: "Pages for Google (daily page check)", run: async () => {
      const [d] = await sql`select count(*)::int n, count(*) filter (where issues is not null)::int bad, max(checked) at, (select string_agg(i, ', ') from (select issues i from private.page_checks where issues is not null group by 1 order by count(*) desc limit 2) x) why from private.page_checks`;
      return !d.n ? { ok: null } : Date.now() - +new Date(d.at) > 50 * 36e5 ? { ok: false, why: "the daily check hasn't run for two days" } : d.bad > Math.max(5, d.n * .05) ? { ok: false, why: `${d.bad} of ${d.n} pages have a problem (${d.why})` } : { ok: true }; } },
    { id: "g-verify", name: "Google ownership record", run: async () => {
      const j = await (await get("https://dns.google/resolve?name=mylocalcircle.us&type=TXT")).json(); if (j.Status !== 0) return { ok: null };
      return (j.Answer || []).some((a: J) => /google-site-verification=/.test(a.data)) ? { ok: true } : { ok: false, why: "is gone from the site's DNS records in Cloudflare" }; } },
    feed("wx", "Weather", SITE + "/api/mlc-wx?zip=94947", (j) => len(j.days) > 0),
    feed("alerts", "Local alerts", SITE + "/api/mlc-alerts?zip=94947&f=2", (j) => !!j.alerts),
    feed("alerts-us", "National and world alerts", SITE + "/api/mlc-alerts?scope=global&f=2", (j) => !!j.us && !!j.world),
    feed("traffic", "Road closures", SITE + "/api/mlc-traffic?zip=94947&v=2", (j) => j.supported === true && Array.isArray(j.closures)),
    feed("flood", "Flood gauges", SITE + "/api/mlc-flood?zip=94947&v=2", (j) => len(j.gauges) > 0),
    feed("roadwork", "Road work", FN + "road-work?zip=94947", (j) => j.supported === true),
    feed("markets", "Market prices", FN + "markets", (j) => len(j.funds) > 0),
    feed("movers", "Stock winners and losers", FN + "stock-movers", (j) => len(j.day?.up) > 0),
    feed("mktv", "Market TV clips", FN + "market-videos", (j) => len(j.items) > 0),
    feed("newstv", "News TV clips", FN + "market-videos?set=news&edition=us", (j) => len(j.items) > 0),
    feed("localtv", "Local TV stations", FN + "local-video?lat=38.10&lon=-122.57", (j) => len(j.stations) > 0 && len(j.items) > 0),
    feed("news", "Local news", FN + "town-news?zip=94947", (j) => len(j.articles) > 0),
    feed("news-us", "National news", FN + "town-news?edition=us", (j) => len(j.stories) > 0),
    feed("radio", "Local radio list", FN + "local-radio?lat=38.1&lon=-122.6", (j) => len(j.near) > 0),
    feed("pods", "Podcasts", FN + "podcasts?cat=news", (j) => len(j.shows) > 0),
    feed("laws", "New laws", FN + "legis-new?laws=1&st=CA&zip=94947", (j) => len(j.state?.items) > 0 && len(j.congress?.items) > 0),
    feed("cams", "Webcams", FN + "webcams?zip=94947", (j) => len(j.windy) > 0 || len(j.nps) > 0),
    feed("cooking", "Cooking videos", FN + "cooking-videos", (j) => len(j.items) > 0 && !j.saved),
    feed("health", "Health videos", FN + "health-videos", (j) => len(j.items) > 0 && !j.saved),
    feed("sports", "Sports news and videos", FN + "sports?s=nfl", (j) => len(j.news) > 0 && len(j.videos) > 0),
    feed("taxes", "Tax tips and videos", FN + "taxes?st=US", (j) => len(j.news) > 0 && len(j.videos) > 0),
    feed("morning", "Morning routine videos", FN + "morning-videos", (j) => len(j.items || j.videos) > 0),
    feed("daytalks", "Your day talks", FN + "day-videos", (j) => len(j.items) > 0),
    feed("recipes", "Recipes", FN + "recipes?mix=1", (j) => len(j.deck) > 0),
    { id: "jobs", name: "Timed jobs", run: async () => {
      const bad = await sql`select j.jobname from cron.job j join lateral (select status from cron.job_run_details d where d.jobid = j.jobid and d.status in ('succeeded','failed') order by start_time desc limit 1) r on true where j.active and r.status = 'failed'`;
      return bad.length ? { ok: false, why: "last run failed: " + bad.map((b) => b.jobname).join(", ") } : { ok: true }; } },
    // localconnect.site
    page("lc-home", "LocalConnect home page", "/", /<title>LocalConnect/), page("lc-explore", "LocalConnect Market Explorer page", "/explore", /<title>Market Explorer/), page("lc-doctors", "LocalConnect doctors page", "/doctors", /<title>Find a doctor/),
    feed("lc-top", "LocalConnect top stories", LC + "/api/top-stories?edition=us", (j) => len(j.stories) > 0),
    feed("lc-news", "LocalConnect local news", FN + "local-news?zip=94947", (j) => len(j.articles) > 0),
    feed("lc-health", "LocalConnect health headlines", FN + "health-news", (j) => len(j.items) > 0),
    lookup("lc-market", "LocalConnect Market Explorer numbers", "market_explore", { p: { trade: "plumb", region: "bay" } }, (j) => len(j?.rows) > 0),
    lookup("lc-market-start", "LocalConnect Market Explorer start-up", "market_meta", {}, (j) => len(j?.regions) > 0),
    { id: "homes-data", name: "Home value history numbers (admin page)", run: async () => { const [d] = await sql`select count(*)::int n, max(latest_month) m from private.hv_history where v[11] > 0`; return d.n < 40000 ? { ok: false, why: "has fewer places than it should" } : Date.now() - new Date(d.m).getTime() > 100 * 864e5 ? { ok: false, why: "hasn't had new prices in over three months" } : { ok: true }; } },
    lookup("lc-town", "LocalConnect town pages", "town_page", { p_city: "Novato", p_state: "CA" }, (j) => !!j?.known),
    { id: "lc-signin", name: "Sign-in", run: async () => { if (!PUB) return { ok: null }; const r = await fetch(Deno.env.get("SUPABASE_URL")! + "/auth/v1/settings", { signal: AbortSignal.timeout(25000), headers: { apikey: PUB } }); await r.body?.cancel(); return r.ok ? { ok: true } : { ok: false, why: `answered with error ${r.status}` }; } },
    // read from the database, never by asking for one: writing a digest is paid
    { id: "lc-wellness", name: "LocalConnect wellness digest", run: async () => {
      if (!Deno.env.get("ANTHROPIC_API_KEY")) return { ok: false, why: "has no Anthropic key in Supabase" };
      const [d] = await sql`select status from public.wellness_digest order by day desc limit 1`;
      return !d || !["ready", "failed"].includes(d.status) ? { ok: null } : d.status === "ready" ? { ok: true } : { ok: false, why: "couldn't be written. Check the Anthropic key and its balance" }; } },
    { id: "lc-weekly", name: "LocalConnect weekly email", run: async () => {
      const [d] = await sql`select count(*) filter (where last_error is not null)::int bad, count(*)::int n from private.digest_subs where on_`;
      return d.bad ? { ok: false, why: `the last one didn't go out to ${d.bad} of ${d.n} members` } : { ok: true }; } },
    { id: "data-loads", name: "Business, contractor and home price data", run: async () => {
      const [d] = await sql`select (select count(*)::int from public.business_areas where status = 'failed') areas, (select string_agg(label, ', ') from private.thumb_sources where note like 'failed%' or note like 'not loaded%' or note = 'asked' and requested_at < now() - interval '1 hour') lists, (select string_agg(label, ', ') from private.hv_sources where note like 'failed%' or note = 'asked' and requested_at < now() - interval '1 hour') homes`;
      d.lists = [d.lists, d.homes].filter(Boolean).join(", "); return d.areas || d.lists ? { ok: false, why: [d.areas ? `${d.areas} business area${d.areas > 1 ? "s" : ""} didn't load` : "", d.lists ? "the update failed for: " + d.lists : ""].filter(Boolean).join("; ") } : { ok: true }; } },
    ...TV.map(([ch, name]) => ({ id: "tv-" + name.toLowerCase().replace(/\W+/g, ""), name: name + " live", run: async () => (await (t ||= tv())).get(ch)! })),
  ];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
type Row = { id: string; name: string; fails: number; since: Date | null; alerted: boolean; why: string | null; last_ok: Date | null };
async function mail(to: string, subject: string, inner: string): Promise<{ ok: boolean; note: string }> {
  const key = Deno.env.get("RESEND_API_KEY"); if (!key) return { ok: false, note: "no mail key" };
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#15213B;font-size:16px;line-height:1.5;max-width:560px">${inner}<p style="font-size:13px;color:#5E6C84;margin-top:24px">Sent by the site check for mylocalcircle.us and localconnect.site, which runs every 30 minutes. You get one email when something breaks and one when it works again.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ from: (Deno.env.get("DIGEST_FROM") ?? "x <hello@localconnect.site>").replace(/^[^<]*</, "My Local Circle <"), to: [to], subject, html }) }).catch(() => null);
  const note = r ? `${r.status} ${(await r.text().catch(() => "")).slice(0, 160)}` : "no answer"; if (!r?.ok) console.log("site-watch mail:", note);
  return { ok: !!r?.ok, note };
}

Deno.serve(async (req) => {
  const send = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const set = Object.fromEntries((await sql`select key, value from private.app_settings where key in ('watch_key', 'watch_to')`).map((r) => [r.key, r.value]));
  if (req.method !== "POST" || !set.watch_key || req.headers.get("x-watch-key") !== set.watch_key) return send({ error: "not allowed" }, 401);
  const body = await req.json().catch(() => ({})), L = [...checks(), ...await radio()], got = new Map<string, Res>();
  for (let i = 0; i < L.length; i += 6) await Promise.all(L.slice(i, i + 6).map(async (c) => got.set(c.id, await c.run().catch((e) => ({ ok: false, why: /timed? ?out/i.test(String(e)) ? "took too long to answer" : "couldn't be reached" })))));
  const known = [...got.values()].filter((r) => r.ok !== null), bad = known.filter((r) => !r.ok).length;
  const old = new Map((await sql<Row[]>`select id, name, fails, since, alerted, why, last_ok from private.site_watch`).map((r) => [r.id, r])), now = new Date();
  const broke: Row[] = [], fixed: Row[] = [];
  for (const c of L) {
    const r = got.get(c.id)!, o = old.get(c.id); if (r.ok === null) continue;
    const n: Row = r.ok ? { id: c.id, name: c.name, fails: 0, since: null, alerted: false, why: null, last_ok: now }
      : { id: c.id, name: c.name, fails: (o?.fails || 0) + 1, since: o?.since || now, alerted: o?.alerted || false, why: r.why || null, last_ok: o?.last_ok || null };
    if (r.ok && o?.alerted) { fixed.push({ ...n, since: o.since }); n.alerted = true; n.since = o.since; }      // stays marked until the "works again" email is out
    if (!r.ok && n.fails >= 2 && !n.alerted && n.last_ok) broke.push(n);      // only things that have worked before
    await sql`insert into private.site_watch ${sql({ ...n, checked: now } as never)} on conflict (id) do update set name = excluded.name, fails = excluded.fails, since = excluded.since, alerted = excluded.alerted, why = excluded.why, last_ok = excluded.last_ok, checked = excluded.checked`;
  }
  const li = (r: Row, t: string) => `<li style="margin:6px 0"><b>${esc(r.name)}</b>${t}</li>`; let sent = null;
  if ((broke.length || fixed.length) && set.watch_to) {
    const names = (a: Row[]) => a.length > 2 ? `${a.length} things` : a.map((r) => r.name).join(" and ");
    sent = await mail(set.watch_to, "My Local Circle: " + [broke.length ? names(broke) + " stopped working" : "", fixed.length ? names(fixed) + " working again" : ""].filter(Boolean).join("; "),
      (broke.length ? `<p>These stopped working:</p><ul>${broke.map((r) => li(r, ": " + esc(r.why || "not working") + ". Since " + when(new Date(r.since!)) + " Pacific.")).join("")}</ul>` : "") +
      (fixed.length ? `<p>These are working again:</p><ul>${fixed.map((r) => li(r, r.since ? ". It was down from " + when(new Date(r.since)) + " Pacific." : ".")).join("")}</ul>` : ""));
    if (sent.ok) { if (broke.length) await sql`update private.site_watch set alerted = true where id in ${sql(broke.map((r) => r.id))}`; if (fixed.length) await sql`update private.site_watch set alerted = false, since = null where id in ${sql(fixed.map((r) => r.id))}`; }
  }
  if (body.test && set.watch_to) sent = await mail(set.watch_to, "My Local Circle: alerts are on (test)", `<p>This is a test. Alerts for mylocalcircle.us and localconnect.site will come to this address.</p><p>Just checked ${known.length} things: ${known.length - bad} working${bad ? ", " + bad + " not" : ""}.</p>`);
  return send({ checked: L.length, bad: L.filter((c) => got.get(c.id)!.ok !== true).map((c) => [c.id, got.get(c.id)]), broke: broke.map((r) => r.id), fixed: fixed.map((r) => r.id), sent });
});
