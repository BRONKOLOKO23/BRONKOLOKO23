'use strict';
/* "Et si les dinosaures étaient encore là ?" — 30s vertical 2D cartoon.
   Everything is drawn procedurally; render(t) is deterministic for any time t (seconds). */
const W = 1080, H = 1920;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const OL = '#25183d';
const C = {
  rex: '#74d94f', rexD: '#4ea93a', rexB: '#dcf8a0', scarf: '#ff3b52', scarfD: '#c01e36',
  pack: '#3f8cff', packD: '#2762c8', bra: '#ffd84d', braD: '#e9a92a', braS: '#ff9a3d',
  tri: '#ff8c3a', triD: '#d9621f', frill: '#ffc24d', horn: '#fff4d8', Y: '#ffe14d', P: '#ff5fa8'
};
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const E = {
  io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  back: t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  el: t => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -9 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1
};
const R = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const popIn = (t, t0, d = .35) => E.el(inv(t0, t0 + d, t));
const shakeV = (t, amp, f = 38) => [Math.sin(t * f * 1.1) * amp, Math.cos(t * f * .93 + 1) * amp];

/* ---------------- primitives ---------------- */
function P(fn) { ctx.beginPath(); fn(); }
function fillP(col, fn) { P(fn); ctx.fillStyle = col; ctx.fill(); }
function strokeP(fn, lw = 8, col = OL) { P(fn); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
function sh(col, fn, lw = 8) { fillP(col, fn); if (lw) strokeP(fn, lw); }
function blob(col, dcol, fn, lw = 8, ox = -9, oy = -12) {
  ctx.save(); P(fn); ctx.fillStyle = dcol; ctx.fill(); ctx.clip();
  ctx.translate(ox, oy); P(fn); ctx.fillStyle = col; ctx.fill(); ctx.restore();
  if (lw) strokeP(fn, lw);
}
const el = (x, y, rx, ry, r = 0) => () => ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), r, 0, TAU);
const rr = (x, y, w, h, r) => () => ctx.roundRect(x, y, w, h, r);
const rect = (x, y, w, h) => () => ctx.rect(x, y, w, h);
function shade(hex, amt = -.2) {
  const n = parseInt(hex.slice(1), 16); const c = [n >> 16, n >> 8 & 255, n & 255];
  const f = v => Math.round(clamp(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt, 0, 255));
  return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`;
}
function txt(s, x, y, size, fill, o = {}) {
  ctx.save(); ctx.font = `${size}px ${o.font || 'Lucky'}`; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const lw = o.lw != null ? o.lw : size * .2;
  if (o.shadow !== false && lw) {
    ctx.lineWidth = lw; ctx.strokeStyle = OL; ctx.strokeText(s, x + size * .05, y + size * .09);
    ctx.fillStyle = OL; ctx.fillText(s, x + size * .05, y + size * .09);
  }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = o.stroke || OL; ctx.strokeText(s, x, y); }
  ctx.fillStyle = fill; ctx.fillText(s, x, y); ctx.restore();
}

/* ---------------- faces ---------------- */
function eye(x, y, r, o = {}) {
  const s = o.big || 1, rx = r * s, ry = r * 1.15 * s;
  if (o.closed === 'happy') { strokeP(() => ctx.arc(x, y + r * .35, r * .75, PI * 1.15, PI * 1.85), r * .32); return; }
  if (o.closed === 'calm') { strokeP(() => ctx.arc(x, y - r * .3, r * .75, PI * .15, PI * .85), r * .32); return; }
  if (o.closed === 'x') { strokeP(() => { ctx.moveTo(x - r * .6, y - r * .6); ctx.lineTo(x + r * .6, y + r * .6); ctx.moveTo(x + r * .6, y - r * .6); ctx.lineTo(x - r * .6, y + r * .6); }, r * .3); return; }
  sh('#fff', el(x, y, rx, ry), Math.max(4, r * .22));
  const pr = r * (o.pupil || .55), px = x + (o.px || 0) * rx * .42, py = y + (o.py || 0) * ry * .42;
  fillP(OL, el(px, py, pr, pr * 1.12));
  fillP('#fff', el(px - pr * .35, py - pr * .42, pr * .34, pr * .34));
  fillP('#fff', el(px + pr * .35, py + pr * .38, pr * .14, pr * .14));
  if (o.lid) { // half-closed eyelid (sleepy/annoyed)
    ctx.save(); P(el(x, y, rx, ry)); ctx.clip(); fillP(o.lidCol || '#999', rect(x - rx - 2, y - ry - 2, rx * 2 + 4, ry * 2 * o.lid + 2)); ctx.restore();
    strokeP(() => { ctx.moveTo(x - rx, y - ry + ry * 2 * o.lid); ctx.lineTo(x + rx, y - ry + ry * 2 * o.lid); }, Math.max(4, r * .22));
    strokeP(el(x, y, rx, ry), Math.max(4, r * .22));
  }
}
function sweatDrop(x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  sh('#7fd8ff', () => { ctx.moveTo(0, -30); ctx.quadraticCurveTo(22, 2, 14, 14); ctx.arc(0, 12, 16, .2, PI - .2); ctx.quadraticCurveTo(-22, 2, 0, -30); }, 5);
  fillP('rgba(255,255,255,.8)', el(-5, 8, 4, 7));
  ctx.restore();
}
function sparkle(x, y, s, col = '#fff') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  sh(col, () => { ctx.moveTo(0, -40); ctx.quadraticCurveTo(6, -6, 40, 0); ctx.quadraticCurveTo(6, 6, 0, 40); ctx.quadraticCurveTo(-6, 6, -40, 0); ctx.quadraticCurveTo(-6, -6, 0, -40); }, 5);
  ctx.restore();
}
function angerVein(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(i * PI / 2 + PI / 4);
    strokeP(() => { ctx.moveTo(8, -14); ctx.quadraticCurveTo(10, -6, 18, -6); }, 7, '#ff2d55');
    ctx.restore();
  }
  ctx.restore();
}

/* ---------------- REX ---------------- */
function rexLeg(x, y, a, col, dcol) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  blob(col, dcol, el(0, 22, 27, 38)); blob(col, dcol, el(16, 62, 34, 15));
  strokeP(() => { ctx.moveTo(38, 56); ctx.lineTo(44, 50); ctx.moveTo(42, 64); ctx.lineTo(50, 62); }, 4);
  ctx.restore();
}
function rexMouth(ex, t) {
  if (ex === 'happy' || ex === 'relief') {
    strokeP(() => { ctx.moveTo(32, 26); ctx.quadraticCurveTo(80, 54, 122, 20); }, 7);
  } else if (ex === 'grin') {
    sh('#7a1630', () => { ctx.moveTo(22, 14); ctx.quadraticCurveTo(80, 92, 128, 8); ctx.quadraticCurveTo(80, 30, 22, 14); }, 7);
    ctx.save(); P(() => { ctx.moveTo(22, 14); ctx.quadraticCurveTo(80, 92, 128, 8); ctx.quadraticCurveTo(80, 30, 22, 14); }); ctx.clip();
    fillP('#ff7c9c', el(78, 62, 30, 18));
    fillP('#fff', () => { ctx.moveTo(22, 10); ctx.quadraticCurveTo(80, 36, 130, 4); ctx.lineTo(130, 22); ctx.quadraticCurveTo(80, 50, 22, 26); });
    ctx.restore();
    strokeP(() => { ctx.moveTo(22, 14); ctx.quadraticCurveTo(80, 92, 128, 8); ctx.quadraticCurveTo(80, 30, 22, 14); }, 7);
  } else if (ex === 'panic' || ex === 'pant') {
    const w = ex === 'pant' ? Math.sin(t * 20) * 6 : Math.sin(t * 40) * 4;
    const m = () => { ctx.moveTo(30, 20); ctx.quadraticCurveTo(55, 12 + w, 80, 22); ctx.quadraticCurveTo(105, 30 - w, 125, 16); ctx.quadraticCurveTo(110, 70 + w, 75, 72); ctx.quadraticCurveTo(40, 72, 30, 20); };
    sh('#7a1630', m, 7);
    ctx.save(); P(m); ctx.clip();
    for (let i = 0; i < 5; i++) fillP('#fff', () => { ctx.moveTo(36 + i * 18, 14); ctx.lineTo(45 + i * 18, 32); ctx.lineTo(54 + i * 18, 14); });
    fillP('#ff7c9c', el(78, 72, 26, 16));
    ctx.restore(); strokeP(m, 7);
    if (ex === 'pant') { sh('#ff7c9c', () => { ctx.moveTo(70, 66); ctx.quadraticCurveTo(80, 110 + w, 96, 104 + w); ctx.quadraticCurveTo(102, 80, 96, 66); }, 6); }
  } else if (ex === 'scream') {
    const m = el(80, 52, 48, 52 + Math.sin(t * 50) * 4);
    sh('#7a1630', m, 7);
    ctx.save(); P(m); ctx.clip();
    for (let i = 0; i < 6; i++) fillP('#fff', () => { ctx.moveTo(32 + i * 17, 0); ctx.lineTo(40 + i * 17, 20); ctx.lineTo(48 + i * 17, 0); });
    fillP('#ff7c9c', el(80, 98, 36, 22)); fillP('#4a0a1c', el(80, 30, 8, 12));
    ctx.restore(); strokeP(m, 7);
  } else if (ex === 'shock') {
    sh('#7a1630', el(84, 34, 13, 17), 7);
  } else if (ex === 'det') {
    sh('#fff', rr(40, 16, 80, 30, 10), 7);
    strokeP(() => { ctx.moveTo(60, 16); ctx.lineTo(60, 46); ctx.moveTo(80, 16); ctx.lineTo(80, 46); ctx.moveTo(100, 16); ctx.lineTo(100, 46); ctx.moveTo(40, 31); ctx.lineTo(120, 31); }, 4);
  } else if (ex === 'munch') {
    const ch = Math.abs(Math.sin(t * 16)) * 10;
    strokeP(() => { ctx.moveTo(40, 26); ctx.quadraticCurveTo(80, 44 + ch, 118, 24); }, 7);
  }
}
function croissant(x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const segs = [[-46, 10, 18, 14, -.5], [-24, -4, 22, 20, -.25], [0, -8, 26, 24, 0], [24, -4, 22, 20, .25], [46, 10, 18, 14, .5]];
  for (const [sx, sy, rx, ry, r] of segs) blob('#f6b24e', '#d9822a', el(sx, sy, rx, ry, r), 5, -3, -5);
  for (const [sx, sy, rx, , r] of segs.slice(1, 4)) strokeP(() => { ctx.moveTo(sx - rx * .3, sy - 14); ctx.quadraticCurveTo(sx, sy, sx - rx * .3 + 4, sy + 14); }, 3, '#b8641d');
  ctx.restore();
}
function rex(x, y, s, o = {}) {
  const t = o.t || 0, ex = o.ex || 'happy';
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0);
  ctx.scale(s * (o.flip ? -1 : 1) * (o.sx || 1), s * (o.sy || 1));
  const run = o.run;
  const bob = run != null ? -Math.abs(Math.sin(run)) * 22 : (o.bob || 0);
  const la = run != null ? Math.sin(run) * .95 : (o.leg || 0);
  const by = -125 + bob;
  // scarf tail (behind)
  const fl = run != null ? 1 : .35, wv = Math.sin(t * 18) * 14 * fl;
  blob(C.scarf, C.scarfD, () => {
    ctx.moveTo(-10, by - 66); ctx.quadraticCurveTo(-80, by - 84 + wv, -150 * (.6 + .4 * fl), by - 74 + wv * 1.5 + (1 - fl) * 70);
    ctx.lineTo(-145 * (.6 + .4 * fl), by - 40 + wv * 1.5 + (1 - fl) * 75); ctx.quadraticCurveTo(-80, by - 46 - wv, -10, by - 36); ctx.closePath();
  }, 6, -4, -6);
  // tail
  const tw = Math.sin(t * 9) * 8;
  blob(C.rex, C.rexD, () => { ctx.moveTo(-50, by - 25); ctx.quadraticCurveTo(-140, by - 20 + tw, -205, by - 75 + tw * 1.5); ctx.quadraticCurveTo(-150, by + 45, -30, by + 45); ctx.closePath(); });
  rexLeg(-15, by + 50, -la, C.rexD, '#3b8a2a');
  // backpack
  blob(C.pack, C.packD, rr(-122, by - 72, 74, 108, 24));
  sh('#ffd23f', rr(-112, by - 28, 52, 32, 10), 5);
  // body
  blob(C.rex, C.rexD, el(0, by, 78, 74));
  fillP(C.rexB, el(30, by + 14, 42, 54));
  strokeP(() => { ctx.moveTo(-40, by - 60); ctx.quadraticCurveTo(-10, by - 10, -40, by + 40); }, 9, '#2b5fbf'); // strap
  rexLeg(25, by + 50, la, C.rex, C.rexD);
  blob(C.scarf, C.scarfD, rr(-46, by - 74, 134, 46, 22), 7, -4, -8);
  // head
  const hy = by - 108 + (o.headY || 0);
  ctx.save(); ctx.translate(30, hy); ctx.rotate(o.headRot || 0);
  const headP = rr(-78, -66, 204, 130, [64, 60, 48, 66]);
  blob(C.rex, C.rexD, headP);
  fillP('rgba(255,255,255,.28)', el(-20, -38, 34, 14, -.2));
  // spikes on head
  for (let i = 0; i < 3; i++) sh(C.rexD, () => { ctx.moveTo(-40 + i * 34, -62); ctx.lineTo(-28 + i * 34, -86); ctx.lineTo(-14 + i * 34, -62); }, 5);
  fillP('rgba(255,100,140,.45)', el(70, 24, 20, 12));
  fillP(OL, el(116, -20, 5, 4)); fillP(OL, el(104, -22, 4, 3));
  rexMouth(ex, t);
  if (o.croissant) croissant(96, 34, .55, .2);
  // eyes
  const lk = o.look || [.35, 0];
  const big = ex === 'panic' ? 1.25 : ex === 'scream' ? 1.38 : ex === 'shock' ? 1.42 : 1;
  const pup = (ex === 'panic' || ex === 'scream' || ex === 'shock') ? .3 : .56;
  const closed = ex === 'relief' ? 'calm' : (ex === 'laugh' ? 'happy' : null);
  const blink = o.blink ? 'calm' : null;
  eye(24, -14, 31, { px: lk[0], py: lk[1], big, pupil: pup, closed: o.wink ? 'happy' : (closed || blink) });
  eye(84, -22, 25, { px: lk[0], py: lk[1], big, pupil: pup, closed: closed || blink });
  // brows
  if (ex === 'panic' || ex === 'scream' || ex === 'pant') {
    strokeP(() => { ctx.moveTo(-6, -64); ctx.quadraticCurveTo(20, -78, 44, -60); ctx.moveTo(66, -66); ctx.quadraticCurveTo(86, -80, 106, -64); }, 7);
  } else if (ex === 'det') {
    strokeP(() => { ctx.moveTo(-4, -58); ctx.lineTo(48, -40); ctx.moveTo(68, -44); ctx.lineTo(108, -56); }, 9);
  } else if (ex === 'shock') {
    strokeP(() => { ctx.moveTo(-4, -76); ctx.quadraticCurveTo(22, -88, 46, -74); ctx.moveTo(66, -78); ctx.quadraticCurveTo(86, -90, 106, -76); }, 7);
  }
  ctx.restore();
  // tiny arm(s)
  const arm = (ax, ay, a, col, dcol) => {
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    blob(col, dcol, rr(-10, -10, 44, 22, 11), 6, -3, -4);
    strokeP(() => { ctx.moveTo(32, -6); ctx.lineTo(44, -12); ctx.moveTo(32, 6); ctx.lineTo(45, 8); }, 5);
    if (o.watch && col === C.rex) { sh('#3f8cff', rr(10, -13, 14, 28, 4), 4); sh('#fff', el(17, -18, 11, 11), 4); }
    ctx.restore();
  };
  const aw = o.arm != null ? o.arm : (run != null ? Math.sin(run + 1) * .6 : (ex === 'panic' || ex === 'scream') ? Math.sin(t * 34) * .9 - .4 : .35);
  arm(48, by - 34, aw - .2, C.rexD, '#3b8a2a');
  arm(62, by - 22, (o.arm2 != null ? o.arm2 : (ex === 'panic' || ex === 'scream') ? -Math.sin(t * 34) * .9 - .4 : aw), C.rex, C.rexD);
  ctx.restore();
}

/* ---------------- generic dinos ---------------- */
function smallLeg(x, y, a, col, dcol) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); blob(col, dcol, el(0, 18, 19, 28)); blob(col, dcol, el(8, 44, 24, 11)); ctx.restore(); }
function dinoMouth(ex, mx, my, t) {
  if (ex === 'angry') { const m = el(mx, my + 6, 22, 16 + Math.sin(t * 30) * 4); sh('#7a1630', m, 6); fillP('#fff', rect(mx - 16, my - 8, 32, 7)); strokeP(m, 6); }
  else if (ex === 'shock') sh('#7a1630', el(mx, my + 4, 9, 12), 6);
  else if (ex === 'laugh') { const m = () => { ctx.moveTo(mx - 24, my - 4); ctx.lineTo(mx + 24, my - 6); ctx.quadraticCurveTo(mx + 20, my + 34, mx - 2, my + 32); ctx.quadraticCurveTo(mx - 22, my + 30, mx - 24, my - 4); }; sh('#7a1630', m, 6); ctx.save(); P(m); ctx.clip(); fillP('#ff7c9c', el(mx, my + 30, 16, 10)); ctx.restore(); strokeP(m, 6); }
  else if (ex === 'squish') strokeP(() => { ctx.moveTo(mx - 20, my); for (let i = 1; i <= 4; i++) ctx.lineTo(mx - 20 + i * 10, my + (i % 2 ? 6 : -2)); }, 5);
  else if (ex === 'sad') strokeP(() => { ctx.moveTo(mx - 18, my + 10); ctx.quadraticCurveTo(mx, my - 6, mx + 18, my + 10); }, 6);
  else if (ex === 'sleep') strokeP(() => { ctx.moveTo(mx - 10, my + 4); ctx.lineTo(mx + 12, my + 4); }, 5);
  else strokeP(() => { ctx.moveTo(mx - 20, my); ctx.quadraticCurveTo(mx, my + 18, mx + 22, my - 2); }, 6);
}
function dino(x, y, s, col, o = {}) {
  const t = o.t || 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(s * (o.flip ? -1 : 1) * (o.sx || 1), s * (o.sy || 1));
  const dc = shade(col, -.22), wk = o.walk;
  const bob = wk != null ? -Math.abs(Math.sin(wk)) * 10 : (o.bob || 0), la = wk != null ? Math.sin(wk) * .6 : 0;
  const by = -95 + bob;
  blob(col, dc, () => { ctx.moveTo(-40, by - 22); ctx.quadraticCurveTo(-120, by - 10, -152, by + 18 + Math.sin(t * 5) * 6); ctx.quadraticCurveTo(-100, by + 42, -30, by + 36); ctx.closePath(); });
  smallLeg(-25, by + 40, -la, dc, shade(col, -.35));
  blob(col, dc, el(0, by, 70, 60));
  fillP(shade(col, .35), el(20, by + 12, 36, 40));
  smallLeg(25, by + 40, la, col, dc);
  if (o.item === 'coffee') { sh('#fff', rr(60, by - 30, 30, 40, 5), 5); sh('#c97b4a', rect(60, by - 18, 30, 14), 0); strokeP(rr(60, by - 30, 30, 40, 5), 5); }
  if (o.item === 'paper') { ctx.save(); ctx.translate(80, by - 40); ctx.rotate(-.1); sh('#f3f0e6', rect(-10, -60, 90, 110), 5); for (let i = 0; i < 5; i++) fillP('#a9a3b8', rect(0, -48 + i * 18, 70, 6)); txt('DINO NEWS', 35, -60, 18, '#333', { font: 'Bangers', lw: 0 }); ctx.restore(); }
  if (o.item === 'phone') { sh('#3a3350', rr(66, by - 54, 26, 44, 6), 5); fillP('#7fd8ff', rect(70, by - 49, 18, 32)); }
  const hx = 58, hy = by - 88 + (o.headY || 0);
  blob(col, dc, () => { ctx.moveTo(22, by - 42); ctx.quadraticCurveTo(40, hy + 30, hx - 6, hy + 14); ctx.lineTo(hx + 34, hy + 26); ctx.quadraticCurveTo(76, by - 34, 58, by - 18); ctx.closePath(); });
  blob(col, dc, el(hx + 16, hy, 54, 44));
  fillP('rgba(255,110,150,.4)', el(hx + 40, hy + 16, 12, 7));
  const ex = o.ex || 'happy';
  const closed = ex === 'laugh' ? 'happy' : ex === 'sleep' ? 'calm' : ex === 'cry' ? 'happy' : null;
  const big = ex === 'shock' ? 1.35 : 1;
  eye(hx + 16, hy - 12, 16, { px: o.px ?? .4, py: o.py ?? 0, big, closed, pupil: ex === 'shock' ? .3 : .55 });
  eye(hx + 50, hy - 16, 13, { px: o.px ?? .4, py: o.py ?? 0, big, closed, pupil: ex === 'shock' ? .3 : .55 });
  if (ex === 'angry') strokeP(() => { ctx.moveTo(hx - 4, hy - 38); ctx.lineTo(hx + 30, hy - 24); ctx.moveTo(hx + 40, hy - 28); ctx.lineTo(hx + 66, hy - 38); }, 7);
  dinoMouth(ex === 'cry' ? 'sad' : ex, hx + 40, hy + 22, t);
  if (ex === 'cry') { const k = (t * 3) % 1; fillP('#7fd8ff', el(hx + 14, hy + 6 + k * 30, 6, 9)); }
  if (o.hat === 'cap') { sh(o.hatCol || '#ff5fa8', () => { ctx.arc(hx + 14, hy - 28, 44, PI * 1.05, PI * 1.95); ctx.closePath(); }, 6); sh(o.hatCol || '#ff5fa8', rr(hx + 30, hy - 36, 60, 14, 7), 6); }
  if (o.hat === 'bow') { sh('#ff3b6b', () => { ctx.moveTo(hx, hy - 44); ctx.lineTo(hx - 30, hy - 64); ctx.lineTo(hx - 30, hy - 24); ctx.closePath(); ctx.moveTo(hx, hy - 44); ctx.lineTo(hx + 30, hy - 64); ctx.lineTo(hx + 30, hy - 24); ctx.closePath(); }, 5); sh('#ff3b6b', el(hx, hy - 44, 10, 10), 5); }
  if (o.hat === 'glasses') { strokeP(() => { ctx.ellipse(hx + 16, hy - 12, 22, 20, 0, 0, TAU); ctx.moveTo(hx + 38, hy - 14); ctx.lineTo(hx + 42, hy - 14); ctx.moveTo(hx + 72, hy - 16); ctx.ellipse(hx + 52, hy - 16, 20, 18, 0, 0, TAU); }, 5); }
  if (o.hat === 'helmet') { sh('#ffd84d', () => { ctx.arc(hx + 14, hy - 18, 50, PI, TAU); ctx.closePath(); }, 6); }
  if (o.vein) angerVein(hx + 60, hy - 50, 1.2 + Math.sin(t * 20) * .15);
  ctx.restore();
}
/* Stegosaurus: facing right natively; tail angle o.tail */
function stego(x, y, s, o = {}) {
  const t = o.t || 0, col = '#55c7b4', dc = shade(col, -.25);
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (o.flip ? -1 : 1) * (o.sx || 1), s * (o.sy || 1));
  const by = -120;
  // plates
  const plates = [[-90, -60, -.6], [-45, -88, -.3], [5, -96, 0], [55, -86, .3], [95, -58, .55]];
  plates.forEach(([px, py, r], i) => { ctx.save(); ctx.translate(px, by + py + 20); ctx.rotate(r); sh(i % 2 ? '#ff7f6b' : '#ffb14d', () => { ctx.moveTo(-30, 20); ctx.lineTo(0, -55); ctx.lineTo(30, 20); ctx.closePath(); }, 6); ctx.restore(); });
  // tail
  ctx.save(); ctx.translate(-120, by + 10); ctx.rotate(o.tail || 0);
  blob(col, dc, () => { ctx.moveTo(10, -40); ctx.quadraticCurveTo(-90, -30, -170, -10); ctx.lineTo(-170, 10); ctx.quadraticCurveTo(-90, 20, 10, 40); ctx.closePath(); });
  for (let i = 0; i < 2; i++) for (const sgn of [-1, 1]) sh('#fff4d8', () => { const bx = -150 + i * 34; ctx.moveTo(bx - 10, sgn * 6); ctx.lineTo(bx - 28, sgn * 62); ctx.lineTo(bx + 10, sgn * 8); ctx.closePath(); }, 5);
  ctx.restore();
  smallLeg(-70, by + 60, 0, dc, shade(col, -.4)); smallLeg(60, by + 60, 0, dc, shade(col, -.4));
  blob(col, dc, el(0, by, 150, 88));
  fillP(shade(col, .3), el(10, by + 30, 110, 40));
  smallLeg(-40, by + 60, 0, col, dc); smallLeg(90, by + 60, 0, col, dc);
  // head
  blob(col, dc, el(175, by + 30, 50, 36));
  const ex = o.ex || 'happy';
  eye(185, by + 18, 13, { px: .5, big: ex === 'shock' ? 1.35 : 1, pupil: ex === 'shock' ? .3 : .55, closed: ex === 'laugh' ? 'happy' : null });
  dinoMouth(ex === 'oops' ? 'squish' : ex, 200, by + 44, t);
  ctx.restore();
}
/* Brachiosaurus lying asleep, head to the left. origin = ground under body center */
function brachio(x, y, s, t, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const br = Math.sin(t * 2.2);
  blob(C.bra, C.braD, () => { ctx.moveTo(300, -130); ctx.quadraticCurveTo(620, -60, 820, -18); ctx.quadraticCurveTo(600, 14, 280, -6); ctx.closePath(); });
  blob(C.braD, shade(C.braD, -.2), el(250, -55, 120, 62));
  // neck (lying along the ground)
  const neck = () => { ctx.moveTo(-200, -320); ctx.bezierCurveTo(-520, -380, -620, -90, -880, -80); };
  ctx.lineCap = 'round';
  P(neck); ctx.lineWidth = 150; ctx.strokeStyle = OL; ctx.stroke();
  P(neck); ctx.lineWidth = 134; ctx.strokeStyle = C.braD; ctx.stroke();
  ctx.save(); ctx.translate(-6, -10); P(neck); ctx.lineWidth = 110; ctx.strokeStyle = C.bra; ctx.stroke(); ctx.restore();
  for (let i = 0; i < 5; i++) { const k = i / 5 + .08; const nx = lerp(-260, -820, k), ny = -300 + Math.sin(k * PI) * 30 + k * 200; fillP(C.braS, el(nx, ny - 20, 18, 11)); }
  // body
  blob(C.bra, C.braD, el(0, -210 - br * 8, 390, 210 + br * 8));
  const spots = [[-150, -330, 40, 24], [-30, -380, 54, 30], [110, -340, 44, 26], [220, -260, 34, 20], [-240, -220, 30, 18], [40, -250, 30, 18]];
  spots.forEach(([sx, sy, a, b]) => fillP(C.braS, el(sx, sy - br * 6, a, b)));
  fillP('rgba(255,255,255,.3)', el(-120, -380, 120, 30, -.15));
  blob(C.braD, shade(C.braD, -.2), el(-200, -45, 110, 58));
  // head
  const hx = -930, hy = -95;
  blob(C.bra, C.braD, el(hx, hy, 118, 72));
  fillP('rgba(255,110,150,.45)', el(hx - 30, hy + 20, 22, 12));
  eye(hx + 20, hy - 22, 26, { closed: 'calm' }); eye(hx - 50, hy - 26, 22, { closed: 'calm' });
  strokeP(() => { ctx.moveTo(hx - 70, hy + 32); ctx.quadraticCurveTo(hx - 30, hy + 48, hx + 10, hy + 34); }, 7);
  // nose bubble
  const nb = 20 + 46 * (0.5 + 0.5 * Math.sin(t * 2.2));
  if (!o.noBubble) { sh('rgba(170,230,255,.75)', el(hx - 118 - nb * .5, hy - 10, nb, nb * .92), 5); fillP('rgba(255,255,255,.9)', el(hx - 118 - nb * .75, hy - 10 - nb * .4, nb * .18, nb * .12)); }
  ctx.restore();
}
/* Zzz letters rising */
function zzz(x, y, t, s = 1) {
  for (let i = 0; i < 3; i++) {
    const k = ((t * .55 + i / 3) % 1);
    txt('Z', x + Math.sin(k * 6 + i) * 40 + k * 120, y - k * 380, (60 + k * 70) * s, '#fff', { font: 'Bangers', lw: 12 });
  }
}
/* Triceratops boss facing right. origin = ground */
function trike(x, y, s, o = {}) {
  const t = o.t || 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(s * (o.sx || 1), s * (o.sy || 1));
  const run = o.run, la = run != null ? Math.sin(run) * .7 : 0, bob = run != null ? -Math.abs(Math.sin(run)) * 14 : 0;
  const by = -165 + bob;
  const leg = (lx, a, col, dc) => { ctx.save(); ctx.translate(lx, by + 70); ctx.rotate(a); blob(col, dc, rr(-30, -10, 60, 100, 26)); sh(C.horn, el(0, 88, 32, 12), 5); ctx.restore(); };
  blob(C.tri, C.triD, () => { ctx.moveTo(-140, by - 20); ctx.quadraticCurveTo(-230, by + 10, -290, by + 70); ctx.quadraticCurveTo(-200, by + 70, -130, by + 60); ctx.closePath(); });
  leg(-90, -la, C.triD, shade(C.triD, -.2)); leg(90, la, C.triD, shade(C.triD, -.2));
  blob(C.tri, C.triD, el(0, by, 175, 115));
  // apron
  blob('#ffffff', '#e5e1f0', () => { ctx.moveTo(40, by - 80); ctx.lineTo(150, by - 70); ctx.quadraticCurveTo(170, by + 40, 120, by + 100); ctx.lineTo(30, by + 100); ctx.quadraticCurveTo(10, by, 40, by - 80); }, 6);
  sh('#ff5fa8', rr(60, by + 10, 60, 40, 8), 5);
  leg(-50, la, C.tri, C.triD); leg(130, -la, C.tri, C.triD);
  // head
  const hx = 210, hy = by - 50;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(o.headRot || 0);
  blob(C.frill, shade(C.frill, -.2), el(-70, -60, 120, 140, -.35));
  for (let i = 0; i < 7; i++) { const a = -2.6 + i * .42; sh('#ff6b4a', el(-70 + Math.cos(a) * 118, -60 + Math.sin(a) * 128, 16, 16), 5); }
  blob(C.tri, C.triD, el(10, 10, 100, 84));
  // beak & horns
  blob(C.tri, C.triD, () => { ctx.moveTo(70, -20); ctx.quadraticCurveTo(150, 0, 150, 40); ctx.quadraticCurveTo(120, 70, 60, 70); ctx.closePath(); });
  sh(C.horn, () => { ctx.moveTo(98, -14); ctx.lineTo(128, -58); ctx.lineTo(120, -6); ctx.closePath(); }, 5);
  sh(C.horn, () => { ctx.moveTo(-10, -62); ctx.quadraticCurveTo(40, -140, 110, -170); ctx.quadraticCurveTo(70, -110, 30, -52); ctx.closePath(); }, 6);
  sh(C.horn, () => { ctx.moveTo(30, -66); ctx.quadraticCurveTo(90, -130, 150, -140); ctx.quadraticCurveTo(100, -90, 64, -50); ctx.closePath(); }, 6);
  // face
  eye(20, -18, 27, { px: o.px ?? .4, py: o.py ?? 0, big: 1.15, pupil: .4 });
  eye(70, -26, 22, { px: o.px ?? .4, py: o.py ?? 0, big: 1.15, pupil: .4 });
  strokeP(() => { ctx.moveTo(-14, -62); ctx.quadraticCurveTo(14, -78, 44, -58); ctx.moveTo(54, -64); ctx.quadraticCurveTo(76, -78, 96, -62); }, 8);
  const m = () => { ctx.moveTo(40, 30); ctx.quadraticCurveTo(100, 22, 138, 40); ctx.quadraticCurveTo(120, 112, 70, 104); ctx.quadraticCurveTo(36, 96, 40, 30); };
  sh('#7a1630', m, 7); ctx.save(); P(m); ctx.clip(); fillP('#ff7c9c', el(84, 104, 34, 20)); fillP('#fff', rect(40, 28, 100, 12)); ctx.restore(); strokeP(m, 7);
  // baker hat
  ctx.save(); ctx.translate(-80, -170); ctx.rotate(-.3 + (o.hatTilt || 0));
  blob('#ffffff', '#ddd8ea', rr(-60, -10, 120, 50, 10), 6);
  blob('#ffffff', '#ddd8ea', () => { ctx.moveTo(-60, 0); ctx.arc(-40, -30, 38, PI * .7, PI * 1.6); ctx.arc(0, -62, 44, PI * 1.1, PI * 1.9); ctx.arc(42, -30, 38, PI * 1.4, PI * .3); ctx.lineTo(60, 0); ctx.closePath(); }, 6);
  ctx.restore();
  // flour on face
  fillP('rgba(255,255,255,.85)', el(-30, 30, 34, 20, .3)); fillP('rgba(255,255,255,.8)', el(110, -10, 20, 12));
  ctx.restore();
  // flour on body
  fillP('rgba(255,255,255,.8)', el(-60, by - 50, 60, 26, -.2)); fillP('rgba(255,255,255,.75)', el(-120, by + 30, 30, 18)); fillP('rgba(255,255,255,.7)', el(20, by + 70, 40, 16));
  ctx.restore();
}
/* Pterodactyl delivery "drone" facing left */
function ptero(x, y, s, t, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (o.flip ? -1 : 1), s);
  const f = Math.sin(t * (o.flap || 16));
  const col = o.col || '#b98cff', dc = shade(col, -.25);
  // far wing
  sh(dc, () => { ctx.moveTo(10, -10); ctx.lineTo(70, -90 - f * 70); ctx.lineTo(120, -10); ctx.closePath(); }, 6);
  blob(col, dc, el(30, 0, 70, 34));
  // head (facing left)
  blob(col, dc, el(-50, -30, 38, 30));
  sh(col, () => { ctx.moveTo(-30, -56); ctx.lineTo(30, -80); ctx.lineTo(-10, -40); ctx.closePath(); }, 6);
  sh('#ffd84d', () => { ctx.moveTo(-74, -36); ctx.lineTo(-170, -20); ctx.lineTo(-74, -14); ctx.closePath(); }, 6);
  eye(-52, -36, 12, { px: -.5 });
  // propeller cap
  sh('#3f8cff', () => { ctx.arc(-44, -58, 22, PI, TAU); ctx.closePath(); }, 5);
  strokeP(() => { ctx.moveTo(-44, -80); ctx.lineTo(-44, -94); }, 5);
  const pw = Math.cos(t * 60) * 50; strokeP(() => { ctx.moveTo(-44 - pw, -96); ctx.lineTo(-44 + pw, -96); }, 7, '#ff5fa8');
  // near wing
  blob(col, dc, () => { ctx.moveTo(0, -6); ctx.lineTo(-30, -40 - f * 110); ctx.lineTo(90, -4); ctx.closePath(); }, 6);
  // package
  if (!o.noBox) {
    strokeP(() => { ctx.moveTo(20, 30); ctx.lineTo(10, 70); ctx.moveTo(50, 30); ctx.lineTo(60, 70); }, 5);
    blob('#d9a066', '#b97d45', rect(-30, 70, 130, 90), 6);
    strokeP(() => { ctx.moveTo(35, 70); ctx.lineTo(35, 160); }, 6, '#8d5a2b');
    txt('DINO', 35, 100, 26, '#fff', { font: 'Bangers', lw: 6, shadow: false });
    txt('EXPRESS', 35, 128, 22, '#fff', { font: 'Bangers', lw: 6, shadow: false });
  }
  ctx.restore();
}
/* Car facing right. origin = ground center */
function car(x, y, s, col, o = {}) {
  const t = o.t || 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (o.flip ? -1 : 1) * (o.sx || 1), s * (o.sy || 1));
  const dc = shade(col, -.25);
  ctx.save(); ctx.translate(0, o.bounce || 0);
  blob(col, dc, rr(-90, -205, 175, 95, [44, 50, 0, 0]));
  sh('#a8e4ff', rr(-70, -188, 66, 66, [24, 6, 0, 0]), 6); sh('#a8e4ff', rr(6, -188, 62, 66, [6, 30, 0, 0]), 6);
  // driver
  if (o.driver) {
    ctx.save(); P(rr(6, -188, 62, 66, [6, 30, 0, 0])); ctx.clip();
    const dcl = o.driver; blob(dcl, shade(dcl, -.2), el(40, -138, 34, 30), 5);
    eye(46, -148, 9, { px: .5, big: o.dex === 'angry' ? 1 : 1 });
    if (o.dex === 'angry') { strokeP(() => { ctx.moveTo(34, -166); ctx.lineTo(56, -156); }, 5); sh('#7a1630', el(56, -128, 9, 8 + Math.sin(t * 30) * 3), 4); }
    ctx.restore();
  }
  fillP('rgba(255,255,255,.55)', () => { ctx.moveTo(-60, -180); ctx.lineTo(-40, -180); ctx.lineTo(-62, -130); ctx.lineTo(-68, -140); });
  blob(col, dc, rr(-170, -125, 340, 95, 34));
  fillP('rgba(255,255,255,.35)', rr(-150, -116, 200, 14, 7));
  sh('#fff59a', el(158, -88, 14, 16), 5); sh('#ff6b6b', rect(-172, -100, 12, 26), 5);
  strokeP(() => { ctx.moveTo(-20, -110); ctx.lineTo(-20, -40); }, 5);
  if (o.label) txt(o.label, 70, -78, 30, '#25183d', { font: 'Bangers', lw: 0, shadow: false });
  ctx.restore();
  for (const wx of [-100, 100]) {
    sh('#3a3350', el(wx, -32, 36, 36), 6); sh('#cfc7e6', el(wx, -32, 15, 15), 5);
    const a = (o.spin || 0); strokeP(() => { ctx.moveTo(wx + Math.cos(a) * 15, -32 + Math.sin(a) * 15); ctx.lineTo(wx - Math.cos(a) * 15, -32 - Math.sin(a) * 15); }, 4);
  }
  ctx.restore();
}
/* Bus exterior facing right. origin = ground under front-ish center (x is bus center) */
function busExt(x, y, s, t, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(0, o.bounce || 0); ctx.rotate(o.tilt || 0);
  blob('#ff5c8a', '#d93a6a', rr(-380, -400, 760, 340, [60, 90, 30, 30]));
  fillP('#fff', rect(-378, -150, 756, 26)); strokeP(rect(-378, -150, 756, 26), 0.1);
  // windows with squeezed passengers
  const cols = ['#ffb14d', '#7fd6ff', '#b39bff', '#7ee0a4', '#ff9fb8'];
  for (let i = 0; i < 5; i++) {
    const wx = -350 + i * 120;
    sh('#a8e4ff', rr(wx, -360, 100, 150, 14), 6);
    ctx.save(); P(rr(wx, -360, 100, 150, 14)); ctx.clip();
    const sq = 1 + Math.sin(t * 6 + i) * .05;
    blob(cols[i], shade(cols[i], -.2), el(wx + 50, -250, 52 * sq, 46 / sq), 5);
    eye(wx + 34, -262, 11, { px: R(i) - .5 }); eye(wx + 66, -264, 9, { px: R(i) - .5 });
    fillP('rgba(255,255,255,.4)', () => { ctx.moveTo(wx + 10, -360); ctx.lineTo(wx + 40, -360); ctx.lineTo(wx, -300); ctx.lineTo(wx, -330); });
    ctx.restore();
  }
  // windshield + driver
  sh('#a8e4ff', rr(255, -365, 110, 170, [10, 60, 10, 10]), 6);
  ctx.save(); P(rr(255, -365, 110, 170, [10, 60, 10, 10])); ctx.clip(); blob('#7ee0a4', '#56b97d', el(300, -260, 44, 40), 5); eye(318, -270, 10, { px: .5 }); ctx.restore();
  // sign
  sh('#25183d', rr(250, -398, 120, 30, 8), 4); txt('66 CENTRE', 310, -383, 22, '#ffe14d', { font: 'Bangers', lw: 0, shadow: false });
  sh('#fff59a', el(368, -110, 14, 18), 5);
  for (const wx of [-250, 230]) { sh('#3a3350', el(wx, -55, 50, 50), 7); sh('#cfc7e6', el(wx, -55, 20, 20), 5); }
  ctx.restore();
}

/* ---------------- city ---------------- */
const GY = 1500, RT = 1570, LANE_F = 1730, LANE_N = 1985, RB = 2080;
const BCOL = ['#ff8fb1', '#7fd6ff', '#ffd166', '#b39bff', '#7ee0a4', '#ff9f6b', '#8ec5ff', '#f7a8ff', '#ffe66b'];
const SIGNS = ['CROISSANTS', 'DINO PIZZA', 'T-REX GYM', 'JURASSIC CAFÉ', 'MÉTÉORE BAR', 'PTÉRO-POSTE', 'FOSSILES & CO', 'BARBIER RAPTOR', 'SUSHI-SAURE', 'DINO MARKET', 'OS À MOELLE', 'LAVERIE REX'];
function layer(cam, f, fn) {
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(cam.r || 0); ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x * f, -cam.y); fn(cam.x * f, W / 2 / cam.z + 450); ctx.restore();
}
function sky() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#46bdfc'); g.addColorStop(.55, '#aee6ff'); g.addColorStop(1, '#ffd6ec');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function cloud(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const c = () => { ctx.moveTo(-120, 40); ctx.arc(-80, 10, 50, PI * .6, PI * 1.5); ctx.arc(0, -20, 70, PI * 1.1, PI * 1.9); ctx.arc(90, 10, 50, PI * 1.4, PI * .4); ctx.closePath(); };
  sh('#ffffff', c, 6); fillP('rgba(180,210,255,.45)', rect(-130, 30, 280, 12));
  ctx.restore();
}
function building(i, t) {
  const x0 = i * 330, w = 300, h = 560 + Math.floor(R(i * 1.7 + 3) * 5) * 115, col = BCOL[Math.floor(R(i * 2.3 + 1) * BCOL.length)];
  const top = GY - h;
  // rooftop deco
  const rd = R(i * 5.5 + 2);
  if (rd < .3) { sh('#c98a52', rr(x0 + 190, top - 120, 70, 90, 12), 6); strokeP(() => { ctx.moveTo(x0 + 200, top - 30); ctx.lineTo(x0 + 196, top); ctx.moveTo(x0 + 250, top - 30); ctx.lineTo(x0 + 254, top); }, 6); sh('#a86a38', el(x0 + 225, top - 120, 40, 12), 5); }
  else if (rd < .5) { strokeP(() => { ctx.moveTo(x0 + 70, top); ctx.lineTo(x0 + 70, top - 140); ctx.moveTo(x0 + 45, top - 110); ctx.lineTo(x0 + 95, top - 110); ctx.moveTo(x0 + 52, top - 80); ctx.lineTo(x0 + 88, top - 80); }, 6); sh('#ff3b52', el(x0 + 70, top - 146, 9, 9), 4); }
  else if (rd < .68) { sh('#b07a46', el(x0 + 150, top - 20, 70, 26), 6); sh('#fff7e8', el(x0 + 130, top - 40, 18, 24), 5); sh('#fff7e8', el(x0 + 165, top - 38, 16, 22), 5); fillP('#7fd6ff', el(x0 + 128, top - 44, 4, 4)); }
  else if (rd < .8) { for (let k = 0; k < 3; k++) { sh('#7ee0a4', el(x0 + 60 + k * 80, top - 26, 40, 30), 5); } }
  blob(col, shade(col, -.15), rr(x0, top, w, h + 10, [20, 20, 0, 0]), 7, -12, 0);
  sh(shade(col, .3), rr(x0 - 14, top - 18, w + 28, 34, 10), 6);
  // windows
  let row = 0;
  for (let wy = top + 50; wy < GY - 320; wy += 115, row++) {
    for (let c = 0; c < 3; c++) {
      const wx = x0 + 32 + c * 88, k = R(i * 13.1 + row * 7.3 + c * 2.1);
      const fn = rr(wx, wy, 62, 78, 10);
      if (k < .16) {
        sh('#fff3a0', fn, 5);
        ctx.save(); P(fn); ctx.clip(); const dcol = BCOL[Math.floor(k * 50) % BCOL.length]; blob(dcol, shade(dcol, -.2), el(wx + 30, wy + 66, 26, 30), 4); eye(wx + 24, wy + 58, 6, { px: Math.sin(t * 2 + i) }); eye(wx + 38, wy + 57, 5, { px: Math.sin(t * 2 + i) }); ctx.restore(); strokeP(fn, 5);
      } else if (k < .3) {
        sh('#a8e4ff', fn, 5); fillP('#ff7fae', () => { ctx.moveTo(wx + 4, wy + 4); ctx.quadraticCurveTo(wx + 26, wy + 30, wx + 10, wy + 74); ctx.lineTo(wx + 4, wy + 74); }); fillP('#ff7fae', () => { ctx.moveTo(wx + 58, wy + 4); ctx.quadraticCurveTo(wx + 36, wy + 30, wx + 52, wy + 74); ctx.lineTo(wx + 58, wy + 74); }); strokeP(fn, 5);
      } else if (k < .38) {
        sh('#a8e4ff', fn, 5); sh('#e0784a', rr(wx + 14, wy + 56, 34, 22, 4), 4); sh('#6fd36f', el(wx + 31, wy + 46, 20, 16), 4);
      } else {
        sh('#a8e4ff', fn, 5); fillP('rgba(255,255,255,.7)', () => { ctx.moveTo(wx + 10, wy + 8); ctx.lineTo(wx + 26, wy + 8); ctx.lineTo(wx + 8, wy + 40); ctx.lineTo(wx + 8, wy + 22); });
      }
      sh(shade(col, -.25), rect(wx - 6, wy + 76, 74, 10), 4);
    }
  }
  // shop front
  const ac = [['#ff3b52', '#fff'], ['#3f8cff', '#fff'], ['#2fbf71', '#fff8e0'], ['#ff8c3a', '#fff'], ['#b05cff', '#fff']][Math.floor(R(i * 3.9) * 5)];
  sh('#fff8ec', rr(x0 + 14, GY - 285, w - 28, 66, 12), 6);
  txt(SIGNS[((i % SIGNS.length) + SIGNS.length) % SIGNS.length], x0 + w / 2, GY - 250, 44, ac[0], { font: 'Bangers', lw: 0, shadow: false });
  sh('#a8e4ff', rect(x0 + 20, GY - 180, 160, 180), 6);
  sh(shade(col, -.35), rr(x0 + 200, GY - 175, 80, 175, [30, 30, 0, 0]), 6);
  fillP('#ffd84d', el(x0 + 218, GY - 90, 6, 6));
  // shop window goodies
  const goods = Math.floor(R(i * 8.8) * 3);
  if (goods === 0) for (let k = 0; k < 3; k++) croissant(x0 + 55 + k * 45, GY - 30 - (k % 2) * 30, .45);
  else if (goods === 1) { sh('#ffd84d', el(x0 + 100, GY - 50, 50, 40), 5); sh('#ff6b4a', el(x0 + 100, GY - 50, 18, 14), 4); }
  else { sh('#7ee0a4', rr(x0 + 40, GY - 90, 40, 90, 6), 5); sh('#ff9fb8', rr(x0 + 100, GY - 110, 50, 110, 6), 5); }
  // awning
  for (let k = 0; k < 6; k++) {
    const ax = x0 + k * 50;
    sh(k % 2 ? ac[1] : ac[0], () => { ctx.moveTo(ax, GY - 215); ctx.lineTo(ax + 50, GY - 215); ctx.lineTo(ax + 56, GY - 172); ctx.arc(ax + 28, GY - 172, 28, 0, PI); ctx.closePath(); }, 5);
  }
}
function farCity(xc, hw, t, o = {}) {
  const i0 = Math.floor((xc - hw) / 240) - 1, i1 = Math.ceil((xc + hw) / 240) + 1;
  for (let i = i0; i <= i1; i++) {
    const h = 900 + R(i * 4.1) * 700, x0 = i * 240, c = ['#c7b8ff', '#a8d8ff', '#f5c3e8', '#b9e6d3'][Math.floor(R(i * 1.3) * 4)];
    fillP(c, rr(x0, GY - h, 220, h, [16, 16, 0, 0])); strokeP(rr(x0, GY - h, 220, h, [16, 16, 0, 0]), 4, 'rgba(37,24,61,.25)');
    for (let wy = GY - h + 50; wy < GY - 100; wy += 90) for (let c2 = 0; c2 < 3; c2++) fillP('rgba(255,255,255,.45)', rect(x0 + 30 + c2 * 62, wy, 36, 44));
  }
  if (o.giant) { // giant sauropod silhouette strolling behind the skyline
    const gx = o.giant, gy = GY - 900;
    ctx.save(); ctx.globalAlpha = .9;
    const col = '#9d8ae6';
    P(() => { ctx.moveTo(gx - 60, gy + 300); ctx.bezierCurveTo(gx - 40, gy - 100, gx - 10, gy - 420, gx + 90, gy - 470); ctx.lineTo(gx + 120, gy - 420); ctx.bezierCurveTo(gx + 50, gy - 380, gx + 40, gy - 100, gx + 60, gy + 300); ctx.closePath(); });
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(37,24,61,.35)'; ctx.stroke();
    fillP(col, el(gx + 120, gy - 470, 70, 44)); strokeP(el(gx + 120, gy - 470, 70, 44), 6, 'rgba(37,24,61,.35)');
    fillP('#fff', el(gx + 140, gy - 482, 12, 14)); fillP(OL, el(gx + 144, gy - 480, 6, 7));
    // a leaf in its mouth
    sh('#6fd36f', el(gx + 196, gy - 452, 26, 12, .4), 4);
    ctx.restore();
  }
}
function streetProps(xa, xb, t) {
  for (let i = Math.floor(xa / 660) - 1; i <= Math.ceil(xb / 660) + 1; i++) {
    const lx = i * 660 + 130;
    // lamp
    sh('#4b3f6b', rect(lx - 8, GY - 330, 16, 360), 5);
    sh('#4b3f6b', rr(lx - 6, GY - 340, 80, 16, 8), 5); sh('#fff59a', el(lx + 66, GY - 316, 22, 14), 5);
    // tree
    if (R(i * 2.2) > .35) {
      const tx = i * 660 + 470;
      sh('#a8693a', rect(tx - 14, GY - 170, 28, 200), 6);
      sh('#59c95b', el(tx, GY - 230, 95, 80), 7); sh('#7ee07a', el(tx - 40, GY - 270, 55, 45), 6); sh('#7ee07a', el(tx + 45, GY - 250, 50, 40), 6);
      fillP('#ff5f7e', el(tx + 20, GY - 210, 9, 9)); fillP('#ff5f7e', el(tx - 50, GY - 230, 9, 9));
    } else {
      const hx = i * 660 + 470; // hydrant + bin
      sh('#ff3b52', rr(hx - 20, GY - 60, 40, 80, 10), 5); sh('#ff3b52', el(hx, GY - 62, 24, 14), 5);
      sh('#5aa0ff', rr(hx + 60, GY - 90, 60, 110, 10), 5); txt('♻', hx + 90, GY - 40, 30, '#fff', { lw: 0, shadow: false });
    }
  }
}
function road(xa, xb) {
  fillP('#e8e0f6', rect(xa, GY, xb - xa, 70)); strokeP(() => { ctx.moveTo(xa, GY); ctx.lineTo(xb, GY); }, 6);
  for (let x = Math.floor(xa / 90) * 90; x < xb; x += 90) strokeP(() => { ctx.moveTo(x, GY); ctx.lineTo(x - 10, GY + 70); }, 3, 'rgba(37,24,61,.15)');
  fillP('#b8acd6', rect(xa, RT - 16, xb - xa, 16));
  fillP('#5d5675', rect(xa, RT, xb - xa, RB - RT));
  fillP('rgba(255,255,255,.06)', rect(xa, RT, xb - xa, 40));
  for (let x = Math.floor(xa / 240) * 240; x < xb; x += 240) fillP('#ffd84d', rr(x, (LANE_F + LANE_N) / 2 - 60, 130, 14, 7));
  fillP('#b8acd6', rect(xa, RB, xb - xa, 18));
  fillP('#e8e0f6', rect(xa, RB + 18, xb - xa, 220));
  fillP('#8fdc7a', rect(xa, RB + 238, xb - xa, 2000));
  strokeP(() => { ctx.moveTo(xa, RB + 238); ctx.lineTo(xb, RB + 238); }, 6);
  for (let x = Math.floor(xa / 300) * 300; x < xb; x += 300) {
    fillP('#6fc35e', el(x + 80, RB + 300, 30, 10)); fillP('#ffef5a', el(x + 200, RB + 420, 10, 10)); fillP('#ff8fb1', el(x + 40, RB + 520, 10, 10));
  }
}
function city(cam, t, o = {}) {
  sky();
  layer(cam, .08, (xc, hw) => {
    sh('#fff3a0', el(xc + 300, 260, 90, 90), 7);
    for (let i = 0; i < 6; i++) cloud(xc - 700 + ((i * 420 + t * 30) % 2400) - 300, 220 + R(i) * 380, .9 + R(i + 9) * .6);
  });
  layer(cam, .4, (xc, hw) => farCity(xc, hw, t, o));
  layer(cam, 1, (xc, hw) => {
    const i0 = Math.floor((xc - hw) / 330) - 1, i1 = Math.ceil((xc + hw) / 330) + 1;
    for (let i = i0; i <= i1; i++) if (!(o.skip && o.skip(i))) building(i, t);
    if (o.extra) o.extra();
    streetProps(xc - hw, xc + hw, t);
    road(xc - hw - 200, xc + hw + 200);
  });
}

/* ---------------- FX ---------------- */
function burst(x, y, text, t, t0, o = {}) {
  const d = o.d || .9, k = t - t0; if (k < 0 || k > d) return;
  const sc = E.el(clamp(k / .32)) * (o.s || 1), a = k > d - .18 ? (d - k) / .18 : 1;
  ctx.save(); ctx.globalAlpha = clamp(a); ctx.translate(x, y); ctx.rotate(o.r != null ? o.r : -.12); ctx.scale(sc, sc);
  const n = 12, rad = o.rad || 200;
  const star = (m) => () => { for (let i = 0; i < n * 2; i++) { const an = i / (n * 2) * TAU + .1; const rd = (i % 2 ? .62 : 1) * rad * m * (1 + .12 * R(i + t0)); ctx.lineTo(Math.cos(an) * rd * 1.3, Math.sin(an) * rd); } ctx.closePath(); };
  sh(o.bg2 || '#ff5fa8', star(1), 10); sh(o.bg || '#ffe14d', star(.74), 8);
  txt(text, 0, 6, o.fs || 140, o.col || '#fff', { font: 'Bangers', lw: (o.fs || 140) * .16 });
  ctx.restore();
}
function speedLines(t, n = 26, col = 'rgba(255,255,255,.75)', dir = 1) {
  for (let i = 0; i < n; i++) {
    const y = R(i * 3.3) * H, len = 200 + R(i * 7.7) * 500, sp = 2600 + R(i) * 1800;
    const x = ((R(i * 1.9) * (W + len) - t * sp * dir) % (W + len) + (W + len)) % (W + len) - len;
    fillP(col, rr(x, y, len, 6 + R(i * 5) * 8, 6));
  }
}
function focusLines(t, cx, cy, n = 48, alpha = .5) {
  ctx.save(); ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R(i + Math.floor(t * 12)) * .1, r0 = 420 + R(i * 2 + Math.floor(t * 12)) * 220, r1 = 1600;
    fillP('#fff', () => { ctx.moveTo(cx + Math.cos(a - .012) * r1, cy + Math.sin(a - .012) * r1); ctx.lineTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a + .012) * r1, cy + Math.sin(a + .012) * r1); });
  }
  ctx.restore();
}
function puff(x, y, k, s = 1, col = '#ffffff') { // k: 0..1 life
  if (k < 0 || k > 1) return;
  ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(x, y); ctx.scale(s * (.5 + k * .9), s * (.5 + k * .9));
  sh(col, () => { ctx.arc(-30, 0, 34, 0, TAU); ctx.moveTo(40, 0); ctx.arc(10, -18, 38, 0, TAU); ctx.moveTo(70, 6); ctx.arc(40, 6, 30, 0, TAU); }, 0);
  strokeP(() => { ctx.arc(-30, 0, 34, PI * .6, PI * 1.4); }, 5, 'rgba(37,24,61,.35)');
  ctx.restore();
}
function sweatBurst(cx, cy, t, t0, n = 6, s = 1) {
  if (t < t0) return;
  for (let i = 0; i < n; i++) {
    const k = ((t - t0) * 1.6 + i / n) % 1, a = -PI / 2 + (i / (n - 1) - .5) * 2.4;
    const d = 110 + k * 160;
    ctx.save(); ctx.globalAlpha = 1 - k * k;
    sweatDrop(cx + Math.cos(a) * d * s, cy + Math.sin(a) * d * s + k * k * 120 * s, s * (.9 + R(i) * .4), a + PI / 2);
    ctx.restore();
  }
}
function wipe(t, B) {
  const k = inv(B - .22, B + .22, t); if (k <= 0 || k >= 1) return;
  const e = E.io(k), cx = lerp(W + 1500, -1500, e);
  const cols = ['#ffe14d', '#ff5fa8', '#46bdfc', '#7ee07a'];
  ctx.save(); ctx.translate(cx, H / 2); ctx.rotate(.18);
  for (let i = 0; i < 4; i++) { const w = 1500 - i * 280; fillP(cols[i], rect(-w / 2 + i * 40, -H, w, H * 2)); }
  for (let i = 0; i < 18; i++) fillP('rgba(255,255,255,.8)', rr(-800 + R(i) * 1600, -H + R(i + 3) * H * 2, 300 + R(i * 2) * 400, 10, 5));
  ctx.restore();
}
function flash(t, t0, d = .18, col = '#fff') { const k = inv(t0, t0 + d, t); if (k <= 0 || k >= 1) return; ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore(); }
function vignette(a = .35) { const g = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .75); g.addColorStop(0, 'rgba(20,10,40,0)'); g.addColorStop(1, `rgba(20,10,40,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function camApply(cam) { ctx.translate(W / 2, H / 2); ctx.rotate(cam.r || 0); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y); }

/* ---------------- SCENE 1 : hook (0-3s) ---------------- */
function rex1X(t) { return -180 + 1000 * E.out(clamp(t / 2.05)); }
function scene1(t) {
  const rx = rex1X(t), ry = GY + 48;
  const zk = E.in(inv(1.95, 2.55, t)) * 0 + E.out(inv(2.0, 2.55, t));
  const sk = t > 2.0 ? shakeV(t, 4 * zk) : [0, 0];
  const cam = { x: lerp(540, rx + 60, zk) + sk[0], y: lerp(1250, ry - 245, zk) + sk[1], z: lerp(.78, 3.3, zk), r: lerp(0, -.04, zk) };
  city(cam, t, { giant: 760 + t * 40 });
  layer(cam, 1, () => {
    // flying pteros
    ptero(1300 - t * 260, 560 + Math.sin(t * 3) * 20, .7, t, { noBox: true, col: '#ff9fb8' });
    ptero(-200 + t * 180, 420, .5, t + 1, { noBox: true, flip: true, col: '#7fd6ff' });
    // bus stop
    const bx = 950;
    sh('#4b3f6b', rect(bx - 6, GY - 300, 12, 345), 5);
    sh('#2fbf71', el(bx, GY - 330, 62, 62), 7); txt('BUS', bx, GY - 338, 40, '#fff', { font: 'Bangers', lw: 8, shadow: false });
    txt('66', bx, GY - 300, 28, '#ffe14d', { font: 'Bangers', lw: 6, shadow: false });
    // shelter + waiting dino
    fillP('rgba(168,228,255,.55)', rect(bx + 40, GY - 260, 240, 260)); strokeP(rect(bx + 40, GY - 260, 240, 260), 6);
    sh('#4b3f6b', rr(bx + 30, GY - 280, 260, 26, 8), 6);
    dino(bx + 160, GY + 40, .9, '#ffb14d', { t, item: 'phone', px: .6, py: .6, hat: 'glasses' });
    // sidewalk passer-by with coffee walking left
    dino(760 - t * 140, GY + 52, .8, '#ff9fb8', { t, walk: t * 12, flip: true, item: 'coffee', hat: 'bow', ex: t > 1.1 && t < 2 ? 'shock' : 'happy' });
    // cars on road
    car(-260 + t * 520, LANE_F, .9, '#46bdfc', { t, spin: t * 10, driver: '#b39bff' });
    car(1500 - t * 640, LANE_N, 1.0, '#ffd84d', { t, flip: true, spin: -t * 12, driver: '#7ee0a4', label: 'TAXI' });
    // raptor on scooter
    const sx = 200 + t * 300;
    ctx.save(); ctx.translate(sx, LANE_N + 10);
    sh('#ff5fa8', rr(-60, -60, 130, 30, 14), 6); sh('#3a3350', el(-50, -24, 24, 24), 6); sh('#3a3350', el(60, -24, 24, 24), 6);
    strokeP(() => { ctx.moveTo(60, -60); ctx.lineTo(70, -170); }, 8);
    ctx.restore();
    dino(sx - 10, LANE_N - 40, .7, '#7ee0a4', { t, ex: 'happy', hat: 'helmet' });
    // foreground park: dino walking tiny dino-dog, dino on bench
    sh('#a8693a', rr(80, RB + 360, 300, 24, 10), 6); sh('#a8693a', rect(110, RB + 384, 18, 60), 5); sh('#a8693a', rect(330, RB + 384, 18, 60), 5);
    dino(230, RB + 400, .9, '#7fd6ff', { t, item: 'paper', px: .2, py: .3 });
    dino(700 + Math.sin(t) * 20, RB + 560, .9, '#b39bff', { t, walk: t * 9, hat: 'cap', hatCol: '#ffd84d' });
    dino(880 + Math.sin(t) * 20, RB + 560, .45, '#ff8c3a', { t, walk: t * 14, ex: 'laugh' });
    strokeP(() => { ctx.moveTo(760, RB + 430); ctx.quadraticCurveTo(820, RB + 470, 870, RB + 480); }, 4);
    // REX
    const running = t < 2.0;
    rex(rx, ry, 1.0, { t, run: running ? t * 21 : null, ex: t < 1.2 ? 'det' : 'panic', look: t > 2.1 ? [.1, .1] : [.6, 0], rot: running ? .12 : 0 });
    if (running) for (let k = 0; k < 10; k++) { const st = k * .2; puff(rex1X(st) - 40, ry - 10, (t - st) / .5, .6); }
  });
  // FX (screen space)
  if (t > 2.15) { const sc = cam.z; const hx = (rx + 60 - cam.x) * sc + W / 2, hy = (ry - 250 - cam.y) * sc + H / 2; sweatBurst(hx, hy - 40, t, 2.15, 6, 1.4); }
  if (t > 2.05) focusLines(t, W / 2, H / 2 - 100, 50, .55 * inv(2.05, 2.3, t));
  burst(820, 560, 'VITE !', t, 2.25, { d: .8, fs: 150, r: .1 });
  // title
  const tl = ['Et si les', 'dinosaures', 'étaient', 'encore là ?'];
  const tOut = inv(2.0, 2.3, t);
  tl.forEach((s, i) => {
    const p = popIn(t, .1 + i * .14, .45);
    if (p <= 0) return;
    ctx.save(); ctx.translate(W / 2, 250 + i * 128 - tOut * 900); ctx.rotate(Math.sin(t * 3 + i) * .03 + (i % 2 ? .03 : -.03)); ctx.scale(p, p);
    txt(s, 0, 0, i === 1 ? 140 : 118, i === 1 ? C.Y : i === 3 ? C.P : '#fff', { lw: 26 });
    ctx.restore();
  });
}

/* ---------------- SCENE 2 : crowded bus (3-8s) ---------------- */
function scene2(t) {
  const lt = t - 3;
  const bump = lt > 2.3 ? Math.exp(-(lt - 2.3) * 7) * Math.sin((lt - 2.3) * 30) : 0;
  const land = lt > .72 ? Math.exp(-(lt - .72) * 8) * Math.sin((lt - .72) * 40) : 0;
  const popk = lt > 2.6 ? Math.exp(-(lt - 2.6) * 9) * Math.sin((lt - 2.6) * 50) : 0;
  const cam = { x: 540 + land * 10, y: 960 + bump * 30 + popk * 10, z: lerp(1.0, 1.06, E.io(inv(0, 5, lt))), r: bump * .01 };
  ctx.save(); camApply(cam);
  fillP('#ffe7b8', rect(-200, -200, W + 400, H + 400));
  // window band with the city flying by
  const WT = 520, WB = 1160;
  ctx.save(); P(rect(-200, WT, W + 400, WB - WT)); ctx.clip();
  ctx.translate(-200, WT);
  {
    const vx = 2000 + lt * 1400 - Math.max(0, lt - 4.6) * 1100;
    const g = ctx.createLinearGradient(0, 0, 0, WB - WT); g.addColorStop(0, '#46bdfc'); g.addColorStop(1, '#ffd6ec'); ctx.fillStyle = g; ctx.fillRect(0, 0, W + 400, WB - WT);
    ctx.save(); ctx.scale(.55, .55); ctx.translate(-vx, -620);
    const xa = vx - 200, xb = vx + 2800;
    for (let i = Math.floor(xa / 330); i <= Math.ceil(xb / 330); i++) building(i, t);
    streetProps(xa, xb, t); road(xa, xb);
    ctx.restore();
  }
  ctx.restore();
  for (let i = 0; i < 4; i++) sh('#ffe7b8', rect(180 + i * 300, WT - 10, 50, WB - WT + 20), 7);
  sh('#f4c77a', rect(-200, WT - 30, W + 400, 40), 7); sh('#f4c77a', rect(-200, WB - 10, W + 400, 40), 7);
  // ceiling, lights, rail and swinging straps
  fillP('#f8d88f', rect(-200, -200, W + 400, 520)); strokeP(() => { ctx.moveTo(-200, 320); ctx.lineTo(W + 200, 320); }, 7);
  for (let i = 0; i < 3; i++) sh('#fffbe0', rr(120 + i * 320, 150, 200, 40, 20), 6);
  sh('#d8d2e8', rr(-200, 340, W + 400, 18, 9), 6);
  for (let i = 0; i < 7; i++) {
    const sx = 40 + i * 160, sw = Math.sin(t * 3 + i) * .12 + bump * .4;
    ctx.save(); ctx.translate(sx, 350); ctx.rotate(sw);
    strokeP(() => { ctx.moveTo(0, 0); ctx.lineTo(0, 120); }, 8, '#3a3350'); sh('#ffe14d', el(0, 150, 26, 32), 6); fillP('#ffe7b8', el(0, 150, 14, 20)); strokeP(el(0, 150, 14, 20), 5);
    ctx.restore();
  }
  // ad poster
  sh('#fff', rr(620, 230, 300, 80, 12), 6); txt('MÉTÉORE ? PAS DE PANIQUE !', 770, 270, 26, '#ff5fa8', { font: 'Bangers', lw: 0, shadow: false });
  for (const px of [470, 800]) sh('#ffd84d', rect(px - 10, 350, 20, 1500), 6);
  // floor
  fillP('#8a7fb0', rect(-200, 1600, W + 400, 800)); strokeP(() => { ctx.moveTo(-200, 1600); ctx.lineTo(W + 200, 1600); }, 7);
  for (let i = 0; i < 12; i++) strokeP(() => { ctx.moveTo(-200 + i * 140, 1600); ctx.lineTo(-300 + i * 160, 2300); }, 4, 'rgba(37,24,61,.2)');
  fillP('#ffd84d', rect(-200, 1640, W + 400, 16));
  // door (left), closes after Rex is in
  const doorOpen = 1 - E.io(inv(4.05, 4.35, t));
  fillP('#bfe9ff', rect(0, 600, 250, 1000)); fillP('#e8e0f6', rect(0, 1460, 250, 140)); cloud(125, 740, .5);
  const dpw = 125 * (1 - doorOpen);
  if (dpw > 1) { sh('#ff5c8a', rect(0, 600, dpw, 1000), 7); sh('#ff5c8a', rect(250 - dpw, 600, dpw, 1000), 7); }
  sh('#d8d2e8', rect(-10, 576, 270, 28), 6); strokeP(rect(0, 600, 250, 1000), 9);

  const wave = (x, d = 0) => { const k = lt - .75 - x / 2600 - d; return (k > 0 ? Math.exp(-k * 4) * Math.sin(k * 22) : 0) + bump * .5; };
  const sq = (x, o = {}) => { const w = wave(x); return { sx: 1 + w * .22 - .06, sy: 1 - w * .2, ...o }; };
  const laughing = lt > 3.0;
  // back row (squeezed, heads in the windows)
  dino(330, 1640, 1.55, '#b39bff', { t, ...sq(330), ex: lt > .8 && lt < 1.8 ? 'squish' : 'happy', hat: 'cap', hatCol: '#2fbf71', px: -.5 });
  dino(560, 1640, 1.6, '#ffb14d', { t, ...sq(560), ex: lt > 2.6 && lt < 3.4 ? 'shock' : laughing ? 'laugh' : 'happy', hat: 'glasses' });
  dino(800, 1640, 1.5, '#ff9fb8', { t, ...sq(800), flip: true, ex: laughing ? 'laugh' : 'happy', hat: 'bow', item: 'phone' });
  dino(1040, 1640, 1.6, '#7ee0a4', { t, ...sq(1040), flip: true, ex: lt > 2.6 && lt < 3.3 ? 'shock' : laughing ? 'laugh' : 'happy' });
  // front row
  dino(360, 1880, 2.0, '#5aa0ff', { t, ...sq(360), ex: laughing ? 'laugh' : (lt > .75 && lt < 1.8 ? 'squish' : 'happy'), px: -.6, hat: 'cap', hatCol: '#ff3b52', bob: laughing ? -Math.abs(Math.sin(lt * 16)) * 8 : 0 });
  const tailA = lt < 2.3 ? -.5 + Math.sin(lt * 5) * .06 + wave(640) * .3 : lerp(-.5, 1.05, E.back(inv(2.3, 2.6, lt))) * (1 - E.io(inv(3.1, 3.7, lt))) + (-.5) * E.io(inv(3.1, 3.7, lt));
  stego(640, 1880, 1.5, { t, flip: true, ...sq(640), tail: tailA, ex: lt > 2.6 && lt < 3.4 ? 'shock' : (lt > 3.4 ? 'oops' : 'happy') });
  // balloon kid
  const popped = lt >= 2.6;
  const bx = 968 + Math.sin(t * 2) * 8, byb = 1350 + Math.sin(t * 2.6) * 10;
  if (!popped) {
    strokeP(() => { ctx.moveTo(990, 1720); ctx.quadraticCurveTo(1010, 1560, bx, byb + 92); }, 4);
    sh('#ff3b6b', el(bx, byb, 74, 88), 7); fillP('rgba(255,255,255,.6)', el(bx - 26, byb - 32, 15, 24, .3));
    sh('#ff3b6b', () => { ctx.moveTo(bx - 10, byb + 98); ctx.lineTo(bx + 10, byb + 98); ctx.lineTo(bx, byb + 86); ctx.closePath(); }, 5);
  } else {
    const k = lt - 2.6;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.save(); ctx.globalAlpha = clamp(1 - k * 1.4); ctx.translate(bx + Math.cos(a) * (60 + k * 500), byb + Math.sin(a) * (60 + k * 400) + k * k * 600); ctx.rotate(k * 10 + i); sh('#ff3b6b', rr(-16, -8, 32, 16, 6), 5); ctx.restore(); }
    strokeP(() => { ctx.moveTo(990, 1720); ctx.quadraticCurveTo(1000, 1640 + k * 40, 985, 1560 + k * 80); }, 4);
  }
  dino(1010, 1890, 1.05, '#c27bff', { t, flip: true, ...sq(1010), ex: popped ? (lt > 3.5 ? 'cry' : 'shock') : 'happy', px: -.2, py: -.9 });
  // REX jumps in through the door
  let rx, ry, rsx = 1, rsy = 1, rrot = 0, rex_ex = 'panic';
  if (lt < .72) { const k = inv(.0, .72, lt); rx = lerp(-200, 140, k); ry = 1880 - Math.sin(k * PI) * 420; rsx = .82; rsy = 1.22; rrot = lerp(-.4, .1, k); }
  else { const k = lt - .72; rx = 140; ry = 1880; const s2 = Math.exp(-k * 6) * Math.cos(k * 26); rsx = 1 + s2 * .32 - .14; rsy = 1 - s2 * .3; }
  if (lt > 1.0) rex_ex = 'shock';
  if (lt > 2.6) rex_ex = 'panic';
  if (lt > 3.6) rex_ex = 'det';
  rex(rx, ry, 1.45, { t, sx: rsx, sy: rsy, rot: rrot, ex: rex_ex, look: lt > 2.6 ? [1, -.4] : [.5, 0], run: lt < .72 ? lt * 24 : null });
  if (lt > 2.65 && lt < 4.4) sweatBurst(230, 1400, t, 5.65, 4, 1);
  if (laughing) for (let i = 0; i < 4; i++) { const k = ((lt - 3.0) * 1.3 + i / 4) % 1; ctx.save(); ctx.globalAlpha = 1 - k; txt('HA', 420 + i * 120 + k * 40, 1180 - k * 200, 64, i % 2 ? C.Y : '#fff', { font: 'Bangers', lw: 12 }); ctx.restore(); }
  ctx.restore();
  burst(260, 1280, 'BOING !', t, 3.72, { d: .75, fs: 110, rad: 160, bg: '#7ee07a', bg2: '#46bdfc', r: -.2 });
  burst(560, 700, 'BONK !', t, 5.3, { d: .4, fs: 90, rad: 120, bg: '#46bdfc', bg2: '#ffe14d', r: .2 });
  if (lt > 2.6 && lt < 2.95) focusLines(t, 960, 1350, 44, .6);
  burst(800, 1250, 'POP !', t, 5.6, { d: 1.1, fs: 190, rad: 240, r: .14 });
}

/* ---------------- SCENE 3 : sleeping Brachiosaurus (8-14s) ---------------- */
function scene3(t) {
  const lt = t - 8;
  if (lt < 2.6) {
    const brake = lt < .4 ? Math.sin(lt / .4 * PI) : 0;
    const cam = { x: lerp(380, 470, E.io(inv(0, 2.6, lt))), y: lerp(1560, 1500, E.io(inv(0, 2.6, lt))), z: lerp(.78, .86, E.io(inv(0, 2.6, lt))) };
    city(cam, t, {});
    layer(cam, 1, () => {
      busExt(-80, LANE_F + 10, .95, t, { tilt: brake * .05, bounce: -brake * 10 });
      car(470, LANE_F, .85, '#7ee0a4', { t, driver: '#ff9fb8', dex: 'angry', sy: 1 + Math.sin(t * 18) * .03 });
      brachio(1130, LANE_N + 90, 1.25, t);
      zzz(-140, LANE_N - 200, t, 1.4);
      // angry pedestrians on the lower sidewalk
      dino(40, RB + 230, 1.0, '#ff9fb8', { t, ex: 'angry', vein: true, bob: -Math.abs(Math.sin(t * 10)) * 18, hat: 'bow' });
      dino(330, RB + 250, 1.1, '#b39bff', { t, ex: 'angry', vein: true, bob: -Math.abs(Math.sin(t * 9 + 1)) * 14, hat: 'cap', hatCol: '#2fbf71' });
      dino(640, RB + 240, .95, '#7fd6ff', { t, ex: 'shock', px: .8, py: -.7, hat: 'glasses' });
      dino(900, RB + 250, 1.0, '#ffb14d', { t, ex: 'angry', flip: true, vein: true, bob: -Math.abs(Math.sin(t * 11 + 2)) * 16 });
      for (const [fx, fy, ph] of [[150, RB + 30, 0], [450, RB + 30, 1], [770, RB + 40, 2]]) sh('#fff', el(fx + Math.sin(t * 25 + ph) * 14, fy, 22, 22), 5);
      // bushes
      for (let k = 0; k < 9; k++) { const x = -300 + k * 190; sh('#59c95b', el(x, RB + 470, 110, 70), 7); sh('#7ee07a', el(x - 30, RB + 440, 50, 34), 0); fillP('#ff5f7e', el(x + 30, RB + 450, 10, 10)); }
      // traffic-cop dino with whistle on the grass
      dino(260, RB + 700, 1.1, '#ffd84d', { t, ex: 'angry', hat: 'cap', hatCol: '#25183d', bob: -Math.abs(Math.sin(t * 12)) * 20 });
    });
    burst(300, 780, 'TUUT !', t, 8.35, { d: .6, fs: 110, rad: 150, r: -.15 });
    burst(560, 940, 'POUET !', t, 8.95, { d: .6, fs: 100, rad: 150, bg: '#7fd6ff', bg2: '#ff5fa8', r: .12 });
    burst(300, 1120, 'HONK !', t, 9.6, { d: .6, fs: 110, rad: 150, bg: '#ffe14d', bg2: '#ff8c3a', r: -.05 });
    burst(700, 760, 'TUUUT !', t, 10.15, { d: .45, fs: 100, rad: 140, r: .1 });
    if (lt < .45) { for (let i = 0; i < 4; i++) fillP('rgba(37,24,61,.5)', rr(80 - lt * 200, 1360 + i * 24, 220, 8, 4)); }
  } else {
    // close-up inside bus: Rex checks watch & screams
    const k = lt - 2.6;
    const scream = t > 11.75;
    const sk = scream ? shakeV(t, 10) : [0, 0];
    const z = lerp(1.0, 1.32, E.io(inv(10.6, 14, t)));
    ctx.save(); ctx.translate(W / 2 + sk[0], 1050 + sk[1]); ctx.scale(z, z); ctx.translate(-W / 2, -1050);
    fillP('#ffe7b8', rect(-300, -300, W + 600, H + 600));
    // window showing brachio's giant sleepy eye
    sh('#ffd84d', rr(60, 240, 960, 760, 50), 10);
    ctx.save(); P(rr(60, 240, 960, 760, 50)); ctx.clip();
    fillP(C.bra, rect(60, 240, 960, 760)); fillP(C.braD, rect(60, 860, 960, 140));
    for (const [sx, sy, a] of [[200, 360, 50], [880, 420, 70], [700, 900, 40], [180, 820, 36]]) fillP(C.braS, el(sx, sy, a, a * .6));
    eye(560, 620, 150, { closed: 'calm' });
    strokeP(() => { ctx.moveTo(420, 540); ctx.lineTo(400, 500); ctx.moveTo(500, 520); ctx.lineTo(495, 476); ctx.moveTo(600, 520); ctx.lineTo(610, 476); ctx.moveTo(690, 545); ctx.lineTo(715, 505); }, 10);
    fillP('rgba(255,255,255,.35)', () => { ctx.moveTo(100, 240); ctx.lineTo(260, 240); ctx.lineTo(60, 600); ctx.lineTo(60, 400); });
    ctx.restore();
    strokeP(rr(60, 240, 960, 760, 50), 12);
    zzz(760, 520, t, 1.1);
    // Rex big
    const lookUp = t > 10.9 && t < 11.75;
    rex(450, 1900, 3.1, { t, ex: scream ? 'scream' : (t > 11.45 ? 'shock' : 'panic'), look: lookUp ? [.8, -.9] : [.2, .2], watch: true, arm2: lookUp ? -1.3 : (scream ? null : -.2), headRot: scream ? Math.sin(t * 30) * .04 : 0, sy: scream ? 1 + Math.sin(t * 40) * .02 : 1 });
    ctx.restore();
    // watch inset bubble
    const wp = popIn(t, 10.85, .4) * (1 - inv(12.4, 12.7, t));
    if (wp > 0) {
      ctx.save(); ctx.translate(800, 560); ctx.scale(wp, wp); ctx.rotate(.08);
      sh('#fff', el(0, 0, 210, 210), 10);
      sh('#3f8cff', rr(-70, -250, 140, 70, 20), 8); sh('#3f8cff', rr(-70, 180, 140, 70, 20), 8);
      sh('#25183d', el(0, 0, 170, 170), 8); sh('#fff8e0', el(0, 0, 150, 150), 0);
      const blink = Math.floor(t * 4) % 2 === 0 || t < 11.4;
      txt(t < 11.45 ? '8:59' : '9:00', 0, 10, 110, blink ? '#ff3b52' : '#ff9fb8', { font: 'Bangers', lw: 0, shadow: false });
      ctx.restore();
      strokeP(() => { ctx.moveTo(640, 720); ctx.lineTo(560, 900); }, 8);
    }
    if (scream) { focusLines(t, 540, 900, 52, .5); sweatBurst(540, 880, t, 11.75, 8, 1.8); }
    if (scream) { const s = popIn(t, 11.75, .3); ctx.save(); ctx.translate(540 + Math.sin(t * 60) * 8, 300); ctx.scale(s, s); ctx.rotate(-.06); txt('AAAAAH !', 0, 0, 170, '#ff3b52', { font: 'Bangers', lw: 26 }); ctx.restore(); }
    flash(t, 10.6, .15);
  }
}

/* ---------------- SCENE 4 : the run (14-20s) ---------------- */
function rex4(t) {
  if (t < 14.35) { const k = inv(14, 14.35, t); return { x: lerp(-60, 150, k), y: lerp(LANE_F - 150, LANE_N, k) - Math.sin(k * PI) * 200, mode: 'air' }; }
  const x = 150 + 1000 * (t - 14.35);
  const j = (a, b, h) => t > a && t < b ? Math.sin(inv(a, b, t) * PI) * h : 0;
  const y = LANE_N - j(15.1, 15.8, 330) - j(16.5, 17.2, 330);
  const air = (t > 15.1 && t < 15.8) || (t > 16.5 && t < 17.2);
  const slide = t > 17.7 && t < 18.35;
  return { x, y, mode: air ? 'air' : slide ? 'slide' : 'run' };
}
function scene4(t) {
  const lt = t - 14, r = rex4(t);
  const sk = shakeV(t, 3);
  const cam = { x: Math.max(420, r.x + 170) + sk[0], y: 1560 + sk[1], z: .98, r: -.02 };
  city(cam, t, { giant: 2600 + t * 60 });
  layer(cam, 1, () => {
    // bakery facade at the end
    const bk = 5450;
    blob('#ffd6e5', '#f5b8cf', rr(bk - 340, GY - 900, 680, 910, [24, 24, 0, 0]), 8, -12, 0);
    sh('#ff5fa8', rr(bk - 300, GY - 820, 600, 120, 20), 8);
    txt('BOULANGERIE', bk, GY - 778, 64, '#fff', { font: 'Bangers', lw: 10, shadow: false });
    txt('TRICÉRA', bk, GY - 728, 40, C.Y, { font: 'Bangers', lw: 8, shadow: false });
    croissant(bk, GY - 620, 2.2);
    sh('#a8e4ff', rect(bk - 290, GY - 420, 330, 360), 7); for (let k = 0; k < 5; k++) croissant(bk - 230 + k * 60, GY - 100 - (k % 2) * 40, .7);
    sh('#c97b4a', rr(bk + 80, GY - 440, 200, 440, [40, 40, 0, 0]), 7); sh('#ffd84d', el(bk + 110, GY - 220, 10, 10), 4);
    // bus at start (Rex jumps out)
    busExt(-450, LANE_F + 10, .95, t);
    // parked car obstacles
    car(1250, LANE_N + 10, 1.05, '#ff8c3a', { t, driver: '#7ee0a4', dex: 'angry', sy: t > 15.1 && t < 15.9 ? 1 + Math.sin(t * 30) * .04 : 1 });
    car(2650, LANE_N + 10, 1.05, '#ffd84d', { t, driver: '#ff9fb8', dex: t > 16.4 && t < 17.4 ? 'angry' : null, label: 'TAXI-SAURE' });
    car(3200 - lt * 300, LANE_F, .9, '#46bdfc', { t, driver: '#b39bff', flip: true, spin: -t * 10 });
    // surprised pedestrians on sidewalk
    for (const [px, col, ht] of [[900, '#b39bff', 'cap'], [2100, '#ff9fb8', 'bow'], [3300, '#7fd6ff', 'glasses'], [4300, '#ffb14d', null]]) {
      const passed = r.x > px - 100; const k = clamp((r.x - px + 100) / 300);
      dino(px, GY + 52, .8, col, { t, ex: passed ? 'shock' : 'happy', px: passed ? .9 : -.3, hat: ht, rot: -k * .2 * (1 - clamp((r.x - px - 300) / 400)) });
      if (passed && r.x < px + 700) { puff(px - 40, GY - 140, (r.x - px + 100) / 700, .5); }
    }
    // drone pterodactyl
    const dk = t - 18.02;
    if (dk > -1.4 && dk < 1.2) ptero(3830 - 1700 * dk, LANE_N - 440 - dk * dk * 300, 1.05, t);
    // dust trail
    for (let k = 0; k < 60; k++) { const st = 14.35 + k * .095; if (st > t) break; const rr4 = rex4(st); if (rr4.mode === 'air') continue; puff(rr4.x - 60, LANE_N - 10, (t - st) / .55, rr4.mode === 'slide' ? 1 : .65); }
    // REX
    if (r.mode === 'slide') {
      rex(r.x, r.y, 1.05, { t, rot: -.5, sx: 1.2, sy: .6, ex: 'shock', look: [.2, -1], leg: 1.2, arm: -1.5, arm2: -1.6 });
    } else {
      rex(r.x, r.y, 1.05, { t, run: r.mode === 'run' ? t * 24 : t * 8, ex: r.mode === 'air' ? 'grin' : 'det', rot: r.mode === 'air' ? -.15 : .14, sx: r.mode === 'air' ? .9 : 1, sy: r.mode === 'air' ? 1.12 : 1 });
    }
  });
  speedLines(t, 22, 'rgba(255,255,255,.7)');
  burst(560, 760, 'BOING !', t, 15.1, { d: .6, fs: 110, rad: 150, bg: '#7ee07a', bg2: '#46bdfc' });
  burst(600, 720, 'HOP !', t, 16.5, { d: .55, fs: 120, rad: 140, r: .1 });
  burst(560, 700, 'WHOOSH !', t, 17.85, { d: .8, fs: 130, rad: 190, bg: '#7fd6ff', bg2: '#ff5fa8', r: -.08 });
  if (t > 19.55) speedLines(t, 50, 'rgba(255,255,255,.9)');
}

/* ---------------- BAKERY (20-30s) ---------------- */
const FY = 1560;
function bakeryBG(t, doorOpen, clockMin) {
  fillP('#ffd9e6', rect(-400, -400, W + 800, FY + 400));
  for (let x = -400; x < W + 400; x += 90) fillP('#ffcadb', rect(x, -400, 45, FY + 400));
  fillP('#9fe3c9', rect(-400, 1100, W + 800, FY - 1100)); for (let x = -400; x < W + 400; x += 60) strokeP(() => { ctx.moveTo(x, 1100); ctx.lineTo(x, FY); }, 3, 'rgba(37,24,61,.18)');
  strokeP(() => { ctx.moveTo(-400, 1100); ctx.lineTo(W + 400, 1100); }, 7);
  // sign
  sh('#ff5fa8', rr(150, 110, 780, 160, 30), 9);
  txt('BOULANGERIE TRICÉRA', 540, 170, 64, '#fff', { font: 'Bangers', lw: 10, shadow: false });
  txt('depuis -66 000 000', 540, 232, 34, C.Y, { font: 'Bangers', lw: 6, shadow: false });
  // clock
  sh('#fff', el(400, 430, 92, 92), 9); sh('#ffe14d', el(400, 430, 92, 92), 0); sh('#fff8e0', el(400, 430, 76, 76), 6);
  for (let i = 0; i < 12; i++) fillP(OL, el(400 + Math.cos(i * TAU / 12) * 62, 430 + Math.sin(i * TAU / 12) * 62, 4, 4));
  const ma = clockMin / 60 * TAU - PI / 2, ha = (9 + clockMin / 60) / 12 * TAU - PI / 2;
  strokeP(() => { ctx.moveTo(400, 430); ctx.lineTo(400 + Math.cos(ha) * 38, 430 + Math.sin(ha) * 38); }, 10);
  strokeP(() => { ctx.moveTo(400, 430); ctx.lineTo(400 + Math.cos(ma) * 60, 430 + Math.sin(ma) * 60); }, 7, '#ff3b52');
  // menu board
  sh('#3b3355', rr(60, 560, 290, 360, 16), 9);
  txt('MENU', 205, 610, 52, C.Y, { font: 'Bangers', lw: 0, shadow: false });
  ['Croissant ...... 1€', 'Pain-o-saure ... 2€', 'Œuf de dino ... 3€', 'Fossile choco .. 2€'].forEach((s, i) => txt(s, 205, 680 + i * 56, 30, '#fff', { font: 'Bangers', lw: 0, shadow: false }));
  // employee of the month
  sh('#c97b4a', rr(470, 560, 160, 200, 10), 8); sh('#bfe9ff', rect(488, 578, 124, 130), 5);
  ctx.save(); P(rect(488, 578, 124, 130)); ctx.clip(); rex(525, 780, .5, { t: 0, ex: 'grin', look: [0, .2] }); ctx.restore();
  txt('EMPLOYÉ', 550, 728, 26, '#fff', { font: 'Bangers', lw: 0, shadow: false }); txt('DU MOIS', 550, 750, 22, C.Y, { font: 'Bangers', lw: 0, shadow: false });
  // shelves with breads
  for (const sy of [560, 820]) {
    sh('#c97b4a', rr(680, sy, 360, 26, 8), 7);
    for (let k = 0; k < 4; k++) { const bx = 720 + k * 85; if ((k + sy) % 3 === 0) croissant(bx, sy - 30, .55); else { blob('#e9a24b', '#c97b2a', el(bx, sy - 34, 38, 34), 6); strokeP(() => { ctx.moveTo(bx - 20, sy - 50); ctx.lineTo(bx - 8, sy - 30); ctx.moveTo(bx, sy - 56); ctx.lineTo(bx + 12, sy - 34); }, 4, '#a86020'); } }
  }
  // baguettes basket
  for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(980 + k * 22, 1000); ctx.rotate(.25 - k * .15); blob('#f0b25a', '#c9852f', rr(-16, -150, 32, 170, 16), 6); ctx.restore(); }
  sh('#c97b4a', rr(930, 960, 150, 140, [10, 10, 30, 30]), 7);
  // counter (right)
  blob('#ffffff', '#e8e2f2', rr(860, 1180, 300, 380, 16), 8);
  sh('#a8e4ff', rr(880, 1220, 260, 160, 12), 6); for (let k = 0; k < 3; k++) { sh('#ff9fb8', el(920 + k * 70, 1340, 28, 22), 5); sh('#fff', el(920 + k * 70, 1324, 22, 10), 4); }
  sh('#ff5fa8', rr(880, 1110, 120, 80, 12), 7); sh('#25183d', rect(900, 1128, 80, 24), 4); txt('9€', 940, 1140, 24, '#7ee07a', { font: 'Bangers', lw: 0, shadow: false });
  // fern
  sh('#e0784a', rr(20, 1380, 90, 120, 14), 7); for (let k = 0; k < 5; k++) { ctx.save(); ctx.translate(65, 1390); ctx.rotate(-1.2 + k * .55); sh('#59c95b', el(0, -70, 20, 70), 5); ctx.restore(); }
  // floor
  for (let y = FY; y < FY + 700; y += 90) for (let x = -400; x < W + 400; x += 90) fillP(((x + y) / 90) % 2 === 0 ? '#f7e6c9' : '#e9c99c', rect(x, y, 90, 90));
  strokeP(() => { ctx.moveTo(-400, FY); ctx.lineTo(W + 400, FY); }, 8);
  // door (left wall area)
  const dx = 130, dy = 900, dw = 240, dh = FY - dy;
  sh('#fff3c4', rect(dx - 130, dy, dw + 20, dh), 0); // light outside
  fillP('#bff0ff', rect(dx - 120, dy, dw, dh));
  ctx.save(); P(rect(dx - 120, dy, dw, dh)); ctx.clip(); fillP('#e8e0f6', rect(dx - 120, FY - 80, dw, 80)); fillP('#7fd6ff', rect(dx - 120, dy, dw, 300)); cloud(dx, dy + 120, .6); ctx.restore();
  strokeP(rect(dx - 120, dy, dw, dh), 9);
  // door panel swinging (doorOpen 0 closed .. 1 open)
  const pw = dw * Math.cos(doorOpen * PI * .47);
  blob('#c97b4a', '#a8622f', rect(dx - 120, dy, pw, dh), 8);
  if (pw > 60) { sh('#a8e4ff', rr(dx - 120 + pw * .18, dy + 60, pw * .64, 260, 14), 6); sh('#ffd84d', el(dx - 120 + pw * .85, dy + 360, 10, 10), 4); }
  // bell
  const bs = doorOpen > .05 ? Math.sin(t * 30) * .4 : 0;
  ctx.save(); ctx.translate(dx + 140, dy - 20); ctx.rotate(bs); strokeP(() => { ctx.moveTo(0, -30); ctx.lineTo(0, 0); }, 5); sh('#ffd84d', () => { ctx.moveTo(-26, 40); ctx.quadraticCurveTo(-24, 0, 0, 0); ctx.quadraticCurveTo(24, 0, 26, 40); ctx.closePath(); }, 6); ctx.restore();
}
function table() {
  sh('#a8622f', rect(500, 1420, 30, 150), 7); sh('#a8622f', rect(840, 1420, 30, 150), 7);
  blob('#ff9fb8', '#ff7fae', () => { ctx.moveTo(450, 1400); ctx.lineTo(920, 1400); ctx.lineTo(940, 1510); for (let k = 0; k < 8; k++) ctx.quadraticCurveTo(912 - k * 61 - 30, 1540, 912 - (k + 1) * 61, 1510); ctx.lineTo(450, 1400); }, 7);
  sh('#c97b4a', rr(440, 1388, 490, 26, 10), 7);
  sh('#d8d2e8', el(685, 1384, 225, 30), 7);
  const pile = [[550, 1356, -.2], [630, 1360, .1], [710, 1356, -.1], [790, 1360, .2], [860, 1362, .3], [590, 1312, .15], [670, 1310, -.1], [750, 1312, .1], [830, 1316, .05], [710, 1272, .05]];
  pile.forEach(([x, y, r]) => croissant(x, y, .9, r));
}
function rug() { sh('#7fd6ff', el(540, 1800, 420, 110), 8); strokeP(el(540, 1800, 360, 86), 5, '#fff'); for (let k = 0; k < 7; k++) fillP('#ffe14d', el(260 + k * 93, 1800, 14, 14)); }

/* ---------------- SCENE 5 : bakery, nobody here (20-25s) ---------------- */
function rex5(t) {
  // returns pose for Rex in bakery
  if (t < 20.05) return null;
  if (t < 20.45) { const k = inv(20.05, 20.45, t); return { x: lerp(20, 380, E.out(k)), y: FY, sx: 1.25, sy: .82, rot: .12, ex: 'det', run: t * 26 }; }
  if (t < 21.3) { const k = t - 20.45; return { x: 380 + Math.min(k, .2) * 200, y: FY, sx: 1 + Math.sin(t * 14) * .04, sy: 1 - Math.sin(t * 14) * .05, ex: 'pant', look: [.4, .3], bob: Math.sin(t * 14) * 6 }; }
  if (t < 21.7) { const k = inv(21.3, 21.7, t); return { x: lerp(420, 690, k), y: FY - Math.sin(k * PI) * 330, rot: lerp(0, .8, k), ex: 'panic', sx: .9, sy: 1.1, run: t * 20 }; }
  if (t < 22.0) return { x: 690, y: FY, sy: .5, ex: 'shock', hide: true };
  if (t < 23.3) {
    const up = E.out(inv(22.0, 22.25, t));
    const lk = t < 22.6 ? [-1, 0] : t < 22.95 ? [1, 0] : [-.2, .1];
    return { x: 690, y: FY, sy: lerp(.5, .74, up), ex: 'shock', look: lk, q: true };
  }
  const up = E.back(inv(23.3, 23.6, t));
  return { x: 690, y: FY, sy: lerp(.74, 1, up), ex: t < 24.25 ? 'relief' : 'munch', croissant: t >= 24.25, look: [.3, 0], relief: true };
}
function scene5(t) {
  const sk = t > 20.0 && t < 20.35 ? shakeV(t, 14 * (1 - inv(20, 20.35, t))) : [0, 0];
  const cam = { x: 540 + sk[0], y: 1045 + sk[1], z: lerp(1.0, 1.06, inv(22, 25, t)) };
  ctx.save(); camApply(cam);
  const door = t < 20.0 ? 0 : t < 20.6 ? E.out(inv(20.0, 20.1, t)) : 1 - E.io(inv(20.6, 21.0, t)) * 1;
  const clockMin = t < 20.55 ? 59 - 60 : 0;
  bakeryBG(t, door, clockMin);
  rug();
  const p = rex5(t);
  if (p) rex(p.x, p.y, 1.6, { t, ...p, look: p.look || [.4, 0], croissant: p.croissant });
  table();
  if (p && p.q) { const k = (t - 22.2); if (k > 0) txt('?', 600 + Math.sin(t * 6) * 8, 1100 - Math.min(k, .3) * 100, 110, C.Y, { font: 'Bangers', lw: 16 }); if (k > .35) txt('?', 800, 1060 - Math.min(k - .35, .3) * 100, 80, C.P, { font: 'Bangers', lw: 14 }); }
  // dust from bursting in
  for (let k = 0; k < 6; k++) puff(120 + k * 60, FY - 20 - (k % 2) * 30, (t - 20.05 - k * .05) / .7, 1.1);
  if (t > 21.68) for (let k = 0; k < 4; k++) puff(560 + k * 90, 1180, (t - 21.68 - k * .03) / .6, .8);
  if (p && p.relief) {
    const k = inv(23.45, 24.3, t);
    if (k > 0 && k < 1) { puff(900, 1110, k, 1.2, '#ffffff'); ctx.save(); ctx.globalAlpha = 1 - k * k; txt('OUF...', 930 + k * 40, 1060 - k * 60, 90, '#fff', { font: 'Bangers', lw: 14 }); ctx.restore(); }
    for (let i = 0; i < 5; i++) { const s = Math.max(0, Math.sin((t - 23.4) * 5 + i * 1.3)); if (t > 23.4) sparkle(560 + R(i) * 360, 900 + R(i + 4) * 260, s * .9, i % 2 ? C.Y : '#fff'); }
  }
  if (p && p.croissant) for (let i = 0; i < 4; i++) { const k = ((t - 24.25) * 2 + i / 4) % 1; fillP('#f6b24e', el(870 + i * 10, 1090 + k * 200, 6, 5)); }
  ctx.restore();
  burst(260, 1000, 'BOOM !', t, 20.0, { d: .7, fs: 150, rad: 200, r: -.15 });
  if (t > 20.45 && t < 21.3) sweatBurst(520, 1060, t, 20.45, 5, 1.1);
  burst(860, 900, 'TIC !', t, 20.55, { d: .4, fs: 70, rad: 90, bg: '#fff', bg2: '#ffe14d', r: .2 });
}

/* ---------------- SCENE 6 : twist (25-30s) ---------------- */
function story6(t) { // time-warp for slow motion
  if (t < 25.28) return t;
  if (t < 27.35) return 25.28 + (t - 25.28) * .12;
  return 25.28 + 2.07 * .12 + (t - 27.35);
}
function scene6(t) {
  const ts = story6(t), slow = t > 25.28 && t < 27.35;
  const push = E.io(inv(27.4, 28.4, t));
  const sk = t < 25.25 ? shakeV(t, 16 * (1 - inv(25, 25.25, t))) : [0, 0];
  const cam = { x: lerp(540, 700, push) + sk[0], y: lerp(1045, 1250, push) + sk[1], z: lerp(1.06, 1.6, push) };
  ctx.save(); camApply(cam);
  bakeryBG(ts, t < 25.0 ? 0 : E.out(inv(25.0, 25.08, ts)), 1);
  // Rex
  const turn = E.io(inv(27.45, 27.9, t));
  const rexEx = t < 25.05 ? 'munch' : (t < 27.6 ? 'shock' : 'grin');
  rug();
  rex(690, FY, 1.6, { t: slow ? 25.28 : t, ex: rexEx, look: t < 25.05 ? [.3, 0] : t < 27.45 ? [-1, 0] : [lerp(-1, .05, turn), lerp(0, .25, turn)], croissant: t < 27.6, wink: t > 27.95 && t < 28.5, headRot: -.06 * turn, sy: t > 25.05 && t < 25.3 ? 1.08 : 1 });
  table();
  // Boss bursting in (slow motion)
  const bk = inv(25.0, 25.75, ts);
  const bx = lerp(-380, 170, E.out(bk));
  trike(bx, FY + 60, 1.25, { t: ts, run: ts * 18, rot: .08 * (1 - bk), headRot: Math.sin(ts * 20) * .05, px: .6, hatTilt: Math.sin(ts * 12) * .1 });
  // flour explosion
  for (let i = 0; i < 26; i++) {
    const k = (ts - 25.0) * (.8 + R(i) * .8); if (k < 0) continue;
    const a = -PI * .9 + R(i * 3) * PI * 1.1, d = 60 + k * 900 * (0.5 + R(i * 2));
    const x = 120 + Math.cos(a) * d, y = 1150 + Math.sin(a) * d * .6 + k * k * 200;
    ctx.save(); ctx.globalAlpha = clamp(1 - k * .55); sh('#ffffff', el(x, y, 18 + R(i) * 30 + k * 30, 14 + R(i) * 24 + k * 24), 0); ctx.restore();
  }
  for (let i = 0; i < 4; i++) puff(80 + i * 80, 1100 + (i % 2) * 120, (ts - 25.0) / 1.2, 1.6 + i * .2);
  // croissant crumbs floating in slow-mo
  if (t > 25.05) for (let i = 0; i < 6; i++) { const k = (ts - 25.05); fillP('#f6b24e', el(860 + i * 14 + k * 60 * (R(i) - .3), 1080 - k * 240 * R(i + 2) + k * k * 300, 7, 6)); }
  ctx.restore();
  // shout bubble
  const bp = popIn(t, 25.3, .45) * (1 - inv(27.45, 27.65, t));
  if (bp > 0) {
    ctx.save(); ctx.translate(430, 560); ctx.scale(bp, bp); ctx.rotate(-.06);
    const n = 16; sh('#fff', () => { for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU; const rd = i % 2 ? 1 : 1.16; ctx.lineTo(Math.cos(a) * 300 * rd, Math.sin(a) * 150 * rd); } ctx.closePath(); }, 9);
    sh('#fff', () => { ctx.moveTo(-60, 120); ctx.lineTo(-170, 330); ctx.lineTo(30, 140); }, 0);
    strokeP(() => { ctx.moveTo(-60, 136); ctx.lineTo(-170, 330); ctx.lineTo(30, 152); }, 9);
    txt('DÉSOLÉ !!!', 0, -20, 104, C.P, { font: 'Bangers', lw: 14, shadow: false });
    txt('le trafic...', 0, 70, 56, '#25183d', { font: 'Bangers', lw: 0, shadow: false });
    ctx.restore();
  }
  burst(250, 1050, 'BOOM !', t, 25.0, { d: .5, fs: 160, rad: 210, r: -.1 });
  flash(t, 25.0, .2);
  if (slow) {
    vignette(.45);
    // slow-mo tint + frozen focus lines on Rex
    ctx.save(); ctx.globalAlpha = .12; ctx.fillStyle = '#5a7bff'; ctx.fillRect(0, 0, W, H); ctx.restore();
    focusLines(25.3, 760, 880, 44, .35);
    const pulse = .7 + .3 * Math.sin(t * 6);
    ctx.save(); ctx.globalAlpha = pulse; txt('RALENTI', 880, 100, 46, '#fff', { font: 'Bangers', lw: 8 }); fillP('#ff3b52', el(760, 98, 14, 14)); ctx.restore();
  }
  if (t > 27.95) { const s = popIn(t, 27.95, .35) * (1 - inv(28.6, 28.8, t)); if (s > 0) sparkle(W / 2 + 60, 760, s * 1.6, C.Y); }
  burst(780, 650, 'TING !', t, 27.95, { d: .5, fs: 80, rad: 100, bg: '#fff', bg2: C.Y, r: .15 });
  // final CTA
  if (t > 28.15) {
    const p = popIn(t, 28.15, .5), pulse = 1 + Math.sin((t - 28.15) * 8) * .03;
    ctx.save(); ctx.globalAlpha = clamp((t - 28.15) * 4) * .45; ctx.fillStyle = '#25183d'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.translate(W / 2, 360); ctx.scale(p * pulse, p * pulse); ctx.rotate(-.04);
    txt('SUIS-MOI', 0, -70, 150, C.Y, { lw: 28 }); txt('pour la suite !', 0, 80, 108, '#fff', { lw: 24 });
    ctx.restore();
    const bp2 = popIn(t, 28.5, .45);
    ctx.save(); ctx.translate(W / 2, 1640); ctx.scale(bp2 * (1 + Math.sin(t * 10) * .04), bp2 * (1 + Math.sin(t * 10) * .04));
    sh(C.P, rr(-230, -70, 460, 140, 70), 10); txt('+ SUIVRE', 0, 4, 84, '#fff', { lw: 14, shadow: false });
    ctx.restore();
    const ak = (t * 2) % 1; ctx.save(); ctx.globalAlpha = bp2; txt('👆', W / 2 + 200, 1780 - ak * 20, 90, '#fff', { lw: 0, shadow: false }); ctx.restore();
  }
}

/* ---------------- subtitles ---------------- */
const SUBS = [
  [0.95, 2.95, 'Rex est *EN RETARD*|_ENCORE_ !'],
  [3.3, 5.5, 'Le bus est *PLEIN*|à craquer !', 1020],
  [5.75, 7.85, 'Oups...|_PARDON_ !', 1020],
  [8.25, 10.5, 'Un *BRACHIOSAURE*|fait la _SIESTE_ !', 1720],
  [10.75, 12.25, 'Il commence|à *9H00* !', 1720],
  [12.3, 13.95, '_NOOOOON_ !!!', 1720],
  [14.3, 16.6, 'Plan B :|*COURIR* !'],
  [16.75, 19.75, 'Vite, vite,|_VITE_ !'],
  [20.45, 21.95, 'Il est *9H PILE*...'],
  [22.15, 23.4, 'Il n\'y a _personne_ ?'],
  [23.55, 24.95, '_OUF_ ! *Sauvé* !'],
  [25.35, 28.0, '« Désolé, j\'étais *coincé*|dans le _TRAFIC_ ! »', 1500, 'LE PATRON']
];
function subtitles(t) {
  for (const [s, e, str, yy, who] of SUBS) {
    if (t < s || t > e) continue;
    const out = inv(e - .14, e, t);
    const lines = str.split('|').map(l => l.split(' '));
    const size = 86, lh = 104, y0 = (yy || 1470) - (lines.length - 1) * lh / 2;
    ctx.save(); ctx.font = `${size}px Lucky`;
    let wi = 0;
    if (who) { const p = popIn(t, s, .3); ctx.save(); ctx.translate(W / 2, y0 - 100); ctx.scale(p, p); sh(C.P, rr(-140, -34, 280, 64, 32), 7); txt(who, 0, 2, 44, '#fff', { lw: 0, shadow: false }); ctx.restore(); }
    lines.forEach((words, li) => {
      const parsed = words.map(w => { let col = '#fff', wd = w; if (/\*/.test(w)) { col = C.Y; wd = w.replace(/\*/g, ''); } if (/_/.test(w)) { col = C.P; wd = w.replace(/_/g, ''); } return [wd, col]; });
      // carry highlight across multi-word markup
      const widths = parsed.map(([w]) => ctx.measureText(w).width), sp = 24;
      const tot = widths.reduce((a, b) => a + b, 0) + sp * (parsed.length - 1);
      let x = W / 2 - tot / 2;
      parsed.forEach(([w, col], i) => {
        const p = popIn(t, s + wi * .06, .32) * (1 - E.in(out));
        wi++;
        if (p > 0) { ctx.save(); ctx.translate(x + widths[i] / 2, y0 + li * lh); ctx.scale(p, p); ctx.rotate(col !== '#fff' ? Math.sin(t * 8 + i) * .04 : 0); txt(w, 0, 0, size, col, { lw: 20 }); ctx.restore(); }
        x += widths[i] + sp;
      });
    });
    ctx.restore();
  }
}

/* ---------------- master ---------------- */
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  if (t < 3) scene1(t); else if (t < 8) scene2(t); else if (t < 14) scene3(t); else if (t < 20) scene4(t); else if (t < 25) scene5(t); else scene6(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  subtitles(t);
  for (const B of [3, 8, 14, 20]) wipe(t, B);
}
window.render = render;
