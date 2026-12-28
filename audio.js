/* ПРОМЗОНА — часть игры. Порядок загрузки: world.js -> audio.js -> entities.js -> main.js (main последним: в нём старт). */

"use strict";

// ================= ЗВУК =================
const Snd = (() => {
  let ac = null, master, verb, punch, noiseBuf, ambientT = 5;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 6; comp.connect(ac.destination);
    const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 6200; soft.connect(comp);
    master = ac.createGain(); master.gain.value = profile.settings.vol; master.connect(soft);
    punch = ac.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
    punch.curve = curve; punch.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 2.8, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const b = ir.getChannelData(ch); let low = 0;
      for (let i = 0; i < b.length; i++) { low += ((Math.random() * 2 - 1) - low) * 0.12; b[i] = low * Math.pow(1 - i / b.length, 2.6) * 1.8; }
      for (const t of [0.16, 0.34, 0.61, 0.95]) {
        const s = Math.floor((t + ch * 0.023) * ac.sampleRate); let l = 0;
        for (let i = 0; i < 2600; i++) { l += ((Math.random() * 2 - 1) - l) * 0.15; b[s + i] += l * (1 - i / 2600) * (1.3 - t); }
      }
    }
    verb = ac.createConvolver(); verb.buffer = ir;
    const vg = ac.createGain(); vg.gain.value = 0.7; verb.connect(vg); vg.connect(master);
    for (const [freq, q, vol, rate] of [[260, 0.7, 0.075, 0.06], [640, 2.5, 0.014, 0.11]]) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
      const lfo = ac.createOscillator(), lg = ac.createGain(), lf = ac.createGain();
      lfo.frequency.value = rate; lg.gain.value = vol * 0.7; lf.gain.value = freq * 0.4;
      lfo.connect(lg); lg.connect(g.gain); lfo.connect(lf); lf.connect(f.frequency);
      s.connect(f); f.connect(g); g.connect(master); s.start(); lfo.start();
    }
  }
  function route(node, pan, send, dest) {
    let out = node;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); out = p; }
    out.connect(dest || master);
    if (send) { const g = ac.createGain(); g.gain.value = send; out.connect(g); g.connect(verb); }
  }
  function env(g, t, vol, dur, att) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (att || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function noise(vol, dur, type, freq, o = {}) {
    if (!ac || vol < 0.003) return;
    const t = ac.currentTime + (o.delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = o.q || 0.7;
    if (o.end) f.frequency.exponentialRampToValueAtTime(o.end, t + dur);
    env(g, t, vol, dur, o.att);
    s.connect(f); f.connect(g); route(g, o.pan, o.send, o.dest);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(vol, dur, freq, o = {}) {
    if (!ac || vol < 0.003) return;
    const t = ac.currentTime + (o.delay || 0), s = ac.createOscillator(), g = ac.createGain();
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(freq, t);
    if (o.end) s.frequency.exponentialRampToValueAtTime(o.end, t + dur);
    env(g, t, vol, dur, o.att);
    s.connect(g); route(g, o.pan, o.send, o.dest);
    s.start(t); s.stop(t + dur + 0.05);
  }
  function at(x, y, range) {
    const L = player || cam, d = dist(x, y, L.x, L.y);
    return { v: state === 'menu' ? 0 : clamp(1 - d / (range || 900), 0, 1) ** 1.4, pan: clamp((x - L.x) / 700, -0.85, 0.85), d };
  }
  const CAL = {
    pm:  { sub: 130, subEnd: 45, body: 1150, dur: 0.13, vol: 0.5, send: 0.35 },
    ak:  { sub: 105, subEnd: 34, body: 1400, dur: 0.18, vol: 0.75, send: 0.5 },
    mr:  { sub: 80,  subEnd: 28, body: 850,  dur: 0.32, vol: 0.95, send: 0.65 },
    svd: { sub: 66,  subEnd: 24, body: 1000, dur: 0.42, vol: 1.1, send: 0.9 }
  };
  return {
    init,
    volume(v) { if (master) master.gain.value = v; },
    shot(id, sup, x, y) {
      const c = CAL[id], { v, pan, d } = at(x, y, 2600), muff = 1 / (1 + d / 500);
      if (v <= 0) return;
      if (sup) {
        noise(0.35 * v, 0.09, 'lowpass', 750, { pan, end: 200, send: 0.1 });
        tone(0.3 * v, 0.09, c.sub * 0.8, { end: 40, pan });
        noise(0.08 * v, 0.14, 'lowpass', 2000, { pan, delay: 0.012 });
        noise(0.2 * v, 0.016, 'bandpass', 1300, { pan, delay: 0.045, q: 4 });
        return;
      }
      noise(c.vol * v * muff, 0.045, 'lowpass', 3600, { end: 700, pan, dest: punch });
      tone(c.vol * v, c.dur * 1.9, c.sub, { end: c.subEnd, pan, dest: punch });
      tone(c.vol * v * 0.45, c.dur, c.sub * 2.1, { end: c.sub * 0.7, pan, type: 'triangle', dest: punch });
      noise(c.vol * v * 0.9, c.dur, 'lowpass', c.body * muff + 200, { end: 140, pan, send: c.send, dest: punch });
      noise(0.11 * v * muff, 0.014, 'bandpass', 1500, { delay: 0.055, pan, q: 5 });
      noise(c.vol * v * 0.16, 0.55, 'lowpass', 520, { delay: 0.3, att: 0.03, pan: -pan * 0.7, send: 0.6 });
      noise(c.vol * v * 0.08, 0.8, 'lowpass', 300, { delay: 0.68, att: 0.06, pan: pan * 0.5, send: 0.5 });
    },
    casing(x, y, shell) {
      const { v, pan } = at(x, y, 500), t = rand(0.35, 0.55);
      if (shell) { noise(0.08 * v, 0.04, 'bandpass', 700, { delay: t, pan, q: 3 }); return; }
      for (const [dl, k] of [[0, 1], [0.1, 0.45]]) { tone(0.018 * v * k, 0.07, rand(2000, 2500), { delay: t + dl, pan, type: 'triangle' }); noise(0.03 * v * k, 0.02, 'bandpass', 1800, { delay: t + dl, pan, q: 3 }); }
    },
    hitMetal(x, y) {
      const { v, pan } = at(x, y), f = rand(230, 380);
      tone(0.11 * v, 0.28, f, { pan, send: 0.3 }); tone(0.05 * v, 0.16, f * 2.7, { pan }); noise(0.12 * v, 0.03, 'bandpass', 1800, { pan });
    },
    hitHard(x, y) { const { v, pan } = at(x, y); noise(0.25 * v, 0.08, 'lowpass', 700, { pan }); noise(0.07 * v, 0.14, 'bandpass', 1500, { pan, delay: 0.01 }); },
    flesh(x, y) { const { v, pan } = at(x, y); noise(0.4 * v, 0.1, 'lowpass', 330, { pan }); tone(0.22 * v, 0.1, 95, { end: 45, pan }); },
    step(surface, loud, x, y) {
      const { v: dv, pan } = at(x, y, 650), v = dv * loud;
      if (surface === 'gravel') for (let i = 0; i < 4; i++) noise(rand(0.04, 0.08) * v, 0.035, 'bandpass', rand(800, 2600), { delay: i * rand(0.012, 0.022), q: 1.4, pan });
      else if (surface === 'water') { noise(0.22 * v, 0.22, 'bandpass', 1500, { end: 450, q: 1.2, pan }); noise(0.1 * v, 0.1, 'bandpass', 2300, { delay: 0.07, q: 2, pan }); }
      else if (surface === 'grass') noise(0.09 * v, 0.12, 'bandpass', 1100, { att: 0.02, pan });
      else { noise(0.17 * v, 0.07, 'lowpass', 360, { pan }); noise(0.025 * v, 0.02, 'bandpass', 1600, { delay: 0.012, pan }); }
    },
    reload(id, dur) {
      const clack = (d, f, v) => { noise(v, 0.035, 'bandpass', f, { delay: d, q: 3 }); noise(v * 0.6, 0.06, 'lowpass', 500, { delay: d }); };
      if (id === 'mr') { for (let i = 0; i < 5; i++) clack(dur * (0.1 + i * 0.13), 900, 0.14); clack(dur * 0.82, 600, 0.28); clack(dur * 0.93, 1100, 0.3); }
      else { clack(0.08, 1300, 0.2); noise(0.07, 0.14, 'bandpass', 500, { delay: dur * 0.2 }); clack(dur * 0.62, 800, 0.3); clack(dur * 0.83, 1500, 0.24); clack(dur * 0.91, 950, 0.32); }
    },
    pump(x, y) { const { v, pan } = at(x, y); noise(0.2 * v, 0.06, 'bandpass', 650, { delay: 0.3, q: 2, pan }); noise(0.24 * v, 0.05, 'bandpass', 1100, { delay: 0.46, q: 2, pan }); },
    click() { noise(0.13, 0.02, 'bandpass', 1700, { q: 3 }); },
    cloth() { noise(0.09, 0.35, 'bandpass', 700, { q: 0.5, att: 0.05 }); },
    ding() { tone(0.05, 0.18, 420, { type: 'triangle' }); noise(0.07, 0.03, 'bandpass', 1400, { q: 3 }); },
    crackle(x, y) {
      const { v, pan } = at(x, y, 750);
      for (let i = 0; i < 6; i++) noise(rand(0.05, 0.14) * v, rand(0.012, 0.04), 'bandpass', rand(1400, 3200), { delay: rand(0, 0.45), q: 2, pan });
      tone(0.05 * v, 0.4, 100, { type: 'sawtooth', pan });
    },
    boom(x, y) {
      const { v, pan } = at(x, y, 2600), k = v;
      noise(1.2 * k, 1.1, 'lowpass', 1100, { end: 50, pan, send: 0.9, dest: punch });
      tone(1.2 * k, 0.9, 75, { end: 20, pan, dest: punch });
      for (let i = 0; i < 9; i++) noise(0.06 * k, 0.05, 'bandpass', rand(600, 2200), { delay: rand(0.25, 1.1), pan });
    },
    ambient(dt) {
      if (!ac || (ambientT -= dt) > 0) return;
      ambientT = rand(5, 12);
      const pan = rand(-0.9, 0.9), r = Math.random();
      if (r < 0.45) { const f = rand(75, 130); tone(0.022, 1.3, f, { type: 'sawtooth', end: f * 1.45, att: 0.35, pan, send: 0.8 }); noise(0.02, 1, 'bandpass', 520, { q: 9, end: 760, att: 0.3, pan, send: 0.5 }); }
      else if (r < 0.75) { noise(0.09, 0.5, 'lowpass', 260, { pan, send: 0.8 }); tone(0.05, 0.6, rand(150, 220), { pan, send: 0.9 }); }
      else for (let i = irand(2, 5); i > 0; i--) noise(0.045, 0.3, 'lowpass', 380, { delay: i * 0.14, pan, send: 0.9 });
    }
  };
})();
addEventListener('pointerdown', () => Snd.init());
