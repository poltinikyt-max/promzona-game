/* ПРОМЗОНА — часть игры. Порядок загрузки: world.js -> audio.js -> entities.js -> main.js (main последним: в нём старт). */

"use strict";
// ================= УТИЛИТЫ =================
const $ = id => document.getElementById(id);
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const canvas = $('game'), ctx = canvas.getContext('2d');
const MAP = 3840, GS = 40, GN = MAP / GS, TAU = Math.PI * 2;
const worldCanvas = mk(MAP, MAP), wctx = worldCanvas.getContext('2d');
const fogCanvas = mk(2, 2), fctx = fogCanvas.getContext('2d');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const fmt = v => Math.round(v).toLocaleString('ru-RU') + ' ₽';

// ================= ПРИМИТИВЫ И ТЕКСТУРЫ =================
function ellipse(g, x, y, rx, ry, color, rot) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fill(); }
function rr(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function rrect(g, x, y, w, h, r, fill, stroke, lw) { g.beginPath(); rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 0.8; g.stroke(); } }
function blotch(g, x, y, r, color) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function lin(g, x0, y0, x1, y1, ...s) { const gr = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => gr.addColorStop(i / (s.length - 1), c)); return gr; }
function line(g, x0, y0, x1, y1, color, w) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
function poly(g, pts, fill, stroke, lw) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 0.8; g.stroke(); } }

const grainTex = (() => {
  const c = mk(256, 256), g = c.getContext('2d'), img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() < 0.55 ? 0 : 220; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() * 38; }
  g.putImageData(img, 0, 0);
  return c;
})();
const grain = ctx.createPattern(grainTex, 'repeat');
const mistSprite = (() => {
  const c = mk(256, 256), g = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const a = rand(0, TAU), d = rand(0, 80); blotch(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.7, rand(20, 48), 'rgba(150,162,170,.14)'); }
  return c;
})();
const camoCache = {};
function camoPattern(colors, dots) {
  const key = colors.join() + !!dots;
  if (camoCache[key]) return camoCache[key];
  const c = mk(48, 48), g = c.getContext('2d');
  g.fillStyle = colors[0]; g.fillRect(0, 0, 48, 48);
  for (let i = 0; i < (dots ? 140 : 28); i++) {
    const x = rand(0, 48), y = rand(0, 48), rx = dots ? rand(0.7, 1.8) : rand(2, 7), ry = dots ? rx : rand(1.2, 3.5), a = rand(0, TAU);
    for (const ox of [-48, 0, 48]) for (const oy of [-48, 0, 48]) ellipse(g, x + ox, y + oy, rx, ry, colors[1 + i % 2], a);
  }
  g.drawImage(grainTex, 0, 0);
  return camoCache[key] = ctx.createPattern(c, 'repeat');
}

// ================= КАРТА =================
let solids = [], crates = [], lamps = [], puddles = [], trees = [], mists = [], coverPoints = [], grid = null;
const BK = 240, BN = Math.ceil(MAP / BK);
let buckets = [], stamp = 0;
const EXITS = [{ x: 1960, y: 3700, n: 'Южный КПП' }, { x: 160, y: 170, n: 'Лесная тропа' }, { x: 3680, y: 1780, n: 'Ж/д тупик' }];
const SPAWNS = [[160, 3660], [3680, 3660], [160, 1700], [3680, 130], [1150, 160]];
const ZONES = [
  { n: 'ЛЕСОПОЛОСА', x: 40, y: 40, w: 1150, h: 1650 }, { n: 'ЗАВОД', x: 1300, y: 350, w: 1200, h: 1350 },
  { n: 'СКЛАДЫ', x: 2620, y: 80, w: 1180, h: 1450 }, { n: 'БАРАКИ', x: 2620, y: 1850, w: 1180, h: 1650 },
  { n: 'КПП', x: 1350, y: 2900, w: 1200, h: 900 }, { n: 'АВТОБАЗА', x: 150, y: 2050, w: 1150, h: 1350 },
  { n: 'ЖЕЛЕЗНАЯ ДОРОГА', x: 1350, y: 1850, w: 1150, h: 950 }
];
const BUILDINGS = [
  { x: 1500, y: 500, w: 800, h: 600, name: 'ЦЕХ №1', doors: [['b',150],['b',550],['l',240],['r',120],['t',150]], inner: [[390,24,20,200],[390,340,20,236],[24,300,200,20],[560,300,216,20]] },
  { x: 1400, y: 1250, w: 460, h: 320, name: 'МАСТЕРСКАЯ', doors: [['t',180],['r',110]] },
  { x: 2080, y: 1280, w: 340, h: 300, name: 'КОТЕЛЬНАЯ', doors: [['l',90],['b',110]] },
  { x: 2800, y: 260, w: 620, h: 380, name: 'СКЛАД №1', doors: [['b',100],['b',420],['l',140]], inner: [[300,130,20,130]] },
  { x: 2900, y: 880, w: 520, h: 360, name: 'СКЛАД №2', doors: [['t',200],['l',120],['r',120]] },
  { x: 2750, y: 1950, w: 660, h: 230, name: 'БАРАК А', doors: [['b',120],['b',500]], inner: [[220,24,20,86],[440,120,20,86]] },
  { x: 2750, y: 2330, w: 660, h: 230, name: 'БАРАК Б', doors: [['t',120],['b',500]], inner: [[260,120,20,86],[440,24,20,86]] },
  { x: 2750, y: 2710, w: 660, h: 230, name: 'БАРАК В', doors: [['t',500],['b',120]], inner: [[240,24,20,86],[420,120,20,86]] },
  { x: 2850, y: 3120, w: 420, h: 300, name: 'СТОЛОВАЯ', doors: [['t',150],['l',90]] },
  { x: 1580, y: 3300, w: 260, h: 220, name: 'КАРАУЛКА', doors: [['r',60],['t',70]] },
  { x: 2100, y: 3350, w: 300, h: 220, name: 'ДОСМОТР', doors: [['l',60],['t',120]] },
  { x: 300, y: 2250, w: 520, h: 300, name: 'БОКСЫ', doors: [['b',60],['b',220],['b',380]], inner: [[170,24,20,150],[340,24,20,150]] },
  { x: 300, y: 2900, w: 520, h: 280, name: 'АВТОМАСТЕРСКАЯ', doors: [['t',60],['t',350],['r',90]] },
  { x: 420, y: 620, w: 250, h: 200, name: 'СТОРОЖКА', doors: [['b',70],['r',50]] }
];
const LOW = { box: 1, barrel: 1, sandbag: 1, pallet: 1, car: 1 };
const METAL = { container: 1, barrel: 1, car: 1 };
function addSolid(x, y, w, h, type, extra) {
  const r = Object.assign({ x, y, w, h, type, low: !!LOW[type], s: 0 }, extra);
  solids.push(r);
  for (let i = Math.max(0, Math.floor(x / BK)); i <= Math.min(BN - 1, Math.floor((x + w) / BK)); i++)
    for (let j = Math.max(0, Math.floor(y / BK)); j <= Math.min(BN - 1, Math.floor((y + h) / BK)); j++) buckets[j * BN + i].push(r);
  return r;
}
function query(x0, y0, x1, y1) {
  const out = []; stamp++;
  for (let i = Math.max(0, Math.floor(x0 / BK)); i <= Math.min(BN - 1, Math.floor(x1 / BK)); i++)
    for (let j = Math.max(0, Math.floor(y0 / BK)); j <= Math.min(BN - 1, Math.floor(y1 / BK)); j++)
      for (const r of buckets[j * BN + i]) if (r.s !== stamp) { r.s = stamp; out.push(r); }
  return out;
}
function areaFree(x, y, w, h, pad) {
  return x > 40 && y > 40 && x + w < MAP - 40 && y + h < MAP - 40 && !query(x - pad, y - pad, x + w + pad, y + h + pad).some(r => x - pad < r.x + r.w && x + w + pad > r.x && y - pad < r.y + r.h && y + h + pad > r.y);
}
function addBuilding(b) {
  const T = 24, DW = 110;
  const side = (s, len, make) => {
    let start = 0;
    for (const g of b.doors.filter(d => d[0] === s).map(d => d[1]).sort((a, c) => a - c)) { if (g > start) make(start, g - start); start = g + DW; }
    if (len > start) make(start, len - start);
  };
  side('t', b.w, (s, l) => addSolid(b.x + s, b.y, l, T, 'wall'));
  side('b', b.w, (s, l) => addSolid(b.x + s, b.y + b.h - T, l, T, 'wall'));
  side('l', b.h, (s, l) => addSolid(b.x, b.y + s, T, l, 'wall'));
  side('r', b.h, (s, l) => addSolid(b.x + b.w - T, b.y + s, T, l, 'wall'));
  for (const [x, y, w, h] of b.inner || []) addSolid(b.x + x, b.y + y, w, h, 'wall');
}

// ================= ОТРИСОВКА МИРА =================
function crack(g, x, y, len, w) {
  let a = rand(0, TAU); const pts = [[x, y]];
  for (let i = 0; i < len; i++) { a += rand(-0.7, 0.7); x += Math.cos(a) * 8; y += Math.sin(a) * 8; pts.push([x, y]); }
  for (const [o, c] of [[1.1, 'rgba(140,140,130,.12)'], [0, 'rgba(3,3,4,.7)']]) { g.strokeStyle = c; g.lineWidth = w || 1; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + o, p[1] + o) : g.moveTo(p[0] + o, p[1] + o)); g.stroke(); }
}
function pebbles(g, x, y, w, h, n) {
  for (let i = 0; i < n; i++) {
    const px = x + rand(0, w), py = y + rand(0, h), r = rand(0.7, 3), a = rand(0, 3);
    ellipse(g, px + 1.1, py + 1.1, r, r * 0.75, 'rgba(0,0,0,.45)', a); ellipse(g, px, py, r, r * 0.75, pick(['#58544b', '#45423c', '#645f55', '#373229', '#4d4135']), a);
  }
}
function tuft(g, x, y, s) {
  blotch(g, x, y, 15 * s, 'rgba(30,30,12,.55)');
  for (let j = 0; j < 16 * s; j++) {
    const a = rand(0, TAU), l = rand(6, 16) * s;
    g.strokeStyle = pick(['#5d5830', '#6a5f37', '#3c4322', '#4f4a28', '#2d351c']); g.lineWidth = rand(0.6, 1.4);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6 - 3, x + Math.cos(a + 0.3) * l, y + Math.sin(a + 0.3) * l); g.stroke();
  }
}
function slabs(g, x, y, w, h, s, base) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = x; i < x + w; i += s) for (let j = y; j < y + h; j += s) {
    const l = base + rand(-3, 3);
    g.fillStyle = `hsl(40,5%,${l}%)`; g.fillRect(i, j, s, s);
    line(g, i + 1, j, i + 1, j + s, '#0f0e0b', 2.4); line(g, i, j + 1, i + s, j + 1, '#0f0e0b', 2.4);
    line(g, i + 3.5, j + 3, i + 3.5, j + s, 'rgba(255,250,230,.06)', 1);
    if (Math.random() < 0.35) crack(g, i + rand(0, s), j + rand(0, s), irand(4, 13));
    if (Math.random() < 0.45) blotch(g, i + rand(0, s), j + rand(0, s), rand(15, 46), pick(['rgba(12,9,5,.4)', 'rgba(90,45,15,.3)']));
    if (Math.random() < 0.1) {
      const cx = i + rand(14, s - 14), cy = j + rand(14, s - 14);
      blotch(g, cx, cy, 16, 'rgba(5,4,3,.8)'); pebbles(g, cx - 10, cy - 8, 20, 16, 12);
      for (let k = 0; k < 2; k++) line(g, cx - 12, cy - 4 + k * 8, cx + 12, cy - 2 + k * 8, '#62361d', 1.6);
    }
  }
  g.restore();
}
function blobPath(g, x, y, r, sq) {
  const pts = [];
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, k = r * rand(0.65, 1.25); pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k * sq]); }
  g.beginPath();
  for (let i = 0; i <= 11; i++) { const p = pts[i % 11], n = pts[(i + 1) % 11], mx = (p[0] + n[0]) / 2, my = (p[1] + n[1]) / 2; if (!i) g.moveTo(mx, my); else g.quadraticCurveTo(p[0], p[1], mx, my); }
}
function puddle(g, x, y, r) {
  puddles.push({ x, y, r: r * 0.85 });
  g.save(); blotch(g, x, y, r * 1.5, 'rgba(4,6,8,.6)'); blobPath(g, x, y, r, 0.65);
  g.fillStyle = lin(g, x - r, y - r, x + r, y + r, '#0d131a', '#243240', '#465766', '#1a242e', '#090d12');
  g.shadowColor = '#06080a'; g.shadowBlur = 9; g.fill(); g.shadowBlur = 0; g.clip();
  for (let i = 0; i < 4; i++) blotch(g, x + rand(-r, r), y + rand(-r, r) * 0.4, rand(r * 0.2, r * 0.6), 'rgba(150,170,190,.14)');
  g.restore();
}
function wear(g, x, y, w, h, n, color) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < n; i++) blotch(g, x + rand(0, w), y + rand(0, h), rand(3, 16), color);
  for (let i = 0; i < n; i++) { const px = x + rand(0, w), py = y + rand(0, h); line(g, px, py, px + rand(-12, 12), py + rand(-5, 5), 'rgba(200,190,175,.13)', 0.8); }
  g.restore();
}
function paintSolid(g, r) {
  const { x, y, w, h } = r, hz = w >= h, L = hz ? w : h, T = hz ? h : w;
  g.save();
  if (r.type === 'wall' || r.type === 'fence') {
    const wall = r.type === 'wall', c0 = wall ? '#706a5f' : '#77766d', c1 = wall ? '#534d45' : '#5a5b53';
    g.fillStyle = hz ? lin(g, 0, y, 0, y + h, c0, c1, '#2b2925') : lin(g, x, 0, x + w, 0, c0, c1, '#2b2925'); g.fillRect(x, y, w, h);
    g.fillStyle = grain; g.fillRect(x, y, w, h);
    wear(g, x, y, w, h, L / 26, 'rgba(98,48,18,.5)');
    for (let i = 80; i < L; i += 80) if (hz) line(g, x + i, y, x + i, y + h, '#141310', 2.4); else line(g, x, y + i, x + w, y + i, '#141310', 2.4);
    for (let i = 0; i < L / 120; i++) crack(g, x + rand(0, w), y + rand(0, h), 3, 0.8);
    g.strokeStyle = '#100f0c'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h);
    if (hz) line(g, x, y + 2, x + w, y + 2, 'rgba(255,250,230,.18)', 1); else line(g, x + 2, y, x + 2, y + h, 'rgba(255,250,230,.18)', 1);
    g.restore(); return;
  }
  g.translate(x + w / 2, y + h / 2); if (!hz) g.rotate(Math.PI / 2);
  const l = -L / 2, t = -T / 2;
  if (r.type === 'container') {
    g.fillStyle = r.color; g.fillRect(l, t, L, T);
    for (let i = l + 10; i < -l - 18; i += 13) { g.fillStyle = lin(g, i, 0, i + 13, 0, 'rgba(0,0,0,.45)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.02)', 'rgba(0,0,0,.45)'); g.fillRect(i, t + 6, 13, T - 12); }
    g.fillStyle = lin(g, 0, t, 0, -t, 'rgba(255,255,255,.1)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.5)'); g.fillRect(l, t, L, T);
    wear(g, l, t, L, T, 30, 'rgba(120,55,14,.65)'); wear(g, l, t, L, 12, 14, 'rgba(80,32,8,.9)'); wear(g, l, -t - 12, L, 12, 14, 'rgba(80,32,8,.9)');
    g.fillStyle = 'rgba(200,195,175,.38)'; g.textAlign = 'center'; g.font = 'bold 18px Arial'; g.fillText(pick(['СОВТРАНСАВТО', 'МЖД КОНТЕЙНЕР', 'УРАЛМАШ', 'МОРФЛОТ СССР']), 0, 3);
    g.font = '10px monospace'; g.fillText(`SZLU ${irand(100000, 999999)}  БРУТТО 24000`, 0, 18);
    for (const o of [-18, -6, 8, 20]) line(g, -l - 16, o, -l - 4, o, '#161614', 2.4);
    for (const yy of [t, -t - 5]) { g.fillStyle = lin(g, 0, yy, 0, yy + 5, '#645848', '#1e1914'); g.fillRect(l, yy, L, 5); }
    for (const cx of [l, -l - 11]) for (const cy of [t, -t - 11]) { rrect(g, cx, cy, 11, 11, 1.5, '#453f36', '#0c0a08'); ellipse(g, cx + 5.5, cy + 5.5, 2.4, 1.8, '#080605'); }
  } else if (r.type === 'fbs') {
    for (let i = 0; i < 2; i++) {
      const bx = l + i * L / 2;
      rrect(g, bx + 1, t, L / 2 - 2, T, 3, lin(g, bx, t, bx + 20, -t, '#7d7b70', '#5a5851', '#373631'), '#171611');
      for (const o of [0.3, 0.7]) { g.strokeStyle = '#5c2f18'; g.lineWidth = 2.4; g.beginPath(); g.arc(bx + L / 2 * o, 0, 4.5, 0, Math.PI); g.stroke(); }
    }
    g.fillStyle = grain; g.fillRect(l, t, L, T); wear(g, l, t, L, T, 8, 'rgba(50,38,20,.5)');
  } else if (r.type === 'sandbag') {
    for (let row = 0; row < 2; row++) for (let i = l + row * 11; i < -l - 12; i += 25) {
      const bw = Math.min(27, -l - i), by = row ? -T * 0.32 : t;
      g.shadowColor = '#000c'; g.shadowBlur = 5; g.shadowOffsetY = 2;
      rrect(g, i, by, bw, T * (row ? 0.64 : 1), 9, lin(g, i, by, i, by + T * 0.8, '#776b4c', '#554b34', '#2b2618'));
      g.shadowBlur = 0; g.shadowOffsetY = 0; line(g, i + 5, by + 6, i + bw - 6, by + 8, 'rgba(25,20,8,.65)', 0.8);
    }
  } else if (r.type === 'pallet') {
    for (const yy of [t, -4, -t - 8]) { g.fillStyle = '#2c2012'; g.fillRect(l, yy, L, 8); }
    for (let i = l; i < -l - 6; i += 12.3) {
      g.fillStyle = lin(g, i, 0, i + 9, 0, '#5f4b30', '#72603f', '#40321f'); g.fillRect(i, t + rand(0, 2), 9, T - rand(0, 4));
      for (const yy of [t + 5, 0, -t - 5]) ellipse(g, i + 4.5, yy, 1.1, 1.1, '#17120c');
    }
  } else if (r.type === 'barrel') {
    const gr = g.createRadialGradient(-5, -5, 1, 0, 0, 15);
    gr.addColorStop(0, '#857b6d'); gr.addColorStop(0.35, r.color); gr.addColorStop(1, '#120b07');
    ellipse(g, 0, 0, 15, 15, gr);
    for (const [rad, c] of [[13.5, 'rgba(0,0,0,.6)'], [10, 'rgba(255,240,220,.12)'], [9, 'rgba(0,0,0,.45)']]) { g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.stroke(); }
    for (let i = 0; i < 6; i++) blotch(g, rand(-9, 9), rand(-9, 9), rand(2, 7), 'rgba(135,62,16,.8)');
    ellipse(g, 6, -3, 2.6, 2.6, '#1b1b1b');
  } else if (r.type === 'car') {
    for (const cx of [-L * 0.32, L * 0.3]) for (const s of [-1, 1]) if (Math.random() > 0.2) rrect(g, cx - 14, s * (T / 2 - 5) - 6, 28, 12, 4, '#0a0a09', '#000');
    g.beginPath(); rr(g, l + 2, t + 5, L - 4, T - 10, 18); g.fillStyle = r.color; g.fill();
    g.fillStyle = lin(g, 0, t, 0, -t, 'rgba(0,0,0,.5)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,.02)', 'rgba(0,0,0,.6)'); g.fill(); g.strokeStyle = '#100d0b'; g.lineWidth = 1.4; g.stroke();
    const glass = lin(g, -30, t, 30, -t, '#0a1015', '#2b3940', '#090d10');
    poly(g, [[14, t + 13], [23, -10], [23, 10], [14, -t - 13], [3, -t - 17], [3, t + 17]], glass);
    poly(g, [[-35, t + 16], [-24, t + 17], [-24, -t - 17], [-35, -t - 16]], glass);
    rrect(g, -24, t + 13, 27, T - 26, 5, r.color, '#100d0b');
    for (const s of [-1, 1]) { rrect(g, 12, s * (T / 2 - 4) - 3, 7, 6, 2, '#171513'); ellipse(g, -l - 6, s * (T / 2 - 15), 3, 6, '#666a69'); }
    wear(g, l + 4, t + 7, L - 8, T - 14, 28, 'rgba(110,48,14,.75)');
    for (let i = 0; i < 6; i++) crack(g, rand(5, 20), rand(-14, 14), 2, 0.5);
  }
  g.restore();
}
function paintWorld() {
  const g = wctx;
  g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = 'round';
  g.fillStyle = '#2b2c2c'; g.fillRect(0, 0, MAP, MAP);
  for (let i = 0; i < 1100; i++) blotch(g, rand(0, MAP), rand(0, MAP), rand(30, 170), pick(['rgba(6,7,9,.5)', 'rgba(80,76,66,.2)', 'rgba(72,48,24,.3)', 'rgba(36,46,22,.25)']));
  for (let i = 0; i < 50000; i++) { g.fillStyle = pick(['rgba(130,126,115,.3)', 'rgba(4,4,6,.45)', 'rgba(100,82,60,.3)']); g.fillRect(rand(0, MAP), rand(0, MAP), rand(1, 2.4), rand(1, 2.4)); }
  // лесная почва
  g.save(); g.shadowColor = '#24241a'; g.shadowBlur = 90; g.fillStyle = '#26261b'; g.fillRect(30, 30, 1130, 1630); g.restore();
  for (let i = 0; i < 600; i++) blotch(g, rand(30, 1180), rand(30, 1680), rand(20, 90), pick(['rgba(52,56,26,.35)', 'rgba(10,8,4,.45)', 'rgba(82,60,28,.25)']));
  for (let i = 0; i < 1100; i++) tuft(g, rand(40, 1170), rand(40, 1670), rand(0.45, 1.1));
  for (let i = 0; i < 4000; i++) ellipse(g, rand(30, 1180), rand(30, 1680), rand(1.5, 4), rand(1, 2), pick(['#4a3a1c', '#5a4720', '#3b2a14', '#47451f']), rand(0, 3));
  // тропа
  g.strokeStyle = 'rgba(72,60,40,.45)'; g.lineWidth = 56; g.beginPath(); g.moveTo(160, 170); g.bezierCurveTo(300, 500, 850, 500, 760, 900); g.bezierCurveTo(680, 1350, 1150, 1400, 1300, 1780); g.stroke();
  slabs(g, 1350, 380, 1150, 1330, 120, 19); slabs(g, 2620, 140, 1150, 1380, 120, 18); slabs(g, 260, 2150, 700, 1100, 110, 18);
  // бараки и КПП: грунт с гравием
  for (const [x, y, w, h] of [[2650, 1860, 900, 1650], [1400, 2950, 1100, 800]]) { g.fillStyle = 'rgba(62,50,32,.45)'; g.fillRect(x, y, w, h); pebbles(g, x, y, w, h, 2600); }
  // дороги
  for (const [x, y, w, h] of [[1180, 1720, 2630, 140], [2500, 30, 120, 3780], [1890, 1850, 140, 1960]]) {
    g.fillStyle = 'rgba(8,9,11,.55)'; g.fillRect(x, y, w, h); const hz = w > h;
    for (let i = 40; i < (hz ? w : h); i += 110) if (Math.random() < 0.8) { g.fillStyle = 'rgba(170,160,125,.2)'; if (hz) g.fillRect(x + i, y + h / 2, 55, 5); else g.fillRect(x + w / 2, y + i, 5, 55); }
    if (hz) { pebbles(g, x, y - 14, w, 22, w / 2); pebbles(g, x, y + h - 8, w, 22, w / 2); } else { pebbles(g, x - 14, y, 22, h, h / 2); pebbles(g, x + w - 8, y, 22, h, h / 2); }
  }
  // железная дорога
  g.fillStyle = 'rgba(52,44,34,.6)'; g.fillRect(1180, 2010, 1300, 60); pebbles(g, 1180, 2008, 1300, 64, 1400);
  for (let x = 1190; x < 2470; x += 24) { g.fillStyle = lin(g, x, 0, x + 11, 0, '#34261a', '#1d150e'); g.fillRect(x, 2012, 11, 56); }
  for (const y of [2023, 2055]) { line(g, 1180, y, 2480, y, '#20120b', 6); line(g, 1180, y - 1.5, 2480, y - 1.5, '#77675a', 1.5); }
  for (let i = 0; i < 520; i++) crack(g, rand(1180, 3800), rand(40, 3800), irand(4, 24), rand(0.7, 1.7));
  for (const [x, y, w, h] of [[30,30,MAP-60,46],[30,MAP-76,MAP-60,46],[30,30,46,MAP-60],[MAP-76,30,46,MAP-60]]) { pebbles(g, x, y, w, h, 800); for (let i = 0; i < 70; i++) tuft(g, x + rand(0, w), y + rand(0, h), rand(0.5, 1.2)); }
  for (let i = 0; i < 190; i++) { const x = rand(1200, 3750), y = rand(80, 3750); for (let k = irand(2, 6); k > 0; k--) tuft(g, x + rand(-35, 35), y + rand(-25, 25), rand(0.4, 1.1)); pebbles(g, x - 30, y - 20, 60, 40, 24); }
  for (let i = 0; i < 80; i++) puddle(g, rand(90, MAP - 90), rand(90, MAP - 90), rand(18, 58));
  for (let i = 0; i < 90; i++) {
    const x = rand(1250, 3750), y = rand(60, 3750), r = rand(10, 40);
    g.save(); blobPath(g, x, y, r, 0.7); g.fillStyle = 'rgba(4,3,2,.6)'; g.shadowColor = '#040302'; g.shadowBlur = 14; g.fill(); g.clip(); blotch(g, x - r * 0.3, y, r * 0.6, pick(['rgba(80,60,130,.14)', 'rgba(45,105,95,.13)'])); g.restore();
  }
  for (const b of BUILDINGS) {
    slabs(g, b.x, b.y, b.w, b.h, 80, 14);
    for (let i = 0; i < b.w * b.h / 9000; i++) blotch(g, b.x + rand(0, b.w), b.y + rand(0, b.h), rand(15, 60), pick(['rgba(8,6,3,.45)', 'rgba(95,46,14,.28)']));
    pebbles(g, b.x + 26, b.y + 26, b.w - 52, b.h - 52, b.w * b.h / 1200);
    g.fillStyle = 'rgba(180,165,115,.14)'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText(b.name, b.x + b.w / 2, b.y + b.h / 2);
  }
  // мусор, бумага, стекло, старые гильзы
  for (let i = 0; i < 3500; i++) {
    g.save(); g.translate(rand(1200, 3800), rand(40, 3800)); g.rotate(rand(0, TAU)); const r = Math.random();
    if (r < 0.04) { g.fillStyle = '#77736388'; g.fillRect(0, 0, rand(10, 18), rand(8, 13)); line(g, 2, 3, 10, 3, '#33333366', 1); }
    else if (r < 0.07) rrect(g, 0, 0, 14, 5, 2, '#24382a', '#4f7058');
    else if (r < 0.1) rrect(g, 0, 0, 14, 7, 1, '#53281b', '#1c0c07');
    else { g.fillStyle = pick(['#101112', '#4a453b', '#553a26', '#5f5c54', '#2c1f13']); g.fillRect(0, 0, rand(2, 10), rand(1, 3)); }
    g.restore();
  }
  for (let i = 0; i < 90; i++) { const x = rand(1300, 3700), y = rand(200, 3700); for (let k = irand(3, 12); k > 0; k--) drawCasing(g, { x: x + rand(-25, 25), y: y + rand(-25, 25), a: rand(0, TAU), z: 0, shell: i % 4 === 0 }); }
  for (const e of EXITS) {
    g.save(); g.strokeStyle = 'rgba(95,140,80,.5)'; g.lineWidth = 6; g.setLineDash([22, 18]); g.beginPath(); g.arc(e.x, e.y, 100, 0, TAU); g.stroke(); g.restore();
    g.fillStyle = 'rgba(140,175,115,.5)'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.fillText('ВЫХОД', e.x, e.y + 58);
  }
  g.fillStyle = g.createPattern(grainTex, 'repeat'); g.fillRect(0, 0, MAP, MAP);
  const vis = solids.filter(r => !r.hidden);
  for (const r of vis) {
    const off = r.low ? 7 : 16;
    g.save(); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = r.low ? 12 : 28; g.shadowOffsetX = off; g.shadowOffsetY = off; g.fillStyle = '#141412';
    if (r.type === 'barrel') { g.beginPath(); g.arc(r.x + 15, r.y + 15, 14, 0, TAU); g.fill(); } else { g.beginPath(); rr(g, r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.type === 'car' ? 20 : 2); g.fill(); }
    g.restore();
  }
  for (const r of vis) paintSolid(g, r);
  for (const l of lamps) if (!l.indoor) { line(g, l.x, l.y, l.x + 40, l.y + 40, 'rgba(0,0,0,.35)', 5); rrect(g, l.x - 9, l.y - 9, 18, 18, 3, '#4c4b43', '#111'); }
  mists = [];
  for (let i = 0; i < 34; i++) mists.push(i < 16 ? { x: rand(100, 1150), y: rand(100, 1600), r: rand(140, 280), p: rand(0, TAU) } : { x: rand(200, 3600), y: rand(200, 3600), r: rand(110, 240), p: rand(0, TAU) });
}
const treeSprites = [0, 1, 2].map(v => {
  const c = mk(160, 160), g = c.getContext('2d'), cols = [['#18230f', '#27351a', '#38461f'], ['#1f250f', '#343a18', '#4a4a20'], ['#13201a', '#1f3025', '#2d4032']][v];
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 260 - layer * 70; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * (68 - layer * 16);
    ellipse(g, 80 + Math.cos(a) * d - layer * 4, 80 + Math.sin(a) * d - layer * 4, rand(3, 9), rand(2, 4), cols[layer], rand(0, TAU));
  }
  return c;
});
function bakeLamp(l) {
  const c = mk(l.r, l.r), g = c.getContext('2d');
  g.scale(0.5, 0.5); g.translate(l.r - l.x, l.r - l.y); g.globalCompositeOperation = 'lighter';
  for (const [ox, oy] of [[0, 0], [9, 4], [-9, -4], [-4, 9], [4, -9]]) {
    g.save(); polyPath(g, visibility(l.x + ox, l.y + oy, l.r)); g.clip();
    const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    gr.addColorStop(0, `rgba(${l.col},.2)`); gr.addColorStop(0.45, `rgba(${l.col},.11)`); gr.addColorStop(1, `rgba(${l.col},0)`);
    g.fillStyle = gr; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); g.restore();
  }
  l.sprite = c;
}

// ================= ГЕОМЕТРИЯ И ПУТЬ =================
function circleHits(x, y, rad) {
  return query(x - rad, y - rad, x + rad, y + rad).some(r => { const dx = x - clamp(x, r.x, r.x + r.w), dy = y - clamp(y, r.y, r.y + r.h); return dx * dx + dy * dy < rad * rad; });
}
function rayRect(ox, oy, dx, dy, r) {
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9);
  const ax = (r.x - ox) * ix, bx = (r.x + r.w - ox) * ix, ay = (r.y - oy) * iy, by = (r.y + r.h - oy) * iy;
  const tmin = Math.max(Math.min(ax, bx), Math.min(ay, by)), tmax = Math.min(Math.max(ax, bx), Math.max(ay, by));
  return (tmax >= tmin && tmin >= 0) ? tmin : Infinity;
}
function los(x0, y0, x1, y1, all) {
  const d = dist(x0, y0, x1, y1);
  if (d < 1) return true;
  const dx = (x1 - x0) / d, dy = (y1 - y0) / d;
  for (const r of query(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1))) if ((all || !r.low) && rayRect(x0, y0, dx, dy, r) < d) return false;
  return true;
}
function rayLength(x, y, dx, dy, max) {
  let t = max;
  for (const r of query(Math.min(x, x + dx * max), Math.min(y, y + dy * max), Math.max(x, x + dx * max), Math.max(y, y + dy * max))) if (!r.low) t = Math.min(t, rayRect(x, y, dx, dy, r));
  return t;
}
function visibility(ox, oy, range) {
  const near = query(ox - range, oy - range, ox + range, oy + range).filter(r => !r.low);
  const angles = [];
  for (let i = 0; i < 90; i++) angles.push(-Math.PI + i / 90 * TAU);
  for (const r of near) for (let k = 0; k < 4; k++) {
    const cx = k & 1 ? r.x + r.w : r.x, cy = k & 2 ? r.y + r.h : r.y;
    if (Math.abs(cx - ox) > range || Math.abs(cy - oy) > range) continue;
    const a = Math.atan2(cy - oy, cx - ox); angles.push(a - 0.0004, a + 0.0004);
  }
  angles.sort((a, b) => a - b);
  return angles.map(a => {
    const dx = Math.cos(a), dy = Math.sin(a); let t = range;
    for (const r of near) { const h = rayRect(ox, oy, dx, dy, r); if (h < t) t = h; }
    if (t < range) t += 13;
    return [ox + dx * t, oy + dy * t];
  });
}
function polyPath(g, p) { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); }
function buildGrid() { grid = new Uint8Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[j * GN + i] = circleHits(i * GS + 20, j * GS + 20, 16) ? 1 : 0; }
const freeCell = (i, j) => i >= 0 && j >= 0 && i < GN && j < GN && !grid[j * GN + i];
function nearestFree(x, y) {
  const ci = clamp(Math.floor(x / GS), 0, GN - 1), cj = clamp(Math.floor(y / GS), 0, GN - 1);
  for (let r = 0; r < 10; r++) {
    let best = null, bd = 1e9;
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) if (freeCell(i, j)) { const d = dist(x, y, i * GS + 20, j * GS + 20); if (d < bd) { bd = d; best = [i, j]; } }
    if (best) return best;
  }
  return [ci, cj];
}
const cellPoint = (x, y) => { const c = nearestFree(x, y); return { x: c[0] * GS + 20, y: c[1] * GS + 20 }; };
function heapPush(h, n) { h.push(n); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p].f <= n.f) break; h[i] = h[p]; i = p; } h[i] = n; }
function heapPop(h) {
  const top = h[0], last = h.pop();
  if (h.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1].f < h[c].f) c++; if (h[c].f >= last.f) break; h[i] = h[c]; i = c; } h[i] = last; }
  return top;
}
function findPath(x0, y0, x1, y1) {
  const s = nearestFree(x0, y0), t = nearestFree(x1, y1), start = s[1] * GN + s[0], goal = t[1] * GN + t[0];
  const cost = new Float32Array(GN * GN).fill(1e9), from = new Int32Array(GN * GN).fill(-1), closed = new Uint8Array(GN * GN), heap = [];
  cost[start] = 0; heapPush(heap, { c: start, f: 0 });
  while (heap.length) {
    const c = heapPop(heap).c;
    if (c === goal) break;
    if (closed[c]) continue;
    closed[c] = 1;
    const ci = c % GN, cj = (c / GN) | 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const i = ci + di, j = cj + dj;
      if ((!di && !dj) || !freeCell(i, j) || (di && dj && (!freeCell(ci + di, cj) || !freeCell(ci, cj + dj)))) continue;
      const n = j * GN + i, nc = cost[c] + (di && dj ? 1.414 : 1);
      if (nc < cost[n]) { cost[n] = nc; from[n] = c; heapPush(heap, { c: n, f: nc + Math.hypot(i - t[0], j - t[1]) * 1.05 }); }
    }
  }
  if (from[goal] < 0) return [];
  const path = [];
  for (let c = goal; c !== start && c >= 0; c = from[c]) path.push({ x: (c % GN) * GS + 20, y: ((c / GN) | 0) * GS + 20 });
  return path.reverse();
}
function buildCover() {
  coverPoints = [];
  const add = (x, y) => { if (x > 40 && y > 40 && x < MAP - 40 && y < MAP - 40 && !circleHits(x, y, 16)) coverPoints.push({ x, y }); };
  for (const r of solids) {
    if (r.w >= MAP - 60 || r.h >= MAP - 60 || r.low) continue;
    if (r.type === 'tree') { for (const [ox, oy] of [[-22, 11], [44, 11], [11, -22], [11, 44]]) add(r.x + ox, r.y + oy); continue; }
    for (let x = r.x + 18; x <= r.x + r.w - 10; x += 60) { add(x, r.y - 21); add(x, r.y + r.h + 21); }
    for (let y = r.y + 18; y <= r.y + r.h - 10; y += 60) { add(r.x - 21, y); add(r.x + r.w + 21, y); }
  }
}
const lampLit = (x, y) => lamps.some(l => l.f > 0.5 && dist(x, y, l.x, l.y) < l.r * 0.7 && los(l.x, l.y, x, y));

// ================= ОСВЕЩЕНИЕ И ТУМАН =================

function sector(g, x, y, a, half, r, rgb, alpha) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${alpha})`); gr.addColorStop(0.65, `rgba(${rgb},${alpha * 0.8})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - half, a + half); g.closePath(); g.fill();
}
const onScreen = (x, y, r, v) => x + r > v.x && y + r > v.y && x - r < v.x + W / SCALE && y - r < v.y + H / SCALE;
function drawLighting(view) {
  const g = fctx, k = SCALE * FK, p = state === 'menu' ? null : player, q = profile.settings.quality, density = profile.settings.fog;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
  g.fillStyle = `rgba(2,4,7,${p ? 0.92 : 0.66})`; g.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
  g.setTransform(k, 0, 0, k, (24 / SCALE - view.x) * k, (24 / SCALE - view.y) * k);
  g.setTransform(k, 0, 0, k, -view.x * k + 24 * FK, -view.y * k + 24 * FK);
  g.globalCompositeOperation = 'destination-out';
  const seenLamps = lamps.filter(l => onScreen(l.x, l.y, l.r, view));
  for (const l of seenLamps) {
    g.globalAlpha = l.f * (p ? 0.9 : 1);
    g.drawImage(l.sprite, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); g.drawImage(l.sprite, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  g.globalAlpha = 1;
  let vp = null;
  if (p) {
    const cone = p.att.optic ? 700 : 520, beam = p.att.light ? 840 : 600, range = Math.max(cone, beam);
    const n = q === 2 ? 3 : 1, px = -Math.sin(p.a) * 8, py = Math.cos(p.a) * 8;
    for (let i = 0; i < n; i++) {
      const o = n === 1 ? 0 : i - 1;
      let ox = p.x + px * o, oy = p.y + py * o;
      if (o && !los(p.x, p.y, ox, oy)) { ox = p.x; oy = p.y; }
      const poly_ = visibility(ox, oy, range);
      if (o === 0) vp = poly_;
      g.save(); polyPath(g, poly_); g.clip(); g.globalAlpha = n === 1 ? 1 : 0.6;
      sector(g, p.x, p.y, p.a, 1.08, cone, '0,0,0', 0.35);
      sector(g, p.x, p.y, p.a, 0.95, cone, '0,0,0', 0.42);
      sector(g, p.x, p.y, p.a, 0.78, cone, '0,0,0', 0.4);
      if (p.light) {
        const s = p.att.light ? 1 : 0.72;
        sector(g, p.x, p.y, p.a, 0.28, beam, '0,0,0', 0.4 * s); sector(g, p.x, p.y, p.a, 0.2, beam, '0,0,0', 0.72 * s); sector(g, p.x, p.y, p.a, 0.11, beam, '0,0,0', 0.8 * s);
      }
      blotch(g, p.x, p.y, 150, 'rgba(0,0,0,.75)');
      g.restore();
    }
    g.globalAlpha = 1;
    for (const e of exits) blotch(g, e.x, e.y, 150, 'rgba(0,0,0,.5)');
  }
  for (const l of lights) { g.save(); polyPath(g, l.poly); g.clip(); blotch(g, l.x, l.y, l.r, `rgba(0,0,0,${0.9 * l.life / l.max})`); g.restore(); }
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (q === 2) ctx.filter = 'blur(3px)';
  ctx.drawImage(fogCanvas, -24, -24, fogCanvas.width / FK, fogCanvas.height / FK);
  ctx.restore();

  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const l of seenLamps) { ctx.globalAlpha = 0.3 * l.f; ctx.drawImage(l.sprite, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
  ctx.globalAlpha = 1;
  if (p && p.light) {
    const beam = p.att.light ? 840 : 600;
    ctx.save(); polyPath(ctx, vp); ctx.clip();
    sector(ctx, p.x, p.y, p.a, 0.2, beam, '215,210,185', 0.07); sector(ctx, p.x, p.y, p.a, 0.1, beam, '230,228,205', 0.065);
    ctx.restore();
  }
  for (const l of lights) { ctx.save(); polyPath(ctx, l.poly); ctx.clip(); blotch(ctx, l.x, l.y, l.r, `rgba(255,140,50,${0.22 * l.life / l.max})`); ctx.restore(); }
  ctx.restore();
  // пыль в луче
  if (p && p.light && density > 0) for (const m of motes) {
    const mx = p.x + ((m.x + clock * 8 - p.x) % 1400 + 2100) % 1400 - 700, my = p.y + ((m.y + Math.sin(clock * 0.6 + m.p) * 16 - p.y) % 1400 + 2100) % 1400 - 700;
    const d = dist(p.x, p.y, mx, my);
    if (d > 580 || Math.abs(angDiff(Math.atan2(my - p.y, mx - p.x), p.a)) > 0.2 || !los(p.x, p.y, mx, my)) continue;
    ellipse(ctx, mx, my, m.s, m.s, `rgba(225,218,195,${density * 0.6 * (1 - d / 580)})`);
  }
}
