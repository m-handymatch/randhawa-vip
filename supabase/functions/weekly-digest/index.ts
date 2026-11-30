// localconnect.site: the weekly email summary ("This week in Novato").
//
// - Scheduled run (pg_cron, Saturday mornings): POST with header x-digest-key -> emails every member
//   who turned it on and wasn't sent one in the last 5 days.
// - Member preview: POST with the member's login token and {"preview": true} -> returns the email's HTML
//   (works before email sending is set up); {"send": true} emails it to them now.
// - Unsubscribe: GET or POST ?unsub=<token> (link in every email, plus one-click List-Unsubscribe).
//
// Content comes from what the site already saved: upcoming events in the member's towns, local
// headlines, garage and estate sales nearby, homes-for-sale numbers and the wellness digest.
// Sending needs the secret RESEND_API_KEY (resend.com) and a verified sending domain.
// Optional secrets: DIGEST_FROM (default "LocalConnect <hello@localconnect.site>"), DIGEST_POSTAL
// (a mailing address for the footer).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

const SITE = "https://localconnect.site";
const FN_URL = "https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/weekly-digest";
const ALLOWED_ORIGINS = new Set(["https://localconnect.site", "https://www.localconnect.site"]);
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+-randhawa-vip\.man-592\.workers\.dev$/;
const OBITUARY = /obituar|\bobits?\b|in memoriam|passed away|death notice|funeral (home|service)|celebration of life|died peacefully|\blegacy\.com\b/i;

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || PREVIEW_ORIGIN.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : SITE,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
}
function json(status: number, body: unknown, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}
function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
function safeUrl(u: unknown): string | null {
  try { const x = new URL(String(u ?? "")); return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null; } catch { return null; }
}
function titleCase(s: string) { return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); }
function money(n: number | null | undefined) { return n == null ? "" : n >= 1e6 ? "$" + (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : "$" + Math.round(n / 1e3) + "K"; }
function day(d: string, wk = true) {
  const t = Date.parse(d.length === 10 ? d + "T12:00:00" : d);
  return isNaN(t) ? "" : new Date(t).toLocaleDateString("en-US", { weekday: wk ? "short" : undefined, month: "short", day: "numeric", timeZone: "America/Los_Angeles" });
}
function todayPT(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Target = { user_id: string; email: string; name: string | null; zip: string | null; nearby: string[] | null; token: string };
type Built = { subject: string; html: string; text: string; empty: boolean };

async function build(db: SupabaseClient, t: Target): Promise<Built> {
  const { data: place } = t.zip ? await db.from("zip_zcta").select("city, state").eq("zip", t.zip).maybeSingle() : { data: null };
  const home = place ? { city: titleCase(place.city), state: place.state } : null;
  const towns: { city: string; state: string }[] = home ? [home] : [];
  for (const raw of t.nearby ?? []) {
    const m = raw.trim().match(/^(.*\S),\s*([A-Z]{2})$/);
    const c = { city: m ? m[1] : raw.trim(), state: m ? m[2] : home?.state ?? "CA" };
    if (!towns.some((x) => x.city.toLowerCase() === c.city.toLowerCase() && x.state === c.state)) towns.push(c);
    if (towns.length >= 6) break;
  }
  const where = home ? home.city : "your area";
  const from = todayPT(0), to = todayPT(8);

  // Events in the next week across the member's towns
  const keys = towns.map((x) => `${x.city.toLowerCase()}|${x.state}`);
  const { data: evRows } = keys.length ? await db.from("local_events_cache").select("city, events").in("area_key", keys) : { data: [] };
  const seen = new Set<string>();
  // deno-lint-ignore no-explicit-any
  const events = (evRows ?? []).flatMap((r: any) => (r.events ?? []).map((e: any) => ({ ...e, town: titleCase(r.city) })))
    // deno-lint-ignore no-explicit-any
    .filter((e: any) => e.title && e.start && e.start >= from && e.start <= to && !seen.has(e.title.toLowerCase()) && seen.add(e.title.toLowerCase()))
    // deno-lint-ignore no-explicit-any
    .sort((a: any, b: any) => a.start.localeCompare(b.start)).slice(0, 8);

  // Headlines from the home town (last 7 days)
  let news: { title: string; link: string; source: string | null }[] = [];
  if (home) {
    const k = `${home.city.toLowerCase()}|${home.state}`;
    const { data: nRows } = await db.from("local_news_cache").select("articles").in("area_key", [k, k + "|google"]);
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString(), ns = new Set<string>();
    // deno-lint-ignore no-explicit-any
    news = (nRows ?? []).flatMap((r: any) => r.articles ?? [])
      // deno-lint-ignore no-explicit-any
      .filter((a: any) => a.title && (a.published ?? "") >= weekAgo && !OBITUARY.test(a.title + " " + (a.source ?? "")) && !ns.has(a.title.toLowerCase()) && ns.add(a.title.toLowerCase()))
      // deno-lint-ignore no-explicit-any
      .sort((a: any, b: any) => (b.published ?? "").localeCompare(a.published ?? "")).slice(0, 5);
  }

  // Garage & estate sales near the member's ZIP in the next week
  let sales: { title: string; city: string; starts_on: string; ends_on: string; kind: string; id: string }[] = [];
  if (t.zip) {
    const { data } = await db.rpc("sales_near", { p_zip: t.zip, p_miles: 15 });
    // deno-lint-ignore no-explicit-any
    sales = ((data ?? []) as any[]).filter((s) => s.starts_on <= to).slice(0, 6);
  }

  // Homes for sale in the home town (counts and prices only)
  // deno-lint-ignore no-explicit-any
  let homes: any = null;
  if (home) { const { data } = await db.rpc("town_page", { p_city: home.city, p_state: home.state }); homes = data?.homes ?? null; }

  // Wellness digest (latest)
  const { data: wd } = await db.from("wellness_digest").select("day, digest").eq("status", "ready").order("day", { ascending: false }).limit(1).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const wellness = ((wd?.digest as any)?.sections ?? []).filter((s: any) => s.text).slice(0, 5);

  const first = (t.name ?? "").trim().split(/\s+/)[0] || "neighbor";
  const unsub = `${FN_URL}?unsub=${t.token}`;
  const btn = (href: string, label: string) => `<a href="${esc(href)}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#2F8F4E;color:#ffffff;font-weight:700;text-decoration:none">${esc(label)}</a>`;
  const h2 = (s: string) => `<h2 style="margin:26px 0 10px;font-family:Georgia,serif;font-size:21px;color:#14213D">${s}</h2>`;
  const li = (inner: string) => `<li style="margin:0 0 10px;padding:0;list-style:none">${inner}</li>`;
  const muted = (s: string) => `<span style="display:block;color:#64748B;font-size:13px">${s}</span>`;
  const parts: string[] = [], text: string[] = [];

  if (events.length) {
    parts.push(h2("Coming up this week") + `<ul style="margin:0;padding:0">${events.map((e: Record<string, string>) => {
      const u = safeUrl(e.link);
      return li(`<b style="color:#1F6F43">${esc(e.when || day(e.start))}</b><br>${u ? `<a href="${esc(u)}" style="color:#14213D;font-weight:700">${esc(e.title)}</a>` : `<b>${esc(e.title)}</b>`}${muted(esc([e.venue, e.town].filter(Boolean).join(" · ")))}`);
    }).join("")}</ul>`);
    text.push("COMING UP THIS WEEK", ...events.map((e: Record<string, string>) => `- ${e.when || day(e.start)}: ${e.title} (${e.town})`), "");
  }
  if (sales.length) {
    parts.push(h2("Garage &amp; estate sales nearby") + `<ul style="margin:0;padding:0">${sales.map((s) =>
      li(`<b>${esc(s.title)}</b>${muted(esc(`${s.kind === "estate" ? "Estate sale" : "Garage sale"} · ${s.city} · ${day(s.starts_on)}${s.ends_on !== s.starts_on ? " – " + day(s.ends_on) : ""}`))}`)).join("")}</ul>` +
      btn(SITE + "/", "See sales and addresses"));
    text.push("GARAGE & ESTATE SALES", ...sales.map((s) => `- ${s.title} (${s.city}, ${day(s.starts_on)})`), "");
  }
  if (homes) {
    parts.push(h2(`Homes for sale in ${esc(where)}`) +
      `<p style="margin:0 0 10px;font-size:15px;color:#334155"><b>${homes.n}</b> homes for sale${homes.median ? `, median asking price <b>${money(homes.median)}</b>` : ""}${homes.days != null ? `, typically on the market about <b>${Math.round(homes.days)} days</b>` : ""}.</p>` +
      btn(SITE + "/", "Browse homes for sale"));
    text.push(`HOMES FOR SALE IN ${where.toUpperCase()}: ${homes.n} homes${homes.median ? ", median " + money(homes.median) : ""}`, "");
  }
  if (news.length) {
    parts.push(h2(`${esc(where)} in the news`) + `<ul style="margin:0;padding:0">${news.map((a) => {
      const u = safeUrl(a.link);
      return li(`${u ? `<a href="${esc(u)}" style="color:#14213D;font-weight:700">${esc(a.title)}</a>` : esc(a.title)}${a.source ? muted(esc(a.source)) : ""}`);
    }).join("")}</ul>`);
    text.push("IN THE NEWS", ...news.map((a) => `- ${a.title}${a.source ? " (" + a.source + ")" : ""}`), "");
  }
  if (wellness.length) {
    parts.push(h2("Health news in brief") + `<ul style="margin:0;padding:0">${wellness.map((s: Record<string, string>) =>
      li(`<b>${esc(s.heading)}</b>${muted(esc(String(s.text).split(/(?<=\.)\s/)[0]))}`)).join("")}</ul>` +
      `<p style="margin:6px 0 0;color:#64748B;font-size:12px">Summarized by AI from health headlines. Not medical advice.</p>`);
    text.push("HEALTH NEWS IN BRIEF", ...wellness.map((s: Record<string, string>) => `- ${s.heading}: ${String(s.text).split(/(?<=\.)\s/)[0]}`), "");
  }

  const empty = !events.length && !sales.length && !homes && !news.length;
  const postal = Deno.env.get("DIGEST_POSTAL");
  const html = `<!doctype html><html><body style="margin:0;background:#EEF3EF;font-family:Arial,Helvetica,sans-serif;color:#14213D">
<div style="max-width:600px;margin:0 auto;padding:20px 14px">
<div style="background:#14284B;color:#ffffff;border-radius:16px 16px 0 0;padding:20px 22px">
<div style="font-weight:800;font-size:16px">localconnect<span style="color:#8FD16F">.site</span></div>
<h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:28px">This week in ${esc(where)}</h1>
<p style="margin:6px 0 0;color:#C9D6E8">Hi ${esc(first)}, here's what's happening around you.</p></div>
<div style="background:#ffffff;border-radius:0 0 16px 16px;padding:6px 22px 24px">
${parts.join("\n") || `<p style="margin:20px 0">It's a quiet week. Your neighborhood page has the latest weather, news and events any time.</p>`}
<p style="margin:26px 0 0">${btn(SITE + "/", "Open localconnect.site")}</p>
</div>
<p style="color:#64748B;font-size:12px;line-height:1.5;margin:16px 6px">You're getting this because you turned on the weekly email on localconnect.site.
<a href="${esc(unsub)}" style="color:#64748B">Unsubscribe</a> any time.${postal ? "<br>" + esc(postal) : ""}</p>
</div></body></html>`;
  const plain = [`This week in ${where}`, `Hi ${first}, here's what's happening around you.`, "", ...text, `Open localconnect.site: ${SITE}/`, "",
    `Unsubscribe: ${unsub}`, postal ?? ""].join("\n");
  return { subject: `This week in ${where}` + (events.length ? `: ${events.length} events` : "") + (sales.length ? `, ${sales.length} sales` : ""), html, text: plain, empty };
}

async function send(t: Target, b: Built): Promise<string | null> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return "not_configured";
  const unsub = `${FN_URL}?unsub=${t.token}`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("DIGEST_FROM") ?? "LocalConnect <hello@localconnect.site>",
      to: [t.email], subject: b.subject, html: b.html, text: b.text,
      headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
    signal: AbortSignal.timeout(20000),
  }).catch((e) => ({ ok: false, status: 0, text: () => Promise.resolve(String(e)) } as unknown as Response));
  if (res.ok) return null;
  return `resend ${res.status}: ${(await res.text()).slice(0, 200)}`;
}

function page(title: string, msg: string) {
  return new Response(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="font-family:Arial,sans-serif;background:#EEF3EF;color:#14213D;display:grid;place-items:center;min-height:100vh;margin:0">
<div style="background:#fff;padding:28px;border-radius:16px;max-width:420px;text-align:center"><h1 style="font-family:Georgia,serif">${esc(title)}</h1>
<p>${esc(msg)}</p><p><a href="${SITE}/" style="color:#1F6F43;font-weight:700">Go to localconnect.site</a></p></div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const url = new URL(req.url);

  const unsubToken = url.searchParams.get("unsub");
  if (unsubToken) {
    if (!/^[0-9a-f-]{36}$/i.test(unsubToken)) return page("Link not recognized", "This unsubscribe link isn't valid.");
    const { data } = await db.rpc("digest_unsubscribe", { p_token: unsubToken });
    return data ? page("You're unsubscribed", "You won't get the weekly email anymore. You can turn it back on from localconnect.site.")
      : page("Link not recognized", "This unsubscribe link isn't valid anymore.");
  }
  if (req.method !== "POST") return json(405, { error: "Use POST" }, origin);
  // deno-lint-ignore no-explicit-any
  const body: any = await req.json().catch(() => ({}));

  // Scheduled weekly run
  const key = req.headers.get("x-digest-key");
  if (key) {
    const { data: ok } = await db.rpc("digest_key_ok", { p_key: key });
    if (!ok) return json(403, { error: "Not allowed" }, origin);
    if (!Deno.env.get("RESEND_API_KEY")) { console.log("weekly-digest: RESEND_API_KEY not set, nothing sent"); return json(200, { configured: false }, origin); }
    const { data: targets } = await db.rpc("digest_targets", {});
    let sent = 0, failed = 0;
    for (const t of (targets ?? []) as Target[]) {
      try {
        const b = await build(db, t);
        const err = await send(t, b);
        await db.rpc("digest_mark", { p_user: t.user_id, p_error: err });
        if (err) { failed++; console.log(`weekly-digest: ${t.user_id}: ${err}`); } else sent++;
      } catch (e) { failed++; console.log(`weekly-digest: ${t.user_id}: ${String(e).slice(0, 200)}`); }
      await new Promise((r) => setTimeout(r, 600)); // stay under the provider's rate limit
    }
    console.log(`weekly-digest: sent ${sent}, failed ${failed}`);
    return json(200, { configured: true, sent, failed }, origin);
  }

  // A signed-in member: preview or send to themselves
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user) return json(401, { error: "Please sign in" }, origin);
  const { data: rows } = await db.rpc("digest_target_self", { p_user: auth.user.id });
  const t = (rows ?? [])[0] as Target | undefined;
  if (!t) return json(404, { error: "Profile not found" }, origin);
  const b = await build(db, t);
  if (body.send) {
    const err = await send(t, b);
    if (err === "not_configured") return json(200, { configured: false, html: b.html, subject: b.subject }, origin);
    if (err) return json(502, { error: "Couldn't send right now" }, origin);
    return json(200, { configured: true, sent: true }, origin);
  }
  return json(200, { configured: !!Deno.env.get("RESEND_API_KEY"), html: b.html, subject: b.subject, empty: b.empty }, origin);
});
