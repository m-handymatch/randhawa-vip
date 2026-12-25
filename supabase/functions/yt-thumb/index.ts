// mylocalcircle.us: YouTube preview pictures, fetched by our server so visitors' browsers never contact
// Google until they press play. GET ?id=<11-char video id>&s=mq|hq. Only image bytes are passed on;
// nothing about the visitor is read, logged or forwarded.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SIZES = new Set(["mq", "hq"]);

Deno.serve(async (req) => {
  if (req.method !== "GET") return new Response("Not allowed", { status: 405 });
  const u = new URL(req.url), id = u.searchParams.get("id") || "", s = u.searchParams.get("s") || "mq";
  if (!/^[\w-]{11}$/.test(id) || !SIZES.has(s)) return new Response("Bad request", { status: 400 });
  const r = await fetch(`https://i.ytimg.com/vi/${id}/${s}default.jpg`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!r || !r.ok || !(r.headers.get("content-type") || "").startsWith("image/")) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  return new Response(r.body, {
    headers: { "Content-Type": r.headers.get("content-type")!, "Cache-Control": "public, max-age=604800, immutable", "Access-Control-Allow-Origin": "*" },
  });
});
