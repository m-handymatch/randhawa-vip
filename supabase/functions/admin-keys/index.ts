// Key manager on the admin page (mandeepsr.us): every API key the sites use, whether it is set, where to get it, and a test.
// Only site admins can call it (their sign-in token is checked against public.admins, like admin-members).
//
// Keys saved here are encrypted in Supabase Vault as "key:NAME". They can be replaced, tested or removed, but this function
// never sends a key back to anyone, writes one to a log, or puts one in an error message.
// home: 'here' = the feature reads keys saved here (and the older Supabase secret of the same name)
//       'supabase' = the feature still reads only the Supabase secret; 'cloudflare' = kept in the Worker's settings
//
//   POST { action: "list" } | { action: "save", name, value } | { action: "test", name } | { action: "remove", name } | { action: "stage", name, stage, note }
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
type Test = { url: string; q?: string; h?: string; want?: "features" | "json" };
type Key = { name: string; label: string; group: string; use: string; get: string; home: "here" | "supabase" | "cloudflare"; test?: Test; soon?: boolean; tip?: string };
const ROAD = "Road closures by state", LOCAL = "Bay Area and parks", SITE = "Features waiting for a key", LIVE = "Already in use";
const KEYS: Key[] = [
  { name: "BAY511_KEY", label: "511 SF Bay", group: LOCAL, use: "Closures on local roads across the Bay Area", get: "https://511.org/open-data/token", home: "here", test: { url: "https://api.511.org/traffic/wzdx", q: "api_key", want: "features" } },
  { name: "NPS_KEY", label: "National Park Service", group: LOCAL, use: "Road work in national parks, and park webcams", get: "https://www.nps.gov/subjects/developer/get-started.htm", home: "here", test: { url: "https://developer.nps.gov/api/v1/parks?limit=1", h: "X-Api-Key" } },
  { name: "TICKETMASTER_KEY", label: "Ticketmaster", group: SITE, use: "Local events, and Live shows when you turn it back on", get: "https://developer-acct.ticketmaster.com/user/register", home: "here", test: { url: "https://app.ticketmaster.com/discovery/v2/events.json?size=1", q: "apikey" } },
  { name: "FINNHUB_KEY", label: "Finnhub", group: SITE, use: "Stock and gold prices in Your money", get: "https://finnhub.io/register", home: "here", test: { url: "https://finnhub.io/api/v1/quote?symbol=SPY", h: "X-Finnhub-Token" } },
  { name: "WINDY_KEY", label: "Windy webcams", group: SITE, use: "Webcams near the visitor", get: "https://api.windy.com/keys", home: "here", tip: "Choose the Webcams API.", test: { url: "https://api.windy.com/webcams/api/v3/webcams?limit=1", h: "x-windy-api-key" } },
  { name: "TMDB_KEY", label: "The Movie Database (TMDB)", group: LIVE, use: "Movie posters and details", get: "https://www.themoviedb.org/settings/api", home: "here", test: { url: "https://api.themoviedb.org/3/configuration", q: "api_key" } },
  { name: "DRIVETEXAS_KEY", label: "Texas", group: ROAD, use: "Statewide road work", get: "https://api.drivetexas.org/", home: "here", test: { url: "https://api.drivetexas.org/api/conditions.wzdx.geojson", q: "key", want: "features" } },
  { name: "OHGO_KEY", label: "Ohio", group: ROAD, use: "Statewide road work", get: "https://publicapi.ohgo.com/accounts/registration", home: "here", test: { url: "https://publicapi.ohgo.com/api/work-zones/wzdx/4.2", q: "api-key", want: "features" } },
  { name: "IDOT_KEY", label: "Illinois", group: ROAD, use: "Statewide road work", get: "https://wzad-idot.illinois.gov/cwz/api-key/", home: "here", test: { url: "https://wzad-idot.illinois.gov/cwz/01.00", q: "api_key", want: "features" } },
  { name: "ILTOLLWAY_KEY", label: "Illinois Tollway", group: ROAD, use: "Chicago-area toll roads", get: "https://tims2go.tollway.state.il.us/", home: "here", test: { url: "https://tims2go.tollway.state.il.us/wzdx/v4.2", q: "api_key", want: "features" } },
  { name: "DRIVENC_KEY", label: "North Carolina", group: ROAD, use: "Statewide road work", get: "https://www.drivenc.gov/developers/doc", home: "here", test: { url: "https://drivenc.gov/api/wzdx", q: "key", want: "features" } },
  { name: "VDOT_KEY", label: "Virginia", group: ROAD, use: "Statewide road work", get: "https://smarterroads.vdot.virginia.gov/register", home: "here", test: { url: "https://data.511-atis-ttrip-prod.iteriscloud.com/smarterRoads/workzone/workZoneJSON/current/workZone.json", q: "token", want: "features" } },
  { name: "COTRIP_KEY", label: "Colorado", group: ROAD, use: "Statewide road work", get: "https://manage-api.cotrip.org/subscriber/subscription", home: "here", test: { url: "https://data.cotrip.org/api/v1/wzdx", q: "apiKey", want: "features" } },
  { name: "ODOT_OR_KEY", label: "Oregon", group: ROAD, use: "Statewide road work", get: "https://apiportal.odot.state.or.us/", home: "here", test: { url: "https://api.odot.state.or.us/WZDx/v4.0/Workzones", h: "Ocp-Apim-Subscription-Key", want: "features" } },
  { name: "PATURNPIKE_KEY", label: "Pennsylvania Turnpike", group: ROAD, use: "Turnpike road work", get: "https://datahub.transportation.gov/api/views/69qe-yiui/files/de6330ba-7e11-4335-9a3f-caf24015dc1a?download=true&filename=WZDx_API_Key_Instructions.docx", home: "here", tip: "The link opens instructions in a Word file.", test: { url: "https://atms.paturnpike.com/api/WZDxWorkZoneFeed", q: "api_key", want: "features" } },
  { name: "NYSDOT_KEY", label: "New York", group: ROAD, use: "Statewide road work", get: "https://docs.google.com/forms/d/e/1FAIpQLScnYcXUYMvsfsVw5pBs2l_oZCqczxaepFVlgEJAP4aP3aASjw/viewform", home: "here", soon: true },
  { name: "MASSDOT_KEY", label: "Massachusetts", group: ROAD, use: "Statewide road work", get: "https://api-app.massdot-swzm.com/", home: "here", soon: true },
  { name: "MDOT_MI_KEY", label: "Michigan", group: ROAD, use: "Statewide road work", get: "https://www.michigan.gov/mdot/travel/safety/efforts/its/its-data", home: "here", soon: true },
  { name: "WYDOT_KEY", label: "Wyoming", group: ROAD, use: "Statewide road work", get: "https://sdx.trihydro.com/", home: "here", soon: true },
  { name: "SERPAPI_KEY", label: "SerpApi", group: LIVE, use: "Showtimes, theaters, local events, garage sales", get: "https://serpapi.com/manage-api-key", home: "supabase" },
  { name: "LEGISCAN_KEY", label: "LegiScan", group: LIVE, use: "State bills and new laws", get: "https://legiscan.com/legiscan", home: "supabase" },
  { name: "CONGRESS_KEY", label: "Congress.gov", group: LIVE, use: "Federal bills and laws", get: "https://api.congress.gov/sign-up/", home: "supabase" },
  { name: "YOUTUBE_KEY", label: "YouTube", group: LIVE, use: "Health and weather videos", get: "https://console.cloud.google.com/apis/credentials", home: "supabase" },
  { name: "GOOGLE_MAPS_KEY", label: "Google Places", group: LIVE, use: "Top spots and doctor details", get: "https://console.cloud.google.com/apis/credentials", home: "supabase" },
  { name: "RENTCAST_API_KEY", label: "RentCast", group: LIVE, use: "Homes for sale and property records", get: "https://app.rentcast.io/app/api", home: "supabase" },
  { name: "ANTHROPIC_API_KEY", label: "Claude (Anthropic)", group: LIVE, use: "AI wellness summaries", get: "https://console.anthropic.com/settings/keys", home: "supabase" },
  { name: "RESEND_API_KEY", label: "Resend", group: LIVE, use: "Emails the sites send", get: "https://resend.com/api-keys", home: "supabase" },
  { name: "CURRENTS_API_KEY", label: "Currents", group: LIVE, use: "Local news", get: "https://currentsapi.services/en/profile", home: "supabase" },
  { name: "MEALDB_KEY", label: "TheMealDB", group: LIVE, use: "Recipes", get: "https://www.themealdb.com/api.php", home: "supabase" },
  { name: "CENSUS_KEY", label: "Census Bureau", group: LIVE, use: "Local tax and income figures", get: "https://api.census.gov/data/key_signup.html", home: "supabase" },
  { name: "PAYPAL_CLIENT_ID", label: "PayPal client ID", group: LIVE, use: "Invoices on this page", get: "https://developer.paypal.com/dashboard/applications", home: "supabase" },
  { name: "PAYPAL_CLIENT_SECRET", label: "PayPal secret", group: LIVE, use: "Invoices on this page", get: "https://developer.paypal.com/dashboard/applications", home: "supabase" },
  { name: "TomTom", label: "TomTom traffic", group: LIVE, use: "Live closures and road speeds on the map", get: "https://developer.tomtom.com/user/me/apps", home: "cloudflare" },
];

const ALLOWED = new Set(["https://mandeepsr.us", "https://www.mandeepsr.us"]);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin)) ? origin : "https://mandeepsr.us",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Vary": "Origin",
});
const reply = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function value(name: string): Promise<string> {
  const [v] = await sql`select decrypted_secret s from vault.decrypted_secrets where name = ${"key:" + name}`;
  return String(v?.s || Deno.env.get(name) || "").trim();
}
// asks the service a small question with the key; the answer never contains the key
async function run(k: Key): Promise<{ ok: boolean; msg: string }> {
  const v = await value(k.name);
  if (!v) return { ok: false, msg: "No key saved yet" };
  if (!k.test) return { ok: true, msg: "Saved. It can’t be tested until Claude connects this source" };
  const u = new URL(k.test.url), h: Record<string, string> = { Accept: "application/json", "User-Agent": "mylocalcircle.us/1.0 (community site)" };
  if (k.name === "TMDB_KEY" && v.length > 60) h.Authorization = "Bearer " + v;     // TMDB's long read access token
  else if (k.test.q) u.searchParams.set(k.test.q, v);
  else if (k.test.h) h[k.test.h] = v;
  let r: Response;
  try { r = await fetch(u, { headers: h, signal: AbortSignal.timeout(25000) }); }
  catch (e) { return { ok: false, msg: (e as Error).name === "TimeoutError" ? "The service took too long to answer. Try again later" : "Couldn’t reach the service. Try again later" }; }
  if (r.status === 401 || r.status === 403) { await r.body?.cancel(); return { ok: false, msg: "The service refused this key (" + r.status + "). Check it, or wait if you just signed up" }; }
  if (r.status === 429) { await r.body?.cancel(); return { ok: false, msg: "Too many requests right now (429). Try again later" }; }
  if (!r.ok) { await r.body?.cancel(); return { ok: false, msg: "The service answered with an error (" + r.status + ")" }; }
  let j: any = null; try { j = JSON.parse((await r.text()).replace(/^\uFEFF/, "")); } catch { /* not JSON */ }     // deno-lint-ignore-line no-explicit-any
  if (!j) return { ok: false, msg: "The service answered, but not with data. The key may be wrong" };
  if (k.test.want === "features") return Array.isArray(j.features) ? { ok: true, msg: "Works: " + j.features.length.toLocaleString("en-US") + " road items" } : { ok: false, msg: "The service answered, but not with road data" };
  return j.error || j.fault ? { ok: false, msg: "The service reported a problem with this key" } : { ok: true, msg: "Works" };
}
async function tested(k: Key) {
  const t = await run(k);
  await sql`insert into private.key_notes (name, tested_at, test_ok, test_msg) values (${k.name}, now(), ${t.ok}, ${t.msg})
    on conflict (name) do update set tested_at = now(), test_ok = excluded.test_ok, test_msg = excluded.test_msg, updated_at = now()`;
  return t;
}
async function list() {
  const [saved, notes] = await Promise.all([sql`select name, updated_at from vault.secrets where name like 'key:%'`, sql`select * from private.key_notes`]);
  const S = new Map(saved.map((x) => [String(x.name).slice(4), x.updated_at])), N = new Map(notes.map((x) => [String(x.name), x]));
  return KEYS.map(({ test, ...k }) => {
    const n = N.get(k.name);
    return { ...k, can_test: !!test, where: S.has(k.name) ? "here" : Deno.env.get(k.name) ? "supabase" : k.home === "cloudflare" ? "cloudflare" : "",
      saved_at: S.get(k.name) || null, stage: n?.stage || "", note: n?.note || "", tested_at: n?.tested_at || null, test_ok: n?.test_ok ?? null, test_msg: n?.test_msg || "" };
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return reply(405, { error: "Use POST" }, origin);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await db.auth.getUser(jwt);
  if (!who?.user) return reply(401, { error: "Please sign in" }, origin);
  const { data: adminRow } = await db.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!adminRow) return reply(403, { error: "Admins only" }, origin);

  try {
    const input = await req.json().catch(() => ({})), action = String(input.action ?? "");
    if (action === "list") return reply(200, { keys: await list() }, origin);
    const k = KEYS.find((x) => x.name === String(input.name ?? ""));
    if (!k) return reply(400, { error: "Unknown key" }, origin);

    if (action === "stage") {
      const stage = input.stage === "requested" ? "requested" : "", note = String(input.note ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
      await sql`insert into private.key_notes (name, stage, note) values (${k.name}, ${stage}, ${note}) on conflict (name) do update set stage = excluded.stage, note = excluded.note, updated_at = now()`;
      return reply(200, { ok: true }, origin);
    }
    if (k.home !== "here") return reply(400, { error: "This key is kept in " + (k.home === "supabase" ? "Supabase" : "Cloudflare") + ", so change it there" }, origin);
    if (action === "test") return reply(200, { ok: true, test: await tested(k) }, origin);
    if (action === "save") {
      const v = String(input.value ?? "").trim();
      if (v.length < 6 || v.length > 2000 || /\s/.test(v)) return reply(400, { error: "That doesn’t look like a key. Paste only the key, with no spaces" }, origin);
      const [old] = await sql`select id from vault.secrets where name = ${"key:" + k.name}`;
      if (old) await sql`select vault.update_secret(${old.id}::uuid, ${v}::text)`.then(() => {});
      else await sql`select vault.create_secret(${v}::text, ${"key:" + k.name}::text, ${"Key manager: " + k.label}::text)`.then(() => {});
      await sql`insert into private.key_notes (name, saved_at) values (${k.name}, now()) on conflict (name) do update set saved_at = now(), stage = '', updated_at = now()`;
      return reply(200, { ok: true, test: await tested(k) }, origin);
    }
    if (action === "remove") {
      await sql`delete from vault.secrets where name = ${"key:" + k.name}`;
      await sql`update private.key_notes set saved_at = null, tested_at = null, test_ok = null, test_msg = null, updated_at = now() where name = ${k.name}`;
      return reply(200, { ok: true }, origin);
    }
    return reply(400, { error: "Unknown action" }, origin);
  } catch {
    return reply(500, { error: "Something went wrong. Nothing about the key was logged. Try again" }, origin);   // never echo database errors: they could quote the key
  }
});
