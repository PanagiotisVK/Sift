"""Turns a recording from record.js into the "If you like ___" post.

    node   design/social/src/record.js "Fred again..|Four Tet" <runDir> 13
    python design/social/src/make-post.py <runDir> [post folder, default 02-if-you-like]

Writes, in design/social/posts/<post folder>/:
  ig-1..5.png, tiktok-1..5.png   the carousel (render.js, from likes.json)
  video.mp4                      1080x1920, silent: add the sound inside TikTok/Instagram
  card.png                       the first card, full resolution
  likes.json                     the run's songs, which the slides and video read
The song list is the run's own output, in the order Sift served it, minus songs by the
artists that were typed in (the post says "none of them are by ...").
Needs ffmpeg on PATH and Node 22+.
"""
import re
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
POST_NAME = sys.argv[2] if len(sys.argv) > 2 else "02-if-you-like"
POST = os.path.join(HERE, "..", "posts", POST_NAME)
BUILD = os.path.join(HERE, ".build")
FPS = 60
SCREEN_W, SCREEN_X, SCREEN_Y = 596, 242, 482   # inside video-chrome.html's .hole and its 12px border
CTA_SECONDS = 2.6


def run(cmd: list[str]) -> None:
    print("$ " + " ".join(cmd[:6]) + (" ..." if len(cmd) > 6 else ""))
    subprocess.run(cmd, check=True, cwd=ROOT, env={**os.environ, "SIFT_POST": POST_NAME})


def write_likes(rec: dict) -> dict:
    # A seed written "genre:House" is a genre; show it without the prefix, and only
    # leave out songs by the artists that were typed in.
    raw = rec["seeds"]
    seeds = [re.sub(r"(?i)^genre:", "", s).strip() for s in raw]
    lower = [s.lower() for s, r in zip(seeds, raw) if not r.lower().startswith("genre:")]
    songs = [{"title": t["title"], "artist": t["artist"], "year": t.get("year")}
             for t in rec["served"] if not any(s in t["artist"].lower() for s in lower)]
    if len(songs) < 6:
        sys.exit(f"Only {len(songs)} songs not by {seeds}; record more cards.")
    likes = {
        "seed": " & ".join(seeds),
        "seeds": seeds,
        "has_genre": any(r.lower().startswith("genre:") for r in raw),
        "for": os.environ.get("SIFT_FOR", ""),   # a reply post: the commenter's @handle
        "songs": songs,
        "shot": f"/design/social/posts/{POST_NAME}/card.png",
        "recorded_from": "record.js run of the web build; songs are the engine's own output, in order",
    }
    with open(os.path.join(POST, "likes.json"), "w", encoding="utf-8") as f:
        json.dump(likes, f, ensure_ascii=False, indent=1)
    return likes


def segments(rec: dict) -> list[tuple[float, float, float]]:
    """(start, end, speed) in recording time: typing, the loading screen, then the deck."""
    m = {x["name"]: x["t"] for x in rec["marks"]}
    start, first, end = m["start"], m["first-card"], m["end"]
    load_len = first - (start + 0.6)
    # Cold open: the first second is the hook, so it shows the payoff (a song being loved
    # and landing in Finds) before rewinding to the typing. Result first, then how.
    teaser = []
    if "swipe-0-love" in m:
        teaser = [(m["swipe-0-love"] - 0.5, m["swipe-0-love"] + 0.9, 1.0)]
    # Since the quick first card, the first song is up before the deck has cooked, and the
    # recorder waits on it (deck-wait .. deck-ready) before swiping. Nothing moves on screen
    # in that wait, so it is squeezed to half a second.
    if "deck-wait" in m and "deck-ready" in m:
        wait, ready = m["deck-wait"], m["deck-ready"]
        deck = [(first, wait, 1.2), (wait, ready, max(1.0, (ready - wait) / 0.5)), (ready, end, 1.2)]
    else:
        deck = [(first, end, 1.2)]
    return teaser + [
        (m["onboarding"] + 0.9, start + 0.6, 1.6),     # typing the two picks, a little faster
        (start + 0.6, first, max(1.0, load_len / 2.0)),  # Shef cooking, squeezed to two seconds
    ] + deck                                            # the deck and the Finds screen


def build_screen(run_dir: str, rec: dict) -> tuple[str, float]:
    frames = sorted(rec["frames"], key=lambda f: f["t"])
    lines, total = ["ffconcat version 1.0"], 0.0
    last = None
    for a, b, speed in segments(rec):
        for i, fr in enumerate(frames):
            nxt = frames[i + 1]["t"] if i + 1 < len(frames) else b
            lo, hi = max(fr["t"], a), min(nxt, b)
            if hi <= lo:
                continue
            path = os.path.join(run_dir, "frames", fr["f"]).replace("\\", "/")
            dur = (hi - lo) / speed
            lines += [f"file '{path}'", f"duration {dur:.4f}"]
            total += dur
            last = path
    lines.append(f"file '{last}'")   # the concat demuxer drops the last duration otherwise
    lst = os.path.join(BUILD, "frames.ffconcat")
    with open(lst, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    out = os.path.join(BUILD, "screen.mp4")
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
         "-vf", f"fps={FPS},scale={SCREEN_W}:-2:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", out])
    return out, total


def compose(screen: str, total: float) -> str:
    out = os.path.join(POST, "video.mp4")
    cut = total - CTA_SECONDS
    fc = (f"[0][1]overlay={SCREEN_X}:{SCREEN_Y}:shortest=1[a];"
          f"[a][2]overlay=0:0:enable='lt(t,{cut:.2f})'[b];"
          f"[b][3]overlay=0:0:enable='gte(t,{cut:.2f})'[v]")
    run(["ffmpeg", "-y", "-loglevel", "error",
         "-f", "lavfi", "-i", f"color=c=0x0b0b0d:s=1080x1920:r={FPS}:d={total:.2f}",
         "-i", screen,
         "-loop", "1", "-i", os.path.join(BUILD, "chrome-hook.png"),
         "-loop", "1", "-i", os.path.join(BUILD, "chrome-cta.png"),
         "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
         "-filter_complex", fc, "-map", "[v]", "-map", "4:a", "-t", f"{total:.2f}",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "slow",
         "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out])
    return out


def main() -> None:
    run_dir = os.path.abspath(sys.argv[1])
    with open(os.path.join(run_dir, "run.json"), encoding="utf-8") as f:
        rec = json.load(f)
    os.makedirs(POST, exist_ok=True)
    os.makedirs(BUILD, exist_ok=True)
    likes = write_likes(rec)
    shutil.copyfile(os.path.join(run_dir, "card.png"), os.path.join(POST, "card.png"))
    run(["node", "design/social/src/render.js", POST_NAME + "/"])
    run(["node", "design/social/src/render.js", ".build/chrome"])
    screen, total = build_screen(run_dir, rec)
    out = compose(screen, total)
    print(f"video {out}  {total:.1f}s  seeds {likes['seed']}")


if __name__ == "__main__":
    main()
