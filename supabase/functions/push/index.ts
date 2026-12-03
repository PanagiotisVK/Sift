// Sends Sift's push notifications through Apple (APNs). Called by the push_hook()
// trigger in supabase/2026-12-push-1.1.sql on every insert into deck_sends,
// deck_results and friendships.
//
// Deploy with:  supabase functions deploy push --no-verify-jwt
// (the trigger calls it without a user token). That is safe because the payload is
// never trusted: the row is read again here with the service role, and each event is
// logged in push_log before sending, so calling this by hand can at most repeat
// nothing.
//
// Secrets (Project Settings → Edge Functions → Secrets):
//   APPLE_TEAM_ID      — already set for apple-token
//   APNS_KEY_ID        — the ID of a key with "Apple Push Notifications service" ticked
//   APNS_PRIVATE_KEY   — the FULL contents of that key's .p8 file
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
//
// Only usernames and counts go into a notification: never deck titles or anything
// else a person typed (Guideline 1.2).
import { createClient } from "npm:@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "npm:jose@5";

const TOPIC = "com.pvk.sift";
const PER_HOUR = 8;   // most pushes one person can cause another in an hour

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

let jwt: { token: string; at: number } | null = null;
async function apnsToken(): Promise<string> {
  // Apple wants the token refreshed at most every 20 min and at least every 60.
  if (jwt && Date.now() - jwt.at < 40 * 60e3) return jwt.token;
  const pem = (Deno.env.get("APNS_PRIVATE_KEY") || "").replace(/\\n/g, "\n").trim();
  const key = await importPKCS8(pem, "ES256");
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: Deno.env.get("APNS_KEY_ID")! })
    .setIssuer(Deno.env.get("APPLE_TEAM_ID")!)
    .setIssuedAt()
    .sign(key);
  jwt = { token, at: Date.now() };
  return token;
}

type Push = { to: string; from: string; key: string; title: string; body: string; data: Record<string, string> };

async function username(id: string): Promise<string | null> {
  const { data } = await db.from("profiles").select("username").eq("id", id).maybeSingle();
  return data?.username ?? null;
}
async function blocked(a: string, b: string): Promise<boolean> {
  const { data } = await db.from("blocks").select("blocker")
    .or(`and(blocker.eq.${a},blocked.eq.${b}),and(blocker.eq.${b},blocked.eq.${a})`).limit(1);
  return !!(data && data.length);
}

// Work out the notification from the row as it is in the database now.
async function plan(table: string, rec: Record<string, unknown>): Promise<Push | null> {
  if (table === "deck_sends") {
    const { data: s } = await db.from("deck_sends").select("id,deck_id,sender,recipient").eq("id", String(rec.id)).maybeSingle();
    if (!s) return null;
    const [{ data: d }, who] = await Promise.all([
      db.from("decks").select("tracks").eq("id", s.deck_id).maybeSingle(),
      username(s.sender),
    ]);
    if (!who) return null;
    const n = Array.isArray(d?.tracks) ? d!.tracks.length : 0;
    return {
      to: s.recipient, from: s.sender, key: "send:" + s.id,
      title: `@${who} sent you ${n === 1 ? "a song" : n + " songs"}`,
      body: n === 1 ? "Tap to hear it." : "Tap to swipe through them.",
      data: { type: "deck", deck: String(s.deck_id), send: String(s.id) },
    };
  }
  if (table === "deck_results") {
    const { data: r } = await db.from("deck_results").select("deck_id,swiper,loved")
      .eq("deck_id", String(rec.deck_id)).eq("swiper", String(rec.swiper)).maybeSingle();
    if (!r) return null;
    const { data: d } = await db.from("decks").select("owner").eq("id", r.deck_id).maybeSingle();
    if (!d || d.owner === r.swiper) return null;
    const who = await username(r.swiper);   // not swiper_name: that one the swiper's app writes
    if (!who) return null;
    const n = Array.isArray(r.loved) ? r.loved.length : 0;
    return {
      to: d.owner, from: r.swiper, key: `result:${r.deck_id}:${r.swiper}`,
      title: n ? `@${who} loved ${n === 1 ? "1 of your songs" : n + " of your songs"} 🔥` : `@${who} swiped your songs`,
      body: n ? "See which ones landed." : "None landed this time. Try another!",
      data: { type: "friends" },
    };
  }
  if (table === "friendships") {
    const { data: f } = await db.from("friendships").select("user_id,friend_id,status")
      .eq("user_id", String(rec.user_id)).eq("friend_id", String(rec.friend_id)).maybeSingle();
    if (!f) return null;
    const who = await username(f.user_id);
    if (!who) return null;
    if (f.status === "pending") {
      return {
        to: f.friend_id, from: f.user_id, key: `req:${f.user_id}:${f.friend_id}`,
        title: `@${who} wants to be friends`, body: "Accept to swap songs and compare tastes.",
        data: { type: "friends" },
      };
    }
    // Accepting a request inserts the accepter's own row; the requester's row exists already.
    const { data: back } = await db.from("friendships").select("status")
      .eq("user_id", f.friend_id).eq("friend_id", f.user_id).maybeSingle();
    if (!back) return null;
    return {
      to: f.friend_id, from: f.user_id, key: `ok:${f.user_id}:${f.friend_id}`,
      title: `@${who} accepted your friend request 🤝`, body: "Send them a song.",
      data: { type: "friends" },
    };
  }
  return null;
}

async function send(p: Push): Promise<number> {
  const { data: tokens } = await db.from("push_tokens").select("token,env").eq("user_id", p.to);
  if (!tokens || !tokens.length) return 0;
  const auth = await apnsToken();
  // thread-id: iOS stacks notifications from the same friend into one group (1.1)
  const payload = JSON.stringify({ aps: { alert: { title: p.title, body: p.body }, sound: "default", "thread-id": "from-" + p.from }, ...p.data });
  let sent = 0;
  await Promise.all(tokens.map(async (t: { token: string; env: string }) => {
    const host = t.env === "sandbox" ? "api.sandbox.push.apple.com" : "api.push.apple.com";
    const res = await fetch(`https://${host}/3/device/${t.token}`, {
      method: "POST",
      headers: {
        authorization: "bearer " + auth, "apns-topic": TOPIC, "apns-push-type": "alert",
        "apns-priority": "10", "content-type": "application/json",
      },
      body: payload,
    });
    if (res.ok) { sent++; return; }
    const why = await res.text();
    // The app was deleted or the token is stale: forget it.
    if (res.status === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(why)) {
      await db.from("push_tokens").delete().eq("token", t.token);
    } else console.error("apns", res.status, why);
  }));
  return sent;
}

Deno.serve(async (req) => {
  try {
    const { table, record } = await req.json();
    if (!table || !record) return new Response("no event", { status: 400 });
    const p = await plan(String(table), record);
    if (!p || p.to === p.from) return Response.json({ skipped: "nothing to send" });
    if (await blocked(p.to, p.from)) return Response.json({ skipped: "blocked" });
    const hourAgo = new Date(Date.now() - 3600e3).toISOString();
    const { count } = await db.from("push_log").select("key", { count: "exact", head: true })
      .eq("sender", p.from).eq("recipient", p.to).gt("at", hourAgo);
    if ((count ?? 0) >= PER_HOUR) return Response.json({ skipped: "rate limit" });
    // Claim the event first: a duplicate key means it was pushed already.
    const { error } = await db.from("push_log").insert({ key: p.key, sender: p.from, recipient: p.to });
    if (error) return Response.json({ skipped: "already sent" });
    return Response.json({ sent: await send(p) });
  } catch (e) {
    console.error(e);
    return new Response(String((e as Error)?.message || e), { status: 500 });
  }
});
