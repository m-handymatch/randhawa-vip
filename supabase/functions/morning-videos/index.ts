// mylocalcircle.us: the video library of "Mornings around the world" (Jan 1): breathing, meditation and gentle movement, 2 to 30 minutes.
//   GET                        -> { items: [[id, title, by, group, minutes, language]...] }   the saved list; no visitor data is read or kept
//   POST { step: "find"|"check" } with header x-import-key, called by the database: run the next saved search, or look again at saved videos
// Uses YouTube's own Data API (YOUTUBE_KEY). Only names and numbers are saved, looked at again every week, never the video: it plays in YouTube's player.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.4";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20 }), KEY = Deno.env.get("YOUTUBE_KEY") || "", API = "https://www.googleapis.com/youtube/v3/";
const send = (b: unknown, s = 200, age = 0) => new Response(JSON.stringify(b), { status: s, headers: { "Access-Control-Allow-Origin": "https://mylocalcircle.us", "Content-Type": "application/json", "Cache-Control": age ? `public, max-age=${age}` : "no-store" } });
// deno-lint-ignore no-explicit-any
type Any = any;
async function yt(path: string, q: Record<string, string>): Promise<Any> {
  const r = await fetch(API + path + "?" + new URLSearchParams({ ...q, key: KEY }), { signal: AbortSignal.timeout(15000) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(String(d?.error?.errors?.[0]?.reason || r.status)); return d;
}
const plain = (s: string) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u200d\ufe0f★☆✨►▶]/gu, "").replace(/\s*[|｜•]\s*/g, " · ").replace(/\s+/g, " ").replace(/^[\s·\-–:]+|[\s·\-–:,]+$/g, "").trim();
const mins = (d: string) => { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || ""); return m ? (+(m[1] || 0)) * 60 + +(m[2] || 0) + (+(m[3] || 0)) / 60 : 0; };
// no cures, diets, sleep tapes, promises of money or magic, news, shorts or trailers; and no country labels the page leaves out on purpose
const NO = /\b(cure[sd]?|heals?|healed|healing|detox\w*|debloat\w*|lymph\w*|meridians?|blood|immun\w*|kumbha\w*|frequency|vibrations?|hz|dna|younger|anti.?aging|cancer|diabet\w*|tumou?r|thyroid|blood pressure|cholesterol|lose|weight|fat|belly|slim\w*|sleep\w*|insomnia|hours?|manifest\w*|money|wealth|rich|attract\w*|miracle\w*|third eye|kundalini|astral|sex\w*|orgasm\w*|erect\w*|live ?stream|podcast|ep(isode)?\.? ?\d+|trailer|reaction|review|vlog|prank|shorts?|asmr|trump|biden|modi|jesus|christ|allah|quran|bible|prayers?|satan|india\w*|chin(a|ese)|adelgaz\w*|dormir|dinero|emagrec\w*|dinheiro|maigrir|argent|sommeil)\b|24\/7|减肥|睡/i;
const YES: Record<string, RegExp> = {
  b: /breath|pranayam|nadi|bhramari|respira|souffle|呼吸|호흡|प्राणायाम/i, s: /meditat|mindful|zazen|zen\b|body scan|nidra|metta|loving.?kindness|vipassana|anapana|zhan zhuang|standing|stillness|medita|冥想|坐禅|명상|ध्यान/i,
  m: /yoga|stretch|tai ?chi|taiji|qi ?gong|chi kung|ba ?duan|brocade|wu ?qin|five animal|taiso|体操|체조|salutation|namaskar|ruesi|reusi|rusi|tibetan|movement|mobility|warm ?up|exercise|workout|routine|estira|pausa|alonga|étirement|gym/i };
function keep(v: Any, grp: string): Any | null {
  const t = plain(String(v?.snippet?.title || "")), m = mins(v?.contentDetails?.duration), n = +(v?.statistics?.viewCount || 0), lang = String(v?.snippet?.defaultAudioLanguage || v?.snippet?.defaultLanguage || "").slice(0, 2).toLowerCase() || null;
  if (!t || t.length < 6 || t.length > 120 || m < 1.8 || m > 31 || n < 15000 || !v?.status?.embeddable || v?.status?.privacyStatus !== "public" || v?.contentDetails?.contentRating?.ytRating || v?.status?.madeForKids || (v?.snippet?.liveBroadcastContent || "none") !== "none") return null;
  if (NO.test(t) || NO.test(String(v?.snippet?.channelTitle || "")) || !YES[grp]?.test(t)) return null; const reg = v?.contentDetails?.regionRestriction; if (reg && ((reg.allowed && !reg.allowed.includes("US")) || reg.blocked?.includes("US"))) return null;
  return { id: v.id, title: t, by: plain(String(v.snippet.channelTitle || "")).slice(0, 60), channel: v.snippet.channelId, grp, minutes: Math.max(1, Math.round(m)), lang, views: n };
}
const look = async (ids: string[]) => (await yt("videos", { part: "snippet,contentDetails,status,statistics", id: ids.join(","), maxResults: "50" })).items || [];
async function find() {
  const [q] = await sql`select * from private.morning_searches where (done_at is null or done_at < now() - interval '25 days') and (tried_at is null or tried_at < now() - interval '50 minutes') order by done_at nulls first, id limit 1`; if (!q) return { done: "all searches are fresh" }; await sql`update private.morning_searches set tried_at = now() where id = ${q.id}`;
  const d = await yt("search", { part: "id", q: q.q, type: "video", videoEmbeddable: "true", videoDuration: q.len || "medium", maxResults: "50", safeSearch: "strict", relevanceLanguage: q.lang || "en", regionCode: "US" }), ids = (d.items || []).map((i: Any) => i?.id?.videoId).filter((i: string) => /^[\w-]{11}$/.test(i || "")); let n = 0;
  if (ids.length) for (const v of await look(ids)) { const k = keep(v, q.grp); if (!k) continue; n++; await sql`insert into private.morning_videos (id, title, by, channel, grp, minutes, lang, views, q) values (${k.id}, ${k.title}, ${k.by}, ${k.channel}, ${k.grp}, ${k.minutes}, ${k.lang || q.lang}, ${k.views}, ${q.id}) on conflict (id) do update set title = excluded.title, by = excluded.by, minutes = excluded.minutes, views = excluded.views, seen_at = now()`; }
  await sql`update private.morning_searches set done_at = now(), n = ${n} where id = ${q.id}`; return { q: q.q, found: ids.length, kept: n };
}
async function check() {   // YouTube asks for saved details to be looked at again within 30 days; videos that went away leave the list
  const L = await sql`select id, grp from private.morning_videos where seen_at < now() - interval '6 days' order by seen_at limit 50`; if (!L.length) return { done: "all fresh" }; const got = new Map((await look(L.map((r) => r.id))).map((v: Any) => [v.id, v])); let gone = 0;
  for (const r of L) { const k = keep(got.get(r.id), r.grp); if (k) await sql`update private.morning_videos set title = ${k.title}, by = ${k.by}, minutes = ${k.minutes}, views = ${k.views}, seen_at = now() where id = ${r.id}`; else { gone++; await sql`delete from private.morning_videos where id = ${r.id}`; } } return { checked: L.length, gone };
}
let memo: { at: number; b: unknown } | null = null;
Deno.serve(async (req) => {
  try {
    if (req.method === "POST") { const [k] = await sql`select value from private.app_settings where key = 'morning_key'`; if (!k?.value || req.headers.get("x-import-key") !== k.value) return send({ error: "no" }, 401); const b = await req.json().catch(() => ({})); try { return send(b.step === "check" ? await check() : await find()); } catch (e) { return send({ error: String((e as Error).message).slice(0, 120) }, 502); } }
    if (req.method !== "GET") return send({ error: "method" }, 405);
    if (!memo || Date.now() - memo.at > 10 * 60e3) {   // at most five from one channel; the groups take turns, most watched first
      const r = await sql`with c as (select *, row_number() over (partition by channel order by views desc) k from private.morning_videos), g as (select *, row_number() over (partition by grp order by views desc) o from c where k <= 5) select id, title, by, grp, minutes, lang from g order by o, grp limit 1200`; memo = { at: Date.now(), b: { items: r.filter((v) => !NO.test(v.title) && !NO.test(v.by)).map((v) => [v.id, v.title, v.by, v.grp, v.minutes, v.lang]) } };
    } return send(memo.b, 200, 1800);
  } catch (e) { console.error("morning-videos", String((e as Error).message || e).slice(0, 200)); return send({ items: [] }, 502); }
});
