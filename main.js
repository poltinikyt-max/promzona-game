/* ПРОМЗОНА — часть игры. Порядок загрузки: world.js -> audio.js -> entities.js -> main.js (main последним: в нём старт). */

"use strict";

// ================= СЕТОЧНЫЙ ИНВЕНТАРЬ =================
function newItem(id, q) {
  const d = ITEMS[id], it = { id, x: 0, y: 0, rot: false };
  if (d.stack) it.q = q || d.stack;
  if (d.type === 'gun') { it.ammo = 0; it.att = {}; it.own = {}; }
  if (d.type === 'armor') it.dur = d.dur;
  if (d.type === 'bag') it.items = [];
  return it;
}
const loadedGun = (id, att) => { const g = newItem(id); g.ammo = WEAPONS[id].mag; for (const a of att || []) g.att[a] = g.own[a] = true; return g; };
const emptyEq = () => ({ primary: null, secondary: null, helmet: null, armor: null, backpack: null, pockets: [[], [], [], []] });
const size = (it, rot) => { const d = ITEMS[it.id]; return (rot === undefined ? it.rot : rot) ? [d.h, d.w] : [d.w, d.h]; };
function fits(c, it, x, y, rot, ignore) {
  const [w, h] = size(it, rot);
  if (x < 0 || y < 0 || x + w > c.w || y + h > c.h) return false;
  if (c.items === it.items) return false;
  if (c.kind === 'bag' && it.items && it.items.length) return false;
  return !c.items.some(o => { if (o === ignore) return false; const [ow, oh] = size(o); return x < o.x + ow && x + w > o.x && y < o.y + oh && y + h > o.y; });
}
function findSpot(c, it) {
  for (const rot of [false, true]) for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (fits(c, it, x, y, rot)) return { x, y, rot };
  return null;
}
function stow(conts, it) {
  const max = ITEMS[it.id].stack;
  if (max) for (const c of conts) for (const o of c.items) {
    if (o.id !== it.id || o === it) continue;
    const k = Math.min(max - o.q, it.q);
    o.q += k; it.q -= k;
    if (!it.q) return true;
  }
  for (const c of conts) { const s = findSpot(c, it); if (s) { Object.assign(it, s); c.items.push(it); return true; } }
  return false;
}
const bagCont = bag => ({ w: ITEMS[bag.id].grid[0], h: ITEMS[bag.id].grid[1], items: bag.items, kind: 'bag' });
function carried(eq) {
  const list = eq.pockets.map(p => ({ w: 1, h: 1, items: p, kind: 'pocket' }));
  if (eq.backpack) list.push(bagCont(eq.backpack));
  return list;
}
function itemKg(it) {
  if (!it) return 0;
  let kg = ITEMS[it.id].kg * (it.q || 1);
  if (it.ammo) kg += it.ammo * ITEMS[WEAPONS[it.id].ammo].kg;
  if (it.items) for (const o of it.items) kg += itemKg(o);
  return kg;
}
const eqKg = eq => ['primary', 'secondary', 'helmet', 'armor', 'backpack'].reduce((s, k) => s + itemKg(eq[k]), 0) + eq.pockets.reduce((s, p) => s + p.reduce((a, o) => a + itemKg(o), 0), 0);
const countItem = (eq, id) => carried(eq).reduce((s, c) => s + c.items.reduce((a, o) => a + (o.id === id ? (o.q || 1) : 0), 0), 0);
function takeItem(eq, id, n) {
  let got = 0;
  for (const c of carried(eq)) for (let i = c.items.length - 1; i >= 0 && got < n; i--) {
    const o = c.items[i];
    if (o.id !== id) continue;
    const k = Math.min(n - got, o.q || 1);
    got += k;
    if (o.q) o.q -= k;
    if (!o.q) c.items.splice(i, 1);
  }
  return got;
}
function sellValue(it) {
  const d = ITEMS[it.id];
  let v = d.v * (it.q || 1) * (d.type === 'loot' ? 1 : 0.5);
  if (it.own) for (const a in it.own) v += ATTS[a].price * 0.5;
  if (it.ammo) v += it.ammo * ITEMS[WEAPONS[it.id].ammo].v * 0.5;
  if (it.items) for (const o of it.items) v += sellValue(o);
  return Math.round(v);
}

// ================= ПРОФИЛЬ =================
const SAVE_KEY = 'promzona_v3';
function starterEq() {
  const eq = emptyEq();
  eq.primary = loadedGun('ak');
  eq.pockets[0].push(newItem('a545', 60)); eq.pockets[1].push(newItem('a545', 60)); eq.pockets[2].push(newItem('bandage'));
  return eq;
}
function defaults() {
  const d = { money: 25000, equip: starterEq(), stash: [], camo: 'olive', camos: ['olive'], stats: { raids: 0, extracted: 0, deaths: 0, kills: 0, value: 0 }, settings: { vol: 0.7, fog: 0.6, sens: 1, quality: 2 } };
  const c = { w: 10, h: 30, items: d.stash };
  for (const it of [loadedGun('ak'), newItem('sack'), newItem('a545', 60), newItem('a545', 60), newItem('medkit'), newItem('bandage'), newItem('nade')]) stow([c], it);
  return d;
}
// убираем предметы, которых больше нет в игре (ПМ, МР-133, СВД, старые патроны) из старых сохранений
function purgeUnknown(root) {
  const bad = o => o && typeof o === 'object' && typeof o.id === 'string' && !ITEMS[o.id];
  const walk = o => {
    if (Array.isArray(o)) { for (let i = o.length - 1; i >= 0; i--) { if (bad(o[i])) o.splice(i, 1); else walk(o[i]); } }
    else if (o && typeof o === 'object') { for (const k of Object.keys(o)) { if (bad(o[k])) delete o[k]; else walk(o[k]); } }
  };
  walk(root);
  return root;
}
function loadProfile() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.equip) return purgeUnknown(Object.assign(defaults(), s));
    const d = defaults(), old = JSON.parse(localStorage.getItem('promzona_v2'));
    if (old) d.money += old.money || 0;
    return d;
  } catch (e) { return defaults(); }
}
let profile = loadProfile();
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (e) {} }
const stashCont = () => ({ w: 10, h: 30, items: profile.stash, kind: 'stash' });

// ================= ЭКРАН И ВВОД =================
let W = 0, H = 0, DPR = 1, SCALE = 1, FK = 0.5, state = 'menu', invOpen = false, mapOpen = false;
let player = null, bots = [], cam = { x: 1900, y: 1500 };
function resize() {
  const q = profile.settings.quality;
  W = innerWidth; H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, [1, 1.2, 1.5][q]);
  canvas.width = W * DPR; canvas.height = H * DPR;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  SCALE = clamp(Math.max(W / 1300, H / 820), 0.7, 1.7);
  FK = [0.3, 0.4, 0.5][q];
  fogCanvas.width = Math.ceil((W + 48) * FK); fogCanvas.height = Math.ceil((H + 48) * FK);
}
addEventListener('resize', resize);
const keys = {};
const mouse = { x: innerWidth / 2 + 200, y: innerHeight / 2, rx: 0, ry: 0, down: false, clicked: false };
addEventListener('keydown', e => {
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyR' && drag) { drag.rot = !drag.rot; [drag.dx, drag.dy] = [drag.dy, drag.dx]; drawGhost(); return; }
  if (e.code === 'Escape') {
    if (!$('settings').classList.contains('hidden')) closeSettings();
    else if (invOpen && state === 'play') closeInv();
    else if (state === 'play') pauseGame();
    else if (state === 'pause') resumeGame();
    return;
  }
  if (state !== 'play') return;
  if (e.code === 'Tab' || e.code === 'KeyI') { invOpen ? closeInv() : openInv(null); return; }
  if (invOpen) { if (e.code === 'KeyE') closeInv(); return; }
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyF') { player.light = !player.light; Snd.click(); }
  if (e.code === 'KeyL') { player.laser = !player.laser; Snd.click(); }
  if (e.code === 'KeyH') quickHeal();
  if (e.code === 'KeyT') usePlate();
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'KeyM') mapOpen = !mapOpen;
  if (e.code === 'Digit1') switchWeapon('primary');
  if (e.code === 'Digit2') switchWeapon('secondary');
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousemove', e => {
  const s = profile.settings.sens;
  mouse.x = clamp(W / 2 + (e.clientX - W / 2) * s, 0, W);
  mouse.y = clamp(H / 2 + (e.clientY - H / 2) * s, 0, H);
});
addEventListener('mousedown', e => { if (e.button === 0 && e.target === canvas) { mouse.down = true; mouse.clicked = true; } });
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; if (state === 'play') pauseGame(); });
addEventListener('contextmenu', e => e.preventDefault());

// ================= ОБНОВЛЕНИЕ =================
function updateFx(dt) {
  for (const c of casings) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
    const f = Math.pow(0.006, dt); c.vx *= f; c.vy *= f; c.va *= f; c.z = Math.max(0, c.z - dt * 2.6); c.t -= dt;
    if (c.t <= 0) drawCasing(wctx, c);
  }
  casings = casings.filter(c => c.t > 0);
  if (state !== 'menu') for (const e of exits) if (Math.random() < dt * 16) part(e.x + rand(-6, 6), e.y + rand(-6, 6), rand(5, 30), rand(-36, -8), 4, rand(7, 12), '80,130,72', 15, true);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.size += p.grow * dt; if (p.grow) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; } }
  particles = particles.filter(p => p.life > 0);
  for (const l of lights) l.life -= dt;
  lights = lights.filter(l => l.life > 0);
  for (const t of texts) { t.life -= dt; t.y -= dt * 15; }
  texts = texts.filter(t => t.life > 0);
  for (const r of ripples) r.t += dt;
  ripples = ripples.filter(r => r.t < 0.9);
  for (const l of lamps) {
    l.f = 0.95 + Math.sin(clock * 11 + l.x) * Math.sin(clock * 3.7 + l.y) * 0.05;
    if (!l.broken) continue;
    l.t -= dt;
    if (l.t <= 0) {
      l.burst = rand(0.25, 0.9); l.t = rand(2.5, 9);
      Snd.crackle(l.x, l.y);
      for (let i = 0; i < 9; i++) part(l.x, l.y - 8, rand(-90, 90), rand(-90, 90), rand(0.2, 0.5), rand(0.7, 1.5), '255,205,130');
    }
    if (l.burst > 0) { l.burst -= dt; l.f = Math.sin(clock * 47 + l.x) * Math.sin(clock * 29) > 0 ? 0.12 : 0.85; }
  }
}
function update(dt) {
  raidTime += dt;
  updatePlayer(dt);
  if (state !== 'play') return;
  for (const b of bots) if (!b.dead) updateBot(b, dt);
  updateBullets(dt); updateGrenades(dt); updateFx(dt); Snd.ambient(dt);
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnTimer = 75;
    const spots = POIS().filter(q => dist(q[0], q[1], player.x, player.y) > 1200);
    if (spots.length && bots.filter(b => !b.dead).length < 11) bots.push(makeBot('scav', ...pick(spots)));
  }
  shake = Math.max(0, shake - dt * 30); hurtFlash = Math.max(0, hurtFlash - dt * 2);
  const zoom = invOpen ? 0 : player.att.optic ? 0.55 : 0.3;
  const k = 1 - Math.exp(-dt * 6);
  cam.x += (player.x + clamp((mouse.x - W / 2) / SCALE * zoom, -360, 360) - cam.x) * k;
  cam.y += (player.y + clamp((mouse.y - H / 2) / SCALE * zoom, -260, 260) - cam.y) * k;
  for (const b of bots) b.vis = clamp(b.vis + (playerSees(b.x, b.y) ? dt * 8 : -dt * 4), 0, 1);
  if (player.hp <= 0) endRaid(false);
}
function updateDemo(dt) {
  for (const b of bots) {
    b.wantX = b.wantY = 0;
    if (!b.task) { const p = cellPoint(...pick(POIS())); b.task = { x: p.x, y: p.y }; b.path = findPath(b.x, b.y, p.x, p.y); b.timer = 25; }
    b.timer -= dt;
    if (walkPath(b, b.task, 65) || b.timer <= 0) b.task = null;
    finishMove(b, dt, null); b.vis = 1;
  }
  updateFx(dt);
  cam.x = 2000 + Math.sin(clock * 0.04) * 700; cam.y = 1400 + Math.cos(clock * 0.033) * 600;
}

// ================= РЕНДЕР =================
function drawCasing(g, c) {
  g.save(); g.translate(c.x, c.y - c.z * 9); g.rotate(c.a);
  ellipse(g, 1, 1 + c.z * 9, c.shell ? 4.5 : 2.8, 1.4, 'rgba(0,0,0,.45)');
  if (c.shell) { rrect(g, -4, -2, 8, 4, 1.3, lin(g, 0, -2, 0, 2, '#94382c', '#4a160f')); g.fillStyle = '#93793d'; g.fillRect(-4, -2, 2.5, 4); }
  else rrect(g, -2.8, -1.1, 5.6, 2.2, 0.7, lin(g, 0, -1.2, 0, 1.2, '#c4a662', '#85642a', '#453213'));
  g.restore();
}
function drawContainer(c) {
  const g = ctx;
  if (c.type === 'drop') { if (!c.cont.items.length) return; blotch(g, c.x, c.y, 20, 'rgba(0,0,0,.6)'); rrect(g, c.x - 12, c.y - 8, 24, 16, 6, lin(g, c.x - 12, c.y - 8, c.x + 12, c.y + 8, '#5b533c', '#28241a'), '#0d0c08'); return; }
  if (c.type === 'corpse') {
    const pat = camoPattern(c.look.camo);
    g.save(); g.translate(c.x, c.y); g.rotate(c.a + 1.3);
    if (c.gun && c.cont.items.some(i => i.id === c.gun)) { g.save(); g.translate(2, 24); g.rotate(0.6); drawWeaponTop(g, c.gun, {}); g.restore(); }
    for (const [a, b, d, e] of [[-6, -5, -28, -11], [-6, 5, -29, 8], [2, -10, 13, -24], [2, 10, -5, 26]]) { line(g, a, b, d, e, '#0b0c09', 9.2); line(g, a, b, d, e, pat, 7.6); ellipse(g, d, e, 3.8, 3, '#171511'); }
    ellipse(g, -2, 0, 12, 13, pat); ellipse(g, -2, 0, 12, 13, 'rgba(0,0,0,.3)');
    ellipse(g, 13, 2, 7, 6.6, '#1f1d1a'); blotch(g, 3, 3, 10, 'rgba(75,5,4,.85)');
    g.restore(); return;
  }
  const x = c.x - c.w / 2, y = c.y - c.h / 2;
  const col = { wood: ['#6a5233', '#2e2112'], weapon: ['#545e3b', '#222815'], med: ['#8b8d85', '#43453f'], duffel: ['#474a40', '#1c1e18'], safe: ['#50565a', '#1d2022'] }[c.type];
  g.save(); g.shadowColor = '#000d'; g.shadowBlur = 11; g.shadowOffsetX = 5; g.shadowOffsetY = 5;
  rrect(g, x, y, c.w, c.h, c.type === 'duffel' ? 13 : 3, col[0]); g.restore();
  rrect(g, x, y, c.w, c.h, c.type === 'duffel' ? 13 : 3, lin(g, x, y, x + 14, y + c.h, col[0], col[1]), '#0d0e09');
  if (c.type === 'wood') { for (const o of [-8, 0, 8]) line(g, x + 2, c.y + o, x + c.w - 2, c.y + o, '#24190c', 1.2); line(g, x + 3, y + 3, x + c.w - 3, y + c.h - 3, '#2b1e0f', 3); }
  else if (c.type === 'weapon') { for (const o of [7, c.w - 12]) { g.fillStyle = '#2a2d22'; g.fillRect(x + o, y, 5, c.h); } rrect(g, c.x - 5, y + c.h - 5, 10, 7, 1.5, '#8d7840', '#2a2209'); }
  else if (c.type === 'med') { rrect(g, c.x - 3, c.y - 10, 6, 20, 1, '#8e2f27'); rrect(g, c.x - 10, c.y - 3, 20, 6, 1, '#8e2f27'); }
  else if (c.type === 'duffel') { line(g, x + 8, c.y, x + c.w - 8, c.y, '#10110c', 2); for (const o of [13, c.w - 13]) line(g, x + o, y + 1, x + o, y + c.h - 1, '#14150f', 3); }
  else { ellipse(g, c.x + 3, c.y, 7, 7, lin(g, c.x - 4, c.y - 7, c.x + 9, c.y + 7, '#9aa0a2', '#33383a')); line(g, c.x + 3, c.y, c.x + 8, c.y - 3, '#111', 1.5); line(g, x + 6, y + 6, x + 6, y + c.h - 6, '#111', 3); }
  wear(g, x, y, c.w, c.h, 4, 'rgba(70,40,15,.4)');
  if (c.searched) rrect(g, x + 4, y + 4, c.w - 8, c.h - 8, 2, 'rgba(0,0,0,.45)');
}
function unitShadow(u, alpha) {
  for (const l of lamps) {
    const d = dist(u.x, u.y, l.x, l.y);
    if (d > l.r * 0.85 || d < 8 || !los(l.x, l.y, u.x, u.y)) continue;
    const a = Math.atan2(u.y - l.y, u.x - l.x), len = 16 + d * 0.16;
    ellipse(ctx, u.x + Math.cos(a) * len * 0.8, u.y + Math.sin(a) * len * 0.8, len, 11, `rgba(0,0,0,${0.42 * l.f * (1 - d / l.r) * alpha})`, a);
  }
  if (player && u !== player && player.light) {
    const d = dist(u.x, u.y, player.x, player.y), a = Math.atan2(u.y - player.y, u.x - player.x);
    if (d < 600 && Math.abs(angDiff(a, player.a)) < 0.25) ellipse(ctx, u.x + Math.cos(a) * 30, u.y + Math.sin(a) * 30, 30, 12, `rgba(0,0,0,${0.55 * alpha})`, a);
  }
}

function drawLaser() {
  const p = player;
  if (!p.w || !p.att.laser || !p.laser || p.reload > 0) return;
  const w = WEAPONS[p.w], c = Math.cos(p.a), s = Math.sin(p.a), off = w.oy + 3.8, fwd = w.ox + (p.w === 'pm' ? 14 : p.w === 'ak' ? 39 : p.w === 'mr' ? 50 : 47);
  const x = p.x - s * off + c * fwd, y = p.y + c * off + s * fwd;
  if (!los(p.x, p.y, x, y)) return;
  let t = rayLength(x, y, c, s, 800);
  for (const b of bots) { if (b.dead) continue; const rx = b.x - x, ry = b.y - y, proj = rx * c + ry * s; if (proj > 0 && Math.abs(rx * s - ry * c) < b.r) t = Math.min(t, proj - 7); }
  line(ctx, x, y, x + c * t, y + s * t, lin(ctx, x, y, x + c * t, y + s * t, 'rgba(195,35,28,.5)', 'rgba(195,35,28,.18)'), 0.8);
  ellipse(ctx, x + c * t, y + s * t, 2, 2, 'rgba(225,60,45,.95)');
}
function drawMuzzle(u) {
  if (u.flash <= 0 || !u.w) return;
  const w = WEAPONS[u.w];
  ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(u.a); ctx.translate(muzzleDist(u.w, u.att) - u.kick * 4, w.oy);
  ctx.globalCompositeOperation = 'lighter';
  if (u.att.sup) blotch(ctx, 2, 0, 8, 'rgba(255,160,80,.45)');
  else {
    const s = u.w === 'mr' || u.w === 'svd' ? 1.45 : u.w === 'pm' ? 0.75 : 1;
    ctx.scale(s, s); blotch(ctx, 5, 0, 28, 'rgba(255,150,50,.6)');
    ctx.fillStyle = lin(ctx, 0, 0, 30, 0, '#fff2cc', '#f5b450', 'rgba(210,90,20,0)');
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(12, -6, rand(20, 32), 0); ctx.quadraticCurveTo(12, 6, 0, 3); ctx.fill();
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(rand(4, 9), d * rand(7, 13)); ctx.lineTo(9, d * 2); ctx.fill(); }
  }
  ctx.restore();
}
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, H);
  const menu = state === 'menu';
  const view = { x: cam.x - W / 2 / SCALE + rand(-shake, shake) * 0.6, y: cam.y - H / 2 / SCALE + rand(-shake, shake) * 0.6 };
  ctx.save(); ctx.scale(SCALE, SCALE); ctx.translate(-view.x, -view.y);
  const sx = clamp(view.x, 0, MAP), sy = clamp(view.y, 0, MAP), sw = Math.min(MAP - sx, W / SCALE + 2), sh = Math.min(MAP - sy, H / SCALE + 2);
  if (sw > 0 && sh > 0) ctx.drawImage(worldCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
  for (const r of ripples) if (r.t > 0) { ctx.strokeStyle = `rgba(170,190,205,${0.5 * (1 - r.t / 0.9)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(r.x, r.y, 4 + r.t * 34, (4 + r.t * 34) * 0.65, 0, 0, TAU); ctx.stroke(); }
  for (const c of casings) drawCasing(ctx, c);
  for (const c of crates) if (onScreen(c.x, c.y, 70, view)) drawContainer(c);
  const units = bots.filter(b => !b.dead && b.vis > 0 && onScreen(b.x, b.y, 90, view));
  for (const b of units) unitShadow(b, b.vis);
  if (!menu) unitShadow(player, 1);
  for (const n of grenades) { ellipse(ctx, n.x + 3, n.y + 4, 6, 5, 'rgba(0,0,0,.5)'); ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.a); ellipse(ctx, 0, 0, 5.5, 4.5, '#3b4530'); line(ctx, -5, 0, 5, 0, '#1b2114', 1); ellipse(ctx, 5.5, 0, 1.8, 1.8, '#908866'); ctx.restore(); }
  for (const b of units) { ctx.globalAlpha = b.vis; drawSoldier(ctx, b); ctx.globalAlpha = 1; }
  if (!menu) drawSoldier(ctx, player);
  // дымка в низинах
  const density = profile.settings.fog;
  if (density > 0) for (const m of mists) {
    const x = m.x + Math.sin(clock * 0.07 + m.p) * 70, y = m.y + Math.cos(clock * 0.05 + m.p) * 35;
    if (!onScreen(x, y, m.r, view)) continue;
    ctx.globalAlpha = density * 0.55; ctx.drawImage(mistSprite, x - m.r, y - m.r, m.r * 2, m.r * 2); ctx.globalAlpha = 1;
  }
  for (const t of trees) if (onScreen(t.x, t.y, t.r, view)) {
    const under = !menu && dist(player.x, player.y, t.x, t.y) < t.r + 20;
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a + Math.sin(clock * 0.8 + t.a) * 0.02); ctx.globalAlpha = under ? 0.3 : 0.9; ctx.drawImage(treeSprites[t.v], -t.r, -t.r, t.r * 2, t.r * 2); ctx.restore();
  }
  drawLighting(view);
  for (const p of particles) {
    const a = p.life / p.max;
    if (p.smoke) { blotch(ctx, p.x, p.y, p.size, `rgba(${p.color},${a * 0.34})`); continue; }
    if (!menu && !p.color.startsWith('255') && !playerSees(p.x - p.vx * 0.03, p.y - p.vy * 0.03)) continue;
    if (p.grow) blotch(ctx, p.x, p.y, p.size, `rgba(${p.color},${a * 0.36})`); else ellipse(ctx, p.x, p.y, p.size, p.size, `rgba(${p.color},${a})`);
  }
  for (const l of lamps) {
    if (!onScreen(l.x, l.y, 40, view) || (!menu && dist(player.x, player.y, l.x, l.y) > 800)) continue;
    ctx.save(); ctx.translate(l.x, l.y);
    rrect(ctx, -4, -15, 8, l.indoor ? 16 : 19, 4, '#3a3c39', '#0d0d0c');
    ctx.globalCompositeOperation = 'lighter';
    blotch(ctx, 0, -10, 16, `rgba(${l.col},${0.65 * l.f})`); ellipse(ctx, 0, -10, 2.4, 3.8, `rgba(255,236,200,${l.f})`);
    ctx.restore();
  }
  if (!menu) drawWorldOverlay();
  ctx.restore();
  if (!menu) drawHUD(view);
}
function drawWorldOverlay() {
  drawLaser();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const b of bullets) {
    const tail = Math.min(b.sup ? 35 : 80, b.travel - b.muzzle);
    if (tail <= 0 || (b.owner !== player && !playerSees(b.x, b.y))) continue;
    const tx = b.x - b.dx * tail, ty = b.y - b.dy * tail;
    line(ctx, tx, ty, b.x, b.y, lin(ctx, tx, ty, b.x, b.y, 'rgba(190,100,40,0)', `rgba(255,205,135,${b.fade * (b.sup ? 0.4 : 0.8)})`), 1.7);
  }
  ctx.restore();
  drawMuzzle(player);
  for (const b of bots) if (!b.dead && b.vis > 0.5) drawMuzzle(b);
  ctx.textAlign = 'center';
  for (const c of crates) {
    if (dist(player.x, player.y, c.x, c.y) > 160 || (!c.cont.items.length) || c.searched || !los(player.x, player.y, c.x, c.y)) continue;
    ellipse(ctx, c.x, c.y - 28, 2.5, 2.5, 'rgba(215,195,130,.75)');
  }
  ctx.font = '600 13px "Segoe UI",sans-serif';
  for (const t of texts) { ctx.globalAlpha = Math.min(1, t.life); ctx.fillStyle = '#000'; ctx.fillText(t.text, t.x + 1, t.y + 1); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y); }
  ctx.globalAlpha = 1;
  if (search && !invOpen) {
    const c = search.c;
    if (search.t > 0) {
      ctx.lineWidth = 5; ctx.strokeStyle = '#000b'; ctx.beginPath(); ctx.arc(c.x, c.y, 30, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#c9b46e'; ctx.beginPath(); ctx.arc(c.x, c.y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, search.t)); ctx.stroke();
    }
    ctx.fillStyle = '#ddd'; ctx.fillText(`[E] ${c.name}`, c.x, c.y + 49);
  }
}

// ================= HUD =================
function hudBox(x, y, w, h) { rrect(ctx, x, y, w, h, 3, 'rgba(8,10,9,.82)', 'rgba(170,160,125,.25)'); }
function bar(x, y, w, h, v, color) { ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(v, 0, 1), h); }
function txt(s, x, y, color, sz, align, bold) { ctx.font = `${bold ? 700 : 500} ${sz}px Bahnschrift,"Segoe UI",sans-serif`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y); }
function drawCompass() {
  const p = player, cw = 440, x0 = W / 2 - cw / 2, head = (p.a * 180 / Math.PI + 450) % 360, ppd = cw / 140;
  hudBox(x0, 10, cw, 34);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, 10, cw, 34); ctx.clip();
  const off = deg => ((deg - head + 540) % 360) - 180;
  for (let d = 0; d < 360; d += 15) {
    const x = W / 2 + off(d) * ppd;
    line(ctx, x, 12, x, d % 45 ? 17 : 21, '#8b887a', 1);
    if (d % 45 === 0) txt({ 0: 'С', 45: 'СВ', 90: 'В', 135: 'ЮВ', 180: 'Ю', 225: 'ЮЗ', 270: 'З', 315: 'СЗ' }[d], x, 36, d % 90 ? '#8b887a' : '#e0d9ba', 13, 'center', true);
  }
  for (const e of exits) {
    const x = clamp(W / 2 + off((Math.atan2(e.y - p.y, e.x - p.x) * 180 / Math.PI + 450) % 360) * ppd, x0 + 8, x0 + cw - 8);
    poly(ctx, [[x - 6, 11], [x + 6, 11], [x, 22]], '#86b06c');
  }
  ctx.restore();
  line(ctx, W / 2, 6, W / 2, 16, '#f0e4b0', 2);
  const zone = ZONES.find(z => p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h);
  txt(zone ? zone.n : 'ПРОМЗОНА', W / 2, 60, '#aaa58e', 12, 'center');
}
function drawMapMarkers(x, y, k) {
  for (const e of exits) ellipse(ctx, x + e.x * k, y + e.y * k, 4.5 + Math.sin(clock * 4), 4.5 + Math.sin(clock * 4), '#80b266');
  ctx.save(); ctx.translate(x + player.x * k, y + player.y * k); ctx.rotate(player.a); poly(ctx, [[7, 0], [-5, -4.5], [-5, 4.5]], '#e8d283', '#000'); ctx.restore();
}
function drawHUD(view) {
  const p = player, ar = p.eq.armor, kg = eqKg(p.eq);
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, hurtFlash > 0 || p.hp < 30 ? `rgba(90,0,0,${0.55 + hurtFlash * 0.3})` : 'rgba(0,0,0,.66)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  hudBox(14, H - 132, 280, 118);
  txt(`ЗДОРОВЬЕ ${Math.max(0, Math.ceil(p.hp))}`, 28, H - 111, '#cdc9ba', 12); bar(28, H - 105, 252, 8, p.hp / 100, p.hp > 35 ? '#6f8c55' : '#a3443a');
  txt(`ВЫНОСЛИВОСТЬ`, 28, H - 84, '#98968a', 11); bar(28, H - 79, 252, 5, p.stamina / 100, p.winded ? '#8a5c34' : '#a59a62');
  txt(ar ? `БРОНЯ ${Math.ceil(ar.dur)} / ${ITEMS[ar.id].dur}` : 'БРОНИ НЕТ', 28, H - 58, '#8fa0a8', 12);
  txt(`ВЕС ${kg.toFixed(1)} кг${kg > 30 ? '  ПЕРЕГРУЗ' : ''}`, 280, H - 58, kg > 30 ? '#d98a50' : '#98968a', 12, 'right');
  txt(`Бинты ${countItem(p.eq, 'bandage')} · аптечки ${countItem(p.eq, 'medkit')} [H] · гранаты ${countItem(p.eq, 'nade')} [G]`, 28, H - 38, '#aaa798', 11);
  txt('[Tab] инвентарь · [M] карта · [F] фонарь · [L] лазер', 28, H - 23, '#77756a', 11);
  hudBox(W - 246, H - 110, 232, 96);
  if (p.w) {
    const w = WEAPONS[p.w], mag = p.eq[p.slot].ammo;
    txt(mag, W - 108, H - 64, mag > w.mag / 4 ? '#e4dfce' : '#c96f50', 36, 'right', true);
    txt('/ ' + countItem(p.eq, w.ammo), W - 28, H - 64, '#85827a', 18, 'right');
    txt(`${ITEMS[p.w].n} · ${ITEMS[w.ammo].n}`, W - 28, H - 42, '#aba27c', 12, 'right');
  } else txt('БЕЗ ОРУЖИЯ', W - 28, H - 62, '#c96f50', 18, 'right');
  txt(['primary', 'secondary'].filter(s => p.eq[s]).map((s) => `${s === p.slot ? '▸' : ''}[${s === 'primary' ? 1 : 2}] ${ITEMS[p.eq[s].id].n}`).join('   '), W - 28, H - 24, '#8f8c80', 11, 'right');
  drawCompass();
  // миникарта
  const ms = 176, mx = W - ms - 18, my = 18, span = 1300, k = ms / span, src = 384 / MAP;
  const wx = clamp(p.x - span / 2, 0, MAP - span), wy = clamp(p.y - span / 2, 0, MAP - span);
  hudBox(mx - 5, my - 5, ms + 10, ms + 10);
  ctx.drawImage(miniMap, wx * src, wy * src, span * src, span * src, mx, my, ms, ms);
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, ms, ms); ctx.clip(); drawMapMarkers(mx - wx * k, my - wy * k, k); ctx.restore();
  const mm = Math.floor(raidTime / 60), ss = String(Math.floor(raidTime % 60)).padStart(2, '0');
  hudBox(14, 14, 230, 30 + exits.length * 18);
  txt(`РЕЙД ${mm}:${ss} · устранено ${p.kills}`, 26, 34, '#d4c587', 13, 'left', true);
  exits.forEach((e, i) => txt(`▸ ${e.n} — ${Math.round(dist(p.x, p.y, e.x, e.y) / 20)} м`, 26, 53 + i * 18, '#93b07e', 12));
  if (mapOpen) {
    const s = Math.min(W, H) * 0.82, x = (W - s) / 2, y = (H - s) / 2;
    hudBox(x - 10, y - 10, s + 20, s + 20); ctx.drawImage(miniMap, x, y, s, s);
    for (const z of ZONES) txt(z.n, x + (z.x + z.w / 2) * s / MAP, y + (z.y + z.h / 2) * s / MAP, '#e2dcc0', 13, 'center', true);
    for (const e of exits) txt(e.n, clamp(x + e.x * s / MAP, x + 55, x + s - 55), clamp(y + e.y * s / MAP - 10, y + 14, y + s), '#a8d48c', 12, 'center');
    drawMapMarkers(x, y, s / MAP);
  }
  if (evacT > 0) { txt(`ЭВАКУАЦИЯ ЧЕРЕЗ ${Math.max(0, 7 - evacT).toFixed(1)}`, W / 2, 92, '#aed098', 19, 'center', true); bar(W / 2 - 140, 102, 280, 6, evacT / 7, '#79a460'); }
  if (p.healT > 0) txt(`ЛЕЧЕНИЕ ${p.healT.toFixed(1)}`, W / 2, H - 80, '#a5c48c', 15, 'center', true);
  if (invOpen) return;
  const gap = 5 + p.bloom * 110 + p.kick * 3 + (p.w === 'mr' ? 10 : 0);
  ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(ctx, mouse.x + dx * gap, mouse.y + dy * gap, mouse.x + dx * (gap + 6), mouse.y + dy * (gap + 6), 'rgba(220,215,198,.85)', 1.4);
  ctx.shadowBlur = 0; ellipse(ctx, mouse.x, mouse.y, 1.2, 1.2, '#c9b46e');
  if (p.reload > 0) { bar(mouse.x - 28, mouse.y + 24, 56, 4, 1 - p.reload / p.reloadMax, '#c9b46e'); txt('ПЕРЕЗАРЯДКА', mouse.x, mouse.y + 42, '#c9b98a', 10, 'center'); }
  else if (p.w && p.eq[p.slot].ammo === 0) txt('[R] МАГАЗИН ПУСТ', mouse.x, mouse.y + 36, '#c96f50', 11, 'center');
}

// ================= ИНВЕНТАРЬ (UI) =================
let invExt = null, drag = null, zones = [], CELL = 40;
const invEq = () => state === 'play' ? player.eq : profile.equip;
function calcCell() { CELL = clamp(Math.floor(Math.min(innerWidth / 28, innerHeight / 17)), 28, 46); }
function itemEl(it, ref, w, h) {
  const d = ITEMS[it.id], el = document.createElement('div');
  el.className = 'it'; el.style.width = w * CELL + 'px'; el.style.height = h * CELL + 'px';
  const count = d.stack ? it.q : d.type === 'gun' ? it.ammo : d.type === 'armor' ? Math.ceil(it.dur) : '';
  el.innerHTML = `<img src="${iconURL(it.id, ref.cont ? it.rot : false, it.att)}" draggable="false"><i>${d.n}</i><em>${count}</em>`;
  el.title = `${d.n}\n${itemKg(it).toFixed(2)} кг · скупка ${fmt(sellValue(it))}${d.grid ? `\nСетка ${d.grid[0]}×${d.grid[1]}` : ''}`;
  el.addEventListener('pointerdown', e => itemDown(e, it, ref, el));
  return el;
}
function gridEl(cont) {
  const el = document.createElement('div');
  el.className = 'gr';
  el.style.width = cont.w * CELL + 2 + 'px'; el.style.height = cont.h * CELL + 2 + 'px'; el.style.backgroundSize = `${CELL}px ${CELL}px`;
  for (const it of cont.items) {
    const [w, h] = size(it), child = itemEl(it, { cont }, w, h);
    child.style.left = it.x * CELL + 'px'; child.style.top = it.y * CELL + 'px';
    el.appendChild(child);
  }
  zones.push({ el, cont });
  return el;
}
function slotEl(name, label, w, h) {
  const el = document.createElement('div'), it = invEq()[name];
  el.className = 'slot'; el.style.width = w * CELL + 'px'; el.style.height = h * CELL + 'px';
  el.innerHTML = `<span>${label}</span>`;
  if (it) { const d = ITEMS[it.id], k = Math.min(1, w / d.w, h / d.h); el.appendChild(itemEl(it, { slot: name }, d.w * k, d.h * k)); }
  zones.push({ el, slot: name });
  return el;
}
function buildInventory(host, mode) {
  calcCell(); zones = [];
  const eq = invEq(), wrap = document.createElement('div');
  wrap.className = 'inv';
  const col = title => { const c = document.createElement('div'); c.className = 'invcol'; c.innerHTML = `<div class="cap">${title}</div>`; wrap.appendChild(c); return c; };
  const row = (parent, ...els) => { const r = document.createElement('div'); r.className = 'slots'; els.forEach(e => r.appendChild(e)); parent.appendChild(r); };
  const kg = eqKg(eq);
  const a = col(`СНАРЯЖЕНИЕ <small style="color:${kg > 30 ? '#d98a50' : '#77746a'}">${kg.toFixed(1)} / 30 кг</small>`);
  row(a, slotEl('primary', 'ОСНОВНОЕ', 6, 2));
  row(a, slotEl('secondary', 'ВТОРОЕ', 3, 2), slotEl('helmet', 'ШЛЕМ', 2, 2));
  row(a, slotEl('armor', 'БРОНЯ', 3, 4), slotEl('backpack', 'РЮКЗАК', 3, 4));
  a.insertAdjacentHTML('beforeend', '<div class="cap">КАРМАНЫ</div>');
  row(a, ...carried(eq).slice(0, 4).map(gridEl));
  if (mode !== 'fence') {
    const b = col(eq.backpack ? `${ITEMS[eq.backpack.id].n.toUpperCase()} <small>${ITEMS[eq.backpack.id].grid.join('×')}</small>` : 'РЮКЗАК НЕ НАДЕТ');
    if (eq.backpack) b.appendChild(gridEl(bagCont(eq.backpack)));
    else b.style.width = CELL * 5 + 'px';
  }
  if (mode === 'raid') { if (invExt) col(invExt.name.toUpperCase()).appendChild(gridEl(invExt.cont)); }
  else {
    const c = col('СХРОН');
    if (mode === 'fence') {
      const s = document.createElement('div'); s.className = 'sell'; s.textContent = 'ПЕРЕТАЩИТЕ СЮДА ДЛЯ ПРОДАЖИ (или правый клик)'; c.appendChild(s); zones.push({ el: s, sell: true });
      c.insertAdjacentHTML('beforeend', '<button class="btn" data-act="sellloot" style="width:100%;margin:8px 0">ПРОДАТЬ ВЕСЬ ХАБАР ИЗ СХРОНА</button>');
    }
    const sc = document.createElement('div'); sc.style.cssText = `max-height:${CELL * 11}px;overflow:auto;padding-right:8px`; sc.id = 'stashScroll';
    sc.appendChild(gridEl(stashCont())); c.appendChild(sc);
  }
  const old = $('stashScroll'), top = old ? old.scrollTop : 0;
  host.innerHTML = '';
  host.appendChild(wrap);
  host.insertAdjacentHTML('beforeend', `<div class="hint">Перетаскивание — перенос · R — поворот · Shift+клик — быстрый перенос · правый клик — ${mode === 'fence' ? 'продать' : 'надеть / использовать'}${mode === 'raid' ? ' · за окно — выбросить · Tab — закрыть' : ''}</div>`);
  if ($('stashScroll')) $('stashScroll').scrollTop = top;
}
let invMode = 'stash';
function refreshInv() {
  if (state === 'play') { if (invOpen) buildInventory($('inv'), 'raid'); }
  else renderMenu();
}
function openInv(crate) {
  invExt = crate; invOpen = true; mouse.down = false; mapOpen = false;
  setCursor(false); $('inv').classList.remove('hidden');
  buildInventory($('inv'), 'raid'); Snd.cloth();
}
function closeInv() {
  invOpen = false; invExt = null; endDrag(); $('inv').classList.add('hidden'); $('inv').innerHTML = '';
  if (state === 'play') setCursor(true);
}
function detach(ref, it) {
  if (ref.slot) { const eq = invEq(); eq[ref.slot] = null; return () => eq[ref.slot] = it; }
  const { x, y, rot } = it;
  ref.cont.items.splice(ref.cont.items.indexOf(it), 1);
  return () => { Object.assign(it, { x, y, rot }); ref.cont.items.push(it); };
}
const slotAccepts = (slot, it) => { const t = ITEMS[it.id].type; return slot === 'primary' ? t === 'gun' : slot === 'secondary' ? it.id === 'pm' : slot === 'backpack' ? t === 'bag' : slot === t; };
function otherSide() {
  if (state === 'play') { if (invExt) return invExt.cont; return null; }
  return stashCont();
}
function equipItem(it, ref, slot) {
  if (!slotAccepts(slot, it) || ref.slot === slot) return false;
  const eq = invEq(), old = eq[slot], undo = detach(ref, it);
  eq[slot] = null;
  if (old) {
    let ok = false;
    if (ref.slot) { if (slotAccepts(ref.slot, old)) { eq[ref.slot] = old; ok = true; } }
    else { const s = findSpot(ref.cont, old); if (s) { Object.assign(old, s); ref.cont.items.push(old); ok = true; } }
    if (!ok) { const other = otherSide() || groundCont(); ok = !!other && stow([other], old); }
    if (!ok) { eq[slot] = old; undo(); return false; }
  }
  eq[slot] = it; it.rot = false;
  return true;
}
function groundCont() {
  let c = crates.find(k => k.type === 'drop' && dist(k.x, k.y, player.x, player.y) < 50);
  if (!c) { c = { x: player.x, y: player.y, w: 30, h: 20, type: 'drop', name: 'Выброшенные вещи', searched: true, cont: { w: 8, h: 10, items: [], kind: 'loot' } }; crates.push(c); }
  return c.cont;
}
function quickMove(it, ref) {
  const eq = invEq(), other = otherSide(), fromOther = ref.cont && other && ref.cont.items === other.items;
  if (fromOther) {
    const slot = ['primary', 'secondary', 'helmet', 'armor', 'backpack'].find(s => !eq[s] && slotAccepts(s, it));
    if (slot) { equipItem(it, ref, slot); return; }
    const undo = detach(ref, it); if (!stow(carried(eq), it)) undo();
  } else if (other) { const undo = detach(ref, it); if (!stow([other], it)) undo(); }
  else { const undo = detach(ref, it); if (!stow(carried(eq).filter(c => !ref.cont || c.items !== ref.cont.items), it)) undo(); }
}
function sell(it, ref) { profile.money += sellValue(it); detach(ref, it); Snd.ding(); }
function rightClick(it, ref) {
  const t = ITEMS[it.id].type;
  if (state === 'menu' && invMode === 'fence') { sell(it, ref); return; }
  if (state === 'play' && t === 'med') { closeInv(); startHeal(it.id); return; }
  if (ref.slot) {
    const undo = detach(ref, it);
    const where = state === 'play' ? [...carried(player.eq), ...(invExt ? [invExt.cont] : [])] : [stashCont()];
    if (!stow(where, it)) undo();
    return;
  }
  const slot = { gun: it.id === 'pm' && invEq().primary ? 'secondary' : 'primary', helmet: 'helmet', armor: 'armor', bag: 'backpack' }[t];
  if (slot) equipItem(it, ref, slot); else quickMove(it, ref);
}
function afterInvChange() {
  if (state === 'play') {
    const p = player;
    if (!p.eq[p.slot]) p.slot = p.slot === 'primary' ? 'secondary' : 'primary';
    if (!p.eq[p.slot]) p.slot = 'primary';
    const gun = p.eq[p.slot];
    if (!gun || gun.id !== p.w) p.reload = 0;
    syncUnit(p);
  } else save();
  refreshInv();
}
function itemDown(e, it, ref, el) {
  e.preventDefault(); e.stopPropagation(); Snd.init();
  if (e.button === 2) { rightClick(it, ref); Snd.click(); afterInvChange(); return; }
  if (e.button !== 0) return;
  if (e.shiftKey || e.ctrlKey) { quickMove(it, ref); Snd.click(); afterInvChange(); return; }
  const rect = el.getBoundingClientRect();
  drag = { it, ref, el, rot: ref.cont ? it.rot : false, dx: clamp(e.clientX - rect.left, 0, CELL * 3), dy: clamp(e.clientY - rect.top, 0, CELL * 2), x: e.clientX, y: e.clientY, moved: false, ghost: null };
}
function drawGhost() {
  if (!drag || !drag.moved) return;
  if (!drag.ghost) { drag.ghost = document.createElement('div'); drag.ghost.id = 'ghost'; document.body.appendChild(drag.ghost); }
  const [w, h] = size(drag.it, drag.rot), g = drag.ghost;
  g.innerHTML = `<div class="it" style="width:${w * CELL}px;height:${h * CELL}px"><img src="${iconURL(drag.it.id, drag.rot, drag.it.att)}"></div>`;
  moveGhost();
}
function zoneAt(x, y) {
  return zones.find(z => {
    const r = z.el.getBoundingClientRect(), sc = z.el.closest('#stashScroll'), s = sc && sc.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && (!s || (y >= s.top && y <= s.bottom));
  });
}
function dropCell(z) { const r = z.el.getBoundingClientRect(); return [Math.round((drag.x - drag.dx - r.left) / CELL), Math.round((drag.y - drag.dy - r.top) / CELL)]; }
function moveGhost() {
  if (!drag.ghost) return;
  drag.ghost.style.left = drag.x - drag.dx + 'px'; drag.ghost.style.top = drag.y - drag.dy + 'px';
  document.querySelectorAll('.hi').forEach(e => e.remove());
  const z = zoneAt(drag.x, drag.y);
  if (!z || !z.cont) return;
  const [x, y] = dropCell(z), [w, h] = size(drag.it, drag.rot), hi = document.createElement('div');
  hi.className = 'hi' + (fits(z.cont, drag.it, x, y, drag.rot, drag.it) ? '' : ' bad');
  hi.style.cssText = `left:${x * CELL}px;top:${y * CELL}px;width:${w * CELL}px;height:${h * CELL}px`;
  z.el.appendChild(hi);
}
function endDrag() {
  if (drag && drag.ghost) drag.ghost.remove();
  document.querySelectorAll('.hi').forEach(e => e.remove());
  drag = null;
}
addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
  drag.x = e.clientX; drag.y = e.clientY;
  if (!drag.moved) { drag.moved = true; drag.el.style.opacity = 0.3; drawGhost(); } else moveGhost();
});
addEventListener('pointerup', () => {
  if (!drag) return;
  if (!drag.moved) { endDrag(); return; }
  const { it, ref, rot } = drag, z = zoneAt(drag.x, drag.y);
  if (z && z.sell) sell(it, ref);
  else if (z && z.slot) equipItem(it, ref, z.slot);
  else if (z && z.cont) {
    const [x, y] = dropCell(z);
    const px = drag.x - z.el.getBoundingClientRect().left, py = drag.y - z.el.getBoundingClientRect().top;
    const over = z.cont.items.find(o => { if (o === it || o.id !== it.id || !ITEMS[o.id].stack) return false; const [w, h] = size(o); return px >= o.x * CELL && px < (o.x + w) * CELL && py >= o.y * CELL && py < (o.y + h) * CELL; });
    if (over) { const k = Math.min(ITEMS[it.id].stack - over.q, it.q); over.q += k; it.q -= k; if (!it.q) detach(ref, it); }
    else if (fits(z.cont, it, x, y, rot, it)) { detach(ref, it); Object.assign(it, { x, y, rot }); z.cont.items.push(it); }
  } else if (state === 'play') {
    const ground = groundCont(), undo = detach(ref, it);
    if (!stow([ground], it)) undo();
  }
  endDrag(); Snd.click(); afterInvChange();
});

// ================= SVG ПОРТРЕТЫ =================
function portrait(kind) {
  const P = { gun: ['#b08a6f', '#424630', '#272a1e'], fence: ['#a98068', '#3e3027', '#1e1814'], medic: ['#ba9880', '#4f5f59', '#2c3835'] }[kind];
  const extra = {
    gun: '<path d="M27 36q2-22 23-22t23 22l-5-5q-18-6-36 0z" fill="#2f3324"/><path d="M36 57q2 21 14 22t14-22q-6 8-14 6t-14-6z" fill="#403832"/><path d="M62 40l6 14" stroke="#7d4a3c" stroke-width="1.5"/>',
    fence: '<path d="M26 34q24-24 48 0l-2 5q-22-9-44 0z" fill="#2e2620"/><g fill="#101416" stroke="#73602f" stroke-width="1.5"><rect x="35" y="41" width="12" height="8" rx="3"/><rect x="53" y="41" width="12" height="8" rx="3"/></g><path d="M47 44h6" stroke="#73602f"/><path d="M58 63l14 5" stroke="#c8c0ac" stroke-width="2"/><circle cx="73" cy="68" r="1.6" fill="#d06a2e"/>',
    medic: '<path d="M28 58q-4-44 22-44t22 44l-7-6q3-27-15-27t-15 27z" fill="#30221a"/><path d="M31 29q19-15 38 0l-2 7q-17-7-34 0z" fill="#bdbcb4"/><path d="M47 24h6v3h3v4h-3v3h-6v-3h-3v-4h3z" fill="#8e322a"/><path d="M36 55q14 6 28 0l-3 16q-11 9-22 0z" fill="#829b97"/>'
  }[kind];
  return `<svg viewBox="0 0 100 100"><defs><radialGradient id="bg${kind}" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#48473a"/><stop offset="1" stop-color="#0e0f0a"/></radialGradient>
  <linearGradient id="sk${kind}" x1="0" x2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset="1" stop-color="#553a2d"/></linearGradient></defs>
  <rect width="100" height="100" fill="url(#bg${kind})"/><path d="M8 100q4-24 30-27l12 7 12-7q26 3 30 27z" fill="${P[1]}"/><path d="M38 73l12 27 12-27-12 7z" fill="${P[2]}"/>
  <path d="M42 64h16v14l-8 5-8-5z" fill="url(#sk${kind})"/><path d="M30 40q1-21 20-21t20 21q0 23-10 30-10 7-20 0-10-7-10-30z" fill="url(#sk${kind})"/>
  <path d="M36 40l11 1M53 41l11-1" stroke="#2a1d15" stroke-width="2.4"/><ellipse cx="41.5" cy="45" rx="2.6" ry="1.6" fill="#161210"/><ellipse cx="58.5" cy="45" rx="2.6" ry="1.6" fill="#161210"/>
  <path d="M50 43l-3 12q3 2 6 0" stroke="#66453a" stroke-width="1.4" fill="none"/><path d="M43 62q7 2 14 0" stroke="#57322a" stroke-width="1.8" fill="none"/>${extra}</svg>`;
}

// ================= МЕНЮ =================
let tab = 'character', trader = 'gun';
const allItems = () => [profile.equip.primary, profile.equip.secondary, ...profile.stash, ...(profile.equip.backpack ? profile.equip.backpack.items : [])].filter(Boolean);
const broke = () => profile.money < 3000 && !allItems().some(i => ITEMS[i.id].type === 'gun');
function shopCard(id, q) {
  const d = ITEMS[id], price = d.v * (q || 1);
  return `<div class="card"><img src="${iconURL(id, false)}"><b>${d.n}${q ? ' ×' + q : ''}</b>
    <span>${d.w}×${d.h} · ${(d.kg * (q || 1)).toFixed(1)} кг${d.grid ? ` · сетка ${d.grid.join('×')}` : ''}${d.dur ? ` · броня ${d.dur}` : ''}${d.heal ? ` · +${d.heal} HP` : ''}</span>
    <button class="btn" data-act="buy:${id}:${q || 0}" ${profile.money < price ? 'disabled' : ''}>КУПИТЬ В СХРОН · ${fmt(price)}</button></div>`;
}
function renderCharacter() {
  const eq = profile.equip, st = profile.stats;
  const camos = Object.entries(CAMOS).map(([id, c]) => {
    const own = profile.camos.includes(id), on = profile.camo === id;
    return `<div class="card"><b>${c.n}</b><span>Заметность ${Math.round(c.stealth * 100)}%</span><button class="btn ${on ? 'on' : ''}" data-act="camo:${id}" ${!own && profile.money < c.price ? 'disabled' : ''}>${on ? 'НАДЕТО' : own ? 'НАДЕТЬ' : 'КУПИТЬ · ' + fmt(c.price)}</button></div>`;
  }).join('');
  const stats = [['Вес снаряжения', eqKg(eq).toFixed(1) + ' кг'], ['Вылазок', st.raids], ['Успешных выходов', st.extracted], ['Гибелей', st.deaths], ['Устранено', st.kills], ['Вынесено на сумму', fmt(st.value)]]
    .map(([a, b]) => `<div class="stat"><span>${a}</span><b>${b}</b></div>`).join('');
  return `<div class="cols"><div class="box"><h3>ОПЕРАТИВНИК</h3><canvas id="preview" width="720" height="720"></canvas></div>
    <div class="box grow"><h3>КАМУФЛЯЖ</h3><div class="cards">${camos}</div><h3 style="margin-top:20px">ДОСЬЕ</h3>${stats}<p style="font-size:12px;color:#77746a">Шлем, броня и рюкзак надеваются на вкладке «СХРОН».</p></div></div>`;
}
function renderTraders() {
  const side = [['gun', 'Палыч', 'Оружейник'], ['fence', 'Барыга', 'Скупщик'], ['medic', 'Вера', 'Снабженец и медик']]
    .map(([id, n, r]) => `<button class="trader ${trader === id ? 'on' : ''}" data-act="trader:${id}">${portrait(id)}<div><b>${n}</b><span>${r}</span></div></button>`).join('');
  if (trader === 'fence') return `<div>${'<div style="display:flex;gap:10px;margin-bottom:12px">' + side + '</div>'}<div id="invHost"></div></div>`;
  let body = '';
  if (trader === 'gun') {
    body = '<h3>ОРУЖИЕ</h3><div class="cards">' + ['ak'].map(id => shopCard(id)).join('') + '</div><h3 style="margin-top:20px">ОБВЕСЫ НА НАДЕТОЕ ОРУЖИЕ</h3><div class="cards">' +
      (['primary', 'secondary'].filter(s => profile.equip[s]).map(s => {
        const gun = profile.equip[s];
        return `<div class="card"><img src="${iconURL(gun.id, false, gun.att)}"><b>${ITEMS[gun.id].n}</b>` + WEAPONS[gun.id].slots.map(a => gun.own[a]
          ? `<button class="btn ${gun.att[a] ? 'on' : ''}" data-act="att:${s}:${a}">${ATTS[a].n}: ${gun.att[a] ? 'стоит' : 'снят'}</button>`
          : `<button class="btn" data-act="buyatt:${s}:${a}" ${profile.money < ATTS[a].price ? 'disabled' : ''}>${ATTS[a].n} · ${fmt(ATTS[a].price)}</button>`).join('') + '</div>';
      }).join('') || '<p>Наденьте оружие в «СХРОНЕ».</p>') + '</div>';
  } else {
    body = '<h3>ПАТРОНЫ И МЕДИЦИНА</h3><div class="cards">' + ['a545'].map(id => shopCard(id, ITEMS[id].stack)).join('') + ['bandage', 'medkit', 'nade', 'plate'].map(id => shopCard(id)).join('') +
      '</div><h3 style="margin-top:20px">РЮКЗАКИ</h3><div class="cards">' + ['sack', 'tac', 'assault', 'tourist'].map(id => shopCard(id)).join('') +
      '</div><h3 style="margin-top:20px">ЗАЩИТА</h3><div class="cards">' + ['b47', 'altyn', 'b23', 'b45'].map(id => shopCard(id)).join('') + '</div>';
  }
  return `<div class="cols"><div>${side}</div><div class="box grow">${body}</div></div>`;
}
function renderMenu() {
  $('nav').innerHTML = [['character', 'ПЕРСОНАЖ'], ['traders', 'ТОРГОВЦЫ'], ['stash', 'СХРОН']].map(([id, n]) => `<button class="${tab === id ? 'on' : ''}" data-act="tab:${id}">${n}</button>`).join('');
  $('money').textContent = fmt(profile.money);
  const el = $('tab'), scroll = el.scrollTop, old = $('stashScroll'), sTop = old ? old.scrollTop : 0;
  if (tab === 'stash') { invMode = 'stash'; buildInventory(el, 'stash'); if (broke()) el.insertAdjacentHTML('afterbegin', '<button class="btn" data-act="starter">ПОЛУЧИТЬ КОМПЛЕКТ НОВИЧКА</button>'); }
  else {
    el.innerHTML = tab === 'character' ? renderCharacter() : renderTraders();
    if (tab === 'traders' && trader === 'fence') { invMode = 'fence'; buildInventory($('invHost'), 'fence'); }
  }
  el.scrollTop = scroll;
  if ($('stashScroll')) $('stashScroll').scrollTop = sTop;
}
function drawPreview() {
  const c = $('preview');
  if (!c) return;
  const g = c.getContext('2d'), eq = profile.equip, gun = eq.primary || eq.secondary;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const bg = g.createRadialGradient(340, 310, 20, 360, 360, 500);
  bg.addColorStop(0, '#47463c'); bg.addColorStop(1, '#090a08');
  g.fillStyle = bg; g.fillRect(0, 0, 720, 720);
  g.fillStyle = g.createPattern(grainTex, 'repeat'); g.fillRect(0, 0, 720, 720);
  const a = -Math.PI / 2 + Math.sin(clock * 0.4) * 1.5;
  g.translate(360, 360); g.scale(7.5, 7.5);
  drawSoldier(g, { x: -Math.cos(a) * 12, y: -Math.sin(a) * 12, vx: 0, vy: 0, a, walk: 0, kick: 0, reload: 0, pumpX: 0, w: gun && gun.id, att: gun ? gun.att : {}, look: lookOf(eq, profile.camo) });
}

// ================= НАСТРОЙКИ И ДЕЙСТВИЯ =================
function openSettings() {
  const s = profile.settings, el = $('settings');
  el.innerHTML = `<div class="box"><h2>НАСТРОЙКИ</h2>
    <label>ГРОМКОСТЬ</label><input type="range" data-set="vol" min="0" max="1" step="0.05" value="${s.vol}">
    <label>ПЛОТНОСТЬ ТУМАНА</label><input type="range" data-set="fog" min="0" max="1" step="0.05" value="${s.fog}">
    <label>ЧУВСТВИТЕЛЬНОСТЬ МЫШИ</label><input type="range" data-set="sens" min="0.5" max="2" step="0.05" value="${s.sens}">
    <label>КАЧЕСТВО ГРАФИКИ</label><select data-set="quality">${['Низкое', 'Среднее', 'Высокое'].map((n, i) => `<option value="${i}" ${s.quality === i ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <button class="btn" data-act="closesettings">ГОТОВО</button>
    ${state === 'menu' ? '<button class="btn" data-act="reset" style="color:#c96a5a">СБРОСИТЬ ПРОГРЕСС</button>' : ''}</div>`;
  el.classList.remove('hidden');
}
function closeSettings() { $('settings').classList.add('hidden'); save(); }
addEventListener('input', e => {
  const k = e.target.dataset.set;
  if (!k) return;
  profile.settings[k] = +e.target.value;
  if (k === 'vol') Snd.volume(profile.settings.vol);
  if (k === 'quality') resize();
  save();
});
function pay(price) { if (profile.money < price) return false; profile.money -= price; Snd.ding(); return true; }
function act(cmd) {
  const [a, x, y] = cmd.split(':');
  switch (a) {
    case 'tab': tab = x; $('tab').scrollTop = 0; Snd.click(); break;
    case 'trader': trader = x; Snd.click(); break;
    case 'buy': {
      const it = newItem(x, +y), price = ITEMS[x].v * (+y || 1), spot = findSpot(stashCont(), it);
      if (!spot) { alert('В схроне нет места'); return; }
      if (pay(price)) { Object.assign(it, spot); profile.stash.push(it); }
      break;
    }
    case 'buyatt': if (pay(ATTS[y].price)) { const g = profile.equip[x]; g.own[y] = g.att[y] = true; } break;
    case 'att': { const g = profile.equip[x]; if (g.att[y]) delete g.att[y]; else g.att[y] = true; Snd.click(); break; }
    case 'camo': if (!profile.camos.includes(x)) { if (!pay(CAMOS[x].price)) return; profile.camos.push(x); } profile.camo = x; break;
    case 'sellloot':
      for (let i = profile.stash.length - 1; i >= 0; i--) if (ITEMS[profile.stash[i].id].type === 'loot') { profile.money += sellValue(profile.stash[i]); profile.stash.splice(i, 1); }
      Snd.ding(); break;
    case 'starter': {
      const kit = [loadedGun('ak'), newItem('a545', 30), newItem('a545', 30), newItem('bandage')];
      for (const it of kit) stow([stashCont()], it);
      break;
    }
    case 'play': startGame(); return;
    case 'settings': openSettings(); return;
    case 'closesettings': closeSettings(); return;
    case 'reset':
      if (confirm('Стереть деньги, снаряжение и статистику?')) {
        try { localStorage.removeItem('promzona_v2'); } catch (e) {}
        profile = defaults(); save(); resize(); Snd.volume(profile.settings.vol); closeSettings(); renderMenu();
      }
      return;
    case 'resume': resumeGame(); return;
    case 'abandon': $('pause').classList.add('hidden'); endRaid(false); return;
    case 'tomenu': openMenu(); return;
  }
  save(); renderMenu();
}
addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  Snd.init(); b.blur(); act(b.dataset.act);
});

// ================= СОСТОЯНИЯ =================
function setCursor(hidden) { document.body.classList.toggle('playing', hidden); }
function startGame() {
  if (!profile.equip.primary && !profile.equip.secondary && !confirm('Вы идёте в рейд без оружия. Продолжить?')) return;
  $('menu').classList.add('hidden'); $('result').classList.add('hidden'); $('tab').innerHTML = '';
  canvas.classList.remove('blur');
  newRaid();
  state = 'play'; setCursor(true);
}
function pauseGame() { if (invOpen) closeInv(); state = 'pause'; setCursor(false); mouse.down = false; $('pause').classList.remove('hidden'); }
function resumeGame() { $('pause').classList.add('hidden'); $('settings').classList.add('hidden'); for (const k in keys) keys[k] = false; state = 'play'; setCursor(true); }
function endRaid(success) {
  const p = player;
  if (invOpen) closeInv();
  state = 'result'; setCursor(false); mouse.down = false;
  const loot = [...p.eq.pockets.flat(), ...(p.eq.backpack ? p.eq.backpack.items : [])];
  const value = loot.reduce((s, i) => s + sellValue(i), 0);
  profile.stats.kills += p.kills;
  if (success) { profile.equip = p.eq; profile.stats.extracted++; profile.stats.value += value; }
  else profile.stats.deaths++;
  save();
  const list = loot.map(i => `<div class="stat"><span>${ITEMS[i.id].n}${i.q ? ' ×' + i.q : ''}</span><b>${fmt(sellValue(i))}</b></div>`).join('');
  $('result').innerHTML = `<div class="box"><h2 style="color:${success ? '#93b87c' : '#b9493d'}">${success ? 'ВЫ ВЫШЛИ' : 'ПОТЕРЯН В РЕЙДЕ'}</h2>
    ${success ? (list || '<p>Карманы пусты.</p>') + `<p>Оценка скупщика: <b style="color:#d9c788">${fmt(value)}</b></p>` : '<p>Всё, что было при вас, осталось в промзоне. Схрон не пострадал.</p>'}
    <div class="stat"><span>Устранено</span><b>${p.kills}</b></div><div class="stat"><span>Время в рейде</span><b>${Math.floor(raidTime / 60)} мин ${Math.floor(raidTime % 60)} с</b></div>
    <button class="btn" data-act="tomenu">В УБЕЖИЩЕ</button></div>`;
  $('result').classList.remove('hidden');
}
function openMenu() {
  state = 'menu'; setCursor(false); player = null; shake = 0; search = null; mapOpen = false; exits = [];
  resetWorld();
  canvas.classList.add('blur');
  $('result').classList.add('hidden'); $('pause').classList.add('hidden'); $('menu').classList.remove('hidden');
  renderMenu();
}
let last = performance.now(), frame = 0;
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now; frame++;
  if (state !== 'pause') clock += dt;
  if (state === 'play') update(dt);
  else if (state === 'menu') updateDemo(dt);
  else if (state === 'result') updateFx(dt);
  if (state !== 'menu' || frame % 2 === 0) render();
  if (state === 'menu' && tab === 'character') drawPreview();
  requestAnimationFrame(loop);
}
resize();
openMenu();
requestAnimationFrame(loop);
