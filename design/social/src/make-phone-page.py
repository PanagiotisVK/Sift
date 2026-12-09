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
         "09-frank-ocean", "15-shef-beat-drops", "02-if-you-like"]
SOUND = {
    "11-swipe-right": "The sound is already in this video. Post it as is; don't add music.",
    "10-shef-hello": "Silent: add a playful, no-vocals sound in Instagram.",
}
for s in ("12-shef-no-intros", "13-shef-heard-it", "14-shef-order-up", "15-shef-beat-drops"):
    SOUND[s] = "Silent: add a playful, no-vocals sound in Instagram."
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


cards = []
for slug in ORDER:
    d = os.path.join(POSTS, slug)
    if not os.path.exists(os.path.join(d, "video.mp4")):
        continue
    title, s = sections(os.path.join(d, "caption.txt"))
    ig = s.get("ig") or s.get("tiktok", "")
    src = f"posts/{slug}/video.mp4"
    sound = SOUND.get(slug, "Silent: add a sound that fits the genre in Instagram (low volume).")
    cards.append(
        f'<section><h2>{html.escape(title)}</h2><p class="note">{html.escape(sound)}</p>'
        f'<video src="{src}#t=0.1" controls playsinline preload="metadata"></video>'
        f'<button class="save" data-src="{src}" data-name="sift-{slug}.mp4">Save to Photos</button>'
        + block("Instagram caption", ig, slug + "-ig")
        + (block("First comment (pin it)", s["comment"], slug + "-c") if s.get("comment") else "")
        + (f'<details><summary>TikTok caption (tap to open; copy it when you edit the post in the TikTok app)</summary>{block("TikTok", s["tiktok"], slug + "-tt")}</details>' if s.get("tiktok") and s.get("ig") else "")
        + "</section>")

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
</style></head><body>
<h1>Sift <b>posts</b></h1>
<p class="intro">Post <b>one a day, top to bottom</b>. Tap <b>Save to Photos</b>, then <b>Save Video</b> in the share sheet. Tap <b>Copy</b> on a caption and paste it in Instagram.
Post Reels from the Instagram app: + → Reel → the video → add a sound (Music) → Next → paste the caption → More options → Schedule. Once it's live, paste the first comment and pin it.</p>
{''.join(cards)}
<script>
// Save to Photos: fetch the video, then hand it to the iPhone share sheet ("Save Video").
// Safari only opens the share sheet straight from a tap, so a slow download needs a second tap.
const ready = new Map();
document.querySelectorAll(".save").forEach(b => b.addEventListener("click", async () => {{
  const src = b.dataset.src, name = b.dataset.name;
  try {{
    if (!ready.has(src)) {{
      b.textContent = "Getting the video…";
      const blob = await (await fetch(src)).blob();
      ready.set(src, new File([blob], name, {{ type: "video/mp4" }}));
    }}
    const file = ready.get(src);
    if (navigator.canShare && navigator.canShare({{ files: [file] }})) {{
      try {{ await navigator.share({{ files: [file] }}); b.textContent = "Save to Photos"; }}
      catch (e) {{ b.textContent = e.name === "AbortError" ? "Save to Photos" : "Ready: tap again to save"; }}
    }} else {{
      const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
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
print("wrote", out, len(cards), "posts")
