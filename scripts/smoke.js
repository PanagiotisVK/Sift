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
    return res.end(fs.readFileSync(path.join(root, "go.html"), "utf8").replace(/var PT = "[^"]*";/, 'var PT = "123456";'));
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

  // ---------- share cards ----------
  // Every card must come out as a real 1080x1920 PNG, including the awkward inputs.
  const CARDS = {
    "taste": `renderShareCard("taste", { arche: "The Tastemaker", sub: "61 finds · Adventurous explorer", newPct: "88", genres: ["Afro House", "UK Garage"], artists: ["Makar", "Fred again.."] })`,
    "taste with nothing yet": `renderShareCard("taste", { arche: "Fresh Ears", sub: "0 finds · Balanced explorer", newPct: null, genres: [], artists: [] })`,
    "daily": `renderShareCard("daily", { count: 20, loves: 4, fresh: 17, streak: 3 })`,
    "daily, nothing loved": `renderShareCard("daily", { count: 20, loves: 0, fresh: 18, streak: 1 })`,
    "find": `renderShareCard("find", { title: "Tränen", artist: "Makar" })`,
    "find with a very long title": `renderShareCard("find", { title: "${"Extended Sunrise Mix ".repeat(12)}", artist: "${"Long Band Name ".repeat(10)}" })`,
    "find with one unbroken 200-letter word": `renderShareCard("find", { title: "${"W".repeat(200)}", artist: "A" })`,
    "find in Greek": `renderShareCard("find", { title: "Συννεφιασμένη Κυριακή", artist: "Βασίλης Τσιτσάνης" })`,
    "badge": `renderShareCard("badge", { name: "Full week", desc: "Finish Today's 20 seven days in a row.", when: "Dec 9, 2026" })`,
    "badge with a very long name": `renderShareCard("badge", { name: "${"Record collector ".repeat(8)}", desc: "${"Keep songs you'd never heard. ".repeat(8)}", when: "" })`,
  };
  for (const [name, expr] of Object.entries(CARDS)) {
    const r = await t.ev(expr + `.then(b => createImageBitmap(b).then(i => b.type + " " + i.width + "x" + i.height + " " + (b.size > 20000 ? "ok" : "tiny:" + b.size)))`);
    check("card renders: " + name, r === "image/png 1080x1920 ok", r);
  }
  // The buttons, with the phone's share sheet stood in for by a recorder.
  await t.ev(`window.__shared = []; navigator.canShare = d => !!(d && d.files && d.files.length);
    navigator.share = d => { window.__shared.push(d.files ? "file:" + d.files[0].name + ":" + d.files[0].type : "link:" + d.url); return Promise.resolve(); }; 1`);
  const sheetState = `getComputedStyle(document.getElementById("cardSheet")).display + "|" + document.getElementById("cardTitle").textContent + "|" + (document.getElementById("cardImg").getAttribute("src") || "").slice(0, 5) + "|link:" + document.getElementById("cardLink").style.display`;
  await t.ev(`document.getElementById("btnShareVibe").click(); 1`); await sleep(700);
  let st = await t.ev(sheetState);
  check("Share my vibe opens the card sheet", st === "flex|Share your vibe|blob:|link:none", st);
  await t.ev(`document.getElementById("cardShare").click(); 1`); await sleep(300);
  st = await t.ev(`JSON.stringify(window.__shared) + " sheet:" + getComputedStyle(document.getElementById("cardSheet")).display`);
  check("Share picture hands the phone a PNG and closes", st === `["file:sift-taste.png:image/png"] sheet:none`, st);
  await t.ev(`document.getElementById("dailyShare").click(); 1`); await sleep(700);
  st = await t.ev(sheetState);
  check("Share today opens the card sheet", st === "flex|Share today|blob:|link:none", st);
  await t.ev(`document.getElementById("cardX").click(); 1`);
  // A find offers the picture first and the old link second.
  await t.ev(`window.__shared = []; shareFind({ id: "smoke", title: "Tränen", artist: "Makar", appleUrl: "https://music.apple.com/us/song/1" }); 1`); await sleep(700);
  st = await t.ev(sheetState);
  check("sharing a find opens the card sheet with a link option", st === "flex|Share this find|blob:|link:", st);
  await t.ev(`document.getElementById("cardLink").click(); 1`); await sleep(300);
  st = await t.ev(`JSON.stringify(window.__shared) + " sheet:" + getComputedStyle(document.getElementById("cardSheet")).display`);
  check("Send the link instead shares the Apple Music link", st === `["link:https://music.apple.com/us/song/1"] sheet:none`, st);
  // Where sharing a file is not possible, the picture is skipped and a find still sends its link.
  await t.ev(`window.__shared = []; navigator.canShare = () => false; document.getElementById("btnShareVibe").click(); 1`); await sleep(700);
  st = await t.ev(`document.getElementById("cardShare").style.display + "|" + document.getElementById("cardSave").style.display`);
  check("without file sharing, a browser offers Save picture and hides Share picture", st === "none|", st);
  await t.ev(`document.getElementById("cardX").click(); 1`);

  // ---------- the to-go box ----------
  const YEAR = new Date().getFullYear();
  const lastYear = new Date(YEAR - 1, 5, 1).getTime();
  // Six finds this year, one from last year that must not be counted.
  await t.ev(`state.liked = [
      { id: 1, title: "Tränen", artist: "Makar", genre: "Hip-Hop/Rap", rank: 900, year: 2021 },
      { id: 2, title: "Mood", artist: "Makar", genre: "Hip-Hop/Rap", rank: 5000, year: 2022 },
      { id: 3, title: "Uzun", artist: "Sirin Inci", genre: "House", rank: 300, year: 2024 },
      { id: 4, title: "Stereo Love", artist: "Edward Maya", genre: "Dance", rank: 400000, year: 2009 },
      { id: 5, title: "Yalan", artist: "Sirin Inci", genre: "House", rank: 350, year: 2025 },
      { id: 6, title: "Mektep", artist: "Sirin Inci", genre: "House", rank: 320, year: 2025 },
      { id: 7, title: "Old One", artist: "Last Year", genre: "Jazz", rank: 1, year: 1960, at: ${lastYear} }];
    state.box = { year: ${YEAR}, seen: 48, heard: 7 }; state.boxSeen = null; 1`);
  let box = await t.ev(`JSON.stringify(togoBoxData())`);
  check("to-go box adds up this year's finds and leaves last year's out",
    box === JSON.stringify({ year: YEAR, kept: 6, seen: 48, newPct: 85, rows: [["TOP GENRE", "House"], ["MOST KEPT", "Sirin Inci"], ["DEEPEST CUT", "Uzun · Sirin Inci"], ["TOP DECADE", "2020s"]] }), box);
  const boxCard = await t.ev(`renderShareCard("togo", togoBoxData()).then(b => createImageBitmap(b).then(i => b.type + " " + i.width + "x" + i.height))`);
  check("card renders: to-go box", boxCard === "image/png 1080x1920", boxCard);
  box = await t.ev(`bumpBox("love", 1); bumpBox("heard", 1); bumpBox("heard", -1); JSON.stringify(state.box)`);
  check("this year's tally follows swipes and undo", box === JSON.stringify({ year: YEAR, seen: 49, heard: 7 }), box);
  box = await t.ev(`state.box = { year: ${YEAR - 1}, seen: 900, heard: 100 }; JSON.stringify(ensureBox())`);
  check("the tally starts again in a new year", box === JSON.stringify({ year: YEAR, seen: 0, heard: 0 }), box);
  box = await t.ev(`save(); state.liked.filter(f => typeof f.at === "number").length + "/" + state.liked.length`);
  check("saving stamps every find with a date", box === "7/7", box);
  // The December offer on the Finds tab, with the month pinned so the test runs all year.
  box = await t.ev(`(() => { const real = Date.prototype.getMonth, el = document.getElementById("togoBanner"), out = [];
      Date.prototype.getMonth = () => 11; updateTogoBanner(); out.push("dec:" + (el.style.display !== "none") + ":" + document.getElementById("togoBannerT").textContent);
      Date.prototype.getMonth = () => 5;  updateTogoBanner(); out.push("jun:" + (el.style.display !== "none"));
      Date.prototype.getMonth = () => 11; el.click(); out.push("opened:" + (el.style.display !== "none") + ":" + state.boxSeen);
      Date.prototype.getMonth = real; return out.join(" "); })()`);
  check("to-go box is offered in December only, until it is opened",
    box === `dec:true:Shef packed your ${YEAR} to-go box jun:false opened:false:${YEAR}`, box);
  await sleep(700);
  st = await t.ev(sheetState);
  check("opening the to-go box shows its card", st === "flex|Your to-go box|blob:|link:none", st);
  await t.ev(`document.getElementById("cardX").click(); state.liked = state.liked.slice(0, 3); document.getElementById("btnTogo").click(); 1`); await sleep(500);
  st = await t.ev(`getComputedStyle(document.getElementById("cardSheet")).display + "|" + document.getElementById("toast").textContent`);
  check("with too few finds the box says how many more it needs", st === "none|Keep 2 more songs and Shef packs your box", st);

  // ---------- asking for a rating ----------
  const DAY = 86400000, NOW = Date.now();
  const ask = f => t.ev(`shouldAskReview(${JSON.stringify(Object.assign({ now: NOW, since: NOW - 10 * DAY, lastAsk: 0, recentError: false, finds: 12, lovesToday: 3 }, f))})`);
  check("asks after a good day, once someone has settled in", await ask({}) === true);
  check("does not ask in the first two days", await ask({ since: NOW - 1 * DAY }) === false);
  check("does not ask with fewer than five finds", await ask({ finds: 4 }) === false);
  check("does not ask on a day with under two loves", await ask({ lovesToday: 1 }) === false);
  check("does not ask straight after an error", await ask({ recentError: true }) === false);
  check("does not ask again within sixty days", await ask({ lastAsk: NOW - 59 * DAY }) === false);
  check("asks again after sixty days", await ask({ lastAsk: NOW - 61 * DAY }) === true);
  st = await t.ev(`(() => { try { maybeAskReview(); return "quiet"; } catch (e) { return "threw " + e.message; } })()`);
  check("in a browser the rating request does nothing", st === "quiet", st);
  st = await t.ev(`(document.querySelector('.about-note a[href*="action=write-review"]') || {}).textContent`);
  check("the You tab has a rate link", st === "rate Sift", st);

  // ---------- what's new, add to home screen, screen readers ----------
  st = await t.ev(`(() => { const card = document.getElementById("newsCard"), shown = () => card.style.display !== "none", out = [];
      out.push("first-run:" + shown() + ":" + (localStorage.getItem("sift_news") === NEWS.id));
      localStorage.removeItem("sift_news"); showNews(true);
      out.push("returning:" + shown() + ":" + document.querySelectorAll("#newsList li").length);
      dismissNews(); out.push("dismissed:" + shown() + ":" + (localStorage.getItem("sift_news") === NEWS.id));
      showNews(true); out.push("again:" + shown());
      return out.join(" "); })()`);
  check("what's new shows once to someone returning, never on a first run",
    st === "first-run:false:true returning:true:5 dismissed:false:true again:false", st);
  st = await t.ev(`(() => { const b = document.getElementById("installBtn"), shown = () => b.style.display !== "none";
      // Chrome may already have made its own offer to this page; start from none.
      _installEvt = null; updateInstallBtn(); const out = ["start:" + shown()];
      let asked = 0; const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = () => { asked++; };
      window.dispatchEvent(e); out.push("offered:" + shown() + ":" + e.defaultPrevented);
      b.click(); out.push("tapped:" + shown() + ":" + asked);
      return out.join(" "); })()`);
  check("the install link appears only while the browser offers it", st === "start:false offered:true:true tapped:false:1", st);
  st = await t.ev(`JSON.stringify({
      sheets: [...document.querySelectorAll(".gsheet-ov")].filter(o => o.getAttribute("role") !== "dialog" || o.getAttribute("aria-modal") !== "true" ||
        !(o.getAttribute("aria-label") || (document.getElementById(o.getAttribute("aria-labelledby")) || {}).textContent)).map(o => o.id),
      swipe: ["btnNope", "btnHeard", "btnLove", "dmNope", "dmHeard", "dmPlay", "dmLove"].filter(id => !document.getElementById(id).getAttribute("aria-label")) })`);
  check("every sheet is a named dialog and every swipe button has a name", st === '{"sheets":[],"swipe":[]}', st);
  // Blocking asks first (a friend once blocked by accident, with no way back): Cancel
  // leaves them alone, Block goes ahead, and the sheet closes either way.
  st = await t.ev(`(async () => {
    const p1 = confirmBlock("sam");
    const shown = document.getElementById("blockSheet").style.display + "|" + document.getElementById("blockTitle").textContent;
    document.getElementById("blockNo").click(); const a = await p1;
    const p2 = confirmBlock("sam"); document.getElementById("blockYes").click(); const b = await p2;
    return shown + "|" + a + "|" + b + "|" + document.getElementById("blockSheet").style.display;
  })()`);
  check("blocking asks first, and Cancel leaves them alone", st === "flex|Block @sam?|false|true|none", st);
  check("the Friends tab has a place for the blocked list", await t.ev(`!!document.getElementById("blockedList")`) === true);

  // ---------- 1.1.5: Shef, the deck, achievements, offline, a new friend ----------
  st = await t.ev(`["peek","party","wink","windup","throw","watch","shrug","ready","caught","disc","duo","plate"]
    .filter(k => !/^<svg[\\s\\S]*<\\/svg>$/.test(ShefArt[k]("smile"))).join(",") || "all"`);
  check("every Shef drawing is a whole SVG", st === "all", st);
  // Two cards peek out under the top one, and a button swipe stamps the card it throws.
  st = await t.ev(`(async () => {
    const keepQ = state.queue, keepC = state.current, html = deck.innerHTML;
    const fake = i => ({ id: "x" + i, title: "T" + i, artist: "A" + i, artistId: "a" + i, cover: "og-image.png" });
    state.queue = [fake(2), fake(3)];
    renderCard(fake(1));
    const peeks = [...deck.querySelectorAll(".card.ghost")].map(g => g.dataset.id).join(",");
    state.queue = [fake(9), fake(3)];   // a "heard" re-ranked the queue under the peek
    flyOut("right");
    const st = deck.querySelector(".card:not(.ghost) .stamp.love").style.opacity;
    const top = deck.querySelector(".card.ghost:not(.g2)");
    const out = peeks + "|" + st + "|" + top.classList.contains("rise") + "|" + top.dataset.id;
    await new Promise(r => setTimeout(r, 30));
    state.queue = keepQ; state.current = keepC; deck.innerHTML = html;
    return out; })()`);
  check("the deck is a stack that moves up a place, stamped on a button swipe", st === "x3,x2|1|true|x9", st);
  // Achievements unlock at their number, never lock again, and the first one celebrates.
  st = await t.ev(`(async () => {
    const keep = { ach: state.ach, seen: state.seenCount, sent: state.sentCount };
    state.ach = {}; state.seenCount = 120;
    const quiet = achCheck(true).map(a => a.id).includes("swipes100");
    state.seenCount = 5; achCheck(true);
    const kept = !!state.ach.swipes100;
    state.sentCount = 0; bumpSent(1);
    await new Promise(r => setTimeout(r, 1300));
    const cele = document.getElementById("celeOv").style.display + "|" + document.getElementById("celeTitle").textContent;
    closeCele();
    openAchSheet();
    const badges = document.querySelectorAll("#achBody .ach-b").length === achList().length && document.getElementById("achSheet").style.display === "flex";
    closeAchSheet();
    state.ach = keep.ach; state.seenCount = keep.seen; state.sentCount = keep.sent; save();
    return quiet + "|" + kept + "|" + cele + "|" + badges; })()`);
  check("achievements unlock, stay unlocked, and the first one celebrates", st === "true|true|flex|First pass|true", st);
  // The genre tables stay in step: a chip with no family lands in "More", one with no
  // emoji gets the stock note, and a genre name typed into an anchor list seeds nothing.
  st = await t.ev(`JSON.stringify({
    unfiled: (GENRE_FAMILIES["More"] || []),
    noEmoji: GENRES.filter(g => !GENRE_EMOJI[g]),
    thin: GENRES.filter(g => !Array.isArray(GENRE_ANCHORS[g]) || GENRE_ANCHORS[g].length < 2),
    genreAsAnchor: GENRES.filter(g => GENRE_ANCHORS[g].some(a => GENRE_ANCHORS[a])) })`);
  check("every genre has anchors, a family and an emoji", st === '{"unfiled":[],"noEmoji":[],"thin":[],"genreAsAnchor":[]}', st);
  // Genre badges count the chips you've tried and the genres your finds fall into.
  st = await t.ev(`(() => {
    const keep = { ach: state.ach, tried: state.genresTried, liked: state.liked };
    state.ach = {}; state.genresTried = ["House", "Techno", "Jazz", "Funk"];
    noteGenreTried("House"); noteGenreTried("Not A Genre");
    const same = state.genresTried.length;
    noteGenreTried("Disco");
    const tried = !!state.ach.tried5;
    state.liked = ["Dance", "Jazz", "Rock", "Pop", "Latin", "Mixed", ""].map((g, i) => ({ id: "g" + i, title: "t", artist: "a", genre: g }));
    const n = findGenreCount(); achCheck(true);
    const out = same + "|" + tried + "|" + n + "|" + !!state.ach.genres5 + "|" + !!state.ach.genres10;
    achQueue.length = 0;
    state.ach = keep.ach; state.genresTried = keep.tried; state.liked = keep.liked; save();
    return out; })()`);
  check("genre badges count genres tried and genres kept", st === "4|true|5|true|false", st);
  // Today's 20 shows how far the next streak badge is; sharing a badge opens its picture.
  st = await t.ev(`(async () => {
    const keep = { streak: state.streak, last: state.lastDailyDone, daily: state.daily, ach: state.ach };
    state.streak = 4; state.lastDailyDone = dateStr(); ensureDaily(); state.daily.count = 20; state.daily.loves = 3;
    showDailySheet();
    const next = document.getElementById("dailyNext").style.display + "|" + document.getElementById("dailyNextTxt").textContent + "|" + document.getElementById("dailyNextBar").style.width;
    hideDailySheet(false);
    state.ach = { streak3: Date.now() };
    showAch(achList().find(a => a.id === "streak3"), false);
    await document.getElementById("celeShare").onclick();
    const card = document.getElementById("cardSheet").style.display + "|" + document.getElementById("cardTitle").textContent + "|" + document.getElementById("celeOv").style.display;
    closeShareCard();
    state.streak = keep.streak; state.lastDailyDone = keep.last; state.daily = keep.daily; state.ach = keep.ach; save();
    return next + "|" + card; })()`);
  check("Today's 20 points at the next streak badge, and a badge shares as a picture",
    st === "|3 more days to “Full week” ›|57%|flex|Share your achievement|none", st);
  // A new friend: the first look seeds silently; after that a new one gets the dance,
  // on the Friends tab or right after Accept, and waits otherwise.
  st = await t.ev(`(() => {
    const keepS = me_session, keepH = state.friendsMet, keepM = state.friendsMax, scr = document.querySelector(".screen.active").id;
    me_session = { user: { id: "smoke" } }; state.friendsMet = {}; showScreen("finds");
    noteFriends([{ id: "a", username: "amy" }], {});
    const seeded = document.getElementById("duoOv").style.display;
    noteFriends([{ id: "a" }, { id: "b", username: "maya" }], {});
    const waited = document.getElementById("duoOv").style.display;
    danceNow = true; noteFriends([{ id: "a" }, { id: "b", username: "maya" }], {});
    const out = seeded + "|" + waited + "|" + document.getElementById("duoOv").style.display + "|" + document.getElementById("duoTitle").textContent;
    closeFriendDance();
    me_session = keepS; state.friendsMet = keepH; state.friendsMax = keepM; showScreen(scr); save();
    return out; })()`);
  check("a new friend gets the dance once, and only where you'll see it", st === "none|none|flex|You and @maya are friends!", st);
  // Remove, Block and Report are one tap further away and each asks first. Nothing is
  // sent until the person says so: Cancel on Remove deletes nothing, Report can't be
  // sent without a reason, a failed send says so and keeps the sheet, and "also block"
  // blocks. The server is stood in for; nothing here reaches the real one.
  st = await t.ev(`(async () => {
    if (!SB) return "nosb";
    const wait = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id), calls = [], out = [];
    const realFrom = SB.from, keepS = me_session;
    let failNext = false;
    me_session = { user: { id: "me" } };
    SB.from = table => { const q = {
      insert(row) { calls.push("insert " + table + " " + JSON.stringify(row)); const bad = table === "reports" && failNext; failNext = false; return Promise.resolve({ error: bad ? { message: "down" } : null }); },
      delete() { calls.push("delete " + table); return q; }, update() { return q; }, select() { return q; }, eq() { return q; }, in() { return q; }, or() { return q; }, order() { return q; }, limit() { return q; },
      then(res) { return Promise.resolve({ data: [], error: null }).then(res); } }; return q; };
    const det = friendDetail({ id: "f1", username: "sam", top_genres: [], top_artists: [] }, myTaste(), true);
    document.body.appendChild(det);
    try {
      out.push(det.querySelectorAll(".fdet-actions button").length, !!det.querySelector(".fdet-rm, .fdet-block, .fdet-report"));
      det.querySelector(".fdet-more").click();
      out.push($("moreSheet").style.display, $("moreTitle").textContent, $("moreRemove").style.display);
      $("moreRemove").click(); await wait(30);
      out.push($("moreSheet").style.display, $("blockSheet").style.display, $("blockTitle").textContent, $("blockYes").textContent);
      $("blockNo").click(); await wait(60);
      out.push(calls.length);
      det.querySelector(".fdet-more").click(); $("moreRemove").click(); await wait(30); $("blockYes").click(); await wait(120);
      out.push(calls.filter(c => c === "delete friendships").length);
      calls.length = 0;
      det.querySelector(".fdet-more").click(); $("moreReport").click(); await wait(30);
      out.push($("reportSheet").style.display, $("reportTitle").textContent, $("reportSend").disabled);
      $("reportSend").click(); await wait(30);
      out.push(calls.length);
      $("reportReasons").children[1].click(); $("reportNote").value = "  bad   name  ";
      failNext = true; $("reportSend").click(); await wait(80);
      out.push($("reportSheet").style.display, $("reportSend").textContent, calls.length);
      $("reportSend").click(); await wait(80);
      out.push($("reportSheet").style.display, calls[1]);
      calls.length = 0;
      friendMore("f2", "rex", { request: true });
      out.push($("moreRemove").style.display);
      $("moreReport").click(); await wait(30);
      $("reportReasons").children[0].click(); $("reportAlsoBlock").checked = true; $("reportSend").click(); await wait(200);
      out.push(calls.filter(c => /^insert (reports|blocks)/.test(c)).map(c => c.split(" ").slice(0, 2).join(" ")).join(","), calls.includes("delete friendships"));
      $("blockSheet").style.display = "none";
    } finally { SB.from = realFrom; me_session = keepS; det.remove(); ["moreSheet", "reportSheet", "blockSheet"].forEach(id => { $(id).style.display = "none"; }); }
    return out.join("|"); })()`);
  if (st === "nosb") console.log("NOTE  the remove/block/report check was skipped: no Supabase client in this run");
  check("remove, block and report sit behind one button and each asks first",
    st === "nosb" || st === '1|false|flex|@sam||none|flex|Remove @sam?|Remove friend|0|2|flex|Report @sam|true|0|flex|Send report|1|none|insert reports {"reporter":"me","reported":"f1","reason":"offensive: bad name"}|none|insert reports,insert blocks|true', st);

  // A friend's numbers: shown only when their profile carries them, nothing but numbers
  // gets through (the row is theirs to write), and no keep rate without enough swipes.
  st = await t.ev(`(() => {
    const keepL = state.liked, keepN = state.seenCount, out = [];
    state.liked = Array.from({ length: 10 }, (_, i) => ({ id: i, title: "t", artist: "a" + i, genre: "Rock" })); state.seenCount = 140;
    const txt = p => { const d = friendDetail(Object.assign({ id: "f", username: "sam", top_genres: [], top_artists: [] }, p), myTaste(), false); const s = d.querySelector(".fstats");
      return s ? [...s.querySelectorAll("b")].map(b => b.textContent).join(",") + ";" + ((d.querySelector(".fstats-line") || {}).textContent || "") : "none"; };
    out.push(txt({ finds_count: 48, stats: { sw: 1240, st: 12, bd: 7 } }));
    out.push(txt({ finds_count: 48 }));
    out.push(txt({ finds_count: 200, stats: { sw: 30, st: 1, bd: 0 } }));
    out.push(txt({ finds_count: 4, stats: { sw: "<img src=x onerror=alert(1)>", st: "9", bd: -3 } }));
    out.push(txt({ finds_count: "<b>9</b>", stats: { sw: "50.9", st: {}, bd: "1" } }));
    out.push(JSON.stringify(Object.keys(myStats())) + (typeof myStats().sw));
    state.liked = keepL; state.seenCount = keepN;
    return out.join(" | "); })()`);
  check("a friend's numbers show only when they exist, and only as numbers",
    st === '1,240,48,1 in 26;Pickier than you · 🔥 12 days in a row · 7 badges | none | 30,200; | none | 50,0;1 badge | ["sw","st","bd"]number', st);

  // Kept from 1.1.5 for later: a count of listening by month (a swipe adds, an undo takes
  // it back, old months fall off) and the day Sift first ran here, set once. Both ride
  // through a save and a load.
  st = await t.ev(`(() => {
    const keep = { months: state.months, since: state.since, box: state.box && Object.assign({}, state.box), raw: localStorage.getItem(LS_KEY) }, out = [];
    const d = new Date(), k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    state.months = undefined;
    bumpBox("love", 1); bumpBox("heard", 1); bumpBox("nope", 1); bumpBox("nope", -1);
    out.push(JSON.stringify(state.months[k]));
    for (let y = 1980; y < 1984; y++) for (let m = 1; m <= 12; m++) state.months[y + "-" + String(m).padStart(2, "0")] = { seen: 1, heard: 0 };
    bumpMonth("nope", 1);
    out.push(Object.keys(state.months).length, k in state.months, "1980-01" in state.months);
    state.since = 0; save(); const first = state.since; save();
    out.push(first > 0 && first <= Date.now(), state.since === first);
    const saved = JSON.parse(localStorage.getItem(LS_KEY));
    out.push(saved.since === first, saved.months[k].seen);
    state.months = keep.months; state.since = keep.since; state.box = keep.box;
    if (keep.raw === null) localStorage.removeItem(LS_KEY); else localStorage.setItem(LS_KEY, keep.raw);
    return out.join("|"); })()`);
  check("listening is counted by month and the first day is remembered, for later", st === '{"seen":2,"heard":1}|36|true|false|true|true|true|3', st);

  const late =t.events.filter(e => e.method === "Runtime.exceptionThrown").length - thrown.length;
  check("no uncaught exception while sharing", late <= 1, String(late));   // 1 = the rejection this test made on purpose above
  t.close();

  // ---------- go.html ----------
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  // The real provider id, read from go.html, so this check follows it if it ever changes.
  const PT = (fs.readFileSync(path.join(root, "go.html"), "utf8").match(/var PT = "(\d*)";/) || [])[1];
  check("go.html: the App Store Connect provider id is filled in", !!PT, PT);
  let d = await landing(IPHONE, base + "go.html?c=tiktok");
  check("go.html: iPhone from TikTok goes to the App Store as the tiktok campaign", d === STORE + "?pt=" + PT + "&ct=tiktok&mt=8", d);
  d = await landing(IPHONE, base + "go.html?c=ig");
  check("go.html: iPhone from Instagram goes to the App Store as the ig campaign", d === STORE + "?pt=" + PT + "&ct=ig&mt=8", d);
  d = await landing(IPHONE, base + "go.html");
  check("go.html: iPhone with no campaign goes to the plain App Store link", d === STORE, d);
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
