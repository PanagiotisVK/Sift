// Records a real run of Sift's web build for an "If you like ___" post:
// types the seed artists into onboarding, starts the deck, loves or skips each card,
// and saves (a) every screen frame with its time, (b) the songs Sift actually served,
// (c) a full-resolution capture of one card. make-video.py turns (a) into the video and
// render.js turns (b) and (c) into the carousel. Nothing here is typed in by hand:
// the songs are whatever the engine served on this run.
//
//   node design/social/src/record.js "Fred again..|Four Tet" <outDir> [cards=8]
//   A seed written "genre:House" picks that genre chip instead of typing an artist, so a
//   commenter's "2 artists or genres" works in any mix ("genre:Afro House|Black Coffee").
//
// The app runs from this checkout, so it is the code on the current branch.
const { spawn } = require("child_process");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");

const ROOT = path.resolve(__dirname, "../../..");
const SEEDS = (process.argv[2] || "Fred again..|Four Tet").split("|");
const OUT = path.resolve(process.argv[3] || path.join(os.tmpdir(), "sift-rec"));
const CARDS = +(process.argv[4] || 8);
const PORT = 8783, DBG = 9343;
const CHROME = process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

fs.mkdirSync(path.join(OUT, "frames"), { recursive: true });
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
}).listen(PORT);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sift-rec-"));
const chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required",
  "--remote-debugging-port=" + DBG, "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });

(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${DBG}/json/version`); break; } catch (_) { await sleep(250); } }
  const t = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = new Map(); const frames = [];
  const send = (method, params) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); return; }
    if (d.method === "Page.screencastFrame") {
      // Ack first: Chrome sends the next frame only after the ack, so writing the file
      // before it made the browser skip frames and the video stutter.
      send("Page.screencastFrameAck", { sessionId: d.params.sessionId });
      const f = "f" + String(frames.length).padStart(5, "0") + ".jpg";
      frames.push({ f, t: d.params.metadata.timestamp });
      fs.writeFile(path.join(OUT, "frames", f), Buffer.from(d.params.data, "base64"), () => {});
    }
  };
  const ev = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
    return r.result.result.value;
  };
  const marks = [];
  const mark = name => { marks.push({ name, t: Date.now() / 1000 }); console.log("mark " + name); };

  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` });
  await sleep(4000);
  // Album covers and artist photos are blurred to colour. They are not Sift's to post,
  // and some are an artist's face, which ADVERTISING-IDEAS.md rules out without written
  // permission. Sift's own images (Shef, the logo) are relative paths and stay sharp.
  await ev(`(() => { const st = document.createElement("style"); st.textContent =
    ".card .art, #bgArt { filter: blur(30px) saturate(1.2) brightness(.9); }" +
    "img[src^='http'] { filter: blur(9px); }"; document.head.appendChild(st); return 1; })()`);
  // Every card the deck shows, in order, straight from the app's own render call.
  await ev(`window.__served = []; (() => { const orig = renderCard; window.renderCard = function (t) {
    if (t && t.title) window.__served.push({ title: t.title, artist: t.artist, reason: t.reason || "", year: t.year || null });
    return orig.apply(this, arguments); }; })(); 1`);
  // 2x, not 3x: the video shows the phone ~600px wide, and a 3x frame is too heavy to
  // capture at a steady rate (frames were dropped unevenly, which reads as stutter).
  await send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
  await sleep(1200);
  mark("onboarding");

  // Type each artist the way a person would, then take Sift's own suggestion.
  for (const name of SEEDS) {
    if (/^genre:/i.test(name)) {
      // Match the commenter's wording to Sift's own genre name ("neo soul" -> "Neo-Soul"),
      // then type that name into the genre search, the way a person would.
      const asked = name.replace(/^genre:/i, "").trim();
      const g = await ev(`(() => { const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
        const want = norm(${JSON.stringify(asked)});
        const all = [...document.querySelectorAll("#genreChips .chip")].map(c => c.dataset.g);
        return all.find(x => norm(x) === want) || all.find(x => norm(x).includes(want)) || ""; })()`);
      if (!g) throw new Error("Sift has no genre matching " + JSON.stringify(asked));
      await ev(`(() => { const el = document.getElementById("genreSearch"); el.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus({ preventScroll: true }); return 1; })()`);
      await sleep(800);
      for (let i = 1; i <= g.length; i++) {
        await ev(`(() => { const el = document.getElementById("genreSearch"); el.value = ${JSON.stringify(g)}.slice(0, ${i}); el.dispatchEvent(new Event("input")); return 1; })()`);
        await sleep(110);
      }
      await sleep(900);
      await ev(`(() => { const c = [...document.querySelectorAll("#genreChips .chip")].find(c => c.dataset.g === ${JSON.stringify(g)}); c.click(); return 1; })()`);
      console.log("seed genre " + asked + " -> " + g);
      SEEDS[SEEDS.indexOf(name)] = "genre:" + g;   // the post shows Sift's own spelling
      await sleep(900);
      continue;
    }
    // Bring the artist box up to the middle of the screen, where the viewer is looking.
    await ev(`(() => { const el = document.getElementById("artistInput"); el.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus({ preventScroll: true }); return 1; })()`);
    await sleep(800);
    for (let i = 1; i <= name.length; i++) {
      await ev(`(() => { const el = document.getElementById("artistInput"); el.value = ${JSON.stringify(name)}.slice(0, ${i}); el.dispatchEvent(new Event("input")); return 1; })()`);
      await sleep(110);
    }
    await sleep(1400);
    const picked = await ev(`(() => { const rows = [...document.querySelectorAll("#artistSug .sug-row")];
      const want = ${JSON.stringify(name.toLowerCase())};
      const row = rows.find(r => r.textContent.trim().toLowerCase() === want) || rows[0];
      if (row) { row.click(); return row.textContent.trim(); }
      document.getElementById("addArtist").click(); return "(typed)"; })()`);
    console.log("seed " + name + " -> " + picked);
    await sleep(900);
  }
  mark("start");
  await ev(`document.getElementById("startBtn").click(); 1`);
  // Wait for the first real card.
  for (let i = 0; i < 120; i++) { if (await ev(`window.__served.length`)) break; await sleep(500); }
  mark("first-card");
  // A first run explains the three answers over the first card. It is good footage, so
  // it stays on screen for a moment, then gets tapped away like a person would.
  await sleep(2600);
  mark("coach-go");
  await ev(`(() => { const b = document.getElementById("coachGo"); if (b && b.offsetParent) b.click(); return 1; })()`);
  await sleep(1500);
  // Full-resolution capture of the first card, for the carousel.
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, clip: { x: 0, y: 0, width: 390, height: 844, scale: 1.5 } });   // 2x page x 1.5 = 1170 wide, as before
  fs.writeFileSync(path.join(OUT, "card.png"), Buffer.from(shot.result.data, "base64"));
  // Since the quick first card, the first song plays while the deck is still cooking.
  // A listener stays on it; swiping now would cut back to the kitchen. Wait for the deck,
  // and mark the wait so make-post.py can squeeze it out of the video.
  mark("deck-wait");
  for (let i = 0; i < 240; i++) { if (await ev(`(typeof startPending === "undefined" || !startPending) ? 1 : 0`)) break; await sleep(500); }
  mark("deck-ready");

  // Love about half, the way the post describes: keep the good ones, skip the rest.
  const PLAN = ["love", "nope", "love", "love", "nope", "love", "nope", "love", "love", "nope", "love", "nope"];
  for (let i = 0; i < CARDS - 1; i++) {
    const b = PLAN[i % PLAN.length] === "love" ? "btnLove" : "btnNope";
    mark("swipe-" + i + "-" + PLAN[i % PLAN.length]);
    await ev(`document.getElementById(${JSON.stringify(b)}).click(); 1`);
    await sleep(2000);
  }
  mark("finds");
  await ev(`showScreen("finds"); 1`);
  // The first visit to Finds explains it with a tip; tap it away so the ending is the list.
  await sleep(900);
  await ev(`(() => { const b = document.getElementById("findsCoachGo"); if (b && b.offsetParent) b.click(); return 1; })()`);
  await sleep(2200);
  mark("end");
  await send("Page.stopScreencast");
  await sleep(300);

  const served = await ev(`JSON.stringify(window.__served)`);
  fs.writeFileSync(path.join(OUT, "run.json"), JSON.stringify({ seeds: SEEDS, served: JSON.parse(served), marks, frames }, null, 1));
  console.log("frames " + frames.length + ", cards " + JSON.parse(served).length);
  chrome.kill(); server.close(); setTimeout(() => process.exit(0), 300);
})().catch(e => { console.error(e); try { chrome.kill(); } catch (_) {} process.exit(2); });
