// Shef, drawn from code: the same shapes as design/app-store-screenshots/source/poses.py,
// but with every part a parameter so a scene can animate him frame by frame.
// Units are Shef's own (he stands in roughly x 25..95, y 5..100).
const W = "#f4f4f5", D = "#26262c", BR = "#b8875a", INK = "#09090b";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));                 // 0..1 progress of t through [a,b]
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const easeOut = k => 1 - Math.pow(1 - k, 3);
const back = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };   // overshoot

function hat(rot = -8) {
  return `<g transform="rotate(${rot} 60 22)"><path d="M47 25 q-6 -11 4 -12 q2 -6 9 -6 q7 0 9 6 q10 1 4 12 z" fill="${W}"/>` +
    `<path d="M46 25 h28 v5 q0 2 -2 2 h-24 q-2 0 -2 -2 z" fill="${W}" stroke="${D}" stroke-width="1.6"/></g>`;
}
// The mustache is a little waveform; `t` makes it breathe the way it does in the app.
function stache(t = 0, amp = .3, cx = 58, top = 56.4, step = 1.9, bw = 1.5, k = 1.15) {
  const tops = [1.9, 1.2, .6, .2, 0, 0, .5, 0, 0, .2, .6, 1.2, 1.9], hs = [2.4, 4, 5.4, 6.4, 6.8, 6.2, 3.4, 6.2, 6.8, 6.4, 5.4, 4, 2.4];
  let s = "";
  for (let i = 0; i < 13; i++) {
    const m = 1 - amp * (.5 + .5 * Math.sin(2 * Math.PI * t / 1.2 + i * .73));
    const h = hs[i] * k * m, y = top + tops[i] * k + (hs[i] * k - h) / 2;
    s += `<rect x="${(cx + (i - 6) * step - bw / 2).toFixed(2)}" y="${y.toFixed(2)}" width="${bw}" height="${h.toFixed(2)}" rx="${bw / 2}" fill="${BR}"/>`;
  }
  return s;
}
const limb = d => `<path d="${d}" stroke="${W}" stroke-width="7" stroke-linecap="round" fill="none"/>`;
// An arm from a shoulder to a hand, bowed by `bend` (positive bows outward/down).
function arm(sx, sy, hx, hy, bend = 6) {
  const mx = (sx + hx) / 2, my = (sy + hy) / 2, dx = hx - sx, dy = hy - sy, L = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / L) * bend, cy = my + (dx / L) * bend;
  return limb(`M${sx} ${sy} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`);
}
function eyes(kind = "round", look = 0) {
  const L = 50 + look, R = 68 + look;
  switch (kind) {
    case "wide": return `<circle cx="${L}" cy="46.5" r="4.4" fill="${W}"/><circle cx="${R}" cy="46.5" r="4.4" fill="${W}"/>`;
    case "smile": return [L, R].map(x => `<path d="M${x - 3.8} 48.4 q3.8 -4.7 7.6 0" stroke="${W}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`).join("");
    case "shut": return [L, R].map(x => `<path d="M${x - 3.4} 47.4 h6.8" stroke="${W}" stroke-width="2.6" stroke-linecap="round"/>`).join("");
    case "bored": return [L, R].map(x => `<path d="M${x - 3.4} 46.6 a3.4 3.4 0 0 0 6.8 0 z" fill="${W}"/><path d="M${x - 4} 46.4 h8" stroke="${W}" stroke-width="1.6" stroke-linecap="round"/>`).join("");
    case "wink": return `<path d="M${L - 3.8} 48.4 q3.8 -4.7 7.6 0" stroke="${W}" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="${R}" cy="47" r="3.2" fill="${W}"/>`;
    default: return `<circle cx="${L}" cy="47" r="3.2" fill="${W}"/><circle cx="${R}" cy="47" r="3.2" fill="${W}"/>`;
  }
}
const BODY = `<path d="M61.5 42 q-7 17 -1.5 34" stroke="${W}" stroke-width="34" stroke-linecap="round" fill="none"/>` +
  `<path d="M61.5 42 q-7 17 -1.5 34" stroke="${D}" stroke-width="26" stroke-linecap="round" fill="none"/>`;
const LEGS = limb("M51 90 q-6 6 -13 7") + limb("M69 90 q6 6 13 7");
function record(cx, cy, r, rot = 0) {
  return `<g transform="rotate(${rot} ${cx} ${cy})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#121214" stroke="${W}" stroke-width="1.2"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r * .66).toFixed(2)}" fill="none" stroke="#3a3a42" stroke-width=".7"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r * .3).toFixed(2)}" fill="${BR}"/><circle cx="${cx}" cy="${cy}" r=".8" fill="#121214"/>` +
    `<path d="M${cx - r * .55} ${cy - r * .55} a${r * .78} ${r * .78} 0 0 1 ${r * .5} -${r * .22}" stroke="#ffffff" stroke-opacity=".35" stroke-width=".8" fill="none"/></g>`;
}
// The whole chef. o: { t, eyes, look, hatRot, tilt, bob, lArm:[hx,hy,bend], rArm:[...], back, front }
function shef(o = {}) {
  const t = o.t || 0;
  const la = o.lArm || [29, 70, -4], ra = o.rArm || [91, 70, 4];
  const inner = (o.back || "") + LEGS + arm(41, 57, ...la) + arm(79, 57, ...ra) + BODY +
    hat(o.hatRot ?? -8) + eyes(o.eyes || "round", o.look || 0) + stache(t, o.stacheAmp ?? .3) + (o.front || "");
  return `<g transform="translate(0 ${(o.bob || 0).toFixed(2)}) rotate(${(o.tilt || 0).toFixed(2)} 60 80)">${inner}</g>`;
}
