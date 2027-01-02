// mylocalcircle.us: Travel (Jan 1), a tab of the Weather window.
//   GET ?lat=38.1&lon=-122.6&st=CA   -> airports near the town (FAA delays, weather), delays around the country, California chain controls, BART notices
//   GET ?planes=1&lat=38.1&lon=-122.6 -> planes in the air within about 45 miles
//   POST { flight: "UA1" }            -> where that flight is now. Sent in the body so the number stays out of the logs.
// Sources: FAA NAS Status and NOAA Aviation Weather Center (public domain), Caltrans, BART, adsb.lol (ODbL), adsbdb.com. The spot is rounded to about 7 miles; nothing about visitors is read or kept.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { AIRPORTS } from "./airports.ts";
// deno-lint-ignore no-explicit-any
type Any = any;
const UA = { "User-Agent": "mylocalcircle.us" }, NAS = "https://nasstatus.faa.gov/api/", ADSB = "https://api.adsb.lol/v2/";
const send = (b: unknown, s = 200, age = 60) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Access-Control-Allow-Headers": "content-type", "Content-Type": "application/json", "Cache-Control": s === 200 && age ? `public, max-age=${age}` : "no-store" } });
const kept = new Map<string, { at: number; v: Promise<Any> }>();
function get(url: string, secs: number, wait = 9000): Promise<Any> {   // one shared copy for everybody; a failed answer is forgotten at once
  const h = kept.get(url); if (h && Date.now() - h.at < secs * 1000) return h.v; if (kept.size > 400) kept.clear();
  const v = fetch(url, { headers: UA, signal: AbortSignal.timeout(wait) }).then(async (r) => { if (!r.ok) { await r.body?.cancel(); throw new Error(url + " " + r.status); } return await r.json(); });
  kept.set(url, { at: Date.now(), v }); v.catch(() => kept.delete(url)); return v;
}
const miles = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 7917.5 * Math.asin(Math.sqrt(x)); };
const clip = (v: unknown, n = 90) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
function find(o: Any, re: RegExp): Any { for (const k in o || {}) if (re.test(k) && o[k] != null && typeof o[k] !== "object") return o[k]; for (const k in o || {}) if (o[k] && typeof o[k] === "object" && !Array.isArray(o[k])) { const v = find(o[k], re); if (v != null) return v; } return null; }
const mins = (v: unknown) => { const n = typeof v === "number" ? v : /hour|minute/.test(String(v)) ? (+(/(\d+) hour/.exec(String(v))?.[1] || 0)) * 60 + +(/(\d+) minute/.exec(String(v))?.[1] || 0) : parseFloat(String(v)); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };

// what the FAA says is happening at one airport now
function events(a: Any) {
  const out: Any[] = [], now = Date.now(), add = (k: string, o: Any) => {
    if (!o) return; const end = Date.parse(o.endTime || ""); if (end && end < now) return; const start = Date.parse(o.startTime || "");
    out.push({ k, why: clip(o.impactingCondition || o.reason || find(o, /reason|condition/i)).toLowerCase() || null, avg: mins(o.avgDelay), min: mins(find(o, /^min/i)), max: mins(o.maxDelay ?? find(o, /^max/i)), trend: clip(find(o, /trend/i), 20).toLowerCase() || null, from: start && start > now ? start : null, until: end || null });
  };
  add("closed", a.airportClosure); add("stop", a.groundStop); add("delay", a.groundDelay); add("arr", a.arrivalDelay); add("dep", a.departureDelay); if (a.deicing) add("ice", a.deicing); return out;
}
// "AFTER 1200 | -JFK/LGA GROUND STOP POSSIBLE": what FAA planners expect later today
function later(plan: Any) {
  const by: Record<string, Any> = {}; for (const p of plan?.terminalPlanned || []) {
    const m = /^-?\s*([A-Z0-9]{3}(?:\/[A-Z0-9]{3})*)\s+(.+?)\s+(POSSIBLE|PROBABLE|EXPECTED|LIKELY)\b/.exec(clip(p.event, 200)); if (!m || !/GROUND STOP|DELAY/.test(m[2])) continue;
    const t = /AFTER (\d\d)(\d\d)/.exec(p.time || ""); let at: number | null = null; if (t) { const d = new Date(); at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), +t[1], +t[2]); if (at < Date.now() - 10 * 36e5) at += 864e5; }
    for (const id of m[1].split("/")) by[id] ||= { at: at && at > Date.now() ? at : null, chance: m[3] === "POSSIBLE" ? "possible" : "likely" };
  } return by;
}
const SKY: Record<string, string> = { VFR: "Good flying weather", MVFR: "Some low clouds or haze", IFR: "Low clouds or fog", LIFR: "Very low clouds or fog" };
function weather(m: Any) { return m && { sky: SKY[m.fltCat] || null, poor: /IFR$/.test(m.fltCat || "") && m.fltCat !== "MVFR", f: m.temp == null ? null : Math.round(m.temp * 1.8 + 32), wind: Math.round((+m.wspd || 0) * 1.151), gust: m.wgst ? Math.round(m.wgst * 1.151) : null, rain: /\b[-+]?(?:VC)?(?:TS|SH|FZ)?(?:RA|DZ)\b/.test(m.wxString || ""), snow: /SN|PL/.test(m.wxString || ""), storm: /TS/.test(m.wxString || ""), at: m.obsTime ? m.obsTime * 1000 : null }; }

// California chain controls: only the ones cars have to follow, grouped by highway
const LEVEL: Record<string, number> = { "R-1": 1, "R-2": 2, "R-3": 3, RC: 4 };
async function chains(la: number, lo: number) {
  const got = await Promise.allSettled([1, 2, 3, 6, 7, 8, 9, 10, 11].map((d) => get(`https://cwwp2.dot.ca.gov/data/d${d}/cc/ccStatusD${String(d).padStart(2, "0")}.json`, 300)));
  const by = new Map<string, Any>(); let ok = 0;
  for (const g of got) { if (g.status !== "fulfilled") continue; ok++;
    for (const { cc } of g.value?.data || []) {
      const s = clip(cc?.statusData?.status, 8), lv = LEVEL[s], l = cc?.location; if (!lv || !l || cc.inService === "false") continue; const mi = miles(la, lo, +l.latitude, +l.longitude); if (!(mi < 260)) continue;
      const k = l.route + "|" + lv, r = by.get(k) || { road: l.route === "I-40" ? "Donner Pass Road" : clip(l.route, 12), lv, mi, places: [] as [number, string][] }; r.mi = Math.min(r.mi, mi); const p = clip(l.nearbyPlace || l.locationName, 40); if (p && !r.places.some((q: [number, string]) => q[1] === p)) r.places.push([mi, p]); by.set(k, r);
    } }
  return { ok: ok >= 5 && got[2].status === "fulfilled", list: [...by.values()].sort((a, b) => a.mi - b.mi).slice(0, 14).map((r) => ({ road: r.road, lv: r.lv, mi: Math.round(r.mi), places: r.places.sort((a: [number, string], b: [number, string]) => a[0] - b[0]).slice(0, 4).map((p: [number, string]) => p[1]) })) };
}

const FEW = new Set(["SQL", "TEB", "CCR", "BFI", "VNY", "APF", "OPF", "PDK", "MMU"]);   // listed with airline service, but hardly any
async function board(la: number, lo: number, st: string) {
  const all = AIRPORTS.map((a) => ({ ...a, mi: miles(la, lo, a.lat, a.lon) })).sort((a, b) => a.mi - b.mi); const in2 = all.filter((a) => a.mi < 130 && !FEW.has(a.id)), big = in2.filter((a) => a.big).slice(0, 5); let near = [...big, ...in2.filter((a) => !a.big).slice(0, 6 - big.length)].sort((a, b) => a.mi - b.mi); if (near.length < 2) near = all.slice(0, 2);
  const bay = miles(la, lo, 37.8, -122.27) < 60;
  const [ev, plan, met, ch, bart] = await Promise.allSettled([get(NAS + "airport-events", 90), get(NAS + "operations-plan", 900), get(`https://aviationweather.gov/api/data/metar?format=json&ids=${near.map((a) => a.wx).sort().join(",")}`, 300, 6000), st === "CA" ? chains(la, lo) : Promise.resolve(null), bay ? get("https://api.bart.gov/api/bsa.aspx?cmd=bsa&key=MW9S-E7SL-26DU-VV8V&json=y", 120) : Promise.resolve(null)]);
  const E: Any[] = ev.status === "fulfilled" && Array.isArray(ev.value) ? ev.value : [], by = new Map(E.map((a) => [a.airportId, a])), L = plan.status === "fulfilled" ? later(plan.value) : {}, M = new Map((met.status === "fulfilled" && Array.isArray(met.value) ? met.value : []).map((m: Any) => [m.icaoId, m]));
  const rank: Record<string, number> = { closed: 0, stop: 1, delay: 2, dep: 3, arr: 3, ice: 4 }, ids = new Set(near.map((a) => a.id)), town = new Map(AIRPORTS.map((a) => [a.id, a.town]));
  const nation = E.filter((a) => !ids.has(a.airportId)).map((a) => ({ id: a.airportId, town: town.get(a.airportId) || clip(a.airportLongName, 50), ev: events(a).filter((e) => e.k !== "ice") })).filter((a) => a.ev.length && town.has(a.id)).sort((a, b) => rank[a.ev[0].k] - rank[b.ev[0].k] || (b.ev[0].avg || 0) - (a.ev[0].avg || 0)).slice(0, 14);
  const busy = new Set([...ids, ...nation.map((n) => n.id)]), soon = Object.entries(L).filter(([id]) => !busy.has(id) && town.has(id)).map(([id, v]) => ({ id, town: town.get(id), ...v })).slice(0, 14);
  const notes = bart.status === "fulfilled" && bart.value ? [].concat(bart.value?.root?.bsa || []).map((b: Any) => clip(b?.description?.["#cdata-section"], 400)).filter((t: string) => t && !/no (delays|advisories)/i.test(t)) : [];
  return { at: Date.now(), faa: ev.status === "fulfilled", airports: near.map((a) => ({ id: a.id, town: a.town, st: a.st, mi: Math.round(a.mi), ev: by.has(a.id) ? events(by.get(a.id)) : [], later: L[a.id] || null, wx: weather(M.get(a.wx)) || null })), nation, soon, chains: st === "CA" ? (ch.status === "fulfilled" ? ch.value : { ok: false, list: [] }) : null, bart: bay ? { ok: bart.status === "fulfilled", notes } : null };
}

const LINE = /^(?!CHP|CMD|RCH|PAT|CNV|EVAC)[A-Z]{3}\d{1,4}[A-Z]{0,2}$/;   // an airline flight. Anything else is shown without its name: private planes are somebody's own, and police and military planes are at work.
const plane = (a: Any) => { const c = clip(a.flight, 9), line = LINE.test(c); return { c: line ? c : null, h: a.category === "A7", la: +(+a.lat).toFixed(4), lo: +(+a.lon).toFixed(4), t: Math.round(a.track ?? a.true_heading ?? 0), alt: typeof a.alt_baro === "number" ? a.alt_baro : 0, mph: a.gs ? Math.round(a.gs * 1.151) : null, up: Math.abs(a.baro_rate || 0) < 300 ? 0 : Math.sign(a.baro_rate), m: line ? clip(a.t, 5) : null }; };
const last = new Map<string, { at: number; d: Any }>();
async function air(path: string, secs: number, wait = 9000): Promise<Any> {   // adsb.lol limits how fast it can be asked: try again once, then use positions up to two minutes old
  for (let i = 0; ; i++) { try { const d = await get(ADSB + path, secs, wait); if (last.size > 300) last.clear(); last.set(path, { at: Date.now(), d }); return d; } catch (e) { const o = last.get(path); if (o && Date.now() - o.at < 120e3) return o.d; if (i) throw e; await new Promise((r) => setTimeout(r, 1300)); } }
}
async function planes(la: number, lo: number) { const d = await air(`point/${la.toFixed(1)}/${lo.toFixed(1)}/40`, 15); return { at: d.now || Date.now(), planes: (d.ac || []).filter((a: Any) => a.lat != null && a.alt_baro !== "ground" && (a.seen_pos ?? 0) < 60).slice(0, 120).map(plane) }; }
// two-letter ticket codes and the names airlines use on the radio
const LINES: Record<string, string> = Object.fromEntries("UA UAL AA AAL DL DAL WN SWA AS ASA B6 JBU NK NKS F9 FFT G4 AAY HA HAL SY SCX MX MXY XP VXP OO SKW YX RPA MQ ENY OH JIA 9E EDV QX QXE AC ACA WS WJA PD POE BA BAW VS VIR LH DLH AF AFR KL KLM IB IBE EI EIN TK THY EK UAE QR QTR EY ETD AI AIC SQ SIA CX CPA JL JAL NH ANA KE KAL OZ AAR BR EVA CI CAL CA CCA MU CES CZ CSN PR PAL QF QFA NZ ANZ AM AMX Y4 VOI VB VIV CM CMP AV AVA LA LAN FI ICE SK SAS AY FIN LX SWR OS AUA SN BEL TP TAP AZ ITY LO LOT VN HVN TG THA ZG TZP FX FDX 5X UPS".split(" ").reduce((o: [string, string][], v, i, a) => (i % 2 ? o : [...o, [v, a[i + 1]] as [string, string]]), []));
async function flight(raw: string, at: number[] | null) {
  let q = raw.toUpperCase().replace(/[^A-Z0-9]/g, ""); const typed = q, two = /^([A-Z]{2}|[A-Z]\d|\d[A-Z])0*(\d{1,4})$/.exec(q); if (two && LINES[two[1]]) q = LINES[two[1]] + two[2]; if (!/^([A-Z]{2,3}|[A-Z]\d|\d[A-Z])\d{1,4}[A-Z]{0,2}$/.test(q)) return { error: "format" };
  const r = await get(`https://api.adsbdb.com/v0/callsign/${q}`, 3600, 6000).then((d) => d?.response?.flightroute, () => null), c = r?.callsign_icao || (LINE.test(q) ? q : ""); if (!c || !LINE.test(c)) return { error: "none" };
  const end = (a: Any) => a && { id: clip(a.iata_code, 4), town: clip(a.municipality || a.name, 60) }, o = r?.origin, t = r?.destination;
  const out: Any = { code: two ? typed : r?.callsign_iata || q, airline: clip(r?.airline?.name, 60) || null, from: end(o) || null, to: end(t) || null, now: null };
  // the route list is kept by volunteers and can be out of date, so it has to fit where the plane is
  const fits = (la: number, lo: number) => { if (!o || !t) return false; const whole = miles(+o.latitude, +o.longitude, +t.latitude, +t.longitude); return miles(la, lo, +o.latitude, +o.longitude) + miles(la, lo, +t.latitude, +t.longitude) < whole * 1.15 + 100; };
  if (at) return !r ? { error: "none" } : fits(at[0], at[1]) ? out : { ...out, other: true };      // tapped on the map: its position is already known
  let a: Any = null, sure = true; for (const v of last.values()) if (Date.now() - v.at < 45e3) a ||= (v.d.ac || []).find((x: Any) => clip(x.flight, 9) === c && x.lat != null); if (!a) a = await air(`callsign/${c}`, 20, 5000).then((d) => (d.ac || [])[0], () => { sure = false; return null; });
  if (!a || a.lat == null) return sure ? (r ? out : { error: "none" }) : r ? { ...out, unsure: true } : { error: "busy" };
  const p = plane(a), ground = a.alt_baro === "ground"; out.now = { ...p, ground };
  if (!fits(p.la, p.lo)) out.other = true; else if (!ground) { const left = miles(p.la, p.lo, +t.latitude, +t.longitude); out.now.left = Math.round(left); if (p.mph && p.mph > 120) out.now.eta = Date.now() + Math.round((left / p.mph) * 36e5 + 8 * 6e4); } return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return send({}, 200, 0);
  try {
    if (req.method === "POST") { const b = await req.json().catch(() => ({})); return send(await flight(String(b?.flight || "").slice(0, 12), Array.isArray(b?.at) && b.at.length === 2 && b.at.every(Number.isFinite) ? b.at : null), 200, 0); }
    const u = new URL(req.url), la = Math.round(+(u.searchParams.get("lat") || NaN) * 10) / 10, lo = Math.round(+(u.searchParams.get("lon") || NaN) * 10) / 10; if (!(la > 13 && la < 72 && lo > -180 && lo < 180)) return send({ error: "place" }, 400);
    if (u.searchParams.get("planes")) return send(await planes(la, lo), 200, 12); return send(await board(la, lo, (u.searchParams.get("st") || "").toUpperCase().slice(0, 2)), 200, 90);
  } catch (e) { console.error("travel", String((e as Error).message || e).slice(0, 200)); return send({ error: "busy" }, 502); }
});
