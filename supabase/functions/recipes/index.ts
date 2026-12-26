// mylocalcircle.us "Recipe of the day": one written recipe a day from each open source, same for every visitor.
// - Wikibooks Cookbook (CC BY-SA 4.0): read through the official MediaWiki API; ingredients and steps from the recipe page.
// - USDA "A Harvest of Recipes with USDA Foods" (public domain, U.S. government): 41 recipes loaded once from the cookbook (usda.json).
// - TheMealDB: only when MEALDB_KEY (a supporter key) is set, as its terms ask for public sites.
// Cached for the day in private.recipe_day. Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import USDA from "./usda.json" with { type: "json" };

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const MEALDB_KEY = Deno.env.get("MEALDB_KEY") || "";
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const UA = { "User-Agent": "mylocalcircle.us recipe box (https://mylocalcircle.us/privacy)" };

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return { "Access-Control-Allow-Origin": ok ? origin! : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
const text = (h: string) => h.replace(/<sup[\s\S]*?<\/sup>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/\s+/g, " ").replace(/\s+([,.;:!?)])/g, "$1").replace(/\(\s+/g, "(").trim();
const safeUrl = (u: unknown) => (typeof u === "string" && /^https:\/\/[^\s<>"]{3,400}$/.test(u) ? u : null);

// the list items of the section whose heading matches re (up to the next heading of the same or higher level)
function section(html: string, re: RegExp): string[] {
  const hs = [...html.matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/g)];
  const i = hs.findIndex((h) => re.test(text(h[2])));
  if (i < 0) return [];
  const start = hs[i].index! + hs[i][0].length, lvl = hs[i][1];
  const next = hs.slice(i + 1).find((h) => h[1] <= lvl);
  const part = html.slice(start, next ? next.index : undefined);
  return [...part.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => text(m[1].replace(/<(ul|ol)[\s\S]*?<\/\1>/g, ""))).filter((s) => s.length > 1 && s.length < 400);
}

async function parsePage(title: string) {
  const pj = await fetch("https://en.wikibooks.org/w/api.php?action=parse&format=json&prop=text&disablelimitreport=1&redirects=1&page=" + encodeURIComponent(title), { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => null);
  const html: string = pj?.parse?.text?.["*"] || "";
  const ing = section(html, /^ingredients?/i), steps = section(html, /^(procedure|directions|method|preparation|instructions)/i);
  const page = String(pj?.parse?.title || title), url = "https://en.wikibooks.org/wiki/" + encodeURIComponent(page.replace(/ /g, "_"));
  if (ing.length < 2 || steps.length < 1) return { url, missing: true, title: page.replace(/^Cookbook:/, "") };
  return { page, source: "wikibooks", title: page.replace(/^Cookbook:/, ""), ingredients: ing.slice(0, 30), steps: steps.slice(0, 20), url,
    credit: "Wikibooks Cookbook contributors", license: "CC BY-SA 4.0", license_url: "https://creativecommons.org/licenses/by-sa/4.0/" };
}
// Dec 25: search by cuisine: Wikibooks "<cuisine> recipes" categories, plus the USDA cookbook under American
const CUISINES: Record<string, string> = { American: "United States", Indian: "Indian", Italian: "Italian", Mexican: "Mexican", "Tex-Mex": "Tex-Mex", Chinese: "Chinese",
  Japanese: "Japanese", Thai: "Thai", Korean: "Korean", Vietnamese: "Vietnamese", Filipino: "Filipino", Indonesian: "Indonesian", Malaysian: "Malaysian", Pakistani: "Pakistani",
  "Middle Eastern": "Middle Eastern", Turkish: "Turkish", Greek: "Greek", French: "French", Spanish: "Spanish", German: "German", English: "English", Irish: "Irish",
  Polish: "Polish", Russian: "Russian", African: "African", Ethiopian: "Ethiopian", Caribbean: "Caribbean", Brazilian: "Brazilian", Jewish: "Jewish" };
const memo: Record<string, { at: number; v: unknown }> = {};
async function cuisineList(c: string) {
  const k = "c:" + c; if (memo[k] && Date.now() - memo[k].at < 6 * 3600e3) return memo[k].v;
  const cat = CUISINES[c]; if (!cat) return null;
  const j = await fetch("https://en.wikibooks.org/w/api.php?action=query&format=json&list=categorymembers&cmnamespace=102&cmlimit=300&cmtitle=" + encodeURIComponent("Category:" + cat + " recipes"), { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => null);
  const items: { title: string; page?: string; usda?: number; source: string }[] = ((j?.query?.categorymembers || []) as { title: string }[])
    .filter((m) => m.title.startsWith("Cookbook:")).map((m) => ({ title: m.title.replace(/^Cookbook:/, ""), page: m.title, source: "wikibooks" }));
  if (c === "American") (USDA as { title: string }[]).forEach((u, i) => items.unshift({ title: u.title, usda: i, source: "usda" }));
  const v = { cuisine: c, items: items.sort((a, b) => a.title.localeCompare(b.title)) };
  memo[k] = { at: Date.now(), v }; return v;
}
async function wikibooks(day: Date, want = 1, skip: string[] = []) {
  const n = Math.floor(day.getTime() / 864e5), letters = "ABCDEFGHIJKLMNOPRSTW", got: Record<string, unknown>[] = [];
  for (let k = 0; k < 4 + want * 2 && got.length < want; k++) {
    const pre = letters[(n + k * 7) % letters.length];
    const lj = await fetch("https://en.wikibooks.org/w/api.php?action=query&format=json&list=categorymembers&cmtitle=Category:Recipes&cmnamespace=102&cmlimit=200&cmstartsortkeyprefix=" + pre, { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => null);
    const L = ((lj?.query?.categorymembers || []) as { title: string }[]).map((m) => m.title).filter((t) => t.startsWith("Cookbook:"));
    if (!L.length) continue;
    for (let t = 0; t < 6 && got.length < want; t++) {
      const title = L[(n * 37 + t * 11 + k) % L.length];
      if (skip.includes(title) || got.some((g) => g.page === title)) continue;
      const pj = await fetch("https://en.wikibooks.org/w/api.php?action=parse&format=json&prop=text&disablelimitreport=1&redirects=1&page=" + encodeURIComponent(title), { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => null);
      const html: string = pj?.parse?.text?.["*"] || "";
      const ing = section(html, /^ingredients?/i), steps = section(html, /^(procedure|directions|method|preparation|instructions)/i);
      if (ing.length >= 3 && steps.length >= 2) {
        const name = String(pj.parse.title || title).replace(/^Cookbook:/, "");
        got.push({ page: title, source: "wikibooks", title: name, ingredients: ing.slice(0, 25), steps: steps.slice(0, 15),
          url: "https://en.wikibooks.org/wiki/" + encodeURIComponent(String(pj.parse.title || title).replace(/ /g, "_")),
          credit: "Wikibooks Cookbook contributors", license: "CC BY-SA 4.0", license_url: "https://creativecommons.org/licenses/by-sa/4.0/" });
        break;
      }
    }
  }
  return want === 1 ? (got[0] || null) : got;
}

// Dec 26: the pool grows by a few random Cookbook recipes at a time (at most once an hour), so the panel has hundreds to draw from
let growing = false;
async function grow(n = 6) {
  if (growing) return; growing = true;
  try {
    const last = await sql`select max(added_at) as t, count(*)::int as c from private.recipe_pool`;
    if (last[0].c >= 3000 || (last[0].t && Date.now() - new Date(last[0].t).getTime() < 3600e3 && last[0].c >= 300)) return;   // fast until 300, then hourly
    const letters = "ABCDEFGHIJKLMNOPRSTUVWY";
    for (let k = 0, added = 0; k < n * 3 && added < n; k++) {
      const pre = letters[Math.floor(Math.random() * letters.length)] + (Math.random() < 0.5 ? "" : "aeiou"[Math.floor(Math.random() * 5)]);
      const lj = await fetch("https://en.wikibooks.org/w/api.php?action=query&format=json&list=categorymembers&cmtitle=Category:Recipes&cmnamespace=102&cmlimit=100&cmstartsortkeyprefix=" + pre, { headers: UA, signal: AbortSignal.timeout(10000) }).then((r) => r.json()).catch(() => null);
      const L = ((lj?.query?.categorymembers || []) as { title: string }[]).map((m) => m.title).filter((t) => t.startsWith("Cookbook:"));
      if (!L.length) continue;
      const title = L[Math.floor(Math.random() * L.length)];
      const have = await sql`select 1 from private.recipe_pool where page = ${title}`; if (have.length) continue;
      const r = await parsePage(title).catch(() => null) as Record<string, unknown> | null;
      if (r && Array.isArray(r.ingredients) && (r.ingredients as unknown[]).length >= 3 && Array.isArray(r.steps) && (r.steps as unknown[]).length >= 2) {
        await sql`insert into private.recipe_pool (page, data) values (${title}, ${sql.json({ ...r, page: title })}) on conflict do nothing`; added++;
      }
    }
  } catch (e) { console.error("grow", String(e)); } finally { growing = false; }
}

async function mealdb() {
  if (!MEALDB_KEY) return null;
  const j = await fetch("https://www.themealdb.com/api/json/v2/" + encodeURIComponent(MEALDB_KEY) + "/random.php", { headers: UA, signal: AbortSignal.timeout(12000) }).then((r) => r.json()).catch(() => null);
  const m = j?.meals?.[0]; if (!m) return null;
  const ing: string[] = [];
  for (let i = 1; i <= 20; i++) { const a = String(m["strIngredient" + i] || "").trim(), b = String(m["strMeasure" + i] || "").trim(); if (a) ing.push((b ? b + " " : "") + a); }
  const steps = String(m.strInstructions || "").split(/\r?\n+/).map((s) => s.replace(/^(step\s*)?\d+[.):]?\s*/i, "").trim()).filter((s) => s.length > 3).slice(0, 20);
  const yt = String(m.strYoutube || "").match(/[?&]v=([\w-]{11})/);
  return { source: "mealdb", title: String(m.strMeal || "").slice(0, 120), cuisine: m.strArea || null, category: m.strCategory || null,
    image: safeUrl(m.strMealThumb), ingredients: ing, steps, video: yt ? yt[1] : null, url: "https://www.themealdb.com/meal/" + m.idMeal,
    credit: "TheMealDB", license: null, license_url: null };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: cors(origin) });
  const q = new URL(req.url).searchParams, J = (b: unknown, age = 3600) => new Response(JSON.stringify(b), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=" + age } });
  if (q.has("cuisines")) return J({ cuisines: Object.keys(CUISINES) }, 86400);
  if (q.get("cuisine")) return J((await cuisineList(q.get("cuisine")!)) || { error: "cuisine" }, 21600);
  if (q.get("page")) {
    const t = q.get("page")!; if (!/^Cookbook:[^|#<>[\]{}]{1,200}$/.test(t)) return J({ error: "page" }, 60);
    const k = "p:" + t; if (!memo[k]) memo[k] = { at: Date.now(), v: await parsePage(t).catch(() => null) };
    const pv = memo[k].v as Record<string, unknown> | null;
    if (pv && Array.isArray(pv.ingredients) && (pv.ingredients as unknown[]).length >= 3) sql`insert into private.recipe_pool (page, data) values (${t}, ${sql.json({ ...pv, page: t })}) on conflict do nothing`.catch(() => {});
    return J({ recipe: memo[k].v }, 86400);
  }
  if (q.has("mix")) {
    const U0 = USDA as { title: string; description: string; ingredients: string[]; steps: string[]; serves: string | null }[];
    const wiki = (await sql`select data from private.recipe_pool order by random() limit 24`).map((r) => r.data);
    const us = [...U0.keys()].sort(() => Math.random() - 0.5).slice(0, 14).map((i) => { const x = U0[i]; return { source: "usda", title: x.title, description: x.description, serves: x.serves, ingredients: x.ingredients, steps: x.steps,
      url: "https://www.fns.usda.gov/fdpir/harvest-recipes-usda-foods", credit: "U.S. Department of Agriculture, A Harvest of Recipes with USDA Foods", license: "Public domain", license_url: null }; });
    const deck = [...wiki, ...us].sort(() => Math.random() - 0.5);
    // @ts-ignore EdgeRuntime is provided by Supabase
    try { EdgeRuntime.waitUntil(grow()); } catch { grow(); }
    return new Response(JSON.stringify({ deck, pool: wiki.length }), { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (q.get("usda")) {
    const U0 = USDA as { title: string; description: string; ingredients: string[]; steps: string[]; serves: string | null }[], x = U0[Number(q.get("usda"))];
    if (!x) return J({ error: "usda" }, 60);
    return J({ recipe: { source: "usda", title: x.title, description: x.description, serves: x.serves, ingredients: x.ingredients, steps: x.steps,
      url: "https://www.fns.usda.gov/fdpir/harvest-recipes-usda-foods", credit: "U.S. Department of Agriculture, A Harvest of Recipes with USDA Foods", license: "Public domain" } }, 86400);
  }
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"), d = today.toISOString().slice(0, 10);
  const rows = await sql`select source, data from private.recipe_day where day = ${d}`;
  const have: Record<string, unknown> = {}; rows.forEach((r) => { have[r.source] = r.data; });
  const want: [string, () => Promise<unknown>][] = [["wikibooks", () => wikibooks(today)], ["mealdb", mealdb]];
  for (const [k, fn] of want) {
    if (have[k]) continue;
    const r = await fn().catch((e) => { console.error("recipes", k, String(e)); return null; });
    if (r) { have[k] = r; await sql`insert into private.recipe_day (day, source, data) values (${d}, ${k}, ${sql.json(r as Record<string, unknown>)}) on conflict do nothing`; }
  }
  // Dec 25: a deck to flip through: 9 more Wikibooks recipes (cached for the day) and 20 USDA recipes, taking turns
  if (!have.wikimore2) {
    const first = (have.wikibooks as { page?: string } | undefined)?.page;
    const more = await wikibooks(today, 9, first ? [first] : []).catch(() => []);
    if (Array.isArray(more) && more.length) { have.wikimore2 = more; await sql`insert into private.recipe_day (day, source, data) values (${d}, 'wikimore2', ${sql.json(more as unknown as Record<string, unknown>)}) on conflict do nothing`; }
  }
  // USDA: the same recipe all day, a different one each day
  const U = USDA as { title: string; description: string; ingredients: string[]; steps: string[]; serves: string | null }[];
  const u = U[Math.floor(today.getTime() / 864e5) % U.length];
  have.usda = { source: "usda", title: u.title, description: u.description, serves: u.serves, ingredients: u.ingredients, steps: u.steps,
    url: "https://www.fns.usda.gov/fdpir/harvest-recipes-usda-foods", credit: "U.S. Department of Agriculture, A Harvest of Recipes with USDA Foods", license: "Public domain", license_url: null };
  const base = Math.floor(today.getTime() / 864e5), toR = (x: typeof u) => ({ source: "usda", title: x.title, description: x.description, serves: x.serves, ingredients: x.ingredients, steps: x.steps,
    url: "https://www.fns.usda.gov/fdpir/harvest-recipes-usda-foods", credit: "U.S. Department of Agriculture, A Harvest of Recipes with USDA Foods", license: "Public domain", license_url: null });
  const usdaDeck = Array.from({ length: Math.min(20, U.length) }, (_, i) => toR(U[(base + i) % U.length]));
  const seenT = new Set<string>(), wikiDeck = [have.wikibooks, ...((have.wikimore2 as unknown[]) || [])].filter((r) => { const t = (r as { title?: string } | undefined)?.title; if (!t || seenT.has(t)) return false; seenT.add(t); return true; });
  const deck: unknown[] = []; for (let i = 0; i < Math.max(usdaDeck.length, wikiDeck.length); i++) { if (usdaDeck[i]) deck.push(usdaDeck[i]); if (wikiDeck[i]) deck.push(wikiDeck[i]); }
  if (have.mealdb) deck.splice(1, 0, have.mealdb);
  return new Response(JSON.stringify({ day: d, recipes: ["usda", "wikibooks", "mealdb"].map((k) => have[k]).filter(Boolean), deck, mealdb_key: !!MEALDB_KEY }),
    { headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
});
