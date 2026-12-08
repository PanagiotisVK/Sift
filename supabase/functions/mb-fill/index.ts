// Fills Sift's shared MusicBrainz store (supabase/2026-12-mb-store.sql).
//
// Phones read artist names, aliases and genre tags from mb_artist / mb_name before they
// ask MusicBrainz (one request a second per IP, often "busy"), and ask for what was
// missing through mb_want_add(). This worker fetches those artists from MusicBrainz
// itself, so phones never write what other users read.
//
// pg_cron calls it every minute. Deploy with "Verify JWT" OFF (the cron call carries no
// user token). Calling it by hand is harmless: a run first takes a 70-second lease, so
// however often it's called, MusicBrainz sees at most one request a second from us.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const MB = "https://musicbrainz.org/ws/2/";
// MusicBrainz asks every client to say who it is and how to reach them.
const UA = "Sift/1.1.3 ( https://siftmusic.app ; hello@siftmusic.app )";
const RUN_MS = 45_000;   // cron fires every minute; the lease lasts 70 s
const GAP_MS = 1100;     // one request a second, with a margin
const FRESH_MS = 90 * 864e5;

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// The app's nameKey(), character for character: the phone looks names up by this key.
const nameKey = (s: string) => (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const hasLatin = (s: string) => /[a-z]/.test((s || "").normalize("NFKD").toLowerCase());

class Busy extends Error {}
let lastCall = 0;
// deno-lint-ignore no-explicit-any
async function mb(path: string, params: Record<string, string | number>): Promise<any | null> {
  const qs = Object.entries(params).map(([k, v]) => k + "=" + encodeURIComponent(String(v))).join("&");
  for (let i = 0; i < 3; i++) {
    const wait = lastCall + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    try {
      const r = await fetch(MB + path + "?" + qs, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (r.ok) return await r.json();
      if (r.status !== 503 && r.status !== 429) return null;   // a real "no", not "busy"
    } catch (_) { /* network: treat as busy */ }
    await sleep(1500 * (i + 1));
  }
  throw new Busy("MusicBrainz busy");   // stop this run; what's left stays queued
}

Deno.serve(async () => {
  const { data: got, error: leaseErr } = await db.rpc("mb_fill_take_lease");
  if (leaseErr) return Response.json({ ok: false, error: leaseErr.message }, { status: 500 });
  if (!got) return Response.json({ ok: true, skipped: "another run holds the lease" });

  const t0 = Date.now();
  const done = { artists: 0, missing: 0, names: 0, batches: 0 };
  let stopped: string | null = null;
  try {
    while (Date.now() - t0 < RUN_MS) {
      const { data: want, error } = await db.from("mb_want").select("mbid,seed")
        .order("requested_at").limit(100);
      if (error) throw error;
      if (!want || !want.length) break;
      done.batches++;
      const ids = want.map((w) => w.mbid as string);
      const now = new Date().toISOString();
      const since = new Date(Date.now() - FRESH_MS).toISOString();

      // deno-lint-ignore no-explicit-any
      const artist = new Map<string, any>();
      const { data: have, error: haveErr } = await db.from("mb_artist").select("mbid,data")
        .in("mbid", ids).gte("fetched_at", since);
      if (haveErr) throw haveErr;
      (have || []).forEach((r) => artist.set(r.mbid, r.data));

      // Everything not fresh in the store: one batched search, up to 100 artists at once.
      const need = ids.filter((id) => !artist.has(id));
      if (need.length) {
        const d = await mb("artist/", { query: "arid:(" + need.join(" OR ") + ")", fmt: "json", limit: 100 });
        if (d) {
          // deno-lint-ignore no-explicit-any
          const byId = new Map(((d.artists || []) as any[]).map((a) => [a.id, a]));
          const rows = need.map((id) => {
            const a = byId.get(id) || null;   // absent: merged or deleted on MusicBrainz
            if (a) done.artists++; else done.missing++;
            artist.set(id, a);
            return { mbid: id, data: a, fetched_at: now };
          });
          const { error: upErr } = await db.from("mb_artist").upsert(rows);
          if (upErr) throw upErr;
        } else {
          // MusicBrainz refused the query outright (not busy). Drop these requests
          // rather than retry them forever; a phone will ask again if it still needs them.
          need.forEach((id) => artist.set(id, undefined));
        }
      }

      // Seeds: also store the name search, keyed the way the phone looks it up.
      const finished = new Set(want.filter((w) => !w.seed).map((w) => w.mbid as string));
      for (const w of want.filter((w) => w.seed)) {
        if (Date.now() - t0 >= RUN_MS) break;   // leave the rest queued for the next run
        const a = artist.get(w.mbid);
        const key = a && a.name ? nameKey(a.name) : "";
        if (key) {
          const { data: nm } = await db.from("mb_name").select("key").eq("key", key)
            .gte("fetched_at", since).maybeSingle();
          if (!nm) {
            const s = await mb("artist/", { query: 'artist:"' + String(a.name).replace(/"/g, "") + '"', fmt: "json", limit: 5 });
            if (s) {
              const { error: nErr } = await db.from("mb_name").upsert({ key, data: s, fetched_at: now });
              if (nErr) throw nErr;
              done.names++;
              // Γιώργος Νταλάρας is typed as "George Dalaras": file the same answer under
              // the Latin aliases too, without displacing another artist's own name.
              if (!hasLatin(a.name)) {
                // deno-lint-ignore no-explicit-any
                const keys = [...new Set(((a.aliases || []) as any[]).map((x) => x.name).filter(hasLatin).map(nameKey))]
                  .filter((k) => k && k !== key).slice(0, 3);
                if (keys.length) {
                  await db.from("mb_name").upsert(keys.map((k) => ({ key: k, data: s, fetched_at: now })),
                    { onConflict: "key", ignoreDuplicates: true });
                }
              }
            }
          }
        }
        finished.add(w.mbid);
      }
      const { error: delErr } = await db.from("mb_want").delete().in("mbid", [...finished]);
      if (delErr) throw delErr;
    }
  } catch (e) {
    stopped = e instanceof Busy ? "MusicBrainz busy" : String((e as Error).message || e);
    console.error("mb-fill stopped:", stopped);
  } finally {
    // Hand the lease back so the next minute's run can start on time.
    await db.from("mb_fill_lease").update({ lease_until: new Date().toISOString() }).eq("id", 1);
  }
  return Response.json({ ok: !stopped || stopped === "MusicBrainz busy", ...done, stopped, ms: Date.now() - t0 });
});
