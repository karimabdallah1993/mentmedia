import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") || "Ment Media <onboarding@resend.dev>";
  if (!resendKey) {
    return new Response(JSON.stringify({ error: "Email provider is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  let body: any;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  const task = body?.task || {};
  const recipient = String(task.mentionEmail || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return new Response(JSON.stringify({ error: "A valid mentionEmail is required." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  const title = String(task.title || "New task").slice(0, 180);
  const project = String(task.project || task.linkedProjectName || "").slice(0, 180);
  const dueDate = String(task.dueDate || "").slice(0, 60);
  const sender = String(body?.sender_name || "Ment Team").slice(0, 120);
  const safe = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c] || c));
  const html = `<p>You have been mentioned in a Ment Media task.</p><p><strong>Task:</strong> ${safe(title)}</p>${project ? `<p><strong>Project:</strong> ${safe(project)}</p>` : ""}${dueDate ? `<p><strong>Due date:</strong> ${safe(dueDate)}</p>` : ""}<p>Sent by ${safe(sender)}.</p>`;
  const resend = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: fromEmail, to: [recipient], subject: `Ment task mention: ${title}`, html })
  });
  const result = await resend.text();
  if (!resend.ok) return new Response(JSON.stringify({ error: "Email provider rejected the message.", detail: result.slice(0, 500) }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  return new Response(JSON.stringify({ ok: true, provider: "resend" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
