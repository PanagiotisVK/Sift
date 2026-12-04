W="#f4f4f5"; D="#26262c"; BR="#b8875a"; INK="#09090b"
def hat(rot=-8): return f'<g transform="rotate({rot} 60 22)"><path d="M47 25 q-6 -11 4 -12 q2 -6 9 -6 q7 0 9 6 q10 1 4 12 z" fill="{W}"/><path d="M46 25 h28 v5 q0 2 -2 2 h-24 q-2 0 -2 -2 z" fill="{W}" stroke="{D}" stroke-width="1.6"/></g>'
def stache(cx=58, top=56.4, step=1.9, bw=1.5, k=1.15):
    tops=[1.9,1.2,0.6,0.2,0.0,0.0,0.5,0.0,0.0,0.2,0.6,1.2,1.9]; hs=[2.4,4.0,5.4,6.4,6.8,6.2,3.4,6.2,6.8,6.4,5.4,4.0,2.4]
    return "".join(f'<rect x="{cx+(i-6)*step-bw/2:.2f}" y="{top+tops[i]*k:.2f}" width="{bw}" height="{hs[i]*k:.2f}" rx="{bw/2}" fill="{BR}"/>' for i in range(13))
def limb(d): return f'<path d="{d}" stroke="{W}" stroke-width="7" stroke-linecap="round" fill="none"/>'
def eyes(kind="round"):
    if kind=="round": return f'<circle cx="50" cy="47" r="3.2" fill="{W}"/><circle cx="68" cy="47" r="3.2" fill="{W}"/>'
    if kind=="wide": return f'<circle cx="50" cy="46.5" r="4.2" fill="{W}"/><circle cx="68" cy="46.5" r="4.2" fill="{W}"/>'
    if kind=="smile": return "".join(f'<path d="M{x-3.8} {48.4} q3.8 -4.7 7.6 0" stroke="{W}" stroke-width="2.6" stroke-linecap="round" fill="none"/>' for x in (50,68))
    if kind=="side": return f'<circle cx="52.5" cy="47" r="3.2" fill="{W}"/><circle cx="70.5" cy="47" r="3.2" fill="{W}"/>'
BODY=f'<path d="M61.5 42 q-7 17 -1.5 34" stroke="{W}" stroke-width="34" stroke-linecap="round" fill="none"/><path d="M61.5 42 q-7 17 -1.5 34" stroke="{D}" stroke-width="26" stroke-linecap="round" fill="none"/>'
LEGS=limb("M51 90 q-6 6 -13 7")+limb("M69 90 q6 6 13 7")
def record(cx, cy, r, rot=0): return f'<g transform="rotate({rot} {cx} {cy})"><circle cx="{cx}" cy="{cy}" r="{r}" fill="#121214" stroke="{W}" stroke-width="1.2"/><circle cx="{cx}" cy="{cy}" r="{r*0.66:.2f}" fill="none" stroke="#3a3a42" stroke-width=".7"/><circle cx="{cx}" cy="{cy}" r="{r*0.3:.2f}" fill="{BR}"/><circle cx="{cx}" cy="{cy}" r=".8" fill="#121214"/></g>'
def shef(arms, eyekind="round", extra_back="", extra_front="", hat_rot=-8):
    return extra_back+LEGS+arms+BODY+hat(hat_rot)+eyes(eyekind)+stache()+extra_front
def out(name, vb, inner): open(name,"w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{inner}</svg>')
# 1. flipping a record in a pan
pan = f'<path d="M95 56 l9 -2" stroke="{W}" stroke-width="3" stroke-linecap="round"/><path d="M103 53 q12 6 26 -2" stroke="{W}" stroke-width="3.4" fill="#1c1c20" stroke-linecap="round"/>'
fly = record(117, 24, 9, -20) + '<path d="M108 40 q2 -5 0 -9 M126 39 q-2 -5 0 -9" stroke="#f4f4f5" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".6"/>'
out("pose-flip.svg", "18 -2 120 104", shef(limb("M41 57 q-10 5 -12 13")+limb("M79 57 q9 4 16 -1"), "wide", extra_front=pan+fly))
# 2. holding up a phone, proud
phone = f'<rect x="83" y="22" width="16" height="27" rx="3.2" fill="#121214" stroke="{W}" stroke-width="1.8"/><path d="M91 40 l-3.6 -3.4 a2.2 2.2 0 0 1 3.6 -2.6 a2.2 2.2 0 0 1 3.6 2.6 z" fill="{BR}"/>'
out("pose-phone.svg", "16 4 100 100", shef(limb("M41 57 q-10 5 -12 13")+limb("M79 57 q8 -2 9 -10"), "smile", extra_front=phone))
# 3. love / pass: hands up with a heart and an x
heart = f'<circle cx="101" cy="40" r="9" fill="{BR}"/><path d="M101 44.6 l-4.6 -4.3 a2.8 2.8 0 0 1 4.6 -3.3 a2.8 2.8 0 0 1 4.6 3.3 z" fill="{INK}"/>'
cross = f'<circle cx="19" cy="40" r="9" fill="#3f3f46"/><path d="M15.6 36.6 l6.8 6.8 M22.4 36.6 l-6.8 6.8" stroke="{W}" stroke-width="2.2" stroke-linecap="round"/>'
out("pose-lovepass.svg", "6 4 108 100", shef(limb("M41 57 q-12 -2 -16 -10")+limb("M79 57 q12 -2 16 -10"), "side", extra_front=heart+cross))
# 4. presenting (one hand out, palm up), winking
wink = f'<path d="M46.2 48.4 q3.8 -4.7 7.6 0" stroke="{W}" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="68" cy="47" r="3.2" fill="{W}"/>'
out("pose-present.svg", "16 4 104 100", LEGS+limb("M41 57 q-10 5 -12 13")+limb("M79 57 q12 4 20 0")+BODY+hat(-14)+wink+stache())
# 5. headbang: eyes shut, notes flying
notes = f'<path d="M92 20 v12 a3.2 2.6 0 1 1 -2 -2.4 v-12 l8 -2 v4 z" fill="{W}"/><path d="M28 16 v11 a3 2.4 0 1 1 -2 -2.2 v-11 l7 -1.8 v3.6 z" fill="{BR}"/>'
shut = "".join(f'<path d="M{x-3.4} 47.4 h6.8" stroke="{W}" stroke-width="2.6" stroke-linecap="round"/>' for x in (50,68))
out("pose-vibe.svg", "12 2 104 100", f'<g transform="rotate(-10 60 60)">{LEGS}{limb("M41 57 q-9 -6 -10 -16")}{limb("M79 57 q9 -6 10 -16")}{BODY}{hat(-20)}{shut}{stache()}</g>'+notes)
