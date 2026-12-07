// Renders the social posts in this folder to PNG with headless Chrome. No dependencies
// (Node 22+ for the built-in WebSocket).
//
//   node design/social/src/render.js
//
// Each job loads a page from the repo (served locally, so the app's own files and the
// App Store captures can be used as they are) at an exact pixel size and saves a PNG.
// "card" jobs instead run the app itself and save one of its share-card renders.
const { spawn } = require("child_process");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");

const ROOT = path.resolve(__dirname, "../../..");
const OUT = path.resolve(__dirname, "..");
const PORT = 8781, DBG = 9341;
const CHROME = process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".css": "text/css" };

const SLIDES = { wrapped: 5, likes: 5 };
// "If you like" needs the post folder's likes.json, which make-post.py writes from a
// recording. SIFT_POST names the folder (make-post.py sets it).
const LIKES = process.env.SIFT_POST || "02-if-you-like";
const POSTDIR = { wrapped: "01-wrapped", likes: LIKES };
const DATA = "&data=/design/social/posts/" + LIKES + "/likes.json";
const JOBS = [
  { card: "togo", out: "posts/01-wrapped/togo-example.png",
    data: { year: 2026, kept: 64, seen: 431, newPct: 89,
            rows: [["TOP GENRE", "Electronic"], ["MOST KEPT", "Röyksopp"], ["DEEPEST CUT", "Pulsar · Kiasmos"], ["TOP DECADE", "2010s"]] } },
  { url: "design/social/src/profile.html?k=avatar", w: 1080, h: 1080, out: "profile/avatar.png" },
  ...["how", "finds", "recipes", "togo"].map(k => ({ url: "design/social/src/profile.html?k=" + k, w: 1080, h: 1920, out: "profile/highlight-" + k + ".png" })),
];
for (const [post, n] of Object.entries(SLIDES)) {
  for (let i = 1; i <= n; i++) {
    JOBS.push({ url: `design/social/src/slides.html?post=${post}&n=${i}&fmt=ig${post === "likes" ? DATA : ""}`, w: 1080, h: 1350, out: `posts/${POSTDIR[post]}/ig-${i}.png` });
    JOBS.push({ url: `design/social/src/slides.html?post=${post}&n=${i}&fmt=tt${post === "likes" ? DATA : ""}`, w: 1080, h: 1920, out: `posts/${POSTDIR[post]}/tiktok-${i}.png` });
  }
}
// The frame around the "If you like" screen recording (transparent where the screen goes).
for (const k of ["hook", "cta"]) JOBS.push({ url: "design/social/src/video-chrome.html?k=" + k + DATA, w: 1080, h: 1920, out: "src/.build/chrome-" + k + ".png", transparent: true });

const only = process.argv[2];   // optional: only jobs whose output path contains this text
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
}).listen(PORT);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sift-social-"));
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
  "--remote-debugging-port=" + DBG, "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });

(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${DBG}/json/version`); break; } catch (_) { await sleep(250); } }
  const t = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  await send("Page.enable"); await send("Runtime.enable");
  const ev = async expr => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
  let appLoaded = false;
  for (const j of JOBS) {
    if (only && !j.out.includes(only)) continue;
    const out = path.join(OUT, j.out);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    if (j.card) {
      if (!appLoaded) {
        await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
        await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` }); await sleep(4000); appLoaded = true;
      }
      const url = await ev(`renderShareCard(${JSON.stringify(j.card)}, ${JSON.stringify(j.data)}).then(b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }))`);
      fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
    } else {
      appLoaded = false;
      await send("Emulation.setDeviceMetricsOverride", { width: j.w, height: j.h, deviceScaleFactor: 1, mobile: false });
      await send("Emulation.setDefaultBackgroundColorOverride", j.transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
      await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/${j.url}` });
      await sleep(600);
      await ev(`document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))).then(() => 1)`);
      await sleep(200);
      const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: j.w, height: j.h, scale: 1 } });
      fs.writeFileSync(out, Buffer.from(shot.result.data, "base64"));
    }
    console.log("ok  " + j.out);
  }
  chrome.kill(); server.close(); setTimeout(() => process.exit(0), 300);
})().catch(e => { console.error(e); try { chrome.kill(); } catch (_) {} process.exit(2); });
