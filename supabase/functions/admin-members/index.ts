// Admin page (mandeepsr.us): delete a member's account, or set a new password for them.
// Only site admins can call it (their sign-in token is checked against public.admins).
//
//   POST { action: "delete",   user_id }            -> removes the account and everything tied to it
//   POST { action: "password", user_id, password }  -> sets a new password (8+ characters)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ALLOWED = new Set(["https://mandeepsr.us", "https://www.mandeepsr.us"]);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && (ALLOWED.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin)) ? origin : "https://mandeepsr.us",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Vary": "Origin",
});
const reply = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const input = await req.json().catch(() => ({}));
  const id = String(input.user_id ?? "");
  if (!UUID.test(id)) return reply(400, { error: "Unknown member" }, origin);
  const { data: target, error: findErr } = await db.auth.admin.getUserById(id);
  if (findErr || !target?.user) return reply(404, { error: "That account no longer exists" }, origin);
  const email = target.user.email ?? "";

  if (input.action === "delete") {
    if (id === who.user.id) return reply(400, { error: "You can't delete your own account here" }, origin);
    const { data: isAdmin } = await db.from("admins").select("user_id").eq("user_id", id).maybeSingle();
    if (isAdmin) return reply(400, { error: "That member is an admin. Remove their admin role first." }, origin);
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) return reply(500, { error: error.message }, origin);
    await db.from("access_log").insert({ event: "account_deleted", outcome: "ok", email: email.toLowerCase(), detail: "Deleted on the admin page by " + (who.user.email ?? "an admin") }).then(() => {}, () => {});
    return reply(200, { ok: true }, origin);
  }

  if (input.action === "password") {
    const pw = String(input.password ?? "");
    if (pw.length < 8) return reply(400, { error: "Use at least 8 characters" }, origin);
    if (pw.length > 72) return reply(400, { error: "Use 72 characters or fewer" }, origin);
    const { error } = await db.auth.admin.updateUserById(id, { password: pw });
    if (error) return reply(400, { error: error.message }, origin);
    await db.from("access_log").insert({ event: "password_changed", outcome: "ok", user_id: id, email: email.toLowerCase(), detail: "Set on the admin page by " + (who.user.email ?? "an admin") }).then(() => {}, () => {});
    return reply(200, { ok: true }, origin);
  }

  return reply(400, { error: "Unknown action" }, origin);
});
