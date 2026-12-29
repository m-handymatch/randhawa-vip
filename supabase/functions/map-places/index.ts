// mylocalcircle.us map: places OpenStreetMap is thin on, from Overture Maps (free, CDLA-Permissive-2.0 / Apache-2.0).
//   GET ?x=2612&y=6330   one zoom-14 map tile -> { items: [{ k, t, n, lat, lon, a, p, w, c }] }   k: vet, gym, groc, health, bar, food, body
// Overture's own map tiles are read one tile at a time (nationwide) and the few places we need are saved for 30 days,
// so the site keeps working from its own copy if Overture moves or changes its files. Vets, gyms, groceries, health, bars, food and auto body shops.
// Nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
import { PMTiles } from "npm:pmtiles@3.2.1";
import { VectorTile } from "npm:@mapbox/vector-tile@1.3.1";
import Pbf from "npm:pbf@3.2.1";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
const DAY = 864e5, Z = 14;
type Item = { k: string; t: string; n: string; lat: number; lon: number; a: string | null; p: string | null; w: string | null; c: number };

function reply(b: unknown, o: string | null, status = 200, age = 86400) {
  const ok = o && (ALLOWED.has(o) || /^https:\/\/[a-z0-9-]+\.mylocalcircle\.us$/.test(o) || /^http:\/\/localhost(:\d+)?$/.test(o));
  return new Response(JSON.stringify(b), { status, headers: { "Access-Control-Allow-Origin": ok ? o! : "https://mylocalcircle.us", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": `public, max-age=${age}` } });
}

let rel: { at: number; p: PMTiles } | null = null;
async function tiles(): Promise<PMTiles> {
  if (rel && Date.now() - rel.at < DAY / 2) return rel.p;
  const c = await fetch("https://stac.overturemaps.org/catalog.json", { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
  const v = String(c?.latest ?? ""); if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(v)) throw new Error("release");
  rel = { at: Date.now(), p: new PMTiles(`https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${v}/places.pmtiles`) };
  return rel.p;
}
// deno-lint-ignore no-explicit-any
const js = (s: unknown): any => { try { return JSON.parse(String(s ?? "null")); } catch { return null; } };
const clean = (s: unknown, n: number) => { const t = String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim(); return t ? t.slice(0, n) : null; };

const VET = new Set(["veterinarian", "veterinary_care", "animal_hospital", "emergency_pet_hospital", "emergency_veterinary_hospital", "pet_emergency_service"]);
const VETNAME = /\bveterinar|\b(animal|pet|cat|equine) (hospital|clinic|medical)|\bvet(s|co)?\b/i;
const NOTVET = /thrift|pharmacy|grooming|groomer|kennel|supply|\btech(nician)?\b school|cremat/i;
// What a place is: [kind, what to call it], or null when it isn't one of ours. The directory is noisy, so each kind has its own checks.
const PERSON = /^(dr|mr|ms|mrs)\.? |\b(m\.? ?d|d\.? ?d\.? ?s|d\.? ?m\.? ?d|d\.? ?o|ph\.? ?d|o\.? ?d|n\.? ?p|r\.? ?n|l\.? ?ac|lcsw|facs|psy\.? ?d|p\.? ?a|d\.? ?c|d\.? ?p\.? ?m)\b\.?,?( |$)/i;
const OFFICE = /\b(llc|l\.l\.c|inc|corp|corporation|consult\w*|billing|staffing|holdings|foundation|association|management|realty|insurance|supply|supplies|distribut\w*|wholesale|marketing|software|solutions|systems|advis\w*)\b\.?/i;
// deno-lint-ignore no-explicit-any
function what(p: any): [string, string] | null {
  const tx = String(p.taxonomy ?? ""); if (!/automotive_service|animal_or_pet|food_and_drink|sport_or_|alcoholic|gastropub|grocery|convenience_store|farmers_market|butcher|specialty_foods|produce|seafood_market|health_food_store|health_care|pharmacy/.test(tx)) return null;
  const t = js(tx) ?? {}, h: string[] = t.hierarchy ?? [], has = (...k: string[]) => k.some((x) => h.includes(x)), n = String(p["@name"] ?? ""), c = Number(p.confidence ?? 0);
  if (has("animal_or_pet_service")) return c >= 0.5 && !NOTVET.test(n) && (VET.has(t.primary) || VETNAME.test(n)) ? ["vet", ""] : null;
  if (has("automotive_service")) {   // auto body and collision repair only: by its label, or by its name when it is filed under repair or detailing
    if (c < 0.6 || /supply|supplies|parts|paint store|school|equipment|tattoo/i.test(n)) return null;
    return has("auto_body_shop") || /auto ?body|body ?(shop|works?)|collision|paint (and|&) body|body (and|&) paint|\bdent\b|caliber|maaco/i.test(n) ? ["body", ""] : null;
  }
  if (c < 0.76 || OFFICE.test(n) || /^rite ?aid\b|^[\w .'-]+, [A-Z]{2}$|^\d+$|nutrition/i.test(n)) return null;   // Rite Aid has closed its stores
  if (has("yoga_studio")) return ["gym", "Yoga studio"];
  if (has("pilates_studio")) return ["gym", "Pilates studio"];
  if (has("martial_arts_club")) return ["gym", "Martial arts"];
  if (has("dance_studio")) return ["gym", "Dance studio"];
  if (has("gym", "fitness_studio", "boxing_class", "boxing_gym", "cycling_class", "gymnastics_center", "rock_climbing_gym", "rock_climbing_spot")) return ["gym", "Gym"];
  if (has("brewery") && has("alcoholic_beverage_venue")) return ["bar", "Brewery"];
  if (has("pub", "gastropub")) return ["bar", "Pub"];
  if (has("wine_bar")) return ["bar", "Wine bar"];
  if (has("bar") && has("alcoholic_beverage_venue") && !has("hookah_bar")) return ["bar", "Bar"];
  if (has("convenience_store")) return ["groc", "Convenience store"];
  if (has("farmers_market")) return ["groc", "Farmers market"];
  if (has("butcher_shop")) return ["groc", "Butcher"];
  if (has("grocery_store", "specialty_foods_store", "produce_store", "seafood_market", "health_food_store")) return ["groc", "Grocery"];
  if (has("pharmacy", "drugstore")) return /chiro|physical therapy|wellness center|cannabis/i.test(n) || PERSON.test(n) ? null : ["health", "Pharmacy"];
  if (has("food_and_drink")) {      // restaurants, cafés, bakeries: named by what they serve. Food trucks move, caterers have no tables
    if (has("alcoholic_beverage_venue", "food_truck_stand", "candy_store", "food_court") || !has("restaurant", "casual_eatery", "non_alcoholic_beverage_venue") || /\bcater(ing|ers?)\b|food ?truck|vending|commissary/i.test(n)) return null;
    if (/\b(auto|repair|incorporated|international|network|processing|media|design|dba|llp|plumbing|dental|salon|restaurant group)\b|taco truck/i.test(n)) return null;
    // plain "restaurant" is where the wrong entries pile up: it needs a good score and a food word in its name, or both a phone and a website
    if (t.primary === "restaurant" && (c < 0.9 || !(/restaurant|kitchen|grill|caf[eé]|coffee|pizz|taco|taqueria|burger|bbq|barbe[cq]ue|sushi|ramen|noodle|curry|bistro|eatery|diner|deli|bakery|steak|seafood|fish|crab|chicken|wings|sandwich|cuisine|ristorante|trattoria|brasserie|cantina|cocina|thai|indian|mexican|italian|greek|korean|vegan|food|tea\b|smoothie|juice/i.test(n) || (js(p.phones)?.length && js(p.websites)?.length)))) return null;
    const w = String(t.primary ?? "restaurant").replace(/_/g, " ").replace("restaurant shop", "restaurant");
    return ["food", w === "casual eatery" ? "Casual eatery" : w === "non alcoholic beverage venue" ? "Drinks" : w.charAt(0).toUpperCase() + w.slice(1)];
  }
  if (!has("health_care") || PERSON.test(n)) return null;
  if (has("hospital")) return /hospital|medical center|health/i.test(n) ? ["health", "Hospital"] : null;
  if (has("emergency_or_urgent_care_facility") && !has("ambulance_or_ems_service")) return ["health", /emergency (room|department)/i.test(n) ? "Emergency room" : /urgent/i.test(n) ? "Urgent care" : "Clinic"];   // never call a place an ER unless its own name does
  if (has("dental_clinic")) return /dent|smile|orthodon|endodon|periodon|teeth|tooth|oral/i.test(n) ? ["health", "Dentist"] : null;
  if (has("primary_care_or_general_clinic", "pediatric_clinic")) return /clinic|medical|health|pediatric|urgent|doctors|physicians|family practice/i.test(n) ? ["health", "Clinic"] : null;
  return null;
}

async function read(x: number, y: number): Promise<Item[]> {
  const t = await (await tiles()).getZxy(Z, x, y); if (!t) return [];
  const l = new VectorTile(new Pbf(new Uint8Array(t.data))).layers.place; if (!l) return [];
  const got: Item[] = [];
  for (let i = 0; i < l.length; i++) {
    const f = l.feature(i), p = f.properties;
    if (Number(p.confidence ?? 0) < 0.5 || /closed/i.test(String(p.operating_status ?? ""))) continue;
    const kt = what(p); if (!kt) continue;
    const g = f.toGeoJSON(x, y, Z).geometry; if (g.type !== "Point") continue;
    const q = f.loadGeometry()[0][0]; if (q.x < 0 || q.y < 0 || q.x >= l.extent || q.y >= l.extent) continue;   // belongs to the next tile
    const [lon, lat] = g.coordinates as number[], n = clean(js(p.names)?.primary ?? p["@name"], 90); if (!n) continue;
    const a = (js(p.addresses) ?? [])[0] ?? {}, w = String((js(p.websites) ?? [])[0] ?? "");
    got.push({ k: kt[0], t: kt[1], n, lat: +lat.toFixed(6), lon: +lon.toFixed(6), a: clean([a.freeform, a.locality].filter(Boolean).join(", "), 120), p: clean((js(p.phones) ?? [])[0], 24), w: /^https?:\/\/[^\s"<>]{4,300}$/.test(w) ? w : null, c: +Number(p.confidence).toFixed(2) });
  }
  // the same place listed twice (same phone or same name, a few doors apart) counts once
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), out: Item[] = [], many: Record<string, number> = {};
  for (const v of got.sort((a, b) => b.c - a.c)) {
    if ((many[v.k] ?? 0) >= (v.k === "food" ? 500 : 150) || out.some((o) => o.k === v.k && Math.hypot((o.lat - v.lat) * 111e3, (o.lon - v.lon) * 88e3) < (v.k === "food" ? 90 : 250) && ((o.p && o.p === v.p) || key(o.n).startsWith(key(v.n)) || key(v.n).startsWith(key(o.n))))) continue;
    many[v.k] = (many[v.k] ?? 0) + 1; out.push(v);
  }
  return out;
}

const memo = new Map<string, Item[]>();
Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method !== "GET") return reply({ error: "Use GET" }, o, 405, 0);
  const q = new URL(req.url).searchParams, x = Number(q.get("x")), y = Number(q.get("y"));
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x > 5400 || y < 3400 || y > 7600) return reply({ error: "Ask for a place in the US" }, o, 400, 0);
  if (q.has("why")) {   // the kinds of places in a tile, with a sample name
    const l = new VectorTile(new Pbf(new Uint8Array((await (await tiles()).getZxy(Z, x, y))!.data))).layers.place, r: Record<string, [number, string]> = {};
    const re = new RegExp(String(q.get("why")).replace(/[^a-z_|]/g, "") || ".");
    for (let i = 0; i < l.length; i++) { const v = l.feature(i).properties; if (Number(v.confidence ?? 0) < 0.5) continue; const h = (js(v.taxonomy)?.hierarchy ?? []).join("/"); if (re.test(h)) { r[h] ??= [0, String(v["@name"])]; r[h][0]++; } }
    return reply({ r }, o, 200, 0);
  }
  const id = `OV6:${x}/${y}`;
  const pick = (l: Item[]) => q.get("k") ? l.filter((v) => v.k === q.get("k")) : l;   // pages opened before Dec 29 ask for vets only
  if (memo.has(id)) return reply({ items: pick(memo.get(id)!) }, o);
  const [row] = await sql`select fetched_at, items from private.legis_cache where state = ${id}`.catch(() => []);
  let items: Item[] | null = row ? (row.items?.items ?? []) : null;
  if (!row || Date.now() - +new Date(row.fetched_at) > 30 * DAY) {
    try {
      items = await read(x, y);
      await sql`insert into private.legis_cache (state, fetched_at, session, items) values (${id}, now(), 'map places', ${sql.json({ items } as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => {});
    } catch { rel = null; if (!items) return reply({ error: "busy" }, o, 503, 0); }
  }
  if (memo.size > 3000) memo.clear();
  memo.set(id, items!);
  return reply({ items: pick(items!) }, o);
});
