// mylocalcircle.us: Local video (Dec 29): new clips from the local TV stations nearest to a place.
//
// Reads the public YouTube upload feeds of the stations' own channels (no API key, no scraping). The station list comes from
// Wikidata (CC0) and the stations' own YouTube names; every one was checked on Dec 29, 2026 to be the station and active.
// GET ?lat=&lon= -> { near, stations: [{ by, mi, ch }], items: [{ id, title, by, at, mi }], at }. Clips play in YouTube's own player.
// The place is only used to pick stations; nothing about visitors is kept. Each station is saved for 30 minutes.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";

const ALLOWED = new Set(["https://mylocalcircle.us", "https://www.mylocalcircle.us"]);
// Stations streaming live around the clock: always listed, even when YouTube's feeds (which give us the names) don't answer
const LIVE: Record<string, string> = { "UCVhtkN7-c8mA8GXEoxS4YQw": "KTVU FOX 2 San Francisco", "UCinjnmQEwCddOudyCC1v7qA": "KTLA 5", "UC-BSVXejMFhhml4V_VyoGxg": "KCRA 3" };
const STATIONS: [string, number, number][] = [
  ["channel_id=UCFmKaO0VdrP3rCO1mqp7veQ", 29.95, -90.07], ["channel_id=UCinjnmQEwCddOudyCC1v7qA", 34.05, -118.24], ["channel_id=UCIjSUWHWp6KohfnR5OQTXnQ", 40.71, -74.01],
  ["channel_id=UCrlIS7z20CnVaCrMvdkig_g", 40.71, -74.01], ["channel_id=UCxCfoSInadl-4i3F70zDt1A", 40.71, -74.01], ["channel_id=UCEs-K_xio8n6PKKbTCZpaSA", 36.78, -119.79],
  ["channel_id=UCEkv1hU_NpLPcw4HK5Y_iYw", 30.08, -94.13], ["channel_id=UCQv44qD9R5Ae6Z3iUeZm7iQ", 32.72, -117.16], ["channel_id=UC5T5s4kvmNxftUCFKfSQBaw", 47.6, -122.33],
  ["channel_id=UCIul30v9pU1JxKx6jlI7wBA", 33.52, -86.81], ["channel_id=UCqMdEOPBZbGPykVOhUqWqfA", 42.33, -83.05], ["channel_id=UC8Tm7Xuz8QekHzjsDxgFNnw", 43.04, -87.91],
  ["channel_id=UCfbPQcdF5an7ui8bwwry1Cw", 42.89, -78.88], ["channel_id=UCO3KF4ZlaGjyels6A7riZug", 44.6, -73.3], ["channel_id=UC73LU2udy27QFNIgurlBvXg", 31.76, -106.49],
  ["channel_id=UCMscWako8oDvpdF4pppku-g", 32.72, -117.16], ["channel_id=UCVsXhcmL91CoRZ2h68G3IOA", 30.22, -92.02], ["channel_id=UC6JhdqDQP3dTP1IGvD-mv9g", 34.74, -92.29],
  ["channel_id=UCKQECjul8nw1KW_JzfBTP1A", 29.76, -95.37], ["channel_id=UCwPzlQU2MqEQJWgqM_0VFKQ", 36.68, -121.66], ["channel_id=UCxjC_VVez3w8Uyh7LWPnkXA", 40.76, -111.89],
  ["channel_id=UCz8QsOYD8s3RcQ_-mAWbGBg", 32.72, -117.16], ["channel_id=UC64F2oovpjsxy06vTdrJG-g", 38.58, -121.49], ["channel_id=UCFVUStJ4azXbWMhFO4yTELg", 40.76, -111.89],
  ["channel_id=UCxXTyFekH99JnS3qaXIQW7A", 30.27, -97.74], ["channel_id=UCpR_4YnLJAphcr0VI5yR5SA", 36.17, -115.14], ["channel_id=UCT350j4u6alUKyF9eu2bGug", 38.58, -121.49],
  ["channel_id=UCIYVU7fPs_n6gJIBso3ryeg", 26.62, -81.83], ["channel_id=UCDFLiE2iGUvlZMmhemzy6eA", 39.96, -83.0], ["channel_id=UCQaDjAIpg-pd44ats-HXCyA", 39.1, -84.51],
  ["channel_id=UCMp6dYTbPOrKFHMH6rGcp2g", 35.05, -85.27], ["channel_id=UC9CujfB962dlYdxBkalY_WA", 31.23, -85.41], ["channel_id=UCDvJcb8Adv-_bOrtnRLmiDw", 27.95, -82.46],
  ["channel_id=UCK0UUsCjtMRNtS3BPh1Yc4w", 27.95, -82.46], ["channel_id=UCMYlXK0jyerVnc3dmz-vjCA", 27.77, -82.64], ["channel_id=UCWElIIlFx2JiyI9UVrbrEcw", 33.75, -84.39],
  ["channel_id=UCofFquMFcHB_a0eeEwh5UmA", 32.84, -83.63], ["channel_id=UCRNf0_t4Qo5eojj8sSvd_8A", 32.84, -83.63], ["channel_id=UCJMcPGZNJtaqVjFKJgEfB3Q", 41.51, -90.58],
  ["channel_id=UCdAVIb4dBhAHhUaxfM5gAbg", 41.51, -90.58], ["channel_id=UC2QuSFgnIeiBR9p0_Ym_6Pg", 40.26, -76.88], ["channel_id=UCyWzxBs28XSI4_5NAmKFYbw", 40.1, -76.8],
  ["channel_id=UC4DGZQHLsQRK3v8lKTGu_Uw", 32.05, -81.1], ["channel_id=UC1Gz1YkPBoLzQSBKbswBHAw", 36.31, -82.35], ["channel_id=UCFOq-dKCPu3PcmaCMEGDzTA", 30.69, -88.04],
  ["channel_id=UCEKJzGwBMDpmK51v5JIezUw", 36.16, -86.78], ["channel_id=UCO6kzQ-7wcG0x8W5LpBA9RQ", 36.16, -86.78], ["channel_id=UCHyFuvaP40uvL0RE48NbsMw", 41.26, -95.94],
  ["channel_id=UCn0sxo5Ocp8eSFqr9F1URpg", 33.95, -79.2], ["channel_id=UC-3Vp3Qy14wylC9WK8F1zUA", 43.05, -76.14], ["channel_id=UCIC6B4ULFCqa8bXKVc1sjYA", 43.05, -76.14],
  ["channel_id=UCWAsWgFVqxDzwExfOdYjAcg", 40.44, -80.0], ["channel_id=UCOEvClYLRZcT5bNCCI5eMKg", 40.44, -80.0], ["channel_id=UCHbUdBYY4Eww8AxA9VCbqOw", 40.51, -78.4],
  ["channel_id=UCeP8xg9INfRJlFa7Q22JeBQ", 32.46, -84.99], ["channel_id=UCzIBKsxT45UUQ7ijDYuJkGg", 32.46, -84.99], ["channel_id=UCqdOvfSmM2NKRNE0FSbATuw", 39.95, -75.16],
  ["channel_id=UC38l1n6mIvpFNGWdtuv_N6A", 30.45, -91.18], ["channel_id=UCktceZtn0Kxd53qjjM2KzqA", 39.77, -86.16], ["channel_id=UCKe4Fry0MyvT_SRrmn0_MiQ", 39.77, -86.16],
  ["channel_id=UCNBmxc6FvKyxtCpUygcdINA", 41.5, -81.69], ["channel_id=UCVhtkN7-c8mA8GXEoxS4YQw", 37.8, -122.27], ["channel_id=UCfmkz6A3aTJwJzox2xhAuRw", 35.78, -78.64],
  ["channel_id=UC1dVGItBqV4w-4xQHoX1UDg", 35.78, -78.64], ["channel_id=UCp1KrVaZDZ7BOI_QBuTWWmg", 47.6, -122.33], ["channel_id=UCdVZwPKCc7zUZ5W7q4td7_g", 30.63, -96.33],
  ["channel_id=UCmv86ZSFrkVrC2pfI8XFfBQ", 30.63, -96.33], ["channel_id=UCQs8vRp-3DR_XwhxJE19jxA", 34.74, -92.29], ["channel_id=UCjq9ElqnV7Df6NLb4oDHKqQ", 31.1, -97.34],
  ["channel_id=UCYedMp8lKCCw9y0Qe3J9huQ", 31.55, -97.15], ["channel_id=UC1_tbS2W2Pn2cAhnxiDAa2w", 33.91, -98.49], ["channel_id=UCT_x7Z1bIsuCPZ1hxPawG9g", 39.73, -121.84],
  ["channel_id=UCXMzgZiNJF4GUi8E7aat1Ew", 29.76, -95.37], ["channel_id=UCNXjJ4Igw2Ir8774eBNb4yA", 38.58, -92.17], ["channel_id=UCETE4rKzRRjqM0JaB7TlPpQ", 29.42, -98.49],
  ["channel_id=UCBjofXtZArg9QSuzOWwbflw", 36.78, -119.79], ["channel_id=UC5maSolHQX9er0BOxrzjMwA", 30.27, -97.74], ["channel_id=UCmZJz1J64RD7Ur7tI09s-FA", 31.76, -106.49],
  ["channel_id=UCNdIF2yfzHtRyfKI6mPWf3A", 26.1, -97.9], ["channel_id=UC8FH9fy-axC0K3qsGtc2Clw", 42.09, -76.81], ["channel_id=UCeJX2RHhMt-IR5MDoeGHXLA", 40.6, -75.47],
  ["channel_id=UCq3jA06hW12U8zoDHkNeGPg", 42.1, -75.91], ["channel_id=UCSY2ZAsVM4pAIo9PqMT_rHg", 43.1, -75.23], ["channel_id=UCaNvsk4zaH3hLNaNm-k5QuA", 43.1, -75.23],
  ["channel_id=UCu0Gn50PSjozOgwgPVTBB4A", 35.6, -82.55], ["channel_id=UCkr9qZ5tj9dGd7JvE3a8X4Q", 39.1, -84.51], ["channel_id=UCHLBLq9K8zRx1Yzu9qwgevQ", 40.69, -89.59],
  ["channel_id=UCJe0E4Sa2aLu6z6rt20y5Zg", 39.8, -89.64], ["channel_id=UCaFgN6V43Xo1pRjQ4PjlSqw", 37.27, -79.94], ["channel_id=UC0ZsHHC_frpcqneDpMiteCQ", 36.1, -80.1],
  ["channel_id=UCKATGvvbOznaWNZcOBCLGng", 41.59, -93.62], ["channel_id=UC_-gT7OYiRCK9Sp8SIv9WgQ", 39.74, -104.99], ["channel_id=UC-BSVXejMFhhml4V_VyoGxg", 38.58, -121.49],
  ["channel_id=UC0rx8bIqiEYKpjzdj1STDQQ", 32.78, -96.8], ["user=CBSChicago", 41.88, -87.63], ["user=WCVBtv", 42.36, -71.06],
  ["user=MyFoxBoston", 42.36, -71.06], ["user=cbsdfw", 32.78, -96.8], ["user=NBC10Philadelphia", 39.95, -75.16],
  ["user=KARE11", 44.98, -93.27], ["user=fox2now", 38.63, -90.2], ["user=KOINLocal6", 45.52, -122.68],
  ["user=fox12oregon", 45.52, -122.68], ["user=wsoctv9", 35.23, -80.84], ["user=CBSMiami", 25.77, -80.19],
  ["user=WESHTV", 28.54, -81.38], ["user=KTVB7", 43.62, -116.2], ["user=kivitv", 43.62, -116.2],
  ["user=KXLY", 47.66, -117.43], ["user=KHQ6", 47.66, -117.43], ["user=HawaiiNewsNow", 21.31, -157.86],
  ["user=fox4kc", 39.1, -94.58], ["user=KOCOTV", 35.47, -97.52], ["user=kjrhtv", 36.15, -95.99],
  ["user=KRQE", 35.08, -106.65], ["user=KOATTV", 35.08, -106.65], ["user=KGUN9", 32.22, -110.97],
  ["user=19ActionNews", 41.5, -81.69], ["user=WBNS", 39.96, -83.0], ["user=WTNH", 41.76, -72.69],
  ["user=WPRI", 41.82, -71.41], ["user=ActionNewsJax", 30.33, -81.66], ["user=WDSUTV", 29.95, -90.07],
  ["user=abc4utah", 40.76, -111.89], ["user=23ABCNews", 35.37, -119.02], ["user=bakersfieldnow", 35.37, -119.02],
  ["user=CBSBaltimore", 39.29, -76.61], ["user=WOODTV8", 42.96, -85.67], ["user=FOX8WGHP", 36.07, -79.79],
  ["user=abc7losangeles", 34.05, -118.24], ["user=myfoxla", 34.05, -118.24], ["user=ValleyNewsLive", 46.88, -96.79],
  ["user=KFYRTV", 46.81, -100.78], ["user=WLUK", 44.51, -88.01], ["user=WMTWTV", 43.66, -70.26],
  ["user=todaystmj4", 43.04, -87.91], ["user=fox6now", 43.04, -87.91], ["user=WPIX", 40.71, -74.01],
  ["user=CBSNewYork", 40.71, -74.01], ["user=FOX2Detroit", 42.33, -83.05], ["user=ABC11WTVD", 35.99, -78.9],
  ["user=CBS6Albany", 42.65, -73.75], ["user=WGALTV", 40.04, -76.31], ["user=WHNTNews19", 34.73, -86.59],
  ["user=WAAYTV", 34.73, -86.59], ["user=WLBT3", 32.3, -90.18], ["user=WRTV6", 39.77, -86.16],
  ["user=WANE", 41.08, -85.14], ["user=WSBTTV", 41.68, -86.25], ["user=wptvnews", 26.71, -80.05],
  ["user=WPBF", 26.71, -80.05], ["user=ky3news", 37.21, -93.29],
  ["user=WLKYTV", 38.25, -85.76], ["user=actionnews5", 35.15, -90.05], ["user=wvectv", 36.85, -76.28], ["user=kelolandnews", 43.55, -96.73], ["user=KTVQNews", 45.78, -108.5], ["user=abcnews4wciv", 32.78, -79.93], ["user=news19wltx", 34.0, -81.03], ["user=watetv", 35.96, -83.92], ["user=wyfftv", 34.85, -82.39], ["user=news10nbc", 43.16, -77.61], ["user=wdtntv", 39.76, -84.19], ["user=kdrv12", 42.33, -122.87], ["user=kmbctv", 39.1, -94.58], ["user=wfaa", 32.78, -96.8], ["user=channel2actionnews", 33.75, -84.39], ["user=kitvtv", 21.31, -157.86], ["user=wnyt13", 42.65, -73.75], ["channel_id=UCcT6w3xUyVshyR2_2vrMp1w", 38.9, -77.04],
  ["channel_id=UCNjfNLnQYbjBEvnS8KFuyGQ", 33.45, -112.07],
  ["channel_id=UCYUbNjkuE4lsr2v1Id2O1oA", 37.78, -122.42], ["channel_id=UCmKKVuZrBfSGiuvtOuipoDA", 37.78, -122.42], ["channel_id=UCeC0IOo7i1P_61zVUWbJ4nw", 37.78, -122.42]
];
type Clip = { id: string; title: string; by: string; at: string };

function cors(origin: string | null): Record<string, string> {
  return { "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://mylocalcircle.us", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
}
function decode(s: string): string {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
// One saved copy of each channel's feed for the whole site (private.legis_cache, "YT:<channel>"): asked again after 30 minutes at most.
// YouTube sometimes answers a data centre with errors for a while; then the last good copy is used and that channel is left alone for 3 minutes.
type Entry = { id: string; title: string; at: string; short: boolean };
type Feed = { t: number; name: string; ch: string; list: Entry[] };
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const mem = new Map<string, Feed & { next: number }>();
async function feeds(keys: string[]): Promise<Map<string, Feed>> {
  const need = keys.filter((k) => (mem.get(k)?.next || 0) < Date.now());
  if (need.length) {
    const rows = await sql`select state, fetched_at, items from private.legis_cache where state = any(${need.map((k) => "YT:" + k)})`.catch(() => []);
    for (const r of rows) { const v = r.items as Feed; if (v && Array.isArray(v.list)) { const t = +new Date(r.fetched_at); mem.set(String(r.state).slice(3), { ...v, t, next: t + 30 * 60e3 }); } }
    const old = need.filter((k) => (mem.get(k)?.next || 0) < Date.now());
    for (let i = 0; i < old.length; i += 4) await Promise.all(old.slice(i, i + 4).map(async (k) => {
      const f = await ask(k);
      if (f) { mem.set(k, { ...f, next: Date.now() + 30 * 60e3 }); await sql`insert into private.legis_cache (state, fetched_at, items) values (${"YT:" + k}, now(), ${sql.json(f as never)}) on conflict (state) do update set fetched_at = now(), items = excluded.items`.catch(() => {}); }
      else mem.set(k, { ...(mem.get(k) || { t: 0, name: "", ch: "", list: [] }), next: Date.now() + 3 * 60e3 });
    }));
  }
  return new Map(keys.map((k) => [k, mem.get(k) || { t: 0, name: "", ch: "", list: [] }]));
}
async function ask(k: string): Promise<Feed | null> {
  for (let n = 0; n < 2; n++) {
    const r = await fetch("https://www.youtube.com/feeds/videos.xml?" + (n ? k.replace(/^channel_id=UC/, "playlist_id=UU") : k), { signal: AbortSignal.timeout(6000) }).catch(() => null);
    if (r && r.ok) {
      const x = await r.text(), c = (x.match(/<yt:channelId>([\w-]+)</) || [])[1] || "";
      return { t: Date.now(), name: decode((x.match(/<author>\s*<name>([^<]*)<\/name>/) || [])[1] || ""), ch: c ? (/^UC/.test(c) && c.length === 24 ? c : "UC" + c) : "",
        list: x.split("<entry>").slice(1).map((e) => ({ id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1] || "", title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ""),
          at: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || "", short: /\/shorts\//.test(e) || /#shorts?\b/i.test(e.slice(0, 600)) })).filter((v) => v.id && v.title) };
    }
    await r?.body?.cancel();
    if (!n) await new Promise((z) => setTimeout(z, 400));
  }
  return null;
}
// "WKBW TV | Buffalo, NY" -> "WKBW TV"; an all-small-letters call sign is written in capitals
function tidy(n: string): string { const by = n.split(/ [|\/] /)[0].replace(/ - .*(Mo\.|Coast)$/, "").trim(); return /^[kw][a-z]{2,3}$/.test(by) ? by.toUpperCase() : by; }
function miles(a: number, b: number, c: number, d: number): number {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(h));
}

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("Origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "GET") return new Response("Not allowed", { status: 405, headers: h });
  const p = new URL(req.url).searchParams, lat = parseFloat(p.get("lat") || ""), lon = parseFloat(p.get("lon") || "");
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return new Response(JSON.stringify({ error: "place" }), { status: 400, headers: h });
  const all = STATIONS.map(([q, a, b]) => ({ q, mi: Math.round(miles(lat, lon, a, b)) })).sort((a, b) => a.mi - b.mi);
  const near = all[0].mi <= 75, reach = Math.min(75, Math.max(45, all[0].mi + 20));      // the closest TV city, not the next one over
  let pick = near ? all.filter((s) => s.mi <= reach).slice(0, 8) : [];
  if (!near) pick = all.filter((s) => s.mi <= 200).slice(0, 3);      // out in the country: the closest TV cities
  const F = await feeds(pick.map((s) => s.q)), seen = new Set<string>();
  const got = pick.map((s) => { const f = F.get(s.q)!, id = s.q.replace("channel_id=", ""), by = tidy(f.name) || LIVE[id] || ""; return { mi: s.mi, t: f.t, by, ch: f.ch || (LIVE[id] ? id : ""), items: f.list.filter((v) => !v.short && Date.now() - Date.parse(v.at) < 3 * 864e5).map((v): Clip => ({ id: v.id, title: v.title, by, at: v.at })) }; });
  const items = got.flatMap((g) => g.items.slice(0, 15).map((v) => ({ ...v, mi: g.mi }))).filter((v) => !seen.has(v.id) && seen.add(v.id)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 80);
  return new Response(JSON.stringify({ near, down: pick.length > 0 && !items.length, stations: got.filter((g) => g.items.length || LIVE[g.ch]).map((g) => ({ by: g.by, mi: g.mi, ch: g.ch })), items, at: new Date(Math.min(Date.now(), ...got.filter((g) => g.t).map((g) => g.t))).toISOString() }),
    { headers: { ...h, "Cache-Control": items.length ? "public, max-age=600" : "no-store" } });
});
