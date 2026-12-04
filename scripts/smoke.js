// Smoke test for the web build: opens index.html and go.html in headless Chrome and
// checks the things that have no other safety net. A JavaScript error only reaches
// iPhone users through a new archive, so run this before every one:
//
//     node scripts/smoke.js
//
// No dependencies. It needs Node 22+ (for the built-in WebSocket) and Google Chrome.
// If Chrome is somewhere unusual, point CHROME at it:  CHROME=/path/to/chrome node scripts/smoke.js
//
// What it does NOT cover: anything that needs a signed-in account, Apple's sign-in
// sheet, push, or real audio playback. Those still need a phone.
const { spawn } = require("child_process");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");

if (typeof WebSocket === "undefined") { console.error("Needs Node 22 or newer (no built-in WebSocket in " + process.version + ")."); process.exit(2); }

const root = path.resolve(__dirname, "..");
const PORT = 8765, DBG = 9333;
const CHROME = process.env.CHROME || {
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
}[process.platform] || "google-chrome";
const STORE = "https://apps.apple.com/app/id6794400636";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".json": "application/json", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  // A copy of go.html with a provider id filled in, served from memory, so the campaign
  // link can be checked without editing the real file.
  if (p === "/go-with-pt.html") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end(fs.readFileSync(path.join(root, "go.html"), "utf8").replace('var PT = "";', 'var PT = "123456";'));
  }
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(PORT);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sift-smoke-"));
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run",
  "--remote-debugging-port=" + DBG, "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });
chrome.on("error", e => { console.error("Could not start Chrome at " + CHROME + ": " + e.message); process.exit(2); });

let fails = 0;
function check(name, pass, detail) {
  if (!pass) fails++;
  console.log((pass ? "PASS  " : "FAIL  ") + name + (detail && !pass ? "\n        got: " + detail : ""));
}

async function openTab() {
  const t = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0;
  const waiting = new Map(), events = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } else events.push(d);
  };
  const send = (method, params) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    return r.result.exceptionDetails ? "threw: " + (r.result.exceptionDetails.exception || {}).description : r.result.result.value;
  };
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  return { send, ev, events, close: () => ws.close() };
}

// Where does go.html send this device? App Store requests are stopped at the door, so
// the test never leaves the machine.
async function landing(userAgent, url, touch) {
  const t = await openTab();
  await t.send("Emulation.setUserAgentOverride", { userAgent });
  if (touch) await t.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await t.send("Fetch.enable", { patterns: [{ urlPattern: "https://apps.apple.com/*" }] });
  let dest = null;
  const watch = setInterval(() => {
    for (const e of t.events) {
      if (e.method === "Fetch.requestPaused" && !dest) {
        dest = e.params.request.url;
        t.send("Fetch.failRequest", { requestId: e.params.requestId, errorReason: "Aborted" });
      }
    }
  }, 50);
  await t.send("Page.navigate", { url });
  await sleep(2500);
  clearInterval(watch);
  if (!dest) dest = await t.ev("location.href");
  t.close();
  return dest;
}

(async () => {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { await fetch(`http://127.0.0.1:${DBG}/json/version`); up = true; } catch (_) { await sleep(250); } }
  if (!up) throw new Error("Chrome did not open its debugging port");
  const base = `http://127.0.0.1:${PORT}/`;

  // ---------- index.html ----------
  const t = await openTab();
  await t.send("Page.navigate", { url: base });
  await sleep(5000);
  const thrown = t.events.filter(e => e.method === "Runtime.exceptionThrown");
  check("app boots with no uncaught exception", thrown.length === 0,
        thrown.length ? JSON.stringify(thrown[0].params.exceptionDetails).slice(0, 300) : "");
  const log0 = await t.ev("JSON.stringify(window.siftErrors())");
  check("error log is empty after boot", log0 === "[]", log0);
  check("a first screen is showing", await t.ev(`!!document.querySelector(".screen.active")`) === true);

  check("Smart App Banner tag", await t.ev(`(document.querySelector('meta[name="apple-itunes-app"]') || {}).content`) === "app-id=6794400636");
  const og = await t.ev(`(document.querySelector('meta[property="og:image"]') || {}).content`);
  check("link-preview image tag is an absolute URL", /^https:\/\/.+\/og-image\.png$/.test(og || ""), og);
  check("og-image.png is served", await t.ev(`fetch("og-image.png").then(r => r.status)`) === 200);

  // The feedback link: plain when nothing has gone wrong…
  await t.ev(`document.addEventListener("click", e => { if (e.target.closest("#fbLink")) e.preventDefault(); }); document.getElementById("fbLink").click(); 1`);
  const plain = await t.ev(`document.getElementById("fbLink").getAttribute("href")`);
  check("feedback link is a plain mailto when the log is empty", /^mailto:[^?]+\?subject=Sift%20feedback$/.test(plain || ""), plain);
  // …and after a real unhandled rejection: a sentence in the toast, the detail in the log
  // and in the email body.
  await t.ev(`Promise.reject(new Error("Failed to fetch")); 1`);
  await sleep(400);
  const toast1 = await t.ev(`document.getElementById("toast").textContent`);
  check("error toast is a plain sentence", toast1 === "Something went wrong. Try that again.", toast1);
  check("the detail is kept in the log", /Failed to fetch/.test(await t.ev("JSON.stringify(window.siftErrors())")));
  await t.ev(`document.getElementById("fbLink").click(); 1`);
  const withLog = await t.ev(`document.getElementById("fbLink").getAttribute("href")`);
  check("feedback email carries the error log", /&body=/.test(withLog || "") && /Failed to fetch/.test(decodeURIComponent(withLog || "")), withLog);

  await t.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await sleep(400);
  const toast2 = await t.ev(`document.getElementById("toast").textContent`);
  check("going offline says so", toast2 === "You're offline. Sift needs a connection.", toast2);
  await t.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await sleep(400);
  const toast3 = await t.ev(`document.getElementById("toast").textContent`);
  check("coming back online says so", toast3 === "Back online", toast3);
  t.close();

  // ---------- go.html ----------
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  let d = await landing(IPHONE, base + "go.html?c=tiktok");
  check("go.html: iPhone goes to the App Store", d === STORE, d);
  d = await landing(ANDROID, base + "go.html?c=tiktok");
  check("go.html: Android goes to the web build", d === base, d);
  d = await landing(MAC, base + "go.html", true);
  check("go.html: iPad (Mac user agent with touch) goes to the App Store", d === STORE, d);
  d = await landing(MAC, base + "go.html", false);
  check("go.html: a real Mac goes to the web build", d === base, d);
  d = await landing(IPHONE, base + "go-with-pt.html?c=tik<tok>&x=1");
  check("go.html: campaign link once a provider id is set, junk stripped", d === STORE + "?pt=123456&ct=tiktok&mt=8", d);

  console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASS");
  finish(fails ? 1 : 0);
})().catch(e => { console.error("smoke test could not run:", e.message); finish(2); });

function finish(code) {
  try { chrome.kill(); } catch (_) {}
  try { server.close(); } catch (_) {}
  // Chrome can still be letting go of the profile for a moment; leaving a temp folder
  // behind is harmless, so a failed delete is not worth failing the run over.
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {} process.exit(code); }, 300);
}
