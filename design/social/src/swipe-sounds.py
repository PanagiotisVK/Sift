"""Original soundtrack for the "Swipe right on songs" reel (design/social/shef/scenes.html?s=swipe).
Lo-fi house at 120 BPM (a bar every 2 s), written from scratch: no samples, no library music,
so the video can be boosted as an ad. Every effect lands on the scene's own timings:

  1.0 love   2.5 nah   3.5 heard   5.0 heat check
  6.0-8.0    "every song starts at the best part": the music goes muffled like an intro, builds...
  8.0        ...and drops on the frame the playhead snaps to the best part
  10.0 fan of cards   12.0 end card (ta-da)   13.6 Shef winks   14.5-15 swell back into frame 0

usage: python swipe-sounds.py out.wav        (plain Python, no numpy; about 20 s to run)
"""
import math, random, struct, sys, wave

SR = 44100
LEN = 15.0
N = int(SR * LEN)
TAU = 2 * math.pi
random.seed(11)
music = [0.0] * N     # goes through the "intro" filter and the kick pump
drums = [0.0] * N     # goes through the intro filter, not the pump
sfx = [0.0] * N       # always clean, on top


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def put(buf, t0, samples, gain=1.0):
    i0 = int(t0 * SR)
    for k, v in enumerate(samples):
        i = i0 + k
        if 0 <= i < N:
            buf[i] += gain * v


def noise(n):
    return [random.uniform(-1, 1) for _ in range(n)]


def biquad(x, kind, f, q=0.7):
    """One RBJ biquad over a whole list (lowpass, highpass or bandpass)."""
    w = TAU * f / SR
    cw, sw = math.cos(w), math.sin(w)
    a = sw / (2 * q)
    if kind == "lp":
        b0, b1, b2 = (1 - cw) / 2, 1 - cw, (1 - cw) / 2
    elif kind == "hp":
        b0, b1, b2 = (1 + cw) / 2, -(1 + cw), (1 + cw) / 2
    else:
        b0, b1, b2 = a, 0.0, -a
    a0, a1, a2 = 1 + a, -2 * cw, 1 - a
    b0, b1, b2, a1, a2 = b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
    y, x1, x2, y1, y2 = [], 0.0, 0.0, 0.0, 0.0
    for v in x:
        o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, o
        y.append(o)
    return y


# ---------- instruments ----------
def kick(big=False):
    n = int(SR * (0.5 if big else 0.32))
    out, ph = [], 0.0
    for k in range(n):
        t = k / SR
        f = 48 + (130 if big else 105) * math.exp(-t / 0.035)
        ph += TAU * f / SR
        out.append(math.sin(ph) * math.exp(-t / (0.32 if big else 0.2)) + (0.35 * math.exp(-t / 0.004) if k < 200 else 0))
    return out


def clap():
    n = int(SR * 0.22)
    env = []
    for k in range(n):
        t = k / SR
        burst = max(math.exp(-(t - d) / 0.006) if t >= d else 0 for d in (0, 0.011, 0.022))
        env.append(max(burst, 0.55 * math.exp(-t / 0.09)) if t >= 0.022 else burst)
    return [e * v for e, v in zip(env, biquad(noise(n), "bp", 1400, 0.9))]


def hat(open_=False):
    n = int(SR * (0.16 if open_ else 0.05))
    d = 0.06 if open_ else 0.014
    return [v * math.exp(-(k / SR) / d) for k, v in enumerate(biquad(noise(n), "hp", 7500))]


def ep(f, dur=0.55):
    """Electric-piano stab: sine plus a soft bell partial."""
    n = int(SR * dur)
    return [(math.sin(TAU * f * k / SR) + 0.22 * math.sin(TAU * 2 * f * k / SR) * math.exp(-(k / SR) / 0.08)
             + 0.06 * math.sin(TAU * 7 * f * k / SR) * math.exp(-(k / SR) / 0.02))
            * min(1, k / 60) * math.exp(-(k / SR) / 0.38) for k in range(n)]


def pad(f, dur):
    """Soft, slightly detuned pad that swells in and out over the bar."""
    n = int(SR * dur)
    out = []
    for k in range(n):
        t = k / SR
        env = min(1, t / 0.25) * min(1, (dur - t) / 0.3)
        s = 0.0
        for h, g in ((1, 1.0), (2, 0.35), (3, 0.15)):
            s += g * (math.sin(TAU * f * h * t) + math.sin(TAU * f * h * 1.004 * t)) * 0.5
        out.append(s * env)
    return out


def bass(f, dur=0.42):
    n = int(SR * dur)
    return [(math.sin(TAU * f * k / SR) + 0.3 * math.sin(TAU * 2 * f * k / SR)) * min(1, k / 80) * math.exp(-(k / SR) / 0.3)
            for k in range(n)]


def pluck(f, ring=0.32):
    n = int(SR * (ring * 3))
    return [min(1, k / 40) * (math.sin(TAU * f * k / SR) * math.exp(-(k / SR) / ring)
            + 0.25 * math.sin(TAU * 3.9 * f * k / SR) * math.exp(-(k / SR) / 0.05)) for k in range(n)]


def whoosh(dur, f0, f1, q=1.2):
    """Filtered noise whose band sweeps from f0 to f1: a card flying past."""
    n = int(SR * dur)
    src = noise(n)
    out, seg = [], 256
    for i in range(0, n, seg):
        k = i / n
        f = f0 * (f1 / f0) ** k
        out += biquad(src[i:i + seg], "bp", f, q)
    return [v * math.sin(math.pi * k / n) ** 1.5 for k, v in enumerate(out)]


def thud():
    n = int(SR * 0.16)
    return [math.sin(TAU * (60 + 80 * math.exp(-(k / SR) / 0.02)) * k / SR) * math.exp(-(k / SR) / 0.06) for k in range(n)]


def riser(dur):
    n = int(SR * dur)
    src = noise(n)
    out, seg = [], 256
    for i in range(0, n, seg):
        out += biquad(src[i:i + seg], "bp", 300 * (6000 / 300) ** (i / n), 1.0)
    return [v * (k / n) ** 2 for k, v in enumerate(out)]


def crash(dur=1.6):
    n = int(SR * dur)
    return [v * math.exp(-(k / SR) / 0.5) for k, v in enumerate(biquad(noise(n), "hp", 4000))]


# ---------- the groove ----------
BAR = 2.0
CHORDS = [  # bass root, chord tones
    (41, [57, 60, 64, 67]),   # Fmaj9
    (40, [55, 59, 62, 64]),   # Em7
    (38, [53, 57, 60, 64]),   # Dm9
    (36, [52, 55, 59, 62]),   # Cmaj9
]
GROOVE = [(0.0, 6.0), (8.0, 12.0)]      # full drums; 6-8 is the muffled "intro"
kick_times = []
for bar in range(6):
    t0 = bar * BAR
    root, tones = CHORDS[bar % 4]
    for n_ in tones:
        put(music, t0, pad(hz(n_), BAR), 0.05)
    for st in (0.25, 1.25):  # EP stabs on the offbeats
        for n_ in tones:
            put(music, t0 + st, ep(hz(n_ + 12)), 0.045)
    for st, m in ((0.0, root), (0.75, root), (1.5, root + 7), (1.75, root + 12)):
        put(music, t0 + st, bass(hz(m + 12)), 0.32)
    for b in range(4):
        t = t0 + b * 0.5
        kick_times.append(t)
        put(drums, t, kick(), 0.9)
        in_groove = any(a <= t < z for a, z in GROOVE)
        if in_groove:
            if b in (1, 3):
                put(drums, t, clap(), 0.35)
            put(drums, t + 0.25, hat(open_=(b == 3)), 0.22 if b == 3 else 0.16)
            for s16 in (0.125, 0.375):
                put(drums, t + s16, hat(), 0.07)

# The hook melody after the drop (8-12 s), marimba-like plucks, slightly swung.
MEL = [[69, 72, 76, 72, 67, 69, 72, None], [67, 71, 74, 71, 64, 67, 71, None]]
for bi, line in enumerate(MEL):
    for e, m in enumerate(line):
        if m:
            put(sfx, 8.0 + bi * BAR + e * 0.25 + (0.03 if e % 2 else 0), pluck(hz(m + 12)), 0.16)

# The end card: drums stop, a ta-da chord rings out.
put(drums, 12.0, kick(big=True), 0.9)
put(sfx, 12.0, crash(2.0), 0.12)
for k, m in enumerate([65, 69, 72, 76, 79]):           # F A C E G arpeggio
    put(sfx, 12.0 + k * 0.06, pluck(hz(m + 12), ring=0.7), 0.17)
for m in [53, 57, 60, 64, 67]:
    put(music, 12.0, pad(hz(m), 2.4), 0.07)
put(music, 12.0, bass(hz(41 + 12), 1.4), 0.32)
put(sfx, 13.6, pluck(hz(96), 0.2), 0.12)               # Shef winks
put(sfx, 13.68, pluck(hz(100), 0.25), 0.1)

# ---------- the swipes ----------
def swipe_fx(at, kind):
    put(sfx, at - 0.16, thud(), 0.5)                     # the stamp lands
    if kind == "heard":
        put(sfx, at - 0.04, whoosh(0.36, 500, 5000), 0.55)
    else:
        put(sfx, at - 0.04, whoosh(0.4, 2400 if kind == "nah" else 900, 700 if kind == "nah" else 3600), 0.55)
    if kind == "love":
        put(sfx, at + 0.02, pluck(hz(88), 0.18), 0.16)
        put(sfx, at + 0.1, pluck(hz(93), 0.22), 0.16)
    elif kind == "nah":
        put(sfx, at, pluck(hz(55), 0.12), 0.2)
        put(sfx, at + 0.09, pluck(hz(50), 0.14), 0.2)
    elif kind == "heard":
        put(sfx, at - 0.02, pluck(hz(91), 0.08), 0.12)
    elif kind == "heat":
        put(sfx, at - 0.16, kick(big=True), 0.6)
        put(sfx, at, crash(1.2), 0.09)
        for k, m in enumerate([84, 88, 91, 96]):
            put(sfx, at + 0.04 + k * 0.05, pluck(hz(m), 0.2), 0.11)

for at, kind in ((1.0, "love"), (2.5, "nah"), (3.5, "heard"), (5.0, "heat")):
    swipe_fx(at, kind)

# ---------- the best part ----------
put(sfx, 5.9, whoosh(0.8, 200, 1200, 0.8), 0.25)        # camera pushes in
put(sfx, 7.0, riser(1.0), 0.45)                          # the build
for k in range(16):                                      # snare roll, faster and louder
    t = 7.0 + 1.0 * (1 - (1 - k / 16) ** 1.6)
    put(sfx, t, clap(), 0.06 + 0.16 * k / 16)
put(sfx, 8.0, kick(big=True), 0.85)                      # the drop
put(sfx, 8.0, crash(1.8), 0.14)
put(sfx, 9.3, whoosh(0.6, 1500, 300, 0.8), 0.2)          # camera pulls back
for k in range(6):                                       # the deck fans out: a riffle of cards
    put(sfx, 9.85 + k * 0.07, biquad(noise(int(SR * 0.03)), "bp", 3000 + 400 * k, 1.5), 0.25)
put(sfx, 14.45, riser(0.55), 0.18)                       # swell back into frame 0

# ---------- mix ----------
# The "intro": everything but the effects goes through a lowpass that closes 6.0-6.5 and snaps open at 8.0.
def intro_filter(buf):
    out, y = [0.0] * N, 0.0
    for i in range(N):
        t = i / SR
        if 6.0 <= t < 8.0:
            k = min(1, (t - 6.0) / 0.5)
            f = 18000 * (220 / 18000) ** k
            a = 1 - math.exp(-TAU * f / SR)
            y += a * (buf[i] - y)
            out[i] = y * (1 - 0.5 * k)
        else:
            y = buf[i]
            out[i] = buf[i]
    return out


# The pump: the pad, chords and bass duck under each kick, the way house records breathe.
pump = [1.0] * N
for kt in kick_times + [12.0]:
    i0 = int(kt * SR)
    for k in range(int(SR * 0.3)):
        i = i0 + k
        if i < N:
            pump[i] = min(pump[i], 1 - 0.45 * math.exp(-(k / SR) / 0.09))
music = [m * p for m, p in zip(music, pump)]
mixed = [a + b for a, b in zip(intro_filter(music), intro_filter(drums))]
total = [m + s for m, s in zip(mixed, sfx)]
# Short fade at the very end so the loop back to 0 has no click.
for k in range(int(SR * 0.03)):
    total[N - 1 - k] *= k / (SR * 0.03)
peak = max(abs(v) for v in total) or 1
out = sys.argv[1] if len(sys.argv) > 1 else "swipe.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v / peak * 0.89)) * 32767)) for v in total))
print("wrote", out)
