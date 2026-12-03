// Emails Sift's owner the moment someone files a report, so it can be handled within
// the 24 hours the Terms of Use promise (App Store guideline 1.2). Called by the
// report_hook() trigger in supabase/2026-12-report-alert.sql on every insert into
// reports.
//
// Deploy with:  supabase functions deploy report-alert --no-verify-jwt
// (the trigger calls it without a user token). Safe for the same reasons as `push`:
// the payload is never trusted (the report is read again with the service role) and
// each report is logged in push_log before sending, so it is emailed at most once.
//
// Secrets (Project Settings → Edge Functions → Secrets):
//   RESEND_API_KEY  — from resend.com → API Keys
//   ALERT_EMAIL     — where alerts go. Without a verified domain, Resend only delivers
//                     to the email address the Resend account was created with.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const PROJECT = "dqteepkjhnlidjireelt";

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

async function who(id: string) {
  const { data } = await db.from("profiles").select("username").eq("id", id).maybeSingle();
  return data?.username ? "@" + data.username : "(no username) " + id;
}

Deno.serve(async req => {
  let body: { table?: string; record?: { id?: number | string } };
  try { body = await req.json(); } catch { return json({ skipped: "bad body" }, 400); }
  if (body.table !== "reports" || body.record?.id == null) return json({ skipped: "not a report" });

  const { data: r } = await db.from("reports").select("id,reporter,reported,reason,created_at")
    .eq("id", body.record.id).maybeSingle();
  if (!r) return json({ skipped: "no such report" });

  // Once per report, even if the function is called by hand.
  const { error: dup } = await db.from("push_log").insert({ key: "report-email:" + r.id, sender: r.reporter, recipient: r.reported });
  if (dup) return json({ skipped: "already emailed" });

  const key = Deno.env.get("RESEND_API_KEY"), to = Deno.env.get("ALERT_EMAIL");
  if (!key || !to) {
    await db.from("push_log").delete().eq("key", "report-email:" + r.id);   // so a later retry can still send it
    return json({ skipped: "RESEND_API_KEY or ALERT_EMAIL not set" });
  }

  const [reporter, reported, { count }] = await Promise.all([
    who(r.reporter),
    who(r.reported),
    db.from("reports").select("id", { count: "exact", head: true }).eq("reported", r.reported),
  ]);
  const table = `https://supabase.com/dashboard/project/${PROJECT}/editor`;
  const html = `
<p><b>${esc(reporter)}</b> reported <b>${esc(reported)}</b> in Sift.</p>
<p>Reason: ${esc(String(r.reason))}<br>Time: ${esc(new Date(r.created_at).toUTCString())}<br>
Reports against ${esc(reported)} so far: ${count ?? 1}</p>
<p>The Terms of Use promise a review within 24 hours. Look at their username, deck names and
the decks they sent, and if they broke the terms, delete their account
(Supabase → Authentication → Users).</p>
<p><a href="${table}">Open the reports table</a> · report #${r.id}<br>
Reported user id: ${esc(r.reported)}</p>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("ALERT_FROM") || "Sift reports <onboarding@resend.dev>",
      to: [to],
      subject: `Sift: ${reported} was reported`,
      html,
    }),
  });
  if (!res.ok) {
    await db.from("push_log").delete().eq("key", "report-email:" + r.id);
    return json({ error: "resend " + res.status, detail: (await res.text()).slice(0, 300) }, 502);
  }
  return json({ emailed: 1 });
});
