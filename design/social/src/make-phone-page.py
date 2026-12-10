"""Builds design/social/phone.html: every post video with its captions, made for the iPhone.
Open it in Safari on the phone: "Save to Photos" puts a video in the camera roll (through the
share sheet), "Copy" puts a caption on the clipboard. Built from each post's caption.txt, so
re-run this after changing a caption:   python design/social/src/make-phone-page.py
The page is unlisted (noindex, linked from nowhere); everything on it is meant to be posted anyway.
"""
import html, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
SOCIAL = os.path.dirname(HERE)
POSTS = os.path.join(SOCIAL, "posts")
# Instagram posting order, one a day: Shef clips between the "If you like" posts.
ORDER = ["11-swipe-right", "10-shef-hello", "03-khruangbin", "12-shef-no-intros", "05-bon-iver", "06-mitski",
         "13-shef-heard-it", "04-kaytranada", "07-afro-house", "14-shef-order-up", "08-tame-impala",
         "09-frank-ocean", "15-shef-beat-drops", "02-if-you-like", "16-spinning-record", "17-mustache-tingle"]
SOUND = {
    "11-swipe-right": "The sound is already in this video. Post it as is; don't add music.",
    "10-shef-hello": "Silent: add a playful, no-vocals sound in Instagram.",
}
for s in ("12-shef-no-intros", "13-shef-heard-it", "14-shef-order-up", "15-shef-beat-drops"):
    SOUND[s] = "Silent: add a playful, no-vocals sound in Instagram."
for s in ("16-spinning-record", "17-mustache-tingle"):
    SOUND[s] = ("Instagram STORY, not a Reel: + → Story → the video → add music → sticker icon → Link → "
                "https://ig.siftmusic.app → the caption below as text. Save it to a \"Shef\" highlight after 24 h.")
HEADER = re.compile(r"^(TIKTOK CAPTION|INSTAGRAM( REELS)? CAPTION.*|FIRST COMMENT.*)$")


def unwrap(text):
    """Join lines that were wrapped mid-sentence; keep breaks after a sentence and blank lines."""
    out = []
    for para in text.strip().split("\n\n"):
        lines = [l.strip() for l in para.split("\n") if l.strip()]
        merged = ""
        for l in lines:
            if merged and not re.search(r"[.!?:👇)]$", merged):
                merged += " " + l
            else:
                merged += ("\n" if merged else "") + l
        out.append(merged)
    return "\n\n".join(out)


def sections(path):
    lines = open(path, encoding="utf-8").read().split("\n")
    m = re.match(r'POST (\d+)\s*\S\s*"([^"]+)"', lines[0])
    title = f"{m.group(1)} · {m.group(2)}" if m else lines[0].replace("POST ", "").strip()
    found, cur = {}, None
    for l in lines[1:]:
        if HEADER.match(l.strip()):
            cur = "tiktok" if l.startswith("TIKTOK") else ("ig" if l.startswith("INSTAGRAM") else "comment")
            found[cur] = []
        elif cur:
            found[cur].append(l)
    return title, {k: unwrap("\n".join(v)) for k, v in found.items()}


def block(label, text, key):
    return (f'<div class="cap"><div class="lab">{label}<button data-copy="{key}">Copy</button></div>'
            f'<pre id="{key}">{html.escape(text)}</pre></div>')


cards = {}
for slug in ORDER:
    d = os.path.join(POSTS, slug)
    if not os.path.exists(os.path.join(d, "video.mp4")):
        continue
    title, s = sections(os.path.join(d, "caption.txt"))
    ig = s.get("ig") or s.get("tiktok", "")
    src = f"posts/{slug}/video.mp4?v={int(os.path.getmtime(os.path.join(d, 'video.mp4')))}"
    sound = SOUND.get(slug, "Silent: add a sound that fits the genre in Instagram (low volume).")
    cards['r:' + slug] = (
        f'<section id="r-{slug}"><h2>{html.escape(title)}</h2><p class="note">{html.escape(sound)}</p>'
        f'<video src="{src}#t=0.1" controls playsinline preload="metadata"></video>'
        f'<button class="save" data-src="{src}" data-name="sift-{slug}.mp4">Save to Photos</button>'
        + block("Instagram caption", ig, slug + "-ig")
        + (block("First comment (pin it)", s["comment"], slug + "-c") if s.get("comment") else "")
        + (f'<details><summary>TikTok caption (tap to open; copy it when you edit the post in the TikTok app)</summary>{block("TikTok", s["tiktok"], slug + "-tt")}</details>' if s.get("tiktok") and s.get("ig") else "")
        + "</section>")


# Carousels: the ig-1..5 slides of each "If you like" post (and Wrapped), a day or two after its Reel.
CAROUSELS = ["01-wrapped", "03-khruangbin", "05-bon-iver", "06-mitski", "04-kaytranada", "07-afro-house",
             "08-tame-impala", "09-frank-ocean", "02-if-you-like"]
for slug in CAROUSELS:
    d = os.path.join(POSTS, slug)
    imgs = sorted(f for f in os.listdir(d) if re.match(r"ig-\d+\.png$", f))
    if not imgs:
        continue
    title, s = sections(os.path.join(d, "caption.txt"))
    srcs = [f"posts/{slug}/{f}" for f in imgs]
    note = ("Regular post, not a Reel. Wrapped is only worth posting until about 15 Dec." if slug == "01-wrapped"
            else "Regular post, not a Reel: the swipeable slides for this pair's Reel.")
    cards['c:' + slug] = (
        f'<section id="c-{slug}"><h2>Carousel · {html.escape(title)}</h2><p class="note">{note} + → Post → select all {len(imgs)} in order → add music → Next.</p>'
        f'<div class="strip">' + "".join(f'<img src="{x}" loading="lazy" alt="">' for x in srcs) + '</div>'
        f'<button class="save" data-srcs="{",".join(srcs)}" data-name="sift-{slug}">Save all {len(imgs)} to Photos</button>'
        + block("Instagram caption", s.get("ig", ""), slug + "-cig")
        + (block("First comment (pin it)", s["comment"], slug + "-cc") if s.get("comment") else "")
        + "</section>")


# The Instagram calendar, 2026. One Reel a day; a carousel (regular post) on some days too.
# DONE = already posted. Change dates here and re-run.
PLAN = [
    ("2026-12-09", ["r:11-swipe-right", "r:10-shef-hello"]),
    ("2026-12-10", ["r:03-khruangbin", "c:01-wrapped"]),
    ("2026-12-11", ["r:12-shef-no-intros"]),
    ("2026-12-12", ["r:05-bon-iver", "c:03-khruangbin"]),
    ("2026-12-13", ["r:06-mitski"]),
    ("2026-12-14", ["r:13-shef-heard-it", "c:05-bon-iver"]),
    ("2026-12-15", ["r:04-kaytranada", "c:06-mitski"]),
    ("2026-12-16", ["r:07-afro-house"]),
    ("2026-12-17", ["r:14-shef-order-up", "c:04-kaytranada"]),
    ("2026-12-18", ["r:08-tame-impala", "c:07-afro-house"]),
    ("2026-12-19", ["r:09-frank-ocean"]),
    ("2026-12-20", ["r:15-shef-beat-drops", "c:08-tame-impala"]),
    ("2026-12-21", ["r:02-if-you-like", "c:09-frank-ocean"]),
    ("2026-12-22", ["r:16-spinning-record"]),
    ("2026-12-23", ["r:17-mustache-tingle", "c:02-if-you-like"]),
]
DONE = {"r:11-swipe-right", "r:10-shef-hello"}
import datetime
missing = [k for k in cards if k not in {i for _, ids in PLAN for i in ids}]
assert not missing, f"not on the calendar: {missing}"


def short(key):
    t = re.sub(r"<[^>]+>", "|", cards[key].split("<h2>")[1].split("</h2>")[0]).split("|")[0]
    kind = "Story" if key in ("r:16-spinning-record", "r:17-mustache-tingle") else ("Carousel" if key[0] == "c" else "Reel")
    return kind, html.unescape(t.replace("Carousel · ", ""))


def label(day):
    d = datetime.date.fromisoformat(day)
    return d.strftime("%a %-d %b")


rows, days, done = [], [], []
for day, ids in PLAN:
    todo = [i for i in ids if i not in DONE]
    items = "".join(
        f'<li class="{"done" if i in DONE else ""}"><a href="#{i.replace(":", "-")}"><span class="k">{short(i)[0]}</span> {html.escape(short(i)[1])}</a></li>'
        for i in ids)
    rows.append(f'<div class="row" data-day="{day}"><div class="d">{label(day)}</div><ul>{items}</ul></div>')
    if todo:
        days.append(f'<div class="day" data-day="{day}"><h1 class="date">{label(day)}<span class="today">Today</span></h1>'
                    + "".join(cards[i] for i in todo) + "</div>")
    done += [cards[i] for i in ids if i in DONE]

page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Sift posts</title><style>
body{{margin:0;background:#0b0b0d;color:#f4f4f5;font:16px/1.4 -apple-system,system-ui,sans-serif;padding:16px 16px 60px}}
h1{{font-size:26px;margin:8px 0 4px}} h1 b{{color:#c9976a}} .intro{{color:#a1a1aa;margin:0 0 18px}}
section{{background:#18181b;border:1px solid #27272a;border-radius:20px;padding:16px;margin:0 0 18px}}
h2{{font-size:18px;margin:0 0 4px}} .note{{color:#c9976a;font-size:14px;margin:0 0 10px}}
video{{width:100%;max-height:70vh;border-radius:14px;background:#000}}
button{{font:inherit;border:0;border-radius:999px;cursor:pointer}}
.save{{display:block;width:100%;margin:10px 0 6px;padding:13px;background:#f4f4f5;color:#0b0b0d;font-weight:700}}
.cap{{margin-top:12px}} .lab{{display:flex;justify-content:space-between;align-items:center;color:#a1a1aa;font-size:13px;text-transform:uppercase;letter-spacing:.5px}}
.lab button{{padding:6px 14px;background:#c9976a;color:#0b0b0d;font-weight:700;text-transform:none;letter-spacing:0}}
pre{{white-space:pre-wrap;font:15px/1.4 -apple-system,system-ui,sans-serif;background:#0b0b0d;border-radius:12px;padding:12px;margin:6px 0 0}}
summary{{color:#a1a1aa;margin-top:12px}}
.part{{margin-top:30px}} .strip{{display:grid;grid-auto-flow:column;grid-auto-columns:62%;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;max-width:100%}} .strip img{{width:100%;display:block;border-radius:12px;scroll-snap-align:start}} section{{min-width:0;overflow:hidden}}
.sched{{background:#18181b;border:1px solid #27272a;border-radius:20px;padding:6px 14px;margin:0 0 18px}}
.row{{display:flex;gap:12px;padding:9px 0;border-bottom:1px solid #27272a}} .row:last-child{{border:0}}
.row .d{{flex:0 0 92px;color:#a1a1aa;font-size:14px;padding-top:1px}} .row ul{{list-style:none;margin:0;padding:0}}
.row a{{color:#f4f4f5;text-decoration:none}} .row li.done a{{color:#52525b;text-decoration:line-through}}
.k{{font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#c9976a;margin-right:4px}}
.row.is-today{{background:#2a2118;margin:0 -14px;padding:9px 14px}} .row.is-today .d{{color:#c9976a;font-weight:700}}
.date{{margin-top:30px;font-size:22px}} .today{{display:none;margin-left:10px;font-size:13px;vertical-align:middle;background:#c9976a;color:#0b0b0d;border-radius:999px;padding:3px 10px}}
.day.is-today .today{{display:inline-block}} .day.is-past .date{{color:#71717a}}
.donebox{{margin-top:30px}} .donebox summary{{font-size:18px;color:#a1a1aa;margin-bottom:12px}}
</style></head><body>
<h1>Sift <b>posts</b></h1>
<p class="intro">Post <b>by date</b>: the schedule is below and again at the bottom, and <b>Today</b> is marked. Carousels are regular posts (+ → Post), not Reels. Tap <b>Save to Photos</b>, then <b>Save Video</b> in the share sheet. Tap <b>Copy</b> on a caption and paste it in Instagram.
Post Reels from the Instagram app: + → Reel → the video → add a sound (Music) → Next → paste the caption → More options → Schedule. Once it's live, paste the first comment and pin it.</p>
<h1 class="part">Schedule</h1>
<button class="save" id="jump">Jump to today</button>
<div class="sched">{''.join(rows)}</div>
{''.join(days)}
<details class="donebox"><summary>Already posted ({len(done)})</summary>{''.join(done)}</details>
<h1 class="part">Schedule</h1>
<div class="sched">{''.join(rows)}</div>
<script>
const now = new Date(), today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
document.querySelectorAll("[data-day]").forEach(el => el.classList.add(el.dataset.day === today ? "is-today" : el.dataset.day < today ? "is-past" : "is-future"));
document.getElementById("jump").onclick = () => {{
  const el = document.querySelector(".day.is-today") || document.querySelector(".day.is-future") || document.querySelector(".day:last-of-type");
  if (el) el.scrollIntoView({{ behavior: "smooth" }});
}};
</script>
<script>
// Save to Photos: fetch the video, then hand it to the iPhone share sheet ("Save Video").
// Safari only opens the share sheet straight from a tap, so a slow download needs a second tap.
const ready = new Map();
document.querySelectorAll(".save").forEach(b => b.addEventListener("click", async () => {{
  const label = b.dataset.label || (b.dataset.label = b.textContent);
  const srcs = b.dataset.srcs ? b.dataset.srcs.split(",") : [b.dataset.src], key = srcs.join(",");
  try {{
    if (!ready.has(key)) {{
      b.textContent = srcs.length > 1 ? "Getting the images…" : "Getting the video…";
      const files = await Promise.all(srcs.map(async (s, i) => {{
        const blob = await (await fetch(s)).blob(), png = s.endsWith(".png");
        return new File([blob], png ? `${{b.dataset.name}}-${{i + 1}}.png` : b.dataset.name, {{ type: png ? "image/png" : "video/mp4" }});
      }}));
      ready.set(key, files);
    }}
    const files = ready.get(key);
    if (navigator.canShare && navigator.canShare({{ files }})) {{
      try {{ await navigator.share({{ files }}); b.textContent = label; }}
      catch (e) {{ b.textContent = e.name === "AbortError" ? label : "Ready: tap again to save"; }}
    }} else {{
      files.forEach(file => {{ const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); }});
      b.textContent = "Downloaded (Files → Downloads)";
    }}
  }} catch (e) {{ b.textContent = "Couldn't get it. Long-press the video instead"; }}
}}));
document.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {{
  const text = document.getElementById(b.dataset.copy).textContent;
  try {{ await navigator.clipboard.writeText(text); }} catch (_) {{
    const r = document.createRange(); r.selectNodeContents(document.getElementById(b.dataset.copy));
    getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand("copy");
  }}
  b.textContent = "Copied ✓"; setTimeout(() => b.textContent = "Copy", 1500);
}}));
</script></body></html>
"""
out = os.path.join(SOCIAL, "phone.html")
open(out, "w", encoding="utf-8", newline="\n").write(page)
print("wrote", out, len(cards), "posts over", len(PLAN), "days")
