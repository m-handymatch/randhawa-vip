// localconnect.site: a short daily Wellness digest written by Claude from the saved health headlines.
//
// Once per day (Pacific date) the first visitor's request has Claude read the numbered headlines in
// health_news_cache (titles + outlet only, no article text) and sort them into five set topics. The digest
// may only restate what the headlines say, credits the outlets, links every point to its stories, and
// gives no medical advice. It is saved in wellness_digest; later visitors get the saved copy.
// Needs the secret ANTHROPIC_API_KEY. Model: WELLNESS_MODEL (default claude-haiku-5-5).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

const MODEL = Deno.env.get("WELLNESS_MODEL") ?? "claude-haiku-5-5";
const MAX_HEADLINES = 60;
// The five fixed topics, always shown in this order.
const TOPICS = [
  { id: "symptoms", heading: "Symptoms & illness", about: "possible causes of fatigue, headaches or stomach issues, and contagious illnesses such as flu, COVID-19, RSV, colds and stomach bugs" },
  { id: "mental", heading: "Mental health", about: "anxiety, depression, ADHD, stress, loneliness and sleep problems" },
  { id: "weight", heading: "Weight loss & medications", about: "diet, exercise, weight loss, and GLP-1 drugs such as Ozempic, Wegovy, Mounjaro and Zepbound: who can get them, side effects, costs and insurance coverage" },
  { id: "prevent", heading: "Prevention & wellness", about: "routine screenings and checkups, vaccines, hydration, nutrition and healthy daily habits" },
  { id: "chronic", heading: "Managing chronic conditions", about: "high blood pressure, high cholesterol, diabetes and A1C, heart disease and other long-term conditions" },
];
const ALLOWED_ORIGINS = new Set(["https://localconnect.site", "https://www.localconnect.site"]);
const NAMES: Record<string, string> = {
  epoch: "The Epoch Times", npr: "NPR", fox: "Fox News", cbs: "CBS News", abc: "ABC News",
  sciencedaily: "ScienceDaily", kff: "KFF Health News",
};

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
function todayPT(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

type Ref = { n: number; title: string; source: string; link: string; image?: string | null };
type Digest = { intro: string; sections: { topic: string; heading: string; text: string; refs: number[] }[]; refs: Ref[] };

const SYSTEM = `You write a short daily wellness digest for a neighborhood community website.
You receive a numbered list of today's health news headlines, each with its news outlet.
The digest always has these five topics, in this order:
${TOPICS.map((t, i) => `${i + 1}. "${t.id}": ${t.heading}, covering ${t.about}`).join("\n")}

Rules:
- Put each headline that fits a topic under that topic (a headline goes under at most one topic). Skip headlines that fit none.
- For each topic write 1 to 3 plain, calm sentences that summarize what its stories report, naming the outlets ("NPR reports...", "according to CBS News...").
- If no headline fits a topic, give that topic an empty "text" and empty "refs". Never invent news to fill a topic.
- Use only what the headlines themselves say. Do not add facts, numbers, causes, study details or claims that are not in a headline.
- Neutral, non-sensational tone. No political opinions. Do not take sides when outlets differ; say what each reports.
- Do not give medical advice or tell readers what to do.
- "intro": one friendly sentence (under 25 words) about what today's health news covers.

Reply with JSON only, no other text:
{"intro": "...", "sections": [{"topic": "symptoms", "text": "...", "refs": [1, 4]}, {"topic": "mental", "text": "", "refs": []}, ...]}`;

async function write(db: SupabaseClient, day: string, apiKey: string): Promise<Digest | null> {
  const { data: rows } = await db.from("health_news_cache").select("source, items");
  const all: Ref[] = [];
  for (const r of rows ?? []) {
    for (const it of (r.items as { title: string; link: string; at: string | null; image?: string | null }[]) ?? []) {
      all.push({ n: 0, title: it.title, link: it.link, source: NAMES[r.source as string] ?? String(r.source), at: it.at, image: it.image ?? null } as Ref & { at: string | null });
    }
  }
  const list = (all as (Ref & { at: string | null })[])
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")).slice(0, MAX_HEADLINES)
    .map((r, i) => ({ n: i + 1, title: r.title, source: r.source, link: r.link, image: r.image ?? null }));
  if (list.length < 4) { console.log(`wellness-digest: only ${list.length} headlines saved`); return null; }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL, max_tokens: 8000, system: SYSTEM,
      messages: [{ role: "user", content: "Today's headlines:\n" + list.map((r) => `${r.n}. ${r.title} (${r.source})`).join("\n") }],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) { console.log(`wellness-digest: Anthropic ${res.status} ${(await res.text()).slice(0, 200)}`); return null; }
  const out = await res.json();
  const text: string = (out?.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) { console.log(`wellness-digest: no JSON (stop: ${out?.stop_reason}): ${text.slice(0, 300)}`); return null; }
  // deno-lint-ignore no-explicit-any
  let parsed: any;
  try { parsed = JSON.parse(m[0]); } catch (e) { console.log(`wellness-digest: bad JSON (stop: ${out?.stop_reason}): ${String(e).slice(0, 100)} ${m[0].slice(0, 300)}`); return null; }
  const byN = new Map(list.map((r) => [r.n, r]));
  const given = new Map<string, { text?: unknown; refs?: unknown }>();
  for (const s of Array.isArray(parsed?.sections) ? parsed.sections : []) if (s?.topic) given.set(String(s.topic), s);
  const sections = TOPICS.map((t) => {
    const s = given.get(t.id) ?? {};
    const refs = (Array.isArray(s.refs) ? s.refs : []).map(Number).filter((n: number) => byN.has(n)).slice(0, 6);
    return { topic: t.id, heading: t.heading, text: refs.length ? String(s.text ?? "").slice(0, 600).trim() : "", refs };
  });
  if (!sections.some((s) => s.refs.length)) { console.log(`wellness-digest: no usable sections: ${m[0].slice(0, 400)}`); return null; }
  const used = [...new Set(sections.flatMap((s: { refs: number[] }) => s.refs))].sort((a, b) => a - b);
  return { intro: String(parsed?.intro ?? "").slice(0, 200).trim(), sections, refs: used.map((n) => byN.get(n)!) };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return reply(405, { error: "Use GET" }, origin);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const day = todayPT();
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  const latest = async () => {
    const { data } = await db.from("wellness_digest").select("day, digest").eq("status", "ready").order("day", { ascending: false }).limit(1).maybeSingle();
    return data ? { day: data.day, digest: data.digest } : null;
  };

  const { data: row } = await db.from("wellness_digest").select("status, digest, updated_at").eq("day", day).maybeSingle();
  if (row?.status === "ready") return reply(200, { day, digest: row.digest, configured: true }, origin);
  if (!apiKey) return reply(200, { configured: false, ...(await latest()) }, origin);

  // Someone else is writing today's digest (or it failed in the last hour): show the latest one.
  const age = row ? Date.now() - new Date(row.updated_at as string).getTime() : Infinity;
  if (row && ((row.status === "pending" && age < 3 * 60e3) || (row.status === "failed" && age < 60 * 60e3))) {
    return reply(200, { configured: true, writing: row.status === "pending", ...(await latest()) }, origin);
  }
  // Claim today's digest, then write it.
  const { error: claimErr } = row
    ? await db.from("wellness_digest").update({ status: "pending", updated_at: new Date().toISOString() }).eq("day", day).eq("status", row.status)
    : await db.from("wellness_digest").insert({ day, status: "pending" });
  if (claimErr) return reply(200, { configured: true, writing: true, ...(await latest()) }, origin);

  let digest: Digest | null = null;
  try { digest = await write(db, day, apiKey); } catch (err) { console.log(`wellness-digest: ${String(err).slice(0, 200)}`); }
  const now = new Date().toISOString();
  if (!digest) {
    await db.from("wellness_digest").update({ status: "failed", updated_at: now }).eq("day", day);
    return reply(200, { configured: true, ...(await latest()) }, origin);
  }
  await db.from("wellness_digest").update({ status: "ready", digest, model: MODEL, updated_at: now }).eq("day", day);
  return reply(200, { day, digest, configured: true }, origin);
});
