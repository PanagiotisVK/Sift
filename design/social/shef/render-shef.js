// Renders a Shef reel from scenes.html frame by frame (exact timing, perfectly smooth):
//   node design/social/shef/render-shef.js <scene> <out.mp4> [query string, e.g. "seed=...&songs=..."]
// Scenes: intro, heard, order, pov, swipe (15 s, loops); combined cuts hello (29 s), hellolong (43 s), howto (26 s). Output: 1080x1920, 30 fps, silent AAC track (add the sound in the app).
// SHEF_FPS=240 SHEF_BLUR=4 renders 240 frames a second and blends each 4 into one at 60 fps: real
// motion blur on fast moves (what a camera shutter does). Blend at least 4: 2 gives a double image.
// SHEF_STILLS="0,1.1,6.5" saves those moments as PNGs next to <out> instead of a video.
const { spawn, spawnSync } = require("child_process");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.resolve(__dirname, "../../..");
const [scene, outFile, extra] = [process.argv[2] || "intro", path.resolve(process.argv[3] || "shef.mp4"), process.argv[4] || ""];
const FPS = +(process.env.SHEF_FPS || 30), BLUR = Math.max(1, +(process.env.SHEF_BLUR || 1)), PORT = 8791, DBG = 9351;
const STILLS = (process.env.SHEF_STILLS || "").split(",").filter(Boolean).map(Number);
const CHROME = process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Close Chrome, then delete its throwaway profile (it holds the files for a moment after the kill).
async function finish(code) {
  chrome.kill(); server.close();
  for (let i = 0; i < 10; i++) { try { fs.rmSync(prof, { recursive: true, force: true }); break; } catch (_) { await sleep(300); } }
  process.exit(code);
}
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "shef-"));
const frames = fs.mkdtempSync(path.join(os.tmpdir(), "shef-frames-"));
const chrome = spawn(CHROME, ["--headless=new", "--hide-scrollbars", "--remote-debugging-port=" + DBG, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${DBG}/json/version`); break; } catch (_) { await sleep(250); } }
  const tab = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  await send("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/design/social/shef/scenes.html?s=${scene}&${extra}` });
  await sleep(1500);
  const dur = (await send("Runtime.evaluate", { expression: "window.DURATION", returnByValue: true })).result.result.value;
  if (STILLS.length) {
    for (const t of STILLS) {
      await send("Runtime.evaluate", { expression: `draw(${t})` });
      const shot = await send("Page.captureScreenshot", { format: "png" });
      const f = outFile.replace(/\.[a-z0-9]+$/i, "") + "-" + String(t).replace(".", "_") + ".png";
      fs.writeFileSync(f, Buffer.from(shot.result.data, "base64")); console.log("still", f);
    }
    fs.rmSync(frames, { recursive: true, force: true });
    ws.close(); return finish(0);
  }
  const n = Math.round(dur * FPS);
  for (let i = 0; i < n; i++) {
    await send("Runtime.evaluate", { expression: `draw(${(i / FPS).toFixed(4)})` });
    const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 94 });
    fs.writeFileSync(path.join(frames, "f" + String(i).padStart(5, "0") + ".jpg"), Buffer.from(shot.result.data, "base64"));
  }
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(frames, "f%05d.jpg"),
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-shortest", "-vf", (BLUR > 1 ? `tmix=frames=${BLUR},fps=${FPS / BLUR},` : "") + "scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-color_range", "tv", "-crf", "18", "-preset", "slow",
    "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", outFile], { stdio: "inherit" });
  console.log(r.status === 0 ? `ok ${outFile} (${n} frames)` : "ffmpeg failed");
  fs.rmSync(frames, { recursive: true, force: true });
  ws.close(); finish(r.status || 0);
})();
