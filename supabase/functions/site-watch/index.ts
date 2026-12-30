// mylocalcircle.us: site-watch (Dec 30): checks the site, its feeds, live TV and Google set-up every 30 minutes and emails
// the site owner when something stays broken (two checks in a row) and again when it works. Called by the database
// (private.kick_site_watch) with header x-watch-key. The address it writes to is in private.app_settings (watch_to).
// Only free or saved feeds are asked: nothing here starts a paid search. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const SITE = "https://mylocalcircle.us", FN = Deno.env.get("SUPABASE_URL")! + "/functions/v1/", YT = Deno.env.get("YOUTUBE_KEY") || "";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
type Res = { ok: boolean | null; why?: string };      // null: couldn't tell this time, so nothing changes
type Check = { id: string; name: string; run: () => Promise<Res> };
// deno-lint-ignore no-explicit-any
type J = any;
const len = (x: unknown) => Array.isArray(x) ? x.length : 0;

async function get(u: string): Promise<Response> { return await fetch(u, { signal: AbortSignal.timeout(25000), headers: { "User-Agent": "mylocalcircle-site-watch" } }); }
const feed = (id: string, name: string, url: string, good: (j: J) => boolean): Check => ({ id, name, run: async () => {
  const r = await get(url); if (!r.ok) { await r.body?.cancel(); return { ok: false, why: `answered with error ${r.status}` }; }
  const j = await r.json().catch(() => null); return j && good(j) ? { ok: true } : { ok: false, why: "answered, but with nothing to show" };
} });
const text = (id: string, name: string, path: string, good: (t: string) => string): Check => ({ id, name, run: async () => {
  const r = await get(SITE + path), t = await r.text(); if (!r.ok) return { ok: false, why: `answered with error ${r.status}` };
  const why = good(t); return why ? { ok: false, why } : { ok: true };
} });

// live TV: YouTube's official API says whether a stream is live and may play on other sites
// [channel, name, a long-running stream (it drops off the channel's recent list), true: the site plays exactly that one]
const TV: [string, string, string, boolean?][] = [["UCIALMKvObZNtJ6AmdCLP7Lg", "Bloomberg", "QB5BNdBFujE"], ["UCEAZeUIeJs0IjQiqTCdVSIg", "Yahoo Finance", "KQp-e_XQnDE", true], ["UCeY0bbntWzzVIaj2z3QigXg", "NBC News", "SqO0I8_51YI"],
  ["UCknLrEdhRCp1aegoMqRaCZg", "DW", "LuKwFajn37U"], ["UCQfwfsi5VrQ8yKZ-UWmAEFg", "France 24", "HvZt-nh9sGg"], ["UCNye-wNBqNL5ZzHSJj3l8Bg", "Al Jazeera", "gCNeDWCI0vo"]];
async function yt(path: string): Promise<J | null> {
  if (!YT) return null; const r = await get("https://www.googleapis.com/youtube/v3/" + path + "&key=" + encodeURIComponent(YT)).catch(() => null);
  if (!r?.ok) { await r?.body?.cancel(); return null; } return await r.json().catch(() => null);
}
async function tv(): Promise<Map<string, Res>> {
  const out = new Map<string, Res>(), ids = new Map<string, string[] | null>();
  await Promise.all(TV.map(async ([ch, , fixed, only]) => {
    if (only) { ids.set(ch, [fixed]); return; }
    const j = await yt("playlistItems?part=contentDetails&maxResults=8&playlistId=UULV" + ch.slice(2)); ids.set(ch, j ? [fixed, ...(j.items || []).map((i: J) => i.contentDetails.videoId)] : null);
  }));
  const all = [...ids.values()].flatMap((x) => x || []), j = all.length ? await yt("videos?part=snippet,status&maxResults=50&id=" + all.slice(0, 50).join(",")) : null;
  const live = new Set((j?.items || []).filter((v: J) => v.snippet?.liveBroadcastContent === "live" && v.status?.embeddable).map((v: J) => v.id));
  for (const [ch] of TV) { const l = ids.get(ch); out.set(ch, !j || !l ? { ok: null } : l.some((v) => live.has(v)) ? { ok: true } : { ok: false, why: "no live stream that may play on your site" }); }
  return out;
}

function checks(): Check[] {
  let t: Promise<Map<string, Res>> | null = null;
  return [
    text("site-home", "Home page", "/", (h) => /My Local Circle/.test(h) ? "" : "opened, but the page looks wrong"),
    text("g-robots", "Google access (robots.txt)", "/robots.txt", (x) => /^\s*disallow:\s*\/\s*$/im.test(x) ? "tells Google to stay out of the whole site" : ""),
    text("g-sitemap", "Google page list (sitemap-mlc.xml)", "/sitemap-mlc.xml", (x) => (x.match(/<loc>https:\/\/mylocalcircle\.us\//g) || []).length >= 5 ? "" : "is missing its pages"),
    text("g-desc", "Google description on the home page", "/", (h) => /<meta name="description" content="[^"]*My Local Circle/.test(h) ? "" : "is missing"),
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
    feed("cooking", "Cooking videos", FN + "cooking-videos", (j) => len(j.items) > 0),
    feed("health", "Health videos", FN + "health-videos", (j) => len(j.items) > 0),
    feed("recipes", "Recipes", FN + "recipes?mix=1", (j) => len(j.deck) > 0),
    { id: "jobs", name: "Timed jobs", run: async () => {
      const bad = await sql`select j.jobname from cron.job j join lateral (select status from cron.job_run_details d where d.jobid = j.jobid and d.status in ('succeeded','failed') order by start_time desc limit 1) r on true where j.active and r.status = 'failed'`;
      return bad.length ? { ok: false, why: "last run failed: " + bad.map((b) => b.jobname).join(", ") } : { ok: true }; } },
    ...TV.map(([ch, name]) => ({ id: "tv-" + name.toLowerCase().replace(/\W+/g, ""), name: name + " live", run: async () => (await (t ||= tv())).get(ch)! })),
  ];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
type Row = { id: string; name: string; fails: number; since: Date | null; alerted: boolean; why: string | null; last_ok: Date | null };
async function mail(to: string, subject: string, inner: string): Promise<{ ok: boolean; note: string }> {
  const key = Deno.env.get("RESEND_API_KEY"); if (!key) return { ok: false, note: "no mail key" };
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#15213B;font-size:16px;line-height:1.5;max-width:560px">${inner}<p style="font-size:13px;color:#5E6C84;margin-top:24px">Sent by the mylocalcircle.us site check, which runs every 30 minutes. You get one email when something breaks and one when it works again.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ from: (Deno.env.get("DIGEST_FROM") ?? "x <hello@localconnect.site>").replace(/^[^<]*</, "My Local Circle <"), to: [to], subject, html }) }).catch(() => null);
  const note = r ? `${r.status} ${(await r.text().catch(() => "")).slice(0, 160)}` : "no answer"; if (!r?.ok) console.log("site-watch mail:", note);
  return { ok: !!r?.ok, note };
}

Deno.serve(async (req) => {
  const send = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const set = Object.fromEntries((await sql`select key, value from private.app_settings where key in ('watch_key', 'watch_to')`).map((r) => [r.key, r.value]));
  if (req.method !== "POST" || !set.watch_key || req.headers.get("x-watch-key") !== set.watch_key) return send({ error: "not allowed" }, 401);
  const body = await req.json().catch(() => ({})), L = checks(), got = new Map<string, Res>();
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
      (broke.length ? `<p>These stopped working on mylocalcircle.us:</p><ul>${broke.map((r) => li(r, ": " + esc(r.why || "not working") + ". Since " + when(new Date(r.since!)) + " Pacific.")).join("")}</ul>` : "") +
      (fixed.length ? `<p>These are working again:</p><ul>${fixed.map((r) => li(r, r.since ? ". It was down from " + when(new Date(r.since)) + " Pacific." : ".")).join("")}</ul>` : ""));
    if (sent.ok) { if (broke.length) await sql`update private.site_watch set alerted = true where id in ${sql(broke.map((r) => r.id))}`; if (fixed.length) await sql`update private.site_watch set alerted = false, since = null where id in ${sql(fixed.map((r) => r.id))}`; }
  }
  if (body.test && set.watch_to) sent = await mail(set.watch_to, "My Local Circle: alerts are on (test)", `<p>This is a test. Alerts for mylocalcircle.us will come to this address.</p><p>Just checked ${known.length} things: ${known.length - bad} working${bad ? ", " + bad + " not" : ""}.</p>`);
  return send({ checked: L.length, bad: L.filter((c) => got.get(c.id)!.ok !== true).map((c) => [c.id, got.get(c.id)]), broke: broke.map((r) => r.id), fixed: fixed.map((r) => r.id), sent });
});
