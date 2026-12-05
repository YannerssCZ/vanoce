// Hudba ke hře – celá se vyrábí přímo v prohlížeči (Web Audio), žádné soubory ani cizí skladby.
// Každá místnost má svou náladu, při přechodu mezi nimi se hudba plynule prolne.
// Ložnice hraje „Tichou noc“ (lidová vánoční píseň, volné dílo) jako hrací skříňku.
(function(){
'use strict';
const AC0 = window.AudioContext || window.webkitAudioContext;
const VOL = .55;
let ctx = null, master = null, noiseBuf = null, cur = null;
let muted = false;
try { muted = localStorage.getItem('zs_hudba') === '0'; } catch(e){}

const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
const rnd = a => a[Math.floor(Math.random() * a.length)];

function init(c){
  if (ctx) return ctx;
  ctx = c || new AC0();
  master = ctx.createGain(); master.gain.value = muted ? 0 : VOL;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 3;
  master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

// ---------- hlasy ----------
function pad(bus, t, notes, dur, vol, o = {}){
  const a = o.a || 2, f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = o.cut || 700; f.Q.value = .4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + a);
  g.gain.setValueAtTime(vol, t + Math.max(a, dur - a));
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  f.connect(g); g.connect(bus);
  notes.forEach(n => [-7, 7].forEach(dt => {
    const os = ctx.createOscillator(); os.type = o.type || 'sawtooth';
    os.frequency.value = mtof(n); os.detune.value = dt;
    const og = ctx.createGain(); og.gain.value = 1 / (notes.length * 2);
    os.connect(og); og.connect(f); os.start(t); os.stop(t + dur + .1);
  }));
}
function pluck(bus, t, f, vol, o = {}){
  const dec = o.dec || 1, os = ctx.createOscillator(); os.type = o.type || 'triangle'; os.frequency.value = f;
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass';
  fl.frequency.setValueAtTime(o.cut || 2400, t); fl.frequency.exponentialRampToValueAtTime(300, t + dec);
  const g = ctx.createGain();
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dec);
  os.connect(fl); fl.connect(g); g.connect(bus); os.start(t); os.stop(t + dec + .05);
}
function partials(bus, t, f, vol, list){
  list.forEach(([r, a, d]) => {
    const os = ctx.createOscillator(); os.type = 'sine'; os.frequency.value = f * r;
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    os.connect(g); g.connect(bus); os.start(t); os.stop(t + d + .05);
  });
}
const bell = (bus, t, f, vol, dec = 4) => partials(bus, t, f, vol, [[1, 1, dec], [2.76, .35, dec * .6], [5.4, .15, dec * .35], [8.9, .06, dec * .2]]);
const box  = (bus, t, f, vol) => partials(bus, t, f, vol, [[1, 1, 1.9], [2, .3, 1.1], [3, .12, .6], [4.2, .05, .3]]);
function tick(bus, t, f, vol){
  const os = ctx.createOscillator(); os.type = 'square'; os.frequency.value = f;
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
  os.connect(fl); fl.connect(g); g.connect(bus); os.start(t); os.stop(t + .08);
}
function shimmer(bus, t, vol){ // jemné rolničky
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 6000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .35);
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + .4);
}
function wind(bus, st, vol){
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 500; fl.Q.value = 1.2;
  const lfo = ctx.createOscillator(); lfo.frequency.value = .07;
  const lg = ctx.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(fl.frequency);
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(fl); fl.connect(g); g.connect(bus);
  const t = ctx.currentTime; s.start(t); lfo.start(t);
  st.stops.push(() => { try { s.stop(); lfo.stop(); } catch(e){} });
}
function drone(bus, st, notes, vol, cut){
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut;
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 4);
  f.connect(g); g.connect(bus);
  notes.forEach(n => {
    const os = ctx.createOscillator(); os.type = 'sawtooth'; os.frequency.value = mtof(n);
    const og = ctx.createGain(); og.gain.value = 1 / notes.length; os.connect(og); og.connect(f); os.start();
    st.stops.push(() => { try { os.stop(); } catch(e){} });
  });
}

// ---------- Tichá noc (hrací skříňka) ----------
const SN_BARY = [
  [[67,3],[69,1],[67,2]], [[64,6]], [[67,3],[69,1],[67,2]], [[64,6]],
  [[74,4],[74,2]], [[71,6]], [[72,4],[72,2]], [[67,6]],
  [[69,4],[69,2]], [[72,3],[71,1],[69,2]], [[67,3],[69,1],[67,2]], [[64,6]],
  [[69,4],[69,2]], [[72,3],[71,1],[69,2]], [[67,3],[69,1],[67,2]], [[64,6]],
  [[74,4],[74,2]], [[77,3],[74,1],[71,2]], [[72,6]], [[76,6]],
  [[72,2],[67,2],[64,2]], [[67,3],[65,1],[62,2]], [[60,6]]
];
const AKORD = { C:[48,52,55,60], G:[43,50,55,59], F:[41,53,57,60] };
const SN_AKORDY = 'CCCCGGCCFCCCFCCCGGCCCGC'.split('');
const SN_UDALOSTI = {}; // osmina → tón
let pos = 0; SN_BARY.forEach(b => b.forEach(([m, d]) => { SN_UDALOSTI[pos] = m; pos += d; }));
const SN_DELKA = pos + 18; // pak tři takty ticha a znovu

// ---------- místnosti ----------
const ROOMS = [
  { // 0 SÍŇ – klidná a tajemná
    gain: 2.4, dt: 2,
    step(n, t, bus){
      const C = [[45,57,60,64],[41,53,57,60],[48,55,60,64],[40,52,56,59]];
      if (n % 4 === 0) pad(bus, t, C[((n / 4) | 0) % 4], 9.5, .06, {a: 2.5, cut: 650});
      if (Math.random() < .55) bell(bus, t + Math.random() * .4, mtof(rnd([69,72,74,76,79,81])), .035, 5);
    }
  },
  { // 1 LOŽNICE – hrací skříňka, Tichá noc
    gain: 0.8, dt: .45,
    step(n, t, bus){
      const m = n % SN_DELKA;
      if (SN_UDALOSTI[m] !== undefined) box(bus, t, mtof(SN_UDALOSTI[m]), .11);
      if (m < pos && m % 6 === 0){
        pad(bus, t, AKORD[SN_AKORDY[m / 6]], 3.3, .05, {a: .7, cut: 900, type: 'triangle'});
        shimmer(bus, t, .012);
      }
      if (m < pos && m % 6 === 3) shimmer(bus, t, .007);
    }
  },
  { // 2 KNIHOVNA – teplá, cembalo
    gain: 1.9, dt: .6,
    step(n, t, bus){
      const C = [[50,57,62,65],[43,55,59,62],[45,57,60,64],[50,57,62,65]];
      const ch = C[((n / 8) | 0) % 4];
      if (n % 8 === 0) pad(bus, t, ch, 6.5, .05, {a: 1.5, cut: 700, type: 'triangle'});
      if (Math.random() < .8) pluck(bus, t, mtof(ch[[0,1,2,3,2,1,2,3][n % 8]] + 12), .05, {type: 'sawtooth', cut: 1800, dec: .9});
      if (Math.random() < .12) box(bus, t + .1, mtof(rnd([74,77,81,86])), .03);
    }
  },
  { // 3 KAPLE – temná, dutý bourdon a hluboký zvon
    gain: 1.25, dt: 3,
    init(bus, st){ drone(bus, st, [26, 38, 45], .07, 240); },
    step(n, t, bus){
      const C = [[50,57,62,65],[46,58,62,65],[43,55,58,62],[45,57,61,64]];
      if (n % 4 === 0) pad(bus, t, C[((n / 4) | 0) % 4], 13, .05, {a: 3, cut: 520});
      if (n % 4 === 2 && Math.random() < .7) bell(bus, t + .2, mtof(rnd([50,45,57,62])), .05, 8);
      if (Math.random() < .2) box(bus, t + 1, mtof(rnd([69,74,77,81])), .02);
    }
  },
  { // 4 PRACOVNA – tikání hodin a napětí
    gain: 2.2, dt: .5,
    step(n, t, bus){
      tick(bus, t, n % 2 ? 1500 : 1900, .03);
      if (n % 16 === 0) pad(bus, t, ((n / 16) | 0) % 2 ? [36,48,52,55] : [40,47,52,55], 10, .045, {a: 3, cut: 450});
      if (Math.random() < .1) pluck(bus, t, mtof(rnd([64,67,71,72,76,79])), .05, {type: 'sine', dec: 1.8});
    }
  },
  { // 5 VĚŽ – vítr a řídké zvony
    gain: 1.8, dt: 4,
    init(bus, st){ wind(bus, st, .07); },
    step(n, t, bus){
      pad(bus, t, n % 2 ? [50,57] : [57,64], 7.5, .035, {a: 2, cut: 2000, type: 'sine'});
      if (Math.random() < .35) bell(bus, t + 1, mtof(rnd([76,81,88])), .02, 7);
    }
  },
  { // 6 POKLADNICE – slavnostní, jasná
    gain: 1.15, dt: .55,
    step(n, t, bus){
      const C = [[48,55,60,64],[43,55,59,62],[45,57,60,64],[41,53,57,60]];
      const ch = C[((n / 8) | 0) % 4];
      if (n % 8 === 0){ pad(bus, t, ch, 5.6, .05, {a: 1.2, cut: 1100}); bell(bus, t, mtof(ch[0] + 12), .06, 5); }
      if (Math.random() < .9) bell(bus, t, mtof(ch[[0,1,2,3,2,1,2,3][n % 8]] + 24), .045, 2.2);
    }
  }
];

// ---------- řízení ----------
function run(i){
  const bus = ctx.createGain(); bus.gain.setValueAtTime(.0001, ctx.currentTime);
  bus.connect(master);
  const def = ROOMS[i];
  bus.gain.linearRampToValueAtTime(def.gain || 1, ctx.currentTime + 2.5);
  const st = {n: 0, t: ctx.currentTime + .15, stops: []};
  if (def.init) def.init(bus, st);
  const iv = setInterval(() => {
    let kolik = 0;
    while (st.t < ctx.currentTime + .4 && kolik++ < 50){ def.step(st.n++, st.t, bus, st); st.t += def.dt; }
  }, 120);
  return {i, bus, iv, st};
}
function stop(c){
  clearInterval(c.iv);
  const t = ctx.currentTime;
  c.bus.gain.cancelScheduledValues(t); c.bus.gain.setValueAtTime(Math.max(c.bus.gain.value, .0001), t);
  c.bus.gain.linearRampToValueAtTime(.0001, t + 2);
  setTimeout(() => { c.st.stops.forEach(f => f()); try { c.bus.disconnect(); } catch(e){} }, 2300);
}

window.HUDBA = {
  ctx: () => init(),
  room(i){
    if (i < 0 || i >= ROOMS.length) return;
    init();
    if (cur && cur.i === i) return;
    if (cur) stop(cur);
    cur = run(i);
  },
  muted: () => muted,
  toggle(){
    init(); muted = !muted;
    try { localStorage.setItem('zs_hudba', muted ? '0' : '1'); } catch(e){}
    master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, .15);
    return muted;
  },
  // jen pro zkoušky: vykreslí místnost do offline kontextu
  test(c, i, sec){
    init(c);
    const def = ROOMS[i], bus = ctx.createGain(); bus.gain.value = def.gain || 1; bus.connect(master);
    const st = {n: 0, t: 0, stops: []};
    if (def.init) def.init(bus, st);
    while (st.t < sec){ def.step(st.n++, st.t, bus, st); st.t += def.dt; }
  }
};

// mobily spouštějí zvuk až po klepnutí; při přepnutí z aplikace hudba utichne
document.addEventListener('pointerdown', () => { if (ctx && ctx.state === 'suspended') ctx.resume().catch(()=>{}); }, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(()=>{}); else ctx.resume().catch(()=>{});
});
})();
