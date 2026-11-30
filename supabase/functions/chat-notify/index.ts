// chat-notify: emails for page chats (contact-form conversations on member pages).
// Called by the database (private.chat_notify via pg_net) with header x-chat-key:
//   kind "visitor": someone wrote to a page owner -> email the owner (with the message and a link to reply).
//   kind "owner":   the owner replied             -> email the visitor (if they gave an email) with a link back
//                                                    to the conversation on the owner's page.
// Sends through Resend (secret RESEND_API_KEY; optional DIGEST_FROM). Without the key it does nothing.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const para = (s: string) => esc(s).replace(/\n/g, "<br>");

function shell(title: string, inner: string) {
  return `<!doctype html><html><body style="margin:0;background:#EEF3EF;font-family:Arial,Helvetica,sans-serif;color:#14284B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:linear-gradient(120deg,#E0892B,#E2557A);background-color:#E2557A;padding:18px 24px;color:#fff;font-size:20px;font-weight:bold">${esc(title)}</td></tr>
<tr><td style="padding:22px 24px;font-size:16px;line-height:1.55">${inner}</td></tr>
<tr><td style="padding:14px 24px 22px;font-size:12px;color:#64748B">Sent by localconnect.site. Please don't share personal details you wouldn't want a stranger to have.</td></tr>
</table></td></tr></table></body></html>`;
}
const button = (href: string, text: string) =>
  `<p style="margin:22px 0 4px"><a href="${esc(href)}" style="display:inline-block;background:#1E6B47;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${esc(text)}</a></p>`;
const quote = (s: string) => `<div style="margin:14px 0;padding:12px 16px;background:#F3F7F4;border-left:4px solid #1F8A84;border-radius:8px">${para(s)}</div>`;

Deno.serve(async (req) => {
  const key = req.headers.get("x-chat-key");
  if (!key) return new Response("not allowed", { status: 401 });
  const { lead, reply, kind } = await req.json().catch(() => ({}));
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: m, error } = await db.rpc("chat_mail_info", { p_key: key, p_lead: lead, p_reply: reply ?? null });
  if (error || !m) return new Response("not allowed", { status: 401 });
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return new Response(JSON.stringify({ configured: false }), { headers: { "Content-Type": "application/json" } });

  const page = `https://${m.slug}.localconnect.site/`;
  let to: string | null, subject: string, html: string, replyTo: string | undefined;
  if (kind === "owner") {
    if (!m.visitor_email || !m.reply) return new Response(JSON.stringify({ skipped: "no visitor email" }));
    to = m.visitor_email;
    subject = `${m.owner_title} replied to your message`;
    const link = `${page}?chat=${m.lead}&t=${m.token}#contact`;
    html = shell(`${m.owner_title} replied`, `<p>Hi ${esc(m.visitor_name)},</p><p><b>${esc(m.owner_title)}</b> answered your message on their page:</p>${quote(m.reply.body)}${button(link, "Open the conversation")}<p style="font-size:13px;color:#64748B">Reply from that page; this email address doesn't receive replies.</p>`);
  } else {
    to = m.owner_email;
    const body = m.reply?.body ?? m.first;
    subject = `New message from ${m.visitor_name} on your page`;
    const contact = [m.visitor_email && `Email: ${esc(m.visitor_email)}`, m.visitor_phone && `Phone: ${esc(m.visitor_phone)}`].filter(Boolean).join("<br>");
    html = shell("New message on your page", `<p><b>${esc(m.visitor_name)}</b> wrote to you on <a href="${esc(page)}">${esc(m.slug)}.localconnect.site</a>:</p>${quote(body)}${contact ? `<p style="font-size:14px">${contact}</p>` : ""}${button("https://localconnect.site/?messages=1", "Reply in Messages")}`);
    if (m.visitor_email) replyTo = m.visitor_email;
  }
  if (!to) return new Response(JSON.stringify({ skipped: "no address" }));
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("DIGEST_FROM") ?? "LocalConnect <hello@localconnect.site>", to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    signal: AbortSignal.timeout(15000),
  }).catch((e) => { console.log("chat-notify:", String(e).slice(0, 160)); return null; });
  if (!res?.ok) console.log(`chat-notify: resend ${res?.status}: ${(await res?.text().catch(() => ""))?.slice(0, 200)}`);
  return new Response(JSON.stringify({ sent: !!res?.ok }), { headers: { "Content-Type": "application/json" } });
});
