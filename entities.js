/* ПРОМЗОНА — часть игры. Порядок загрузки: world.js -> audio.js -> entities.js -> main.js (main последним: в нём старт). */

"use strict";

// ================= ПРЕДМЕТЫ =================
const ITEMS = {
  ak:  { n: 'АК-74', w: 4, h: 2, kg: 3.6, v: 18000, type: 'gun' },
  a545: { n: '5.45×39', w: 1, h: 1, kg: 0.012, v: 30, type: 'ammo', stack: 60 },
  bandage: { n: 'Бинт', w: 1, h: 1, kg: 0.1, v: 400, type: 'med', heal: 25 },
  medkit:  { n: 'Аптечка', w: 1, h: 2, kg: 0.7, v: 1600, type: 'med', heal: 65 },
  plate:   { n: 'Бронепластина', w: 2, h: 2, kg: 3.0, v: 2500, type: 'plate' },
  nade:    { n: 'Ф-1', w: 1, h: 1, kg: 0.6, v: 1800, type: 'nade' },
  b47:   { n: 'Шлем 6Б47', w: 2, h: 2, kg: 1.5, v: 6000, type: 'helmet', prot: 0.65 },
  altyn: { n: '«Алтын»', w: 2, h: 2, kg: 4.0, v: 16000, type: 'helmet', prot: 0.4 },
  b23:   { n: '6Б23', w: 3, h: 3, kg: 7.5, v: 9000, type: 'armor', dur: 70, absorb: 0.45 },
  b45:   { n: '6Б45', w: 3, h: 4, kg: 12.5, v: 24000, type: 'armor', dur: 120, absorb: 0.62 },
  sack:    { n: 'Вещмешок', w: 2, h: 2, kg: 0.6, v: 1500, type: 'bag', grid: [3, 3] },
  tac:     { n: 'Тактический', w: 3, h: 3, kg: 1.3, v: 5500, type: 'bag', grid: [4, 5] },
  assault: { n: 'Штурмовой', w: 3, h: 4, kg: 1.9, v: 11000, type: 'bag', grid: [5, 5] },
  tourist: { n: 'Туристический', w: 4, h: 4, kg: 3.0, v: 22000, type: 'bag', grid: [6, 7] },
  can:     { n: 'Тушёнка', w: 1, h: 1, kg: 0.45, v: 350, type: 'loot' },
  tape:    { n: 'Изолента', w: 1, h: 1, kg: 0.3, v: 250, type: 'loot' },
  wire:    { n: 'Провода', w: 1, h: 2, kg: 1.4, v: 700, type: 'loot' },
  dosim:   { n: 'Дозиметр', w: 1, h: 2, kg: 0.8, v: 1900, type: 'loot' },
  radio:   { n: 'Радиоприёмник', w: 2, h: 2, kg: 3.2, v: 2200, type: 'loot' },
  chain:   { n: 'Зол. цепь', w: 1, h: 1, kg: 0.25, v: 3200, type: 'loot' },
  gpu:     { n: 'Видеокарта', w: 2, h: 1, kg: 1.1, v: 5600, type: 'loot' },
  folder:  { n: 'Секр. папка', w: 2, h: 1, kg: 0.5, v: 8500, type: 'loot' },
  fuel:    { n: 'Канистра', w: 2, h: 3, kg: 11, v: 4500, type: 'loot' },
  tools:   { n: 'Инструменты', w: 3, h: 2, kg: 12, v: 4000, type: 'loot' },
  battery: { n: 'Аккумулятор', w: 3, h: 2, kg: 16, v: 6500, type: 'loot' }
};
// ox, oy — положение оружия относительно бойца; gx, fx — рукоять и цевьё
const WEAPONS = {
  ak:  { ammo: 'a545', dmg: 34, edmg: 17, rate: 0.1, auto: true, mag: 30, reload: 2.4, spread: 0.014, pellets: 1, noise: 1150, speed: 2000, ox: -3, oy: 6, gx: 19, gy: 5, fx: 35, len: 55, muz: 55, slots: ['sup', 'light', 'laser', 'optic'] },
};
const ATTS = { sup: { n: 'Глушитель', price: 4500 }, light: { n: 'Тактический фонарь', price: 1800 }, laser: { n: 'ЛЦУ', price: 2600 }, optic: { n: 'Оптика', price: 6200 } };
const CAMOS = {
  olive:    { n: 'Олива', price: 0, c: ['#4d5237', '#3f442f', '#5b603f'], stealth: 1 },
  multicam: { n: 'Мультикам', price: 3500, c: ['#776b4c', '#4b5236', '#9a8d68'], stealth: 0.93 },
  flectarn: { n: 'Флектарн', price: 5000, c: ['#4c5233', '#222719', '#6b4c2e'], stealth: 0.88, dots: true },
  night:    { n: 'Ночной', price: 8000, c: ['#252a2e', '#14171a', '#343b40'], stealth: 0.8 }
};

// ================= ОРУЖИЕ =================
// масштаб иконки для толщины линий (1 px = 1/GUN_S единиц оружия)
let GUN_S = 1;
const GUN_EDGE = '#070809';
// АК-74 сбоку: начало координат — затыльник приклада, ствол вдоль +x, верх профиля — -y
function drawWeapon(g, id, att, pump) {
  const A = att || {};
  const S = (y0, y1, ...c) => lin(g, 0, y0, 0, y1, ...c);
  const OL = 1.2 / GUN_S, DL = 0.8 / GUN_S;   // контур 1.2 px, деталь 0.8 px
  const P = (pts, f, s) => poly(g, pts, f, s, OL);
  const RECT = (x0, y0, x1, y1, f, s) => poly(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, s, OL);
  const L = (x0, y0, x1, y1, c) => line(g, x0, y0, x1, y1, c, DL);
  const PL = (pts, c) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = c; g.lineWidth = OL; g.lineJoin = 'miter'; g.stroke(); };
  const steel = S(-3, 3, '#8a9096', '#3b3f44', '#15171a');
  const steelHi = S(-3, 1, '#a2a8ad', '#55595e', '#1d1f22');
  const steelD = S(-3, 3, '#50565b', '#2a2e32', '#111214');
  const blue = S(-2, 2, '#4b5055', '#26292d', '#0c0d0e');
  const wood = S(-4, 4, '#b07a3f', '#704820', '#3a2310');
  const woodD = S(-4, 4, '#86572a', '#4d2f14', '#26160a');
  const mag = S(0, 12, '#43474b', '#222528', '#0b0c0d');
  // приклад (дерево) и затыльник
  P([[0, -3.9], [1.9, -3.6], [1.9, 3.6], [0, 3.9]], '#101112', GUN_EDGE);
  P([[1.9, -3.5], [9.5, -3.0], [14.0, -2.3], [14.2, 1.6], [11, 2.8], [1.9, 3.6]], wood, '#1a0f06');
  L(3, -2.6, 12.6, -1.9, 'rgba(255,225,180,.28)');
  L(3, 1.4, 12, 2.0, 'rgba(20,10,4,.45)');
  // пистолетная рукоять и спусковая скоба
  P([[17.0, 2.8], [21.6, 2.8], [20.4, 9.6], [16.5, 9.6]], woodD, '#170d05');
  L(18.2, 4.2, 19.8, 8.6, 'rgba(0,0,0,.35)');
  PL([[20.6, 3.0], [21.2, 5.0], [23.6, 5.0], [24.2, 3.0]], '#16181a');
  P([[22.2, 3.2], [22.8, 3.2], [22.5, 4.5]], '#0c0d0e');
  // ствольная коробка: крышка, рёбра жёсткости, прицельная колодка
  P([[13.4, -2.6], [31.4, -2.8], [31.4, 2.8], [13.4, 2.9]], steel, GUN_EDGE);
  P([[13.6, -3.5], [30.0, -3.6], [30.2, -2.6], [13.8, -2.5]], steelHi, GUN_EDGE);
  L(14.2, -3.1, 29.4, -3.2, 'rgba(255,255,255,.3)');
  for (let i = 0; i < 5; i++) L(16 + i * 2.8, -1.9, 16 + i * 2.8, 1.9, '#15171a');
  L(13.4, 1.0, 31, 1.0, 'rgba(0,0,0,.35)');
  P([[13.4, -4.3], [15.8, -4.3], [15.8, -3.4], [13.4, -3.4]], steelD, GUN_EDGE);
  P([[14.2, -5.4], [15.6, -5.4], [15.4, -4.3], [14.4, -4.3]], steelD, GUN_EDGE);
  RECT(22.8, 2.6, 28.6, 3.2, '#15171a');
  // изогнутый рожок 5.45
  P([[23.4, 2.8], [28.6, 2.8], [31.4, 8.4], [32.6, 11.8], [30.4, 12.4], [29.0, 9.2], [25.6, 5.6], [23.4, 4.6]], mag, GUN_EDGE);
  L(26.2, 5.4, 28.8, 9.2, '#0a0b0c');
  L(27.9, 6.4, 30.4, 10.8, '#0a0b0c');
  L(24.2, 3.6, 28.2, 4.0, 'rgba(255,255,255,.18)');
  // газоотводная трубка и газоблок
  RECT(31.4, -4.0, 44.0, -3.1, steelD, GUN_EDGE);
  P([[42.4, -4.4], [44.6, -4.4], [44.6, -2.4], [42.4, -2.4]], steelD, GUN_EDGE);
  // деревянное цевьё с пальцевыми вырезами
  P([[31.4, -3.0], [42.6, -2.9], [43.2, -2.0], [43.2, 2.2], [42.6, 2.9], [31.4, 3.0]], wood, '#1a0f06');
  for (let i = 0; i < 3; i++) L(33.2 + i * 3.4, -2.5, 33.2 + i * 3.4, 2.4, 'rgba(30,15,4,.55)');
  L(31.8, -2.0, 42.2, -2.0, 'rgba(255,225,180,.22)');
  // ствол, мушка на стойке
  RECT(43.2, -1.1, 49.4, 1.1, blue, GUN_EDGE);
  P([[44.8, -5.0], [46.4, -5.0], [46.4, -2.6], [44.8, -2.6]], steelD, GUN_EDGE);
  P([[44.4, -2.9], [46.8, -2.9], [46.8, -2.4], [44.4, -2.4]], steelD, GUN_EDGE);
  // ДТК (скрыт под глушителем)
  if (!A.sup) {
    P([[49.0, -2.4], [54.2, -2.7], [55.2, -2.0], [55.2, 2.0], [54.2, 2.7], [49.0, 2.4]], steel, GUN_EDGE);
    for (const x of [50.6, 52.2, 53.8]) L(x, -2.5, x, 2.5, '#070808');
  }
  // обвесы
  const M = { light: [32.5, 2.6, 8, 2.8], laser: [40.5, 2.6, 5, 2.8], ax: 0, hh: 2.6 };
  if (A.optic) {
    RECT(16.0, -5.2, 17.6, -3.2, '#1b1d1f', GUN_EDGE);
    RECT(24.6, -5.2, 26.2, -3.2, '#1b1d1f', GUN_EDGE);
    P([[14.2, -7.6], [30.4, -7.8], [30.4, -5.2], [14.2, -5.2]], S(-8, -5, '#5b6063', '#2a2d30', '#121315'), GUN_EDGE);
    P([[30.4, -8.6], [33.6, -8.6], [33.8, -4.4], [30.4, -4.4]], steelD, GUN_EDGE);
    P([[33.6, -8.0], [34.0, -8.0], [34.0, -5.0], [33.6, -5.0]], '#4f7383');
    P([[10.8, -7.0], [14.4, -7.3], [14.4, -5.0], [10.8, -4.8]], '#0d0e0f', GUN_EDGE);
  }
  if (A.light) {
    const [x, y, w, h] = M.light;
    RECT(x, y, x + w, y + h, S(y, y + h, '#6c7173', '#2a2d2f'), GUN_EDGE);
    RECT(x + w, y + 0.2, x + w + 1.2, y + h - 0.2, '#1d1f21', GUN_EDGE);
    RECT(x + w + 1.2, y + h * 0.25, x + w + 1.5, y + h * 0.75, '#efe6c6');
  }
  if (A.laser) {
    const [x, y, w, h] = M.laser;
    RECT(x, y, x + w, y + h, S(y, y + h, '#3d4246', '#17191b'), GUN_EDGE);
    RECT(x + 0.8, y - 0.6, x + w - 0.8, y, '#0b0c0d');
    RECT(x + w, y + h * 0.3, x + w + 0.9, y + h * 0.7, '#b1302a');
  }
  if (A.sup) {
    // глушитель на дуло: посадка на срез ствола
    const x0 = 54, len = 14, ax = M.ax, hh = M.hh;
    P([[x0, ax - hh], [x0 + len - 1.4, ax - hh + 0.3], [x0 + len, ax - hh + 1], [x0 + len, ax + hh - 1], [x0 + len - 1.4, ax + hh - 0.3], [x0, ax + hh]], S(ax - hh, ax + hh, '#5a5f63', '#26292c', '#0b0c0d'), GUN_EDGE);
    for (let i = 1; i < 4; i++) L(x0 + i * len / 4, ax - hh + 0.6, x0 + i * len / 4, ax + hh - 0.6, '#080909');
    RECT(x0 - 0.4, ax - hh + 0.5, x0 + 0.6, ax + hh - 0.5, '#0d0e0f');
  }
}

// АК-74 в руках: вид сверху вдоль оси взгляда (начало координат — как у drawWeapon)
// вид сверху: сплющенный кадр АК (без магазина и рукояти), обрезанный по контуру и с вырезанным фоном
const AK_TOP_PNG = new Image();
AK_TOP_PNG.src = 'assets/ak74_top.png';
let AK_TOP = null;
function akTopSprite() {
  if (AK_TOP) return AK_TOP;
  if (!AK_TOP_PNG.complete || !AK_TOP_PNG.naturalWidth) return null;
  const sw = AK_TOP_PNG.naturalWidth, sh = AK_TOP_PNG.naturalHeight;
  const src = mk(sw, sh), sg = src.getContext('2d');
  sg.drawImage(AK_TOP_PNG, 0, 0);
  const px = sg.getImageData(0, 0, sw, sh), d = px.data;
  const br = d[0], bgc = d[1], bb = d[2];
  const rows = new Uint32Array(sh), cols = new Uint32Array(sw);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = (y * sw + x) * 4;
    const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bgc) + Math.abs(d[i + 2] - bb);
    if (dist < 40) d[i + 3] = 0;
    else if (dist < 70) d[i + 3] = Math.round(d[i + 3] * (dist - 40) / 30);
    if (d[i + 3] > 20) { rows[y]++; cols[x]++; }
  }
  sg.putImageData(px, 0, 0);
  // границы по строкам и столбцам с заметной плотностью (фоновый шум отсекается)
  const rowMin = sw * 0.02, colMin = sh * 0.03;
  let y0 = 0, y1 = sh - 1, x0 = 0, x1 = sw - 1;
  while (y0 < sh && rows[y0] < rowMin) y0++;
  while (y1 > y0 && rows[y1] < rowMin) y1--;
  while (x0 < sw && cols[x0] < colMin) x0++;
  while (x1 > x0 && cols[x1] < colMin) x1--;
  if (x1 <= x0 || y1 <= y0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const out = mk(bw, bh), og = out.getContext('2d');
  og.drawImage(src, x0, y0, bw, bh, 0, 0, bw, bh);
  AK_TOP = { c: out, w: bw, h: bh };
  return AK_TOP;
}
function drawWeaponTop(g, id, att, pump) {
  const A = att || {};
  // металл и дерево с поперечной объёмной тенью (вид сверху: свет сверху, тень по краям)
  const steel = lin(g, 0, -3, 0, 3, '#7d8488', '#4a5055', '#1d2023');
  const steelD = lin(g, 0, -2, 0, 2, '#5a6064', '#2c3034', '#121416');
  const blue = lin(g, 0, -1, 0, 1, '#4c5156', '#25282c', '#0c0d0f');
  const wood = lin(g, 0, -3, 0, 3, '#5e3a1b', '#a86f38', '#c58e52', '#6b4220', '#2e1c0d');
  const woodD = lin(g, 0, -3, 0, 3, '#3a2310', '#6a4220', '#3a2310');
  const polyD = lin(g, 0, -2, 0, 2, '#4a4e50', '#2a2d2f', '#101213');
  const P = (pts, f, s) => poly(g, pts, f, s, 0.5);
  const RECT = (x0, y0, x1, y1, f, s) => poly(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, s, 0.5);
  const L = (x0, y0, x1, y1, c, w) => line(g, x0, y0, x1, y1, c, w || 0.5);
  const dot = (x, y, r, c) => ellipse(g, x, y, r, r, c);
  const can = (x0, hh, len) => {
    P([[x0, -hh], [x0 + len - 1.4, -hh + 0.3], [x0 + len, -hh + 1], [x0 + len, hh - 1], [x0 + len - 1.4, hh - 0.3], [x0, hh]], steel, GUN_EDGE);
    for (let i = 1; i < 4; i++) L(x0 + i * len / 4, -hh + 0.5, x0 + i * len / 4, hh - 0.5, '#080909', 0.6);
  };
  const lightT = ([x, y, w, h]) => {
    RECT(x, y, x + w, y + h, steelD, GUN_EDGE);
    RECT(x + w, y + 0.2, x + w + 1.0, y + h - 0.2, '#1d1f21', GUN_EDGE);
    RECT(x + w + 1.0, y + h * 0.25, x + w + 1.3, y + h * 0.75, '#efe6c6');
  };
  const laserT = ([x, y, w, h]) => {
    RECT(x, y, x + w, y + h, polyD, GUN_EDGE);
    RECT(x + w, y + h * 0.3, x + w + 0.8, y + h * 0.7, '#b1302a');
    L(x + w + 0.8, y + h / 2, x + w + 26, y + h / 2, 'rgba(255,50,40,.35)', 0.6);
  };
  // оптика: кольца и труба на крышке ствольной коробки
  const optic = (x0, x1, hh) => {
    RECT(x0 + 4, -hh - 0.6, x0 + 5.6, hh + 0.6, '#1b1d1f');
    RECT(x0 + 10, -hh - 0.6, x0 + 11.6, hh + 0.6, '#1b1d1f');
    P([[x0, -hh + 0.4], [x1 - 3.4, -hh + 0.4], [x1 - 3.4, hh - 0.4], [x0, hh - 0.4]], steel, GUN_EDGE);
  };
  // АК: готовый кадр сверху (сплющенный по высоте, по длине = оружию), поверх него только обвесы
  const spr = id === 'ak' ? akTopSprite() : null;
  if (spr) {
    g.drawImage(spr.c, 0, -3.5, WEAPONS.ak.len + 2, 7);
    if (A.optic) optic(14.2, 33.8, 2.4);
    if (A.light) lightT(MNT_TOP.light);
    if (A.laser) laserT(MNT_TOP.laser);
    if (A.sup) can(WEAPONS.ak.muz - 1, 2.4, 14);
    return;
  }
  // приклад: затыльник, щека с прорезью, сужение к ресиверу
  P([[0.6, -2.5], [13.6, -2.0], [13.6, 2.0], [0.6, 2.5]], wood, '#1a0f06');
  RECT(0, -2.7, 1.2, 2.7, '#0b0c0d', GUN_EDGE);
  L(3, -1.4, 11, -1.1, 'rgba(255,230,190,.25)', 0.5);
  L(4, 0.5, 10, 0.6, woodD, 0.7);
  // ресивер: крышка с рёбрами жёсткости и заклёпками
  RECT(13.4, -3.0, 31.4, 3.0, steel, GUN_EDGE);
  L(13.8, -2.2, 31, -2.2, 'rgba(255,255,255,.28)', 0.5);
  L(13.8, 2.2, 31, 2.2, 'rgba(0,0,0,.45)', 0.5);
  L(13.8, 0, 31, 0, 'rgba(0,0,0,.35)', 0.4);
  for (const x of [16.5, 27.5, 29.5]) for (const y of [-1.7, 1.7]) dot(x, y, 0.45, '#101214');
  // задняя мушка (прицельная колодка) и рычаг взвода
  RECT(15.4, -2.1, 18.4, 2.1, steelD, GUN_EDGE);
  RECT(16.2, -1.0, 17.6, 1.0, '#0b0c0d');
  RECT(21.4, 2.9, 23.6, 4.0, steelD, GUN_EDGE);   // рукоять перезарядки
  // газовый блок и трубка
  RECT(31.2, -1.8, 33.4, 1.8, steelD, GUN_EDGE);
  RECT(33.2, -0.9, 43.2, 0.9, steelD, GUN_EDGE);
  L(34, -0.5, 42, -0.5, 'rgba(255,255,255,.22)', 0.4);
  // цевьё: деревянная накладка с рёбрами и вентиляцией, закруглённый торец
  P([[31.4, -2.9], [41.4, -2.7], [42.9, -2.0], [42.9, 2.0], [41.4, 2.7], [31.4, 2.9]], wood, '#1a0f06');
  for (const x of [33.2, 35.6, 38]) L(x, -2.4, x, 2.4, woodD, 0.9);
  for (const x of [34.4, 36.8, 39.2]) L(x, -1.3, x - 0.5, 1.3, 'rgba(20,10,3,.6)', 0.6);
  // мушка с ушками, ствол
  P([[42.6, -2.1], [44.4, -2.1], [44.4, 2.1], [42.6, 2.1]], steelD, GUN_EDGE);
  RECT(43.0, -1.6, 44.0, 1.6, steelD);
  RECT(44.2, -0.8, 49.6, 0.8, blue, GUN_EDGE);
  // дульный тормоз: расширение с прорезями
  if (!A.sup) {
    P([[49.4, -1.6], [55.2, -1.9], [55.2, 1.9], [49.4, 1.6]], steel, GUN_EDGE);
    for (const x of [50.6, 52.4, 54.2]) L(x, -2.0, x, 2.0, '#060707', 0.7);
  }
  if (A.optic) optic(14.2, 33.8, 2.4);
  if (A.light) lightT(MNT_TOP.light);
  if (A.laser) laserT(MNT_TOP.laser);
  if (A.sup) can(WEAPONS.ak.muz - 1, 2.4, 14);
}
const MNT_TOP = {
  light: [32.5, 2.6, 8, 1.8],
  laser: [40.5, -4.4, 5, 1.8]
};

const muzzleDist = (id, att) => WEAPONS[id].ox + WEAPONS[id].muz + (att && att.sup ? 13 : 0);

// ================= МОДЕЛЬ БОЙЦА =================
// кисть в тактической перчатке: ладонь, ориентированная по предплечью
function glove(g, x, y, a) {
  g.save(); g.translate(x, y); g.rotate(a);
  poly(g, [[-2.0, -1.6], [1.6, -1.7], [2.5, -0.8], [2.5, 0.8], [1.6, 1.7], [-2.0, 1.6]], '#2a281f', '#0a0a07', 0.5);
  line(g, -1.2, -1.0, 1.0, -1.0, 'rgba(255,255,255,.12)', 0.5);
  g.restore();
}
function drawSoldier(g, u) {
  const look = u.look, w = u.w ? WEAPONS[u.w] : null, sp = Math.hypot(u.vx, u.vy), amt = Math.min(1, sp / 100);
  const rel = sp > 5 ? angDiff(Math.atan2(u.vy, u.vx), u.a) : 0;
  const sw = Math.sin(u.walk) * amt, dx = Math.cos(rel) * sw * 10, dy = Math.sin(rel) * sw * 7;
  const cloth = camoPattern(look.camo, look.dots);
  const long = !!w, kick = u.kick * u.kick * (long ? 5 : 3);
  g.save(); g.translate(u.x, u.y);
  blotch(g, 2, 3, 27, 'rgba(0,0,0,.6)');
  g.rotate(u.a); g.lineCap = 'round'; g.lineJoin = 'round';
  // ноги: боевая стойка, левая впереди
  for (const [s, side, bx] of [[1, -1, 3], [-1, 1, -6]]) {
    const fx = bx + dx * s, fy = side * 7.5 + dy * s;
    line(g, -4, side * 5.5, fx, fy, '#0b0c09', 9.2);
    line(g, -4, side * 5.5, fx, fy, cloth, 7.6);
    ellipse(g, fx + 3, fy, 6.2, 3.9, '#171612', side * 0.18); ellipse(g, fx + 5, fy - 0.6, 2.6, 1.7, '#302e27');
  }
  const twist = (long ? 0.45 : 0.04) + sw * 0.05 + u.kick * 0.05;
  const tc = Math.cos(twist), ts = Math.sin(twist);
  const tp = (x, y) => [x * tc - y * ts - kick * 0.35, x * ts + y * tc];
  // рюкзак и корпус
  g.save(); g.translate(-kick * 0.35, 0); g.rotate(twist);
  const ps = { sack: [8, 14], tac: [11, 18], assault: [13, 21], tourist: [19, 25] }[look.pack];
  if (ps) {
    const [pw, ph] = ps, px = -6 - pw;
    g.beginPath(); rr(g, px, -ph / 2, pw, ph, 5); g.fillStyle = cloth; g.fill();
    g.fillStyle = lin(g, px, -ph / 2, px + pw, ph / 2, 'rgba(255,255,255,.07)', 'rgba(0,0,0,.6)'); g.fill();
    g.strokeStyle = '#0f100b'; g.lineWidth = 0.9; g.stroke();
    rrect(g, px + 1.5, -ph / 4, pw * 0.45, ph / 2, 2.5, 'rgba(0,0,0,.25)', 'rgba(0,0,0,.55)');
    line(g, px + pw * 0.68, -ph / 2 + 2, px + pw * 0.68, ph / 2 - 2, '#1b1c13', 1.4);
    if (look.pack === 'tourist') { rrect(g, px - 5, -ph / 2 + 1, 7, ph - 2, 3.5, lin(g, px - 5, 0, px + 2, 0, '#22271c', '#4a503c', '#22271c'), '#0c0d09'); line(g, px - 5, -6, px + 2, -6, '#0c0d09', 1.2); line(g, px - 5, 6, px + 2, 6, '#0c0d09', 1.2); }
  }
  g.beginPath(); g.moveTo(-7, -13); g.bezierCurveTo(-2, -18, 6, -16, 6, -10); g.bezierCurveTo(8, -4, 8, 4, 6, 10);
  g.bezierCurveTo(6, 16, -2, 18, -7, 13); g.bezierCurveTo(-10, 6, -10, -6, -7, -13); g.closePath();
  g.fillStyle = cloth; g.fill();
  g.fillStyle = lin(g, 0, -17, 0, 17, 'rgba(0,0,0,.35)', 'rgba(255,255,255,.05)', 'rgba(0,0,0,.5)'); g.fill();
  g.strokeStyle = '#0b0c09'; g.lineWidth = 0.8; g.stroke();
  const vc = look.armor === 'b45' ? '#2f342b' : look.armor === 'b23' ? '#39402c' : '#40392a';
  if (look.armor) rrect(g, -8.5, -11, 16, 22, 4.5, lin(g, -8, -11, 8, 11, '#4d523b', vc, '#181b13'), '#0e0f0a');
  for (const s of [-1, 1]) line(g, -7, s * 7.5, 5, s * 7.5, vc, 3);
  for (const y of [-10, -3.3, 3.4]) rrect(g, 4.5, y, 5, 6.2, 1.4, lin(g, 4, y, 10, y + 6, '#57523c', vc, '#1e1c14'), '#100f0a');
  if (look.band) rrect(g, -3.5, -16.5, 6, 3.6, 1.2, look.band);
  g.restore();
  // руки: плечи -> локоть -> кисть; локоть близко к корпусу, без суставов-кружков
  const Lsh = tp(2, -11), Rsh = tp(-1, 9);
  const taper = (a, b, wa, wb) => {
    const dx_ = b[0] - a[0], dy_ = b[1] - a[1], l = Math.hypot(dx_, dy_) || 1, nx = -dy_ / l, ny = dx_ / l;
    return [[a[0] + nx * wa, a[1] + ny * wa], [b[0] + nx * wb, b[1] + ny * wb], [b[0] - nx * wb, b[1] - ny * wb], [a[0] - nx * wa, a[1] - ny * wa]];
  };
  // изогнутая рука: два сужающихся сегмента, локоть смещён на bend
  const arm = (S_, H_, wa, wb, bend) => {
    const mx = (S_[0] + H_[0]) / 2, my = (S_[1] + H_[1]) / 2;
    const ex = H_[0] - S_[0], ey = H_[1] - S_[1], l = Math.hypot(ex, ey) || 1;
    const E = [mx - ey / l * bend, my + ex / l * bend], wm = (wa + wb) / 2;
    poly(g, taper(S_, E, wa, wm), cloth, '#0b0c09', 0.5);
    poly(g, taper(E, H_, wm, wb), cloth, '#0b0c09', 0.5);
    return Math.atan2(H_[1] - E[1], H_[0] - E[0]);
  };
  let gun = null, rear, fore;
  if (w) {
    gun = [w.ox - kick, w.oy];
    rear = [gun[0] + w.gx, gun[1] + 0.6];   // правая кисть — на пистолетной рукояти у приклада
    fore = [gun[0] + w.fx, gun[1] + 0.4];   // левая кисть — под цевьём
    if (u.reload > 0) {
      const k = Math.sin(clamp(1 - u.reload / u.reloadMax, 0, 1) * Math.PI);
      const tx = 24, ty = gun[1] + 5;
      fore = [fore[0] + (tx - fore[0]) * k + Math.sin(u.reload * 16) * 1.2, fore[1] + (ty - fore[1]) * k];
    }
    const aL = arm(Lsh, fore, 2.3, 1.7, 2.5);   // левая рука: перед грудью, ДО оружия
    glove(g, fore[0], fore[1], aL);
    const aR = arm(Rsh, rear, 2.6, 1.8, 1.2);   // правая рука: короткая, у правого бока
    g.save(); g.translate(gun[0], gun[1]); drawWeaponTop(g, u.w, u.att, u.pumpX); g.restore();
    glove(g, rear[0], rear[1], aR);
  } else {
    // без оружия руки опущены вдоль корпуса
    const rH = [1 - dx * 0.4, 14], lH = [3 + dx * 0.4, -14];
    const aR = arm(Rsh, rH, 2.6, 1.8, 1.2), aL = arm(Lsh, lH, 2.3, 1.7, -1.2);
    glove(g, rH[0], rH[1], aR);
    glove(g, lH[0], lH[1], aL);
  }
  // голова наклонена к прикладу
  const hx = -0.5 - kick * 0.25, hy = long ? 0.8 : 0, h = look.helmet;
  ellipse(g, hx + 0.8, hy + 1, 8, 7.6, 'rgba(0,0,0,.45)');
  const dome = (a, b, c, rx, ry) => { const gr = g.createRadialGradient(hx + 1.5, hy - 2.8, 0.5, hx, hy, rx + 1); gr.addColorStop(0, a); gr.addColorStop(0.55, b); gr.addColorStop(1, c); ellipse(g, hx, hy, rx, ry, gr); };
  if (h === 'b47') {
    dome(look.camo[2], look.camo[0], '#14160e', 8.4, 7.9);
    g.globalAlpha = 0.45; ellipse(g, hx, hy, 7.6, 7.2, cloth); g.globalAlpha = 1;
    line(g, hx - 5.5, hy - 5, hx - 5.5, hy + 5, '#191b12', 1.5); rrect(g, hx + 5.5, hy - 2, 2.6, 4, 0.8, '#12130d');
    blotch(g, hx + 1.5, hy - 3, 4, 'rgba(255,255,220,.14)');
  } else if (h === 'altyn') {
    dome('#878c7e', '#434939', '#141712', 9.4, 8.8);
    g.strokeStyle = '#121410'; g.lineWidth = 2.4; g.beginPath(); g.arc(hx, hy, 7.6, -0.9, 0.9); g.stroke();
    g.strokeStyle = '#647780'; g.lineWidth = 1; g.beginPath(); g.arc(hx, hy, 7.6, -0.6, 0.6); g.stroke();
    for (const s of [-1, 1]) ellipse(g, hx, hy + s * 7.2, 1.6, 1.3, '#181a13');
  } else if (h === 'cap') {
    ellipse(g, hx + 6, hy, 3.6, 4.4, '#1d1c17'); dome('#5d5546', '#38332a', '#15130f', 6.8, 6.5); ellipse(g, hx, hy, 1, 1, '#1b1813');
  } else if (h === 'balaclava') {
    dome('#44423f', '#22201f', '#0b0a0a', 7, 6.6); ellipse(g, hx + 5, hy, 1.5, 3.6, '#8c6a55');
    for (const s of [-1.5, 1.5]) ellipse(g, hx + 5.6, hy + s, 0.6, 0.6, '#140e0b');
  } else {
    dome('#4d504a', '#2b2d2a', '#101110', 7.1, 6.8);
    for (let i = -2; i <= 2; i++) line(g, hx - 5, hy + i * 2.1, hx + 4, hy + i * 1.6, 'rgba(0,0,0,.28)', 0.6);
  }
  g.restore();
}

function lookOf(eq, camo) {
  const c = CAMOS[camo];
  return { camo: c.c, dots: c.dots, helmet: eq.helmet ? eq.helmet.id : 'beanie', armor: eq.armor && eq.armor.id, pack: eq.backpack && eq.backpack.id };
}
function syncUnit(u) {
  const gun = u.eq[u.slot];
  u.w = gun ? gun.id : null; u.att = gun ? gun.att : {};
  Object.assign(u.look, { helmet: u.eq.helmet ? u.eq.helmet.id : u.hat, armor: u.eq.armor && u.eq.armor.id, pack: u.eq.backpack && u.eq.backpack.id });
}

// ================= ИКОНКИ ПРЕДМЕТОВ =================
const iconCache = {};
// боковая иконка АК-74 (нарисована для игры): фон делаем прозрачным по цвету угла
const AK_PNG = new Image();
AK_PNG.src = 'assets/ak74_icon.png';
function akPngIcon(W_, H_) {
  if (!AK_PNG.complete || !AK_PNG.naturalWidth) return null;
  const sw = AK_PNG.naturalWidth, sh = AK_PNG.naturalHeight;
  const src = mk(sw, sh), sg = src.getContext('2d');
  sg.drawImage(AK_PNG, 0, 0);
  const px = sg.getImageData(0, 0, sw, sh), dpx = px.data;
  const br = dpx[0], bgc = dpx[1], bb = dpx[2];
  for (let i = 0; i < dpx.length; i += 4) {
    const dist = Math.abs(dpx[i] - br) + Math.abs(dpx[i + 1] - bgc) + Math.abs(dpx[i + 2] - bb);
    if (dist < 40) dpx[i + 3] = 0;
    else if (dist < 70) dpx[i + 3] = Math.round(dpx[i + 3] * (dist - 40) / 30);
  }
  sg.putImageData(px, 0, 0);
  const out = mk(W_, H_), g = out.getContext('2d');
  const k = Math.min((W_ - 8) / sw, (H_ - 8) / sh);
  g.shadowColor = '#000c'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.drawImage(src, (W_ - sw * k) / 2, (H_ - sh * k) / 2, sw * k, sh * k);
  return out;
}
function iconURL(id, rot, att) {
  const key = id + rot + JSON.stringify(att || {});
  if (iconCache[key]) return iconCache[key];
  const d = ITEMS[id], W_ = d.w * 64, H_ = d.h * 64, base = mk(W_, H_), g = base.getContext('2d');
  // АК-74 без обвесов: показываем нарисованный PNG; с обвесами — кодовый профиль
  const hasAtt = !!(att && Object.values(att).some(Boolean));
  if (id === 'ak' && !hasAtt) {
    const png = akPngIcon(W_, H_);
    if (png) {
      let out = png;
      if (rot) { out = mk(H_, W_); const og = out.getContext('2d'); og.translate(H_, 0); og.rotate(Math.PI / 2); og.drawImage(png, 0, 0); }
      return iconCache[key] = out.toDataURL();
    }
  }
  g.shadowColor = '#000c'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.shadowColor = '#000c'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  if (d.type === 'gun') {
    const x0 = -2, x1 = WEAPONS[id].len + (att && att.sup ? 14 : 2), s = Math.min((W_ - 12) / (x1 - x0), (H_ - 8) / 16);
    // пропорциональный масштаб 1:1; толщина линий задаётся в пикселях
    g.translate(W_ / 2, H_ / 2); g.scale(s, s); g.translate(-(x0 + x1) / 2, -1.5);
    GUN_S = s; drawWeapon(g, id, att); GUN_S = 1;
  } else {
    const s = Math.min(W_, H_) / 64;
    g.translate(W_ / 2, H_ / 2); g.scale((W_ / 64) * 0.75 + s * 0.25, (H_ / 64) * 0.75 + s * 0.25);
    const R = (x, y, w, h, f, r) => rrect(g, x, y, w, h, r === undefined ? 3 : r, f, '#0b0b09', 1);
    const G = (a, b) => lin(g, -20, -20, 20, 22, a, b);
    if (d.type === 'ammo') {
      const col = { a9: '#8a6b3a', a12: '#8f2f25', a545: '#a8843c', a762: '#b08a42' }[id];
      for (let i = 0; i < 4; i++) { const x = -22 + i * 12; R(x, -10, 8, 32, lin(g, x, 0, x + 8, 0, '#4a3617', col, '#4a3617'), 2); poly(g, [[x, -10], [x + 4, id === 'a12' ? -15 : -24], [x + 8, -10]], id === 'a12' ? col : '#8b5535'); if (id === 'a12') R(x, 13, 8, 9, '#a8904e', 1); }
    } else if (d.type === 'bag') {
      const col = { sack: ['#6b6546', '#393523'], tac: ['#4c5138', '#22251a'], assault: ['#5a5140', '#2a251c'], tourist: ['#465249', '#1e2621'] }[id];
      R(-22, -24, 44, 50, G(col[0], col[1]), 12); R(-15, 0, 30, 20, G(col[0], col[1]), 6); R(-14, -18, 28, 12, 'rgba(0,0,0,.25)', 4);
      line(g, -16, -22, -16, 24, '#14150e', 3); line(g, 16, -22, 16, 24, '#14150e', 3);
      if (id === 'sack') { line(g, -12, -24, 12, -14, '#b09a68', 2.5); line(g, 12, -24, -12, -14, '#b09a68', 2.5); }
      if (id === 'tourist') R(-24, -28, 48, 12, G('#59634c', '#23281d'), 6);
    } else if (d.type === 'armor') {
      poly(g, [[-22, -24], [-9, -24], [-6, -14], [6, -14], [9, -24], [22, -24], [24, 24], [-24, 24]], G('#545c43', '#20251a'), '#0b0b09', 1);
      for (let i = 0; i < 3; i++) R(-20 + i * 14, 4, 12, 16, G('#5d5a42', '#29281c'));
      if (id === 'b45') { R(-30, -20, 9, 18, G('#545c43', '#20251a')); R(21, -20, 9, 18, G('#545c43', '#20251a')); }
    } else if (d.type === 'helmet') {
      ellipse(g, 0, 0, 24, 22, lin(g, -18, -18, 18, 20, id === 'altyn' ? '#8d9283' : '#66704a', '#181b12'));
      if (id === 'altyn') { R(-20, 0, 40, 10, '#1c2427'); line(g, -17, 4, 17, 4, '#6b828c', 2); } else { line(g, -23, 6, 23, 6, '#20240f', 4); R(-6, -20, 12, 9, '#1b1d12'); }
    } else if (id === 'medkit') { R(-24, -26, 48, 54, G('#9a3a30', '#4c1b17'), 7); R(-6, -16, 12, 36, '#d8d3c4', 1); R(-18, -4, 36, 12, '#d8d3c4', 1); R(-10, -31, 20, 6, '#555'); }
    else if (id === 'bandage') { R(-20, -16, 40, 32, G('#d6d0bd', '#8a8574'), 8); ellipse(g, -12, 0, 8, 14, '#b4ae9c'); R(0, -16, 10, 32, '#8e3329', 0); }
    else if (id === 'plate') { poly(g, [[-16, -26], [16, -26], [26, -14], [26, 26], [-26, 26], [-26, -14]], G('#66706a', '#2a302c'), '#0b0b09', 1); line(g, -15, 4, 15, 4, '#222824', 3); line(g, -12, 12, 12, 12, '#222824', 3); }
    else if (id === 'nade') { ellipse(g, 0, 6, 17, 21, G('#566240', '#1d2313')); line(g, -16, 2, 16, 2, '#1c2212', 2); line(g, -14, 13, 14, 13, '#1c2212', 2); line(g, -6, -13, -6, 26, '#1c2212', 2); line(g, 6, -13, 6, 26, '#1c2212', 2); R(-7, -24, 14, 10, '#77766a'); g.strokeStyle = '#a39a74'; g.lineWidth = 3; g.beginPath(); g.arc(-13, -21, 6, 0, TAU); g.stroke(); }
    else if (id === 'can') { ellipse(g, 0, -16, 18, 7, '#a3a69f'); R(-18, -16, 36, 36, G('#7a6644', '#41351f'), 2); R(-18, -6, 36, 16, '#76301f', 0); ellipse(g, 0, -16, 13, 4, '#787b75'); }
    else if (id === 'tape') { ellipse(g, 0, 0, 24, 24, G('#2e4a72', '#121f34')); ellipse(g, 0, 0, 11, 11, '#8d744e'); ellipse(g, 0, 0, 7, 7, '#0c0d0c'); }
    else if (id === 'wire') { g.strokeStyle = '#8a5230'; g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(i - 2, i * 5 - 10, 21, 12, i * 0.2, 0, TAU); g.stroke(); } }
    else if (id === 'dosim') { R(-18, -28, 36, 56, G('#76764e', '#36361f'), 6); R(-12, -22, 24, 17, '#8b9a7a'); line(g, -6, -9, 6, -19, '#181818', 1.5); ellipse(g, 0, 10, 10, 10, '#b4942f'); ellipse(g, 0, 10, 3, 3, '#181818'); }
    else if (id === 'radio') { R(-27, -16, 54, 40, G('#74573a', '#34251a'), 5); R(-22, -11, 28, 30, '#2a2418'); for (let i = 0; i < 5; i++) line(g, -20, -6 + i * 6, 4, -6 + i * 6, '#9a8a66', 1.5); ellipse(g, 17, -3, 6, 6, '#cbc2a6'); ellipse(g, 17, 13, 5, 5, '#999'); line(g, -16, -16, 20, -29, '#aaa', 2); }
    else if (id === 'chain') { g.strokeStyle = '#c39e43'; g.lineWidth = 4; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.ellipse(Math.cos(a) * 18, Math.sin(a) * 18, 7, 4, a + (i % 2 ? 1.6 : 0.8), 0, TAU); g.stroke(); } }
    else if (id === 'gpu') { R(-29, -18, 58, 30, G('#3b4144', '#15181a')); for (const x of [-13, 14]) { ellipse(g, x, -3, 12, 12, '#0d0f10'); for (let i = 0; i < 6; i++) line(g, x, -3, x + Math.cos(i) * 11, -3 + Math.sin(i) * 11, '#474c4f', 2); } R(-22, 12, 34, 6, '#a3862f', 0); }
    else if (id === 'folder') { R(-27, -22, 30, 12, G('#8d6d43', '#5a4428')); R(-27, -16, 54, 40, G('#a58352', '#614a2c')); g.strokeStyle = '#7e231b'; g.lineWidth = 2; g.strokeRect(-15, -5, 30, 14); line(g, -10, 2, 10, 2, '#7e231b', 3); }
    else if (id === 'fuel') { R(-24, -22, 48, 50, G('#58633a', '#262d17'), 7); R(-18, -29, 22, 9, '#3b4327'); R(10, -28, 10, 8, '#777'); line(g, -18, -14, 18, 20, '#2b321b', 4); line(g, 18, -14, -18, 20, '#2b321b', 4); }
    else if (id === 'tools') { R(-28, -12, 56, 36, G('#8e3b2b', '#421a12')); R(-28, -20, 56, 12, G('#a34b37', '#5b2418')); g.strokeStyle = '#999'; g.lineWidth = 4; g.strokeRect(-11, -29, 22, 9); R(-4, -11, 8, 7, '#bbb', 1); }
    else if (id === 'battery') { R(-27, -16, 54, 40, G('#3a3d3f', '#111213')); R(-27, -6, 54, 14, '#9a7b2c', 0); for (const x of [-18, 16]) { R(x - 5, -25, 10, 9, '#8d8f90'); } line(g, -21, -30, -15, -30, '#b33', 3); line(g, 13, -30, 19, -30, '#ccc', 3); }
  }
  let out = base;
  if (rot) { out = mk(H_, W_); const og = out.getContext('2d'); og.translate(H_, 0); og.rotate(Math.PI / 2); og.drawImage(base, 0, 0); }
  // пока PNG не загружен, не кэшируем кодовую запасную иконку
  const url = out.toDataURL();
  if (!(id === 'ak' && !hasAtt && !AK_PNG.complete)) iconCache[key] = url;
  return url;
}

// ================= ЛУТ =================
const TABLES = {
  wood:   { n: 'Ящик', w: 4, h: 4, rolls: [2, 4], t: { can: 10, tape: 10, wire: 8, tools: 3, bandage: 6, a545: 10, dosim: 3, sack: 2 } },
  weapon: { n: 'Оружейный ящик', w: 6, h: 4, rolls: [2, 4], t: { a545: 14, nade: 5, plate: 3, b47: 3, b23: 2, ak: 3 } },
  med:    { n: 'Медицинский шкаф', w: 4, h: 3, rolls: [2, 3], t: { bandage: 10, medkit: 6, can: 2 } },
  duffel: { n: 'Брошенный баул', w: 5, h: 5, rolls: [2, 4], t: { can: 8, radio: 6, chain: 3, fuel: 3, battery: 2, sack: 4, tac: 4, assault: 2, tourist: 1.2, gpu: 2 } },
  safe:   { n: 'Сейф', w: 4, h: 3, rolls: [1, 3], t: { chain: 8, folder: 5, gpu: 5, a545: 3 } }
};
function rollItem(table) {
  const list = Object.entries(table), total = list.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total, id = list[0][0];
  for (const [k, w] of list) { r -= w; if (r <= 0) { id = k; break; } }
  const d = ITEMS[id], it = newItem(id, d.stack ? irand(Math.ceil(d.stack / 3), d.stack) : 0);
  if (d.type === 'gun') it.ammo = irand(0, WEAPONS[id].mag);
  return it;
}
function addContainer(x, y, type) {
  const w = type === 'safe' ? 36 : 46, h = type === 'safe' ? 34 : 32;
  for (let ring = 0; ring < 8; ring++) for (let k = 0; k < 8; k++) {
    const px = x + Math.cos(k * TAU / 8) * ring * 20, py = y + Math.sin(k * TAU / 8) * ring * 20;
    if (!areaFree(px, py, w, h, 4)) continue;
    const tb = TABLES[type], cont = { w: tb.w, h: tb.h, items: [], kind: 'loot' };
    for (let i = irand(...tb.rolls); i > 0; i--) stow([cont], rollItem(tb.t));
    addSolid(px, py, w, h, 'box', { hidden: true });
    crates.push({ x: px + w / 2, y: py + h / 2, w, h, type, name: tb.n, cont, searched: false });
    return;
  }
}
function buildMap() {
  solids = []; crates = []; puddles = []; trees = []; mists = [];
  buckets = Array.from({ length: BN * BN }, () => []);
  addSolid(0, 0, MAP, 30, 'fence'); addSolid(0, MAP - 30, MAP, 30, 'fence'); addSolid(0, 30, 30, MAP - 60, 'fence'); addSolid(MAP - 30, 30, 30, MAP - 60, 'fence');
  BUILDINGS.forEach(addBuilding);
  const colors = ['#5c2e23', '#243a47', '#37422b', '#614b22', '#45484a'];
  [[2500,200,90,220],[3550,300,90,220],[3550,650,90,220],[2660,760,90,220],[2850,1380,220,90],[3200,1380,220,90],[2350,700,90,220],[1250,850,90,220],[1950,1180,220,90],[1650,300,220,90],
   [1500,1910,240,90],[1760,1910,240,90],[2150,2080,240,90],[1300,2300,90,220],[2300,2500,220,90],[980,2450,90,220]]
    .forEach((c, i) => addSolid(...c, 'container', { color: colors[i % 5] }));
  [[1300,2880,500,20],[2100,2880,420,20],[2500,3000,20,350],[1350,3000,20,500],[1200,350,20,300],[2600,1700,500,20],[3300,1700,200,20],[2620,3500,400,20],[150,2080,300,20],[1150,3100,20,400],[2400,350,20,220]]
    .forEach(f => addSolid(...f, 'fence'));
  [[1820,3100,44,150],[2030,3150,44,150],[1450,3150,150,44],[2300,3150,150,44],[2400,1850,44,150],[1180,1700,150,44],[900,1980,44,150],[2000,2400,150,44],[1600,2600,44,150],[3100,3600,150,44],[800,3550,150,44]]
    .forEach(f => addSolid(...f, 'fbs'));
  [[1900,3050,130,34],[1760,3560,34,130],[2120,3200,130,34],[2450,1150,34,130],[1350,1150,100,34],[2650,3000,130,34],[1700,2250,130,34],[650,2080,130,34],[2600,500,34,130]]
    .forEach(f => addSolid(...f, 'sandbag'));
  [[620,2650,150,72,'#3d5356'],[850,2800,72,140,'#5a4f36'],[200,2720,150,72,'#4f2b23'],[1050,2150,150,72,'#33432f'],[2620,1550,150,72,'#3a414b'],[2150,3050,72,150,'#605d57'],[1400,3650,150,72,'#4a4a3a'],[3450,3300,72,140,'#4e3628'],[2000,1700,150,72,'#566065']]
    .forEach(c => addSolid(c[0], c[1], c[2], c[3], 'car', { color: c[4] }));
  // контейнеры с добычей
  [[1540,540,'weapon'],[2220,1030,'safe'],[2000,560,'wood'],[1560,1010,'duffel'],[2230,560,'med'],[1440,1300,'wood'],[1800,1500,'wood'],[2350,1320,'weapon'],[2120,1500,'duffel'],
   [2840,300,'wood'],[3340,300,'weapon'],[3150,520,'duffel'],[2940,920,'wood'],[3340,1180,'safe'],[3650,1000,'wood'],[2790,1990,'med'],[3340,1990,'duffel'],[2790,2480,'wood'],[3340,2370,'weapon'],
   [2790,2750,'safe'],[3340,2860,'duffel'],[2900,3160,'wood'],[3190,3340,'med'],[1620,3340,'weapon'],[2320,3400,'safe'],[2250,3500,'med'],[340,2290,'wood'],[700,2290,'duffel'],[350,3100,'wood'],[720,2950,'weapon'],
   [460,660,'safe'],[600,760,'med'],[900,1300,'duffel'],[300,1100,'wood'],[1550,2100,'duffel'],[2250,2250,'wood'],[1900,2650,'wood'],[3600,3550,'weapon']]
    .forEach(c => addContainer(...c));
  const nearKey = (x, y) => EXITS.some(e => dist(x, y, e.x, e.y) < 140) || SPAWNS.some(s => dist(x, y, s[0], s[1]) < 120);
  // деревья
  for (let i = 0; i < 1400 && trees.length < 170; i++) {
    const inForest = i < 1100, x = inForest ? rand(60, 1180) : rand(40, 3800), y = inForest ? rand(60, 1650) : pick([rand(40, 140), rand(3720, 3800)]);
    if (nearKey(x, y) || !areaFree(x - 11, y - 11, 22, 22, 36)) continue;
    addSolid(x - 11, y - 11, 22, 22, 'tree', { hidden: true });
    trees.push({ x, y, r: rand(42, 70), v: irand(0, 2), a: rand(0, TAU) });
  }
  // случайный хлам
  for (let i = 0, n = 0; i < 900 && n < 90; i++) {
    const x = rand(80, 3700), y = rand(80, 3700), t = pick(['barrel', 'barrel', 'pallet', 'fbs', 'barrel', 'pallet']);
    const [w, h] = t === 'barrel' ? [30, 30] : t === 'pallet' ? [58, 58] : [100, 40];
    if (nearKey(x, y) || (x < 1200 && y < 1700) || BUILDINGS.some(b => x > b.x - 90 && x < b.x + b.w + 40 && y > b.y - 90 && y < b.y + b.h + 40) || !areaFree(x, y, w, h, 40)) continue;
    addSolid(x, y, w, h, t, { color: pick(['#5f3220', '#2b4049', '#3d462c']) }); n++;
  }
  const lamp = (x, y, o) => lamps.push(Object.assign({ x, y, r: 300, f: 1, broken: false, t: rand(1, 8), burst: 0, col: '255,184,105' }, o));
  lamps = [];
  [[1420,460],[2420,1150],[1950,1780],[2600,2200],[2600,2900],[1950,3180],[1450,3550],[2740,720],[3550,1550],[900,2200],[900,3350],[180,2450],[2350,1900],[3600,2500],[720,900],[1250,1500],[3600,200],[2500,3650]]
    .forEach((p, i) => lamp(p[0], p[1], { broken: i % 4 === 1 }));
  [[1700,700],[2100,900],[2100,700],[1630,1400],[2250,1430],[3100,450],[3160,1060],[2860,2060],[3290,2440],[3080,2820],[3060,3270],[1710,3410],[2250,3460],[560,2380],[560,3040]]
    .forEach((p, i) => lamp(p[0], p[1], { indoor: true, r: 250, broken: i % 3 === 0, col: i % 2 ? '190,215,200' : '255,190,120' }));
  buildGrid(); buildCover(); paintWorld(); lamps.forEach(bakeLamp);
}

// ================= МИР И СУЩНОСТИ =================
let bullets = [], casings = [], particles = [], lights = [], texts = [], grenades = [], ripples = [], motes = [];
let shake = 0, raidTime = 0, clock = 0, evacT = 0, search = null, hurtFlash = 0, exits = [], spawnTimer = 60;
const miniMap = mk(384, 384);
const POIS = () => [...BUILDINGS.map(b => [b.x + b.w * 0.3, b.y + b.h * 0.6]), [500, 400], [900, 1200], [300, 1400], [1950, 3000], [1700, 2300], [2300, 2300], [1100, 2600], [3600, 800], [2650, 1800], [3550, 3400], [1100, 3500], [2400, 500], [3450, 2250]];
function makeBot(faction, x, y) {
  const eq = emptyEq(), pmc = faction === 'pmc';
  const id = 'ak';
  eq.primary = loadedGun(id, pmc && Math.random() < 0.3 ? ['sup'] : []);
  if (pmc) {
    eq.armor = newItem(pick(['b23', 'b23', 'b45'])); if (Math.random() < 0.8) eq.helmet = newItem(pick(['b47', 'b47', 'altyn']));
    eq.backpack = newItem(pick(['tac', 'assault'])); eq.pockets[0].push(newItem('medkit', 1));
  } else {
    if (Math.random() < 0.55) eq.backpack = newItem('sack');
    if (Math.random() < 0.15) eq.armor = newItem('b23');
    eq.pockets[0].push(newItem('bandage'));
  }
  eq.pockets[0].splice(1);
  if (pmc) { eq.pockets[0].length = 0; const m = newItem('bandage'); eq.pockets[0].push(m); stow([bagCont(eq.backpack)], newItem('medkit')); }
  stow(carried(eq).slice(1), rollItem({ can: 5, tape: 4, chain: 1, wire: 2, nade: 1 }));
  const p = cellPoint(x, y), c = pmc ? ['#4a4f3d', '#2c3026', '#60654c'] : pick([['#4d3d2c', '#31271c', '#5f4e39'], ['#35373b', '#232428', '#46484c'], ['#43342f', '#2b2220', '#58463f'], ['#3c3f2c', '#27291d', '#4d5039']]);
  const hat = pmc ? 'balaclava' : pick(['cap', 'beanie', 'balaclava']);
  const b = {
    x: p.x, y: p.y, vx: 0, vy: 0, a: rand(0, TAU), r: 14, hp: 100, dead: false, faction, eq, slot: 'primary', hat,
    look: { camo: c, band: pmc ? '#3d6478' : '#7d3027' }, reserve: WEAPONS[id].mag * irand(3, 5),
    state: 'roam', task: null, path: [], goal: null, repath: 0, wait: rand(0, 2), stuck: 0, px: p.x, py: p.y, looted: new Set(),
    target: null, detect: 0, sense: rand(0, 0.2), lastX: 0, lastY: 0, lost: 0, cover: null, peek: null, phase: 'move', timer: 0, strafe: 1,
    burst: 0, fireCd: 0, reload: 0, reloadMax: 1, reaction: 0, healT: 0, vis: 0, walk: 0, flash: 0, kick: 0, pump: 0, pumpX: 0, step: 0
  };
  syncUnit(b);
  return b;
}
function resetWorld() {
  lamps = [];
  buildMap();
  bots = [];
  const scavSpots = [[1700,900],[2200,1500],[3000,500],[3100,2050],[2000,3150],[600,2400],[900,1100],[3300,3300],[1700,2250]];
  for (const s of scavSpots) bots.push(makeBot('scav', s[0] + rand(-40, 40), s[1] + rand(-40, 40)));
  for (const s of pick([[[3650,3000],[350,3500]], [[2400,200],[350,3500]], [[3650,3000],[2400,200]]])) for (let i = 0; i < 2; i++) bots.push(makeBot('pmc', s[0] + i * 70, s[1]));
  bullets = []; casings = []; particles = []; lights = []; texts = []; grenades = []; ripples = [];
  motes = Array.from({ length: 130 }, () => ({ x: rand(-700, 700), y: rand(-700, 700), s: rand(0.5, 1.5), p: rand(0, TAU) }));
  const g = miniMap.getContext('2d'), k = 384 / MAP;
  g.fillStyle = '#171a17'; g.fillRect(0, 0, 384, 384);
  g.fillStyle = '#1d2714'; g.fillRect(0, 0, 118, 168);
  g.fillStyle = '#2a2c2b'; g.fillRect(118, 172, 266, 14); g.fillRect(250, 0, 12, 384); g.fillRect(189, 185, 14, 199);
  for (const r of solids) { g.fillStyle = r.type === 'tree' ? '#3c5028' : r.type === 'container' ? '#8a6a55' : '#8e8a78'; if (!r.low) g.fillRect(r.x * k, r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k)); }
}
function newRaid() {
  player = null;
  resetWorld();
  const eq = profile.equip;
  profile.equip = emptyEq(); profile.stats.raids++; save();
  let sp = SPAWNS.slice().sort(() => Math.random() - 0.5).find(s => bots.every(b => dist(b.x, b.y, s[0], s[1]) > 600)) || SPAWNS[0];
  sp = cellPoint(sp[0], sp[1]);
  exits = EXITS.slice().sort((a, b) => dist(b.x, b.y, sp.x, sp.y) - dist(a.x, a.y, sp.x, sp.y)).slice(0, 2);
  player = {
    x: sp.x, y: sp.y, vx: 0, vy: 0, a: Math.atan2(1900 - sp.y, 1900 - sp.x), r: 14, hp: 100, dead: false, faction: 'player',
    eq, slot: eq.primary ? 'primary' : 'secondary', hat: 'beanie', look: lookOf(eq, profile.camo), stamina: 100, winded: false,
    light: true, laser: true, reload: 0, reloadMax: 1, fireCd: 0, walk: 0, flash: 0, kick: 0, pump: 0, pumpX: 0, bloom: 0, kills: 0, step: 0, healT: 0, healItem: null
  };
  syncUnit(player);
  raidTime = 0; evacT = 0; search = null; shake = 0; hurtFlash = 0; spawnTimer = 75; mapOpen = false;
  cam.x = player.x; cam.y = player.y; mouse.down = false; mouse.clicked = false;
}

function part(x, y, vx, vy, life, sz, color, grow, smoke) { particles.push({ x, y, vx, vy, life, max: life, size: sz, color, grow: grow || 0, smoke }); }
function flashLight(x, y, r, life) { lights.push({ x, y, r, life, max: life, poly: visibility(x, y, r) }); }
function moveBody(b, dt) {
  b.x += b.vx * dt; b.y += b.vy * dt;
  for (let pass = 0; pass < 2; pass++) for (const r of query(b.x - 20, b.y - 20, b.x + 20, b.y + 20)) {
    const nx = clamp(b.x, r.x, r.x + r.w), ny = clamp(b.y, r.y, r.y + r.h), dx = b.x - nx, dy = b.y - ny, d2 = dx * dx + dy * dy;
    if (d2 >= b.r * b.r) continue;
    if (d2 > 0.0001) { const d = Math.sqrt(d2); b.x += dx / d * (b.r - d); b.y += dy / d * (b.r - d); }
    else { const m = [b.x - r.x, r.x + r.w - b.x, b.y - r.y, r.y + r.h - b.y], k = m.indexOf(Math.min(...m)); if (k === 0) b.x = r.x - b.r; else if (k === 1) b.x = r.x + r.w + b.r; else if (k === 2) b.y = r.y - b.r; else b.y = r.y + r.h + b.r; }
  }
}
function surfaceAt(x, y) {
  if (puddles.some(p => ((x - p.x) / p.r) ** 2 + ((y - p.y) / (p.r * 0.65)) ** 2 < 1)) return 'water';
  if (x < 1180 && y < 1680) return 'grass';
  if (BUILDINGS.some(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) return 'concrete';
  return (x > 1350 && x < 2500 && y > 380 && y < 1710) || (x > 2620 && y < 1520) ? 'concrete' : 'gravel';
}
function footstep(u, loud, radius) {
  const s = surfaceAt(u.x, u.y);
  Snd.step(s, loud, u.x, u.y);
  if (s === 'water') { for (let i = 0; i < 2; i++) ripples.push({ x: u.x + rand(-6, 6), y: u.y + rand(-6, 6), t: -i * 0.18 }); for (let i = 0; i < 5; i++) part(u.x, u.y, rand(-60, 60), rand(-60, 60), 0.3, rand(0.8, 1.6), '140,160,180'); radius *= 1.5; }
  if (radius) emitNoise(u.x, u.y, radius, u);
}
function animGun(u, dt) {
  u.flash -= dt; u.kick = Math.max(0, u.kick - dt * 7);
  if (u.pump > 0) { u.pump += dt; if (u.pump > 0.6) u.pump = 0; }
  u.pumpX = u.pump > 0.28 && u.pump < 0.56 ? Math.sin((u.pump - 0.28) / 0.28 * Math.PI) * 5 : 0;
}
function shoot(u, spread) {
  const w = WEAPONS[u.w], sup = u.att.sup, gun = u.eq[u.slot];
  const c = Math.cos(u.a), s = Math.sin(u.a), ox = u.x - s * w.oy, oy = u.y + c * w.oy, mz = muzzleDist(u.w, u.att);
  const mx = ox + c * mz, my = oy + s * mz;
  gun.ammo--;
  for (let i = 0; i < w.pellets; i++) {
    const a = u.a + (w.pellets > 1 ? rand(-w.spread, w.spread) + rand(-spread, spread) * 0.3 : rand(-spread, spread));
    bullets.push({ x: u.x, y: u.y, ox: u.x, oy: u.y, dx: Math.cos(a), dy: Math.sin(a), travel: 0, owner: u, dead: false, fade: 1, dmg: u === player ? w.dmg : w.edmg, speed: w.speed * rand(0.95, 1.05), muzzle: mz, max: u.w === 'mr' ? 620 : 1600, sup });
  }
  u.flash = sup ? 0.035 : 0.065; u.kick = 1;
  if (u.w === 'mr') { u.pump = 0.01; Snd.pump(u.x, u.y); }
  flashLight(u.x, u.y, sup ? 80 : u.w === 'svd' || u.w === 'mr' ? 340 : 270, 0.08);
  const port = u.w === 'pm' ? w.ox + 7 : w.ox + 24;
  casings.push({ x: ox + c * port, y: oy + s * port, vx: -s * rand(100, 190) - c * rand(0, 40), vy: c * rand(100, 190) - s * rand(0, 40), a: rand(0, TAU), va: rand(-22, 22), z: 1, shell: u.w === 'mr', t: u.w === 'mr' ? 0.8 : 0.65 });
  for (let i = 0; i < (sup ? 2 : 5); i++) part(mx, my, c * rand(15, 90) + rand(-20, 20), s * rand(15, 90) + rand(-20, 20), rand(0.5, 1.2), rand(3, 6), '125,122,116', 15);
  Snd.shot(u.w, sup, u.x, u.y); Snd.casing(u.x, u.y, u.w === 'mr');
  emitNoise(u.x, u.y, w.noise * (sup ? 0.22 : 1), u);
}

// ================= ИИ =================
function emitNoise(x, y, radius, src) {
  for (const b of bots) {
    if (b.dead || b === src || b.state === 'combat' || (src && src.faction === b.faction)) continue;
    const d = dist(b.x, b.y, x, y);
    if (d > radius) continue;
    investigate(b, x + rand(-d, d) * 0.1, y + rand(-d, d) * 0.1);
  }
}
function investigate(b, x, y) {
  if (b.state === 'investigate' && b.goal && dist(b.goal.x, b.goal.y, x, y) < 130) return;
  b.state = 'investigate'; b.task = null;
  b.goal = cellPoint(clamp(x, 50, MAP - 50), clamp(y, 50, MAP - 50));
  b.path = findPath(b.x, b.y, b.goal.x, b.goal.y); b.wait = 3; b.timer = 22;
}
function enterCombat(b, t) {
  b.lastX = t.x; b.lastY = t.y; b.lost = 0; b.detect = 1;
  if (b.state === 'combat' && b.target && !b.target.dead) return;
  b.state = 'combat'; b.target = t; b.task = null; b.phase = 'move'; b.cover = null; b.timer = 0;
  b.reaction = b.w === 'svd' ? rand(0.8, 1.2) : rand(0.4, 0.75);
  for (const o of bots) if (o !== b && !o.dead && o.faction === b.faction && o.state !== 'combat' && dist(o.x, o.y, b.x, b.y) < 500) investigate(o, t.x, t.y);
}
function canSee(b, t) {
  const d = dist(b.x, b.y, t.x, t.y), fighting = b.state === 'combat';
  let range = fighting ? (b.w === 'svd' ? 900 : 650) : 430;
  if (t === player) {
    const lit = player.light || lampLit(player.x, player.y);
    range = (lit ? range : range * 0.55) * CAMOS[profile.camo].stealth;
  }
  if (d > range) return false;
  if (d > 60 && Math.abs(angDiff(Math.atan2(t.y - b.y, t.x - b.x), b.a)) > (fighting ? 2.1 : 1)) return false;
  return los(b.x, b.y, t.x, t.y);
}
function perceive(b) {
  let best = null, bd = 1e9;
  for (const t of [player, ...bots]) {
    if (!t || t === b || t.dead || t.faction === b.faction) continue;
    const d = dist(b.x, b.y, t.x, t.y);
    if (d < bd && canSee(b, t)) { bd = d; best = t; }
  }
  return best;
}
function walkPath(b, target, speed) {
  if (dist(b.x, b.y, target.x, target.y) < 14) return true;
  while (b.path.length && dist(b.x, b.y, b.path[0].x, b.path[0].y) < 15) b.path.shift();
  let n = b.path[0] || target;
  if (b.path.length && dist(b.x, b.y, target.x, target.y) < 90 && los(b.x, b.y, target.x, target.y, true)) n = target;
  const d = dist(b.x, b.y, n.x, n.y) || 1;
  b.wantX = (n.x - b.x) / d * speed; b.wantY = (n.y - b.y) / d * speed;
  return false;
}
function follow(b, target, speed, dt) {
  b.repath -= dt;
  if (b.repath <= 0) { b.path = findPath(b.x, b.y, target.x, target.y); b.repath = rand(0.9, 1.5); }
  return walkPath(b, target, speed);
}
function chooseTask(b) {
  const free = crates.filter(c => c.type !== 'drop' && !b.looted.has(c) && c.cont.items.length && !bots.some(o => o !== b && !o.dead && o.task && o.task.crate === c));
  free.sort((p, q) => dist(b.x, b.y, p.x, p.y) - dist(b.x, b.y, q.x, q.y));
  if (free.length && Math.random() < 0.6) {
    const c = pick(free.slice(0, 4)), p = cellPoint(c.x, c.y + 34);
    b.task = { type: 'loot', crate: c, x: p.x, y: p.y, t: 3.5 };
  } else {
    const list = POIS().filter(q => dist(b.x, b.y, q[0], q[1]) > 200).sort((p, q) => dist(b.x, b.y, p[0], p[1]) - dist(b.x, b.y, q[0], q[1]));
    const p = cellPoint(...pick(list.slice(0, 6)));
    b.task = { type: 'walk', x: p.x, y: p.y, t: rand(1.5, 4) };
  }
  b.path = findPath(b.x, b.y, b.task.x, b.task.y); b.timer = 40; b.stuck = 0;
}
function botLoot(b, c) {
  b.looted.add(c);
  const items = c.cont.items.slice().sort((p, q) => sellValue(q) - sellValue(p));
  let taken = 0;
  for (const it of items) {
    if (taken >= 3) break;
    const slot = { bag: 'backpack', armor: 'armor', helmet: 'helmet' }[ITEMS[it.id].type];
    const { x, y, rot } = it;
    c.cont.items.splice(c.cont.items.indexOf(it), 1);
    if (slot && !b.eq[slot]) { b.eq[slot] = it; taken++; }
    else if (ITEMS[it.id].type === 'ammo' && b.w && WEAPONS[b.w].ammo === it.id) { b.reserve += it.q; taken++; }
    else if (stow(carried(b.eq), it)) taken++;
    else { Object.assign(it, { x, y, rot }); c.cont.items.push(it); }
  }
  syncUnit(b);
}
function findCover(b, tx, ty) {
  const want = b.w === 'svd' ? 520 : b.w === 'mr' ? 200 : 320;
  const score = c => c.d + Math.abs(dist(c.p.x, c.p.y, tx, ty) - want) * 0.4;
  const cands = [];
  for (const p of coverPoints) { const d = dist(b.x, b.y, p.x, p.y); if (d < 320 && dist(p.x, p.y, tx, ty) > 110) cands.push({ p, d }); }
  cands.sort((p, q) => score(p) - score(q));
  let tries = 0;
  for (const c of cands) {
    if (++tries > 30) break;
    if (los(tx, ty, c.p.x, c.p.y)) continue;
    for (const off of [46, 80]) for (let k = 0; k < 8; k++) {
      const x = c.p.x + Math.cos(k * TAU / 8) * off, y = c.p.y + Math.sin(k * TAU / 8) * off;
      if (!circleHits(x, y, 15) && los(c.p.x, c.p.y, x, y, true) && los(x, y, tx, ty)) return { cover: c.p, peek: { x, y } };
    }
  }
  return null;
}
function botReload(b) {
  if (b.reload > 0 || !b.w) return;
  if (b.reserve <= 0) b.reserve = WEAPONS[b.w].mag;
  b.reload = b.reloadMax = WEAPONS[b.w].reload;
}
function updateBot(b, dt) {
  b.wantX = 0; b.wantY = 0; b.fireCd -= dt; animGun(b, dt);
  const gun = b.eq.primary;
  if (b.reload > 0) { b.reload -= dt; if (b.reload <= 0) { const n = Math.min(WEAPONS[b.w].mag - gun.ammo, b.reserve); gun.ammo += n; b.reserve -= n; } }
  // восприятие
  b.sense -= dt;
  if (b.sense <= 0) {
    b.sense = 0.16;
    const seen = perceive(b);
    b.seen = seen;
    if (seen) {
      const d = dist(b.x, b.y, seen.x, seen.y);
      b.detect += 0.16 * (d < 150 ? 5 : d < 300 ? 2 : 1);
      if (b.state === 'combat') { if (!b.target || b.target.dead || !canSee(b, b.target)) b.target = seen; }
      else if (b.detect >= 1) enterCombat(b, seen);
    } else b.detect = Math.max(0, b.detect - 0.07);
  }
  // свет фонаря игрока
  if (b.state !== 'combat' && player && player.light && Math.random() < dt * 3) {
    const d = dist(b.x, b.y, player.x, player.y), to = Math.atan2(b.y - player.y, b.x - player.x);
    if (d < 560 && Math.abs(angDiff(to, player.a)) < 0.22 && los(player.x, player.y, b.x, b.y)) investigate(b, player.x, player.y);
  }
  // лечение
  if (b.healT > 0) {
    b.healT -= dt;
    if (b.healT <= 0) { for (const id of ['medkit', 'bandage']) if (takeItem(b.eq, id, 1)) { b.hp = Math.min(100, b.hp + ITEMS[id].heal); break; } }
    if (b.state !== 'combat' || !b.seen) { finishMove(b, dt, null); return; }
    b.healT = 0;
  }
  const wantsHeal = b.hp < 60 && (countItem(b.eq, 'medkit') || countItem(b.eq, 'bandage'));
  if (wantsHeal && !b.seen && (b.state !== 'combat' || b.phase === 'hide')) { b.healT = 2.6; Snd.step('grass', 0.8, b.x, b.y); }

  let face = null;
  if (b.state === 'roam') {
    if (!b.task) { b.wait -= dt; b.a += Math.sin(clock * 1.3 + b.look.camo[0].charCodeAt(2)) * dt * 0.8; if (b.wait <= 0) chooseTask(b); }
    else {
      b.timer -= dt;
      if (walkPath(b, b.task, 68)) {
        b.task.t -= dt;
        if (b.task.crate) face = Math.atan2(b.task.crate.y - b.y, b.task.crate.x - b.x); else b.a += Math.sin(clock * 2) * dt * 1.6;
        if (b.task.t <= 0) { if (b.task.crate) botLoot(b, b.task.crate); b.task = null; b.wait = rand(0.5, 2.5); }
      } else {
        b.stuck += dt;
        if (b.stuck > 1.5) { if (dist(b.x, b.y, b.px, b.py) < 20) b.task = null; b.px = b.x; b.py = b.y; b.stuck = 0; }
        if (b.timer <= 0) b.task = null;
      }
    }
    if (b.reload <= 0 && gun && gun.ammo < WEAPONS[b.w].mag / 2) botReload(b);
  } else if (b.state === 'investigate') {
    b.timer -= dt;
    if (walkPath(b, b.goal, 100) || (!b.path.length && dist(b.x, b.y, b.goal.x, b.goal.y) < 60)) {
      b.wantX = b.wantY = 0; b.wait -= dt; b.a += Math.sin(clock * 2.5) * dt * 2.5;
      if (b.wait <= 0) b.timer = 0;
    }
    if (b.timer <= 0) { b.state = 'roam'; b.wait = 0.5; }
  } else {
    const t = b.target;
    if (!t || t.dead) {
      b.state = 'roam'; b.target = null; b.cover = null; b.wait = 1; b.detect = 0;
      // подойти и обыскать поверженного противника
      const c = t && crates.find(k => k.owner === t);
      if (c) { const p = cellPoint(c.x, c.y); b.task = { type: 'loot', crate: c, x: p.x, y: p.y, t: 4 }; b.path = findPath(b.x, b.y, p.x, p.y); b.timer = 30; }
      finishMove(b, dt, null); return;
    }
    const sees = b.seen === t, d = dist(b.x, b.y, t.x, t.y), toT = Math.atan2(t.y - b.y, t.x - b.x);
    if (sees) { b.lost = 0; b.lastX = t.x; b.lastY = t.y; face = toT; } else b.lost += dt;
    const lastA = Math.atan2(b.lastY - b.y, b.lastX - b.x);
    if (b.lost > 6) { b.state = 'roam'; b.cover = null; b.target = null; investigate(b, b.lastX, b.lastY); finishMove(b, dt, null); return; }
    b.timer -= dt;
    if (!b.cover && b.timer <= 0) {
      const c = findCover(b, b.lastX, b.lastY);
      if (c) { b.cover = c.cover; b.peek = c.peek; b.phase = 'move'; b.repath = 0; b.timer = 5; }
      else { b.timer = 1.4; b.strafe = Math.random() < 0.5 ? -1 : 1; }
    }
    if (b.cover) {
      if (b.phase === 'move') {
        if (follow(b, b.cover, 150, dt)) { b.phase = 'hide'; b.timer = rand(0.6, 1.6); if (gun.ammo < WEAPONS[b.w].mag / 3) botReload(b); }
        else if (b.timer <= 0) b.cover = null;
      } else if (b.phase === 'hide') {
        face = lastA;
        if (b.timer <= 0 && b.reload <= 0) { b.phase = 'peek'; b.timer = rand(1.8, 2.8); b.repath = 0; b.burst = b.w === 'ak' ? irand(3, 6) : irand(1, 3); }
      } else {
        follow(b, b.peek, 115, dt); face = lastA;
        if (b.timer <= 0 || (b.burst <= 0 && b.fireCd < -0.2)) {
          b.phase = 'move'; b.repath = 0; b.timer = 4;
          if (b.lost > 1 || Math.random() < 0.35 || los(b.lastX, b.lastY, b.cover.x, b.cover.y)) { b.cover = null; b.timer = 0; }
        }
      }
    } else if (b.lost > 1.2) follow(b, { x: b.lastX, y: b.lastY }, 110, dt);
    else { b.wantX = Math.cos(toT + Math.PI / 2) * 75 * b.strafe; b.wantY = Math.sin(toT + Math.PI / 2) * 75 * b.strafe; }
    if (sees) {
      b.reaction -= dt;
      if (gun.ammo <= 0) botReload(b);
      else if (b.reaction <= 0 && b.fireCd <= 0 && b.reload <= 0 && Math.abs(angDiff(toT, b.a)) < 0.2 && (b.w !== 'mr' || d < 430)) {
        if (b.burst <= 0 && b.phase !== 'peek') b.burst = b.w === 'ak' ? irand(2, 4) : 1;
        if (b.burst > 0) {
          shoot(b, (b.w === 'svd' ? 0.022 : 0.055) + d / 9000);
          b.burst--;
          b.fireCd = b.w === 'svd' ? rand(1.4, 2.1) : b.w === 'mr' ? rand(1, 1.5) : b.burst > 0 ? (b.w === 'ak' ? 0.12 : 0.32) : rand(0.5, 1);
        }
      }
    } else b.reaction = Math.max(b.reaction, 0.3);
  }
  finishMove(b, dt, face);
}
function finishMove(b, dt, face) {
  const k = Math.min(1, dt * 9);
  b.vx += ((b.wantX || 0) - b.vx) * k; b.vy += ((b.wantY || 0) - b.vy) * k;
  moveBody(b, dt);
  const sp = Math.hypot(b.vx, b.vy);
  b.walk += sp * dt * 0.09;
  const target = face !== null ? face : sp > 15 ? Math.atan2(b.vy, b.vx) : null;
  if (target !== null) b.a += clamp(angDiff(target, b.a), -6.5 * dt, 6.5 * dt);
  if (sp > 45 && state === 'play') { b.step -= dt; if (b.step <= 0) { b.step = sp > 120 ? 0.32 : 0.55; footstep(b, sp > 120 ? 1 : 0.65, sp > 120 ? 200 : 0); } }
}

// ================= УРОН =================
function bloodDecal(x, y, dx, dy, n, spread) {
  for (let i = 0; i < n; i++) { const k = rand(0, spread); ellipse(wctx, x + dx * k + rand(-6, 6), y + dy * k + rand(-6, 6), rand(1, 4), rand(1, 3), `rgba(${irand(48, 85)},4,3,${rand(0.5, 0.85)})`, rand(0, 3)); }
}
function damage(u, dmg, src) {
  if (u.dead) return;
  const h = u.eq.helmet, ar = u.eq.armor;
  if (Math.random() < 0.14) { if (h) { dmg *= ITEMS[h.id].prot; Snd.hitMetal(u.x, u.y); } else dmg *= 1.9; }
  else if (ar && ar.dur > 0) { const soak = Math.min(ar.dur, dmg * ITEMS[ar.id].absorb); ar.dur = Math.max(0, ar.dur - soak); dmg -= soak; }
  u.hp -= dmg;
  if (u === player) { hurtFlash = 1; shake = Math.max(shake, 7); player.healT = 0; return; }
  if (u.hp <= 0) killBot(u, src);
  else if (src && src !== u && !src.dead) enterCombat(u, src);
}
function killBot(b, src) {
  b.dead = true;
  if (src === player) player.kills++;
  for (let i = 0; i < 6; i++) blotch(wctx, b.x + rand(-14, 14), b.y + rand(-14, 14), rand(12, 26), 'rgba(48,3,3,.75)');
  const eq = b.eq, all = [eq.primary, eq.armor, eq.helmet, eq.backpack, ...eq.pockets.flat(), ...(eq.backpack ? eq.backpack.items.splice(0) : [])].filter(Boolean);
  if (b.reserve > 0 && b.w) { const id = WEAPONS[b.w].ammo; for (let n = b.reserve; n > 0; n -= ITEMS[id].stack) all.push(newItem(id, Math.min(n, ITEMS[id].stack))); }
  const cont = { w: 8, h: 10, items: [], kind: 'loot' };
  for (const it of all) while (!stow([cont], it)) cont.h++;
  crates.push({ x: b.x, y: b.y, w: 40, h: 30, type: 'corpse', name: b.faction === 'pmc' ? 'Тело бойца ЧВК' : 'Тело Дикого', cont, searched: false, a: b.a, look: b.look, gun: b.w, owner: b });
}
function updateBullets(dt) {
  for (const b of bullets) {
    if (b.dead) { b.fade -= dt * 14; continue; }
    const len = b.speed * dt;
    let best = len + 0.001, wall = null, victim = null;
    for (const r of query(Math.min(b.x, b.x + b.dx * len), Math.min(b.y, b.y + b.dy * len), Math.max(b.x, b.x + b.dx * len), Math.max(b.y, b.y + b.dy * len))) {
      const t = rayRect(b.x, b.y, b.dx, b.dy, r);
      if (t >= best) continue;
      if (r.low) {
        if (Math.hypot(b.ox - clamp(b.ox, r.x, r.x + r.w), b.oy - clamp(b.oy, r.y, r.y + r.h)) < 48) continue;
        if (Math.random() > (r.type === 'sandbag' ? 0.8 : 0.45)) continue;
      }
      best = t; wall = r;
    }
    for (const u of [player, ...bots]) {
      if (u.dead || u === b.owner || u.faction === b.owner.faction) continue;
      const rx = u.x - b.x, ry = u.y - b.y, proj = rx * b.dx + ry * b.dy, perp = Math.abs(rx * b.dy - ry * b.dx);
      if (perp > u.r) continue;
      const half = Math.sqrt(u.r * u.r - perp * perp);
      if (proj + half < 0) continue;
      const t = Math.max(0, proj - half);
      if (t < best) { best = t; victim = u; wall = null; }
    }
    const step = Math.min(len, best);
    b.x += b.dx * step; b.y += b.dy * step; b.travel += step;
    if (victim) {
      b.dead = true;
      for (let i = 0; i < 8; i++) part(b.x, b.y, b.dx * rand(30, 200) + rand(-60, 60), b.dy * rand(30, 200) + rand(-60, 60), 0.35, rand(1.2, 2.8), '95,10,8');
      bloodDecal(b.x, b.y, b.dx, b.dy, 12, 55);
      Snd.flesh(b.x, b.y);
      damage(victim, b.dmg * rand(0.85, 1.15), b.owner);
    } else if (wall) {
      b.dead = true;
      const metal = METAL[wall.type], soft = wall.type === 'sandbag' || wall.type === 'pallet' || wall.type === 'box' || wall.type === 'tree';
      for (let i = 0; i < (metal ? 7 : 4); i++) part(b.x, b.y, -b.dx * rand(30, 200) + rand(-110, 110), -b.dy * rand(30, 200) + rand(-110, 110), rand(0.12, 0.3), rand(0.7, 1.6), metal ? '255,180,95' : '140,125,100');
      part(b.x, b.y, -b.dx * 30, -b.dy * 30, 0.9, 4, soft ? '105,86,58' : '110,106,98', 20);
      if (metal) Snd.hitMetal(b.x, b.y); else Snd.hitHard(b.x, b.y);
      if (!wall.hidden) { const hx = b.x + b.dx * 3, hy = b.y + b.dy * 3; blotch(wctx, hx, hy, 5, metal ? 'rgba(170,160,140,.6)' : 'rgba(160,150,132,.4)'); ellipse(wctx, hx, hy, 1.7, 1.7, '#070605'); }
    } else if (b.travel > b.max) b.dead = true;
  }
  bullets = bullets.filter(b => b.fade > 0);
}

// ================= ГРАНАТЫ =================
function throwGrenade() {
  const p = player;
  if (!takeItem(p.eq, 'nade', 1)) return;
  const m = aimWorld(), a = Math.atan2(m.y - p.y, m.x - p.x), d = Math.min(450, dist(p.x, p.y, m.x, m.y));
  grenades.push({ x: p.x, y: p.y, vx: Math.cos(a) * d * 2.2, vy: Math.sin(a) * d * 2.2, t: 1.7, a: 0 });
  Snd.click(); Snd.cloth();
}
function explode(n) {
  Snd.boom(n.x, n.y);
  shake = Math.max(shake, 17 * clamp(1 - dist(n.x, n.y, player.x, player.y) / 900, 0, 1));
  flashLight(n.x, n.y, 480, 0.35);
  for (let i = 0; i < 45; i++) { const a = rand(0, TAU), s = rand(150, 600); part(n.x, n.y, Math.cos(a) * s, Math.sin(a) * s, rand(0.1, 0.35), rand(1, 2.4), '255,175,80'); }
  for (let i = 0; i < 26; i++) { const a = rand(0, TAU), s = rand(10, 120); part(n.x, n.y, Math.cos(a) * s, Math.sin(a) * s, rand(1, 3), rand(10, 24), '85,80,72', 24); }
  blotch(wctx, n.x, n.y, 75, 'rgba(3,2,1,.9)'); pebbles(wctx, n.x - 55, n.y - 45, 110, 90, 90);
  for (const u of [...bots, player]) {
    const d = dist(n.x, n.y, u.x, u.y);
    if (u.dead || d > 180 || !los(n.x, n.y, u.x, u.y)) continue;
    bloodDecal(u.x, u.y, 0, 0, 8, 0);
    damage(u, 170 * (1 - d / 180) + 20, player);
  }
  emitNoise(n.x, n.y, 1600, null);
}
function updateGrenades(dt) {
  for (const n of grenades) {
    n.t -= dt; n.a += dt * 14;
    const inWall = (x, y) => query(x, y, x, y).some(r => !r.low && x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
    if (inWall(n.x + n.vx * dt, n.y)) { n.vx *= -0.45; Snd.hitHard(n.x, n.y); } else n.x += n.vx * dt;
    if (inWall(n.x, n.y + n.vy * dt)) { n.vy *= -0.45; Snd.hitHard(n.x, n.y); } else n.y += n.vy * dt;
    const f = Math.pow(0.11, dt); n.vx *= f; n.vy *= f;
    if (n.t <= 0) explode(n);
  }
  grenades = grenades.filter(n => n.t > 0);
}

// ================= ИГРОК =================
function aimWorld() { return { x: cam.x + (mouse.x - W / 2) / SCALE, y: cam.y + (mouse.y - H / 2) / SCALE }; }
function floatText(text, color) { texts.push({ x: player.x, y: player.y - 34 - texts.length * 17, text, color, life: 2.2 }); }
function startReload() {
  const p = player;
  if (!p.w || p.reload > 0 || p.healT > 0) return;
  const w = WEAPONS[p.w], gun = p.eq[p.slot];
  if (gun.ammo >= w.mag) return;
  if (!countItem(p.eq, w.ammo)) { floatText('Нет патронов в карманах и рюкзаке', '#d9785c'); return; }
  p.reload = p.reloadMax = w.reload; Snd.reload(p.w, w.reload);
}
function switchWeapon(slot) {
  const p = player;
  if (slot === p.slot || !p.eq[slot]) return;
  p.slot = slot; p.reload = 0; p.pump = 0; p.bloom = 0; p.fireCd = 0.5; syncUnit(p); Snd.cloth();
}
function startHeal(id) {
  const p = player;
  if (p.healT > 0 || p.hp >= 100 || !countItem(p.eq, id)) return;
  p.healItem = id; p.healT = id === 'medkit' ? 3 : 1.8; p.reload = 0; Snd.cloth();
}
function quickHeal() { startHeal(player.hp < 70 && countItem(player.eq, 'medkit') ? 'medkit' : countItem(player.eq, 'bandage') ? 'bandage' : 'medkit'); }
function usePlate() {
  const ar = player.eq.armor;
  if (!ar || ar.dur >= ITEMS[ar.id].dur || !takeItem(player.eq, 'plate', 1)) return;
  ar.dur = Math.min(ITEMS[ar.id].dur, ar.dur + 60); floatText('Пластина установлена', '#9fb8c4'); Snd.cloth();
}
function updatePlayer(dt) {
  const p = player, kg = eqKg(p.eq), over = Math.max(0, kg - 30);
  const ix = invOpen ? 0 : (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), iy = invOpen ? 0 : (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0), il = Math.hypot(ix, iy) || 1;
  if (p.stamina <= 1) p.winded = true;
  if (p.stamina > 25) p.winded = false;
  const sprint = (keys.ShiftLeft || keys.ShiftRight) && (ix || iy) && !p.winded && kg < 55 && p.reload <= 0 && p.healT <= 0;
  const load = clamp(1 - over * 0.022, 0.35, 1);
  const speed = (sprint ? 250 : 160) * load * (p.healT > 0 ? 0.45 : 1), k = Math.min(1, dt * (over ? 6 : 9));
  p.vx += (ix / il * speed - p.vx) * k; p.vy += (iy / il * speed - p.vy) * k;
  p.stamina = clamp(p.stamina + dt * (sprint ? -16 * (1 + over / 25) : 12 * clamp(1 - over * 0.025, 0.25, 1)), 0, 100);
  moveBody(p, dt);
  for (const b of bots) {
    if (b.dead) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d > 0 && d < 28) { const push = (28 - d) / 2, nx = (p.x - b.x) / d, ny = (p.y - b.y) / d; p.x += nx * push; p.y += ny * push; b.x -= nx * push; b.y -= ny * push; }
  }
  const sp = Math.hypot(p.vx, p.vy);
  p.walk += sp * dt * 0.09;
  if (sp > 40) {
    p.step -= dt;
    if (p.step <= 0) {
      p.step = sprint ? 0.3 : 0.48;
      const heavy = 1 + over * 0.04;
      footstep(p, (sprint ? 1 : 0.6) * heavy, (sprint ? 260 : 90) * heavy);
    }
  }
  animGun(p, dt);
  p.fireCd -= dt; p.bloom = Math.max(0, p.bloom - dt * 0.18);
  if (p.healT > 0) {
    p.healT -= dt;
    if (p.healT <= 0 && takeItem(p.eq, p.healItem, 1)) { p.hp = Math.min(100, p.hp + ITEMS[p.healItem].heal); floatText(`+${ITEMS[p.healItem].heal} здоровья`, '#9cc082'); }
  }
  const w = p.w && WEAPONS[p.w];
  if (p.reload > 0 && w) {
    p.reload -= dt;
    if (p.reload <= 0) { const gun = p.eq[p.slot]; gun.ammo += takeItem(p.eq, w.ammo, w.mag - gun.ammo); }
  }
  if (!invOpen) {
    const m = aimWorld(), md = Math.max(45, dist(p.x, p.y, m.x, m.y));
    const want = Math.atan2(m.y - p.y, m.x - p.x) - (w ? Math.asin(w.oy / md) : 0);
    p.a += angDiff(want, p.a) * (1 - Math.exp(-dt * (w && p.w === 'svd' ? 16 : 24)));
    if (mouse.down && w && (w.auto || mouse.clicked) && p.fireCd <= 0 && p.reload <= 0 && p.healT <= 0) {
      if (p.eq[p.slot].ammo > 0) {
        const steady = (p.att.laser && p.laser ? 0.65 : 1) * (p.att.optic ? 0.7 : 1) * (p.stamina < 25 ? 1.5 : 1);
        shoot(p, (w.spread * (p.w === 'mr' ? 0.3 : 1) + p.bloom + sp * 0.00013) * steady);
        p.fireCd = w.rate; p.bloom = Math.min(0.1, p.bloom + (p.w === 'ak' ? 0.013 : 0.028));
        shake = Math.max(shake, { pm: 2.5, mr: 9, ak: 3.5, svd: 11 }[p.w] * (p.att.sup ? 0.6 : 1));
      } else { Snd.click(); p.fireCd = 0.3; startReload(); }
    }
  }
  mouse.clicked = false;
  // обыск
  let target = null, bd = 68;
  for (const c of crates) { const d = dist(p.x, p.y, c.x, c.y); if (d < bd && los(p.x, p.y, c.x, c.y)) { bd = d; target = c; } }
  if (!search || search.c !== target) search = target ? { c: target, t: 0, snd: 0, lock: false } : null;
  if (search && !invOpen) {
    if (!keys.KeyE) { search.t = 0; search.lock = false; }
    else if (!search.lock) {
      search.t += dt / (search.c.searched ? 0.15 : search.c.type === 'safe' ? 3 : 1.6);
      search.snd -= dt;
      if (search.snd <= 0) { Snd.cloth(); search.snd = 0.55; }
      if (search.t >= 1) { search.c.searched = true; search.t = 0; search.lock = true; keys.KeyE = false; openInv(search.c); }
    }
  }
  const ex = exits.find(e => dist(p.x, p.y, e.x, e.y) < 100);
  if (ex) { evacT += dt; if (evacT >= 7) endRaid(true); } else evacT = 0;
}
function playerSees(x, y) {
  const p = player, d = dist(p.x, p.y, x, y), a = Math.atan2(y - p.y, x - p.x), df = Math.abs(angDiff(a, p.a));
  const cone = p.att.optic ? 700 : 520, beam = p.att.light ? 840 : 600;
  if (!(d < 110 || (df < 0.95 && d < cone) || (p.light && df < 0.2 && d < beam) || (df < 1.5 && d < 680 && lampLit(x, y)))) return false;
  const nx = -Math.sin(a) * 12, ny = Math.cos(a) * 12;
  return los(p.x, p.y, x, y) || los(p.x, p.y, x + nx, y + ny) || los(p.x, p.y, x - nx, y - ny);
}
