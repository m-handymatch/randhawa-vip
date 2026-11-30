// localconnect.site: Google results for garage sales in the signed-in member's towns.
//
// Source: Google web search via SerpApi (engine=google) on a set of garage-sale listing sites.
// Shares the SerpApi monthly budget with local-events (take_serpapi_search, GARAGE_MONTHLY_LIMIT
// defaults to the same 240), and each set of towns is searched at most once every
// GARAGE_CACHE_HOURS (default 72), saved in garage_search_cache. Saved results are returned at once
// and refreshed in the background when they're older than that.
// Only titles, short snippets, sources and links are returned; each result links to its page.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

const CACHE_HOURS = Number(Deno.env.get("GARAGE_CACHE_HOURS") ?? "72");
const MONTHLY_LIMIT = Number(Deno.env.get("GARAGE_MONTHLY_LIMIT") ?? Deno.env.get("EVENTS_MONTHLY_LIMIT") ?? "240");
const RETRY_HOURS = 3;
const MAX_RESULTS = 40; // kept per search; up to SHOWN shown after keeping only the member's towns
const SHOWN = 16;
const ALLOWED_ORIGINS = new Set(["https://localconnect.site", "https://www.localconnect.site"]);

// Branch preview copies of the site (e.g. https://mandeep-preview-randhawa-vip.man-592.workers.dev).
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+-randhawa-vip\.man-592\.workers\.dev$/;

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || PREVIEW_ORIGIN.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://localconnect.site",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
}
function reply(status: number, body: unknown, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}

type Result = { title: string; link: string; snippet: string | null; source: string | null; date: string | null };

function tidy(s: unknown, max: number): string | null {
  if (typeof s !== "string") return null;
  const t = s.replace(/\s+/g, " ").trim();
  return t ? (t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t) : null;
}
function safeUrl(u: unknown): string | null {
  if (typeof u !== "string") return null;
  try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null; } catch { return null; }
}
function host(u: string): string {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; }
}

// deno-lint-ignore no-explicit-any
export function parseResults(json: any): Result[] {
  const seen = new Set<string>();
  const out: Result[] = [];
  for (const r of (json?.organic_results ?? [])) {
    const link = safeUrl(r?.link);
    const title = tidy(r?.title, 120);
    if (!link || !title || seen.has(link)) continue;
    seen.add(link);
    out.push({ title, link, snippet: tidy(r?.snippet, 220), source: tidy(r?.source, 60) ?? host(link), date: tidy(r?.date, 30) });
    if (out.length >= MAX_RESULTS) break;
  }
  return out;
}

// Sites searched by name, so results aren't all from one listing site.
const SITES = ["craigslist.org", "facebook.com", "nextdoor.com", "gsalr.com", "garagesalefinder.com", "estatesales.net",
  "estatesales.org", "patch.com"];
// Never shown, even from saved results.
const BLOCKED_SITES = ["yardsalesearch.com"];
const PER_SITE = 4;

// Keep results whose title or web address names one of the member's towns (snippets are ignored:
// listing sites often quote sales from other towns there), at most PER_SITE per site, one per page.
function norm(s: string): string { return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
export function inTowns(results: Result[], towns: string[]): Result[] {
  const names = towns.map((t) => norm(t.split(",")[0])).filter((n) => n.length > 2);
  const perSite: Record<string, number> = {};
  const seenPage = new Set<string>();
  return results.filter((r) => {
    let site = "", path = "";
    try {
      const u = new URL(r.link);
      site = u.hostname.replace(/^(www|m|[a-z]{2,10})\.(?=[^.]+\.[^.]+$)/, "");
      path = u.hostname + " " + decodeURIComponent(u.pathname);
    } catch { return false; }
    if (BLOCKED_SITES.includes(site)) return false;
    const text = " " + norm(r.title + " " + path) + " ";
    if (!names.some((n) => text.includes(" " + n + " "))) return false;
    const page = site + "|" + (() => { try { return new URL(r.link).pathname; } catch { return r.link; } })();
    if (seenPage.has(page)) return false; // same page with different ?date= etc.
    if ((perSite[site] ?? 0) >= PER_SITE) return false;
    seenPage.add(page); perSite[site] = (perSite[site] ?? 0) + 1;
    return true;
  });
}

async function takeBudget(db: SupabaseClient): Promise<boolean> {
  const { data, error } = await db.rpc("take_serpapi_search", { p_limit: MONTHLY_LIMIT });
  return !error && data === true;
}

async function refresh(db: SupabaseClient, key: string, towns: string[], apiKey: string, stale: Result[]): Promise<Result[]> {
  const holdUntil = () => new Date(Date.now() - Math.max(0, CACHE_HOURS - RETRY_HOURS) * 3600e3).toISOString();
  // Claim this refresh so other visitors don't start the same search for RETRY_HOURS.
  await db.from("garage_search_cache").upsert({ area_key: key, towns, results: stale, fetched_at: holdUntil() });
  if (!(await takeBudget(db))) return stale;
  const q = "(garage sale OR yard sale OR moving sale) (" + towns.map((t) => `"${t.split(",")[0]}"`).join(" OR ") +
    ") (" + SITES.map((d) => "site:" + d).join(" OR ") + ")";
  const url = "https://serpapi.com/search.json?" + new URLSearchParams({
    engine: "google", q, hl: "en", gl: "us", num: "40", api_key: apiKey,
  });
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) return stale;
    const json = await res.json();
    if (json?.error && !Array.isArray(json?.organic_results) && !/hasn't returned any results/i.test(String(json.error))) {
      console.log(`garage-search: ${String(json.error).slice(0, 200)}`);
      return stale;
    }
    const results = parseResults(json);
    const now = new Date().toISOString();
    await db.from("garage_search_cache").upsert({ area_key: key, towns, results, fetched_at: now, updated_at: now });
    return results;
  } catch (err) {
    console.log(`garage-search: ${String(err).slice(0, 200)}`);
    return stale;
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return reply(405, { error: "Use GET" }, origin);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Please sign in" }, origin);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth?.user) return reply(401, { error: "Please sign in" }, origin);

  const { data: profile } = await db.from("profiles").select("zip, nearby_places").eq("id", auth.user.id).maybeSingle();
  if (!profile?.zip) return reply(404, { error: "Add a ZIP code first" }, origin);
  const { data: place } = await db.from("zip_zcta").select("city, state").eq("zip", profile.zip).maybeSingle();
  if (!place) return reply(404, { error: `We don't have location details for ZIP ${profile.zip}` }, origin);

  const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const towns: string[] = [`${title(place.city)}, ${place.state}`];
  for (const raw of (profile.nearby_places ?? []) as string[]) {
    const m = raw.trim().match(/^(.*\S),\s*([A-Z]{2})$/);
    const t = m ? `${m[1]}, ${m[2]}` : `${raw.trim()}, ${place.state}`;
    if (t.length > 3 && !towns.some((x) => x.toLowerCase() === t.toLowerCase())) towns.push(t);
    if (towns.length >= 6) break;
  }
  const key = towns.map((t) => t.toLowerCase()).sort().join(";");

  const { data: cached } = await db.from("garage_search_cache").select("results, fetched_at, updated_at").eq("area_key", key).maybeSingle();
  const stale = (cached?.results as Result[] | undefined) ?? [];
  const fresh = cached && Date.now() - new Date(cached.fetched_at).getTime() < CACHE_HOURS * 3600e3;
  const apiKey = Deno.env.get("SERPAPI_KEY");
  let results = stale, at = cached?.updated_at ?? null, refreshing = false;
  if (!fresh && apiKey) {
    if (cached?.updated_at) {
      // Answer with the saved results now; search again in the background.
      const job = refresh(db, key, towns, apiKey, stale).catch(() => stale);
      // deno-lint-ignore no-explicit-any
      const rt = (globalThis as any).EdgeRuntime;
      if (rt?.waitUntil) rt.waitUntil(job); else await job;
      refreshing = true;
    } else {
      results = await refresh(db, key, towns, apiKey, stale);
      at = new Date().toISOString();
    }
  }
  return reply(200, { towns, results: inTowns(results, towns).slice(0, SHOWN), updated_at: at, refreshing, configured: !!apiKey }, origin);
});
