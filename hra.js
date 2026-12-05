(function(){
'use strict';
const CFG = window.HRA_CONFIG, T = window.HRA_TAJNE, SC = window.SCENY;
const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const params = new URLSearchParams(location.search);
// Testovací odkazy (&test=…) hrají v oddělené zkušební hře, ostrou hru nikdy nezmění.
const TEST = !!window.HRA_CONFIG && params.get('test') === window.HRA_CONFIG.TEST_KEY;
if (TEST) window.HRA_CONFIG.GAME_ID = window.HRA_CONFIG.TEST_GAME_ID || 'test';
const MISTNOSTI = ['Vstupní síň','Ložnice','Knihovna','Kaple','Pracovna','Věž','Pokladnice'];
const KRATCE    = ['Síň','Ložnice','Knihovna','Kaple','Pracovna','Věž','Poklad'];
const BARVY_HRACU = ['#ffd23f','#ff8a65','#7fdbff','#b8f28c','#f7a8ff','#ffffff'];
const NAP_CAS = 5*60*1000;   // po 5 minutách od prvního otevření uvidí celou nápovědu všichni

// ===================== KRYPTO =====================
const te = new TextEncoder(), td = new TextDecoder();
async function sha(txt){ const b = await crypto.subtle.digest('SHA-256', te.encode(txt)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
async function overOdpoved(id, odp){ const h = await sha('ZS|'+id+'|'+norm(odp)); return (T.hashes[id]||[]).includes(h); }
async function klic(odp){ const raw = await crypto.subtle.digest('SHA-256', te.encode('ZSKEY|'+norm(odp))); return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); }
async function desifruj(odp, b64){
  const bin = Uint8Array.from(atob(b64.trim()), c=>c.charCodeAt(0));
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv: bin.slice(0,12)}, await klic(odp), bin.slice(12));
  return td.decode(pt);
}
const odmenyCache = {};
async function odmena(nazev){
  if (odmenyCache[nazev]) return odmenyCache[nazev];
  const r = T.rewards[nazev], odp = (G.solved||{})[r.src];
  if (!odp) return null;
  for (const b of r.blobs){ try { return odmenyCache[nazev] = JSON.parse(await desifruj(odp, b)); } catch(e){} }
  return null;
}

// ===================== SYNCHRONIZACE =====================
let G = {};
let offset = 0;
const now = () => Date.now() + offset;
const posluchaci = [];
const Sync = { mode:'?', update:null, odpojeni:null, nacteno:false };

function nastavCestu(obj, cesta, hodnota){
  const casti = cesta.split('/'); let o = obj;
  for (let i=0;i<casti.length-1;i++){ if (typeof o[casti[i]] !== 'object' || o[casti[i]]===null) o[casti[i]] = {}; o = o[casti[i]]; }
  const k = casti[casti.length-1];
  if (hodnota === null) delete o[k]; else o[k] = hodnota;
}
function zmena(){ posluchaci.forEach(f=>f()); }

function initLokalni(){
  Sync.mode = 'lok';
  const KEY = 'zs_lok_'+CFG.GAME_ID;
  const bc = ('BroadcastChannel' in window) ? new BroadcastChannel(KEY) : null;
  const nacti = () => { try { G = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ G = {}; } zmena(); };
  Sync.update = (zmeny) => {
    let d; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ d = {}; }
    for (const [c,v] of Object.entries(zmeny)) nastavCestu(d, c, v);
    localStorage.setItem(KEY, JSON.stringify(d)); G = d; if (bc) bc.postMessage(1); zmena();
    return Promise.resolve();
  };
  const odpojit = [];
  Sync.odpojeni = (cesta) => odpojit.push(cesta);
  addEventListener('pagehide', ()=>{ const z={}; odpojit.forEach(c=>z[c]=null); Sync.update(z); });
  if (bc) bc.onmessage = nacti;
  addEventListener('storage', e=>{ if (e.key===KEY) nacti(); });
  Sync.jednou = (cesta, hodnota) => (G && G[cesta]) ? Promise.resolve() : Sync.update({[cesta]: hodnota});
  Sync.reset = () => { localStorage.removeItem(KEY); if (bc) bc.postMessage(1); };
  Sync.nacteno = true;
  nacti();
}
function initFirebase(){
  Sync.mode = 'fb';
  firebase.initializeApp(CFG.firebase);
  const db = firebase.database();
  const root = db.ref('hry/'+CFG.GAME_ID);
  db.ref('.info/serverTimeOffset').on('value', s=>{ offset = s.val()||0; });
  db.ref('.info/connected').on('value', s=>{ const el=$('#sync-stav'); el.className = s.val()?'ok':''; el.title = s.val()?'Připojeno':'Nepřipojeno'; if (s.val()) heartbeat(); });
  root.on('value', s=>{ G = s.val() || {}; Sync.nacteno = true; zmena(); });
  Sync.update = (zmeny) => root.update(zmeny);
  Sync.jednou = (cesta, hodnota) => root.child(cesta).transaction(v => v || hodnota);
  Sync.odpojeni = (cesta) => root.child(cesta).onDisconnect().remove();
  Sync.reset = () => root.remove();
}

// ===================== HRÁČ =====================
// V testovacím režimu (bez Firebase) má každá záložka vlastního hráče, aby šlo zkoušet ve více oknech.
const MOJE = CFG.firebase ? localStorage : sessionStorage;
let PID = MOJE.getItem('zs_pid');
if (!PID){ PID = 'p' + Math.random().toString(36).slice(2,10); MOJE.setItem('zs_pid', PID); }
let JMENO = MOJE.getItem('zs_jmeno') || '';
let mistnost = +(MOJE.getItem('zs_mist_'+CFG.GAME_ID) || 0);
// osobní kód z odkazu v SMS (…?h=KÓD) – určuje roli a otevírá vlastní obálku
let TOKEN = params.get('h') || MOJE.getItem('zs_h') || '';
let ROLE = null;
const DITE = () => !!ROLE && ROLE.role === 'dite';

async function urciRoli(){
  if (!TOKEN) return;
  const h = await sha('ZSH|'+norm(TOKEN));
  const r = (CFG.HRACI||{})[h];
  if (r){ ROLE = r; MOJE.setItem('zs_h', TOKEN); }
}

function heartbeat(){
  if (!JMENO || !Sync.update || !ROLE) return;
  Sync.update({ ['players/'+PID]: { name: JMENO, room: mistnost, seen: now(), role: ROLE.role } });
  Sync.odpojeni('players/'+PID);
}
function hraci(){
  const p = G.players || {}, t = now();
  return Object.entries(p).filter(([id,v])=>v && (t - (v.seen||0) < 25000 || id===PID))
    .map(([id,v])=>({id, ...v})).sort((a,b)=>a.id<b.id?-1:1);
}
function barvaHrace(id){ let h=0; for (const c of id) h=(h*31+c.charCodeAt(0))>>>0; return BARVY_HRACU[h%BARVY_HRACU.length]; }

// ===================== STAV =====================
const F = () => G.flags || {};
const SV = () => G.solved || {};
function odemceno(i){
  const f = F(), s = SV();
  return [true, f.dL, f.d1, f.dK, f.d2 && s.dvere2, f.dV, f.d3][i] ? true : false;
}
// UV lampa patří jednomu dítěti. Když jeho telefon zmizí ze hry, lampa „leží v zásuvce“.
const majitelUV = () => SV().suplik ? (G.uvOwner || null) : null;
const maUV = () => !!SV().suplik && majitelUV() === PID;
const lampaVolna = () => !!SV().suplik && !hraci().some(p=>p.id===majitelUV());

// ===================== ZVUKY =====================
let AC = null;
function ton(f, d, typ, hl){
  try{
    AC = AC || HUDBA.ctx();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = typ||'sine'; o.frequency.value = f; g.gain.value = hl||.12;
    g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + d);
    o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  }catch(e){}
}
const zvuk = {
  klik(){ ton(1400,.05,'square',.05); },
  ok(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>ton(f,.25,'triangle',.12),i*90)); },
  spatne(){ ton(160,.25,'sawtooth',.08); },
  cvak(){ ton(90,.12,'square',.25); setTimeout(()=>ton(60,.2,'square',.2),90); if (navigator.vibrate) navigator.vibrate([40,40,80]); },
  bzuk(){ ton(330,.08,'sine',.06); }
};

function toast(txt){ const t=$('#toast'); t.textContent=txt; t.classList.add('on'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove('on'),3000); }

// ===================== OBRAZOVKY =====================
function obrazovka(id){ document.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on', s.id===id)); }

function snih(){
  const s = $('#snih'); let h='';
  for (let i=0;i<40;i++) h += `<span class="vlocka" style="left:${Math.random()*100}vw;font-size:${8+Math.random()*12}px;animation-duration:${6+Math.random()*10}s;animation-delay:${-Math.random()*15}s">❄</span>`;
  s.innerHTML = h;
}

// Odpočet: kdo první vstoupí, zapíše čas otevření (teď + CEKANI_MIN) a ten platí pro všechny.
const CEKANI = () => (TEST && +params.get('cekani') ? +params.get('cekani') : (CFG.CEKANI_MIN||90)) * 60000;
async function vstup(){
  while (!Sync.nacteno) await new Promise(r=>setTimeout(r,100));
  if (TEST && !params.get('cekani')) { startHry(); return; }
  const od = TEST ? 0 : new Date(CFG.BRANA_OD).getTime();
  if (!G.otevreni && now() < od){
    $('#hrad').innerHTML = SC.hrad(); $('#prani').textContent = CFG.PRANI || '';
    $('#odpocet').innerHTML = ''; $('#odpocet-txt').textContent = 'Brána sídla zatím spí. Probudí se na Štědrý večer.';
    obrazovka('scr-odpocet');
    setTimeout(()=>location.reload(), Math.min(od - now() + 2000, 36e5));
    return;
  }
  if (!G.otevreni) await Sync.jednou('otevreni', now() + CEKANI());
  if (now() >= G.otevreni){ startHry(); return; }
  odpocet();
}
function odpocet(){
  $('#hrad').innerHTML = SC.hrad();
  $('#prani').textContent = CFG.PRANI || '';
  const tik = () => {
    const start = G.otevreni; if (!start) return;
    $('#odpocet-txt').textContent = 'Brána se otevře v ' + new Date(start).toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'});
    const z = start - now();
    if (z <= 0){ clearInterval(iv); zvuk.ok(); startHry(); return; }
    const h=Math.floor(z/36e5), m=Math.floor(z/6e4)%60, s=Math.floor(z/1e3)%60;
    const bl = (v,t)=>`<div><b>${String(v).padStart(2,'0')}</b><span>${t}</span></div>`;
    $('#odpocet').innerHTML = bl(h,'hod') + bl(m,'min') + bl(s,'sek');
  };
  const iv = setInterval(tik, 1000); tik();
  obrazovka('scr-odpocet');
}

function spust(){
  obrazovka('scr-uvod');
  if (!ROLE){
    $('#vstup').innerHTML = `<p class="chyba" style="text-align:center">Tahle brána tě nepozná.<br>Otevři prosím odkaz přesně tak, jak ti přišel v SMS.</p>`;
    return;
  }
  $('#role-txt').innerHTML = DITE()
    ? `Jsi <b>dědic rodu Misterů</b>. Jen dědicové smějí nést kouzelnou lampu a otočit zámkem baronovy truhly.`
    : `Jsi <b>strážkyně rodu Misterů</b>. Dědicům můžeš radit, držet tlačítka a luštit s nimi – ale lampu ani truhlu za ně neotevřeš.`;
  if (JMENO){ vstup(); return; }
  const inp = $('#jmeno');
  const go = () => { const j = inp.value.trim(); if (!j){ inp.focus(); return; } JMENO = j.slice(0,16); MOJE.setItem('zs_jmeno', JMENO); zvuk.ok(); vstup(); };
  $('#vstoupit').onclick = go; inp.onkeydown = e=>{ if (e.key==='Enter') go(); };
}

// ===================== HRA =====================
let klicSceny = '';
function startHry(){
  obrazovka('scr-hra');
  $('#snih').innerHTML = '';
  if (!odemceno(mistnost)) mistnost = 0;
  heartbeat(); setInterval(heartbeat, 6000);
  posluchaci.push(vykresli);
  vykresli();
  $('#btn-nalezeno').onclick = panelCas;
  const bh = $('#btn-hudba'); bh.textContent = HUDBA.muted() ? '🔇' : '🔊';
  bh.onclick = () => { bh.textContent = HUDBA.toggle() ? '🔇' : '🔊'; };
  if (Sync.mode==='lok'){ $('#sync-stav').className='lok'; $('#sync-stav').title='Testovací režim (bez Firebase)'; }
}

function jdi(i){
  if (!odemceno(i)){ zvuk.spatne(); toast('Tahle místnost je zatím zamčená.'); return; }
  if (i===mistnost) return;
  pustVse();
  mistnost = i; MOJE.setItem('zs_mist_'+CFG.GAME_ID, i);
  zvuk.klik(); heartbeat(); zavriPanel(); vykresli();
}

let predchoziF = null, klicPanelu = '';
function vykresli(){
  if (!$('#scr-hra').classList.contains('on')) return;
  const f = F(), s = SV();
  if (predchoziF){
    for (let i=1;i<MISTNOSTI.length;i++) if (odemceno(i) && !predchoziF['m'+i]){ zvuk.cvak(); setTimeout(zvuk.ok, 250); toast('Cvak! Otevřela se cesta: ' + MISTNOSTI[i]); }
    if (f.chest && !predchoziF.chest){ zvuk.cvak(); setTimeout(zvuk.ok, 250); toast('Truhla je otevřená!'); }
    if (f.d2 && !s.dvere2 && !predchoziF.d2) toast('Zelená a fialová září – ale zámek s kódem pořád drží.');
    if (s.dvere2 && !f.d2 && !predchoziF._kod){ zvuk.cvak(); toast('Kód sedí! Ještě ale musí zazářit obě světla.'); }
  }
  predchoziF = {chest: f.chest, d2: f.d2, _kod: !!s.dvere2};
  for (let i=1;i<MISTNOSTI.length;i++) predchoziF['m'+i] = odemceno(i);
  if (!odemceno(mistnost)) mistnost = 0;
  HUDBA.room(mistnost);

  // mapa
  const hr = hraci();
  $('#mapa').innerHTML = KRATCE.map((n,i)=>{
    const tu = hr.filter(p=>p.room===i);
    return `<div class="mchip ${odemceno(i)?'':'zamceno'} ${i===mistnost?'ja':''}" data-m="${i}">${odemceno(i)?esc(n):'🔒'}
      <div class="dots">${tu.map(p=>`<span class="dot" style="background:${barvaHrace(p.id)}" title="${esc(p.name)}">${esc((p.name||'?').slice(0,1).toUpperCase())}</span>`).join('')}</div></div>`;
  }).join('');
  document.querySelectorAll('.mchip').forEach(el=>el.onclick=()=>jdi(+el.dataset.m));

  const k = JSON.stringify([mistnost, f, Object.keys(s).sort()]);
  if (k !== klicSceny){ klicSceny = k; $('#scena').innerHTML = SC.mistnosti[mistnost]({f, s}); $('#nazev-mistnosti').textContent = MISTNOSTI[mistnost]; obnovStiskle(); }
  svetla();

  // inventář
  let inv = '';
  if (maUV()) inv += `<button class="predmet" id="btn-lampa">🔦 UV lampa</button>`;
  if (f.chest) inv += `<button class="predmet" id="btn-obalka">✉️ Obálka</button>`;
  $('#inventar').innerHTML = inv;
  if ($('#btn-lampa')) $('#btn-lampa').onclick = ()=>otevriPanel('_lampa');
  if ($('#btn-obalka')) $('#btn-obalka').onclick = ()=>otevriPanel('truhla');

  if (Sync.nacteno && JMENO && !G.startedAt) Sync.update({startedAt: now()});
  zkontrolujDvere();
  const pk = JSON.stringify([f, s, G.hs||{}, G.hk||{}, G.uvOwner||'', panelId==='_lampa'||panelId==='suplik' ? hraci().map(p=>p.id+p.room) : 0]);
  if (panelId && (panelId[0] !== '_' || panelId==='_lampa') && pk !== klicPanelu) { klicPanelu = pk; obnovPanel(); }
}

// ---------- tlačítka držená současně ----------
// Každé dveře mají dvě světla. Každé tlačítko musí držet jiný hráč.
const DVERE = { dL:['yellow','blue'], d1:['red','white'], dK:['green','red'], d2:['green','purple'], dV:['orange','white'], d3:['blue','silver'] };
const drzim = new Map();          // pointerId -> barva
const mojeDrzene = new Set();
let obnovaDrzeni = null;

function drzitele(btn){
  const h = (G.held||{})[btn] || {}, t = now();
  return Object.entries(h).filter(([,ts]) => t - ts < 9000).map(([pid])=>pid);
}
const aktivni = btn => drzitele(btn).length > 0;
function dvaRuzni(a, b){ const A = drzitele(a), Bh = drzitele(b); return A.some(x=>Bh.some(y=>y!==x)); }

function nastavDrzeni(btn, ano){
  if (ano){ mojeDrzene.add(btn); Sync.update({['held/'+btn+'/'+PID]: now()}); Sync.odpojeni('held/'+btn+'/'+PID); }
  else { mojeDrzene.delete(btn); Sync.update({['held/'+btn+'/'+PID]: null}); }
  clearInterval(obnovaDrzeni);
  if (mojeDrzene.size) obnovaDrzeni = setInterval(()=>{ const z={}; mojeDrzene.forEach(b=>z['held/'+b+'/'+PID]=now()); Sync.update(z); }, 3000);
}
function pustVse(){ drzim.clear(); [...mojeDrzene].forEach(b=>nastavDrzeni(b,false)); obnovStiskle(); }
function obnovStiskle(){ document.querySelectorAll('.hold').forEach(el=>el.classList.toggle('dole', mojeDrzene.has(el.dataset.btn))); }

function svetla(){
  const f = F();
  document.querySelectorAll('.svetlo').forEach(el=>{
    const on = aktivni(el.dataset.btn) || f[el.dataset.dvere];
    el.classList.toggle('on', !!on);
    el.setAttribute('fill', on ? el.dataset.barva : '#3a3a3a');
  });
}
const kontrolaT = {};
let varovano = 0;
function zkontrolujDvere(){
  const f = F();
  for (const [d, [a,b]] of Object.entries(DVERE)){
    if (f[d]) continue;
    if (dvaRuzni(a,b)){
      if (!kontrolaT[d]) kontrolaT[d] = setTimeout(()=>{ kontrolaT[d]=null; if (!F()[d] && dvaRuzni(a,b)) Sync.update({['flags/'+d]: true}); }, 500);
    } else if (mojeDrzene.has(a) && mojeDrzene.has(b) && Date.now() - varovano > 8000){
      varovano = Date.now();
      toast('Obě světla září, ale zámek nepovolil. Každé tlačítko musí držet někdo jiný.');
    }
  }
}

document.addEventListener('pointerdown', e=>{
  const h = e.target.closest && e.target.closest('.hold');
  if (!h) return;
  e.preventDefault();
  const b = h.dataset.btn;
  drzim.set(e.pointerId, b);
  if (!mojeDrzene.has(b)){ nastavDrzeni(b, true); zvuk.bzuk(); }
  obnovStiskle();
}, {passive:false});
function pusteno(e){
  const b = drzim.get(e.pointerId); if (!b) return;
  drzim.delete(e.pointerId);
  if (![...drzim.values()].includes(b)) nastavDrzeni(b, false);
  obnovStiskle();
}
addEventListener('pointerup', pusteno); addEventListener('pointercancel', pusteno);
addEventListener('blur', pustVse);
document.addEventListener('visibilitychange', ()=>{ if (document.hidden) pustVse(); });
document.addEventListener('contextmenu', e=>{ if (e.target.closest('#scena')) e.preventDefault(); });

document.addEventListener('click', e=>{
  if (e.target.closest('.hold')) return;
  const hs = e.target.closest && e.target.closest('#scena .hs');
  if (hs){ zvuk.klik(); otevriPanel(hs.dataset.id); }
});

function delkaHry(){
  if (!G.startedAt) return '';
  const ms = (G.finishedAt || now()) - G.startedAt;
  const min = Math.max(0, Math.round(ms/60000)), h = Math.floor(min/60), m = min%60;
  return (h ? h + ' h ' : '') + m + ' min';
}
const mmss = ms => { const sec = Math.ceil(Math.max(0,ms)/1000); return Math.floor(sec/60) + ':' + String(sec%60).padStart(2,'0'); };

// ===================== NÁPOVĚDY (4 kousky) =====================
// Kousek 1 a 2 mají děti (každé svůj), 3 a 4 jsou jen v celé nápovědě.
// Prvních 5 minut po prvním otevření si může dítě vzít jen svůj kousek, pak vidí celou nápovědu všichni.
const NAPOVEDY = {
  komoda:   ['Vezměte do ruky lopatu.', 'Kopejte na zahradě.', 'Co po kopání zůstane v zemi?', 'Není to hlína – je to prázdné místo.'],
  modra:    ['Je ze skla.', 'Najdete ji ve sklepě u vína.', '…i ve spíži a v lékárničce.', 'Má hrdlo a zátku.'],
  portret:  ['Vzpomeňte na dopis v kabátu.', 'Baronově tváři se nemá věřit.', 'Obraz se dá odklopit.', 'Podívejte se, co je za ním.'],
  pismena:  ['Hledejte místo, kde je spousta času.', 'Čtyři písmena = čtyři hodiny.', 'Dívejte se jen na krátkou ručičku.', 'Počítejte 1 = A, 2 = B…'],
  stolek:   ['Hlídá, co je za dveřmi.', 'Bez klíče nic neprozradí.', 'Visí na truhle i na dveřích.', 'Odemyká se klíčem.'],
  suplik:   ['Zhasněte světlo.', 'Čím víc jí je…', '…tím hůř vidíte.', 'Přichází každý večer.'],
  police:   ['Dopis na stole je zašifrovaný.', 'Každé písmeno je posunuté.', 'O kolik, to prozradí glóbus.', 'Abeceda v ložnici to ukáže celé.'],
  dopis:    ['Kolik bylo tří králů?', 'Tolik kroků zpátky v abecedě.', 'D → A, E → B…', 'Podívejte se na vyšívanou abecedu v ložnici.'],
  dvere2:   ['Začněte řádkem 6417.', 'Ty číslice v kódu vůbec nejsou.', 'Pak porovnejte řádky 1384 a 2736.', 'Hledejte číslici správně i na správném místě.'],
  svice:    ['Pozor, chyták!', 'Co se stane se svící, která hoří celou noc?', 'Sfouknutá svíce nedohoří.', 'Ráno zbydou jen ty sfouknuté.'],
  hodiny:   ['Jen krátká ručička.', 'Hodinová, ne minutová.', '8 hodin = 8. písmeno.', 'A = 1, B = 2…'],
  krabicka: ['Římská čísla jsou pod hodinami.', '8 + 12 není 44.', 'Baron pracoval v noci.', 'Osm večer je 20:00.'],
  kalendar: ['Baron to píše 1. ledna.', 'Předevčírem byl 30. prosinec.', 'Narozeniny měl mezi předevčírem a dneškem.', 'Letos mu bude 19, příští rok 20.'],
  vez:      ['Ve věži je ho hodně.', 'V knihovně se vyžaduje.', 'Zmizí, jakmile promluvíte.', 'Opak hluku.'],
  vahy:     ['Začněte prstenem 💍.', 'Kolik mincí váží koruna 👑?', 'Měsíce 🌙 jsou na misce dva.', '💍 = 3, 👑 = 8.'],
  truhla:   ['Každý symbol jste někde viděli s číslicí.', 'Pořadí je podle víka truhly.', 'Něco je vidět jen ve správném světle.', 'Hvězda je na zadní straně portrétu.'],
  dvere_dL: ['Nad dveřmi svítí žlutá a modrá.', 'Obě tlačítka najdete tady v síni.', 'Jeden člověk nesmí držet obě.', 'Žluté je v komodě, modré v modré skříňce.'],
  dvere_d1: ['Nad dveřmi svítí červená a bílá.', 'Červené je tady v síni.', 'Bílé je v ložnici.', 'Jeden zůstane v síni, druhý jde do ložnice – a držte naráz.'],
  dvere_dK: ['Zelená a červená.', 'Zelené je tady v knihovně.', 'Červené už znáte ze síně.', 'Někdo se musí vrátit do síně.'],
  dvere_dV: ['Oranžová a bílá.', 'Oranžové je tady v pracovně.', 'Bílé je daleko – v ložnici.', 'Jeden musí doběhnout až do ložnice.'],
  dvere_d3: ['Kde jste viděli modré tlačítko?', 'A kde stříbrné?', 'Jeden člověk nemůže být na dvou místech.', 'Modré je v síni, stříbrné ve věži.']
};
const zapsanyStart = new Map();
function napovedaHtml(id){
  const kusy = NAPOVEDY[id]; if (!kusy) return '';
  let start = (G.hs||{})[id];
  if (!start){
    // první otevření: čas zapíšeme až po vykreslení (zápis vyvolá překreslení panelu)
    if (!zapsanyStart.has(id)){ zapsanyStart.set(id, now()); setTimeout(()=>Sync.update({['hs/'+id]: zapsanyStart.get(id)}), 0); }
    start = zapsanyStart.get(id);
  }
  const konec = start + NAP_CAS;
  if (now() >= konec) return `<div class="napoveda">💡 <b>Nápověda</b><ol>${kusy.map(k=>`<li>${esc(k)}</li>`).join('')}</ol></div>`;
  const odpocet = `<span class="nap-odpocet" data-do="${konec}">${mmss(konec-now())}</span>`;
  if (!DITE()) return `<div class="napoveda mala">💡 Celá nápověda se odemkne za ${odpocet}.</div>`;
  const muj = ROLE.kus;
  if ((((G.hk||{})[id])||{})[muj]) return `<div class="napoveda">💡 Tvůj kousek: <b>${esc(kusy[muj])}</b><br><span class="mala">Celá nápověda za ${odpocet}.</span></div>`;
  return `<button class="btn-2" data-akce="napoveda">💡 Můj kousek nápovědy</button><div class="mala" style="text-align:center;margin-top:4px">Celá nápověda za ${odpocet}.</div>`;
}
function tikNapovedy(){
  let obnovit = false;
  document.querySelectorAll('.nap-odpocet').forEach(el=>{
    const z = +el.dataset.do - now();
    if (z <= 0) obnovit = true; else el.textContent = mmss(z);
  });
  if (obnovit && panelId){ klicPanelu = ''; obnovPanel(); }
}
setInterval(tikNapovedy, 1000);

// ===================== PŘÍBĚHY (věci, které jen zdrží) =====================
const PRIBEHY = {
  x_lustr: ['Benátský lustr', 'Baron ho prý vyměnil za tři vozy hanáckého obilí. Každý večer ho zapaloval sluha Kuba dlouhou tyčí s doutnajícím knotem. Kuba se bál výšek a dvakrát přitom baronovi zapálil paruku.'],
  x_obraz: ['Obraz krajiny', 'Obraz namaloval roku 1630 malíř Hvězdoslav. Zachycuje okolí sídla: zlatá pole Hané, v dálce věž kostela a kopec Kosíř. Hvězdoslav maloval jen v noci, a proto je na obraze měsíc – přestože je tam poledne.'],
  x_postel: ['Postel s nebesy', 'Baronova postel. Pod matrací se našla jen jedna věc: ponožka. Tu druhou baron hledal celý život.'],
  x_skrin: ['Šatní skříň', 'Visí v ní čtyři stejné černé kabáty a jeden hanácký kroj. V něm baron každý rok tančil na dožínkách. Prý velmi špatně, ale s velkým nadšením.'],
  x_svicen: ['Mosazný svícen', 'Baron v knihovně nikdy nesvítil jinak než svíčkou. Tvrdil, že se při ní knihy čtou dvakrát rychleji. Nikdo to nikdy neověřil.'],
  x_vitraz: ['Vitráž', 'Červená, modrá, žlutá a zelená – baronovy oblíbené barvy. Za slunečných dnů vrhala vitráž na podlahu duhu a baron si v ní rád zdříml.'],
  x_socha: ['Socha svatého Floriána', 'Ochránce před ohněm. Baron ji nechal postavit hned poté, co mu sluha Kuba podruhé zapálil paruku.'],
  x_lavice: ['Dubová lavice', 'Do opěradla je vyřezáno: „Tady jsem usnul při kázání – J. M., 1712.“ Rod Misterů měl spaní zřejmě v krvi.'],
  x_vyhled: ['Výhled z věže', 'Odsud je vidět celá Haná – pole, vesnice a v dálce světla Olomouce. Za jasných nocí tu baron počítal hvězdy. Došel do 4 711 a usnul.'],
  x_krkavec: ['Krkavec Hubert', 'Na věži bydlí odjakživa. Baron tvrdil, že Hubert umí mluvit. Za celý život ale Hubert řekl jen „krá“.'],
  x_dalekohled: ['Dalekohled', 'Přiložíš oko a uvidíš… vlastní obrovskou řasu. Dalekohled je obrácený. Baron to tak nechal schválně, aby mu nikdo nekoukal z věže do kuchyně.'],
  x_schody: ['Točité schody', 'Do věže vede přesně 97 schodů. Baron je každé ráno počítal – a každé ráno mu vyšlo jiné číslo.'],
  x_svicny: ['Zlaté svícny', 'Svíce v nich hoří bez přestání od chvíle, kdy baron odjel. Nikdo neví, kdo je mění.'],
  x_mince: ['Hromádky mincí', 'Zlaté mince! …Ne, počkat. Jsou to čokoládové mince ve zlatém staniolu. Baron měl smysl pro humor. Pravý poklad je v truhle.']
};

// ===================== PANEL (detail předmětu) =====================
let panelId = null;
let sviti = false;
function otevriPanel(id){ panelId = id; klicPanelu = ''; sviti = false; obnovPanel(); document.body.classList.add('panel-on'); }
function zavriPanel(){ panelId = null; document.body.classList.remove('panel-on'); }
$('#panel-bg').onclick = zavriPanel; $('#panel-zavrit').onclick = zavriPanel;

function formular(placeholder, typ){
  return `<input id="odp" ${typ==='cislo'?'inputmode="numeric"':''} autocomplete="off" autocapitalize="off" placeholder="${placeholder}">
    <div class="chyba" id="chyba"></div><div class="chyba" id="zamek-info"></div><button class="btn-hl" data-akce="zkusit">Zkusit</button>`;
}
const BARVA_TXT = { yellow:['žluté','var(--zluta)'], red:['červené','#ff6b5e'], blue:['modré','var(--modra)'], white:['bílé','#f2f2f2'],
  green:['zelené','var(--zelena)'], purple:['fialové','#c58bff'], orange:['oranžové','#ffab5e'], silver:['stříbrné','#c8d2dc'] };
const barva = b => `<b style="color:${BARVA_TXT[b][1]}">${BARVA_TXT[b][0]}</b>`;
// panel pro dveře se dvěma světly
function dverePanel(d, nazev, cil, popis, rytina){
  const [a,b] = DVERE[d];
  if (odemceno(cil)) return `<h2>${nazev}</h2><p>Dveře jsou otevřené.</p><button class="btn-hl" data-akce="jdi" data-m="${cil}">Projít: ${MISTNOSTI[cil]} ➜</button>`;
  return `<h2>${nazev}</h2><p>${popis} Nad dveřmi jsou dvě světýlka – ${barva(a)} a ${barva(b)}.</p>
    <div class="napis rytina">${rytina}</div>${napovedaHtml('dvere_'+d)}`;
}

// ---------- časový zámek po špatném pokusu (platí jen pro toho, kdo se spletl) ----------
const ZAMKY = { krabicka: true, truhla: true, svice: true };
function zamekZbyva(pid){ const l = ((G.locks||{})[pid]||{})[PID]; return l ? Math.max(0, (l.until||0) - now()) : 0; }
function tikZamku(){
  const el = $('#zamek-info'), btn = document.querySelector('#panel-obsah [data-akce="zkusit"]');
  if (!el || !btn) return;
  const pid = RESENI[panelId], z = pid && ZAMKY[pid] ? zamekZbyva(pid) : 0;
  if (z > 0){
    el.textContent = '🔒 Zámek se po tvém špatném pokusu zasekl. Další pokus za ' + mmss(z);
    btn.disabled = true; btn.style.opacity = .45;
  } else { el.textContent = ''; btn.disabled = false; btn.style.opacity = ''; }
}
setInterval(tikZamku, 1000);

const MLADI = 'Kouzelná lampa váží tolik, kolik toho její nositel v životě zažil a pochopil. Pro tak moudrou hlavu je neunesitelná – zvednout ji dokáže jen někdo z mladých dědiců.';

async function obnovPanel(){
  const id = panelId, f = F(), s = SV();
  const fokus = document.activeElement && document.activeElement.id==='odp' ? $('#odp').value : null;
  let h = '';
  switch(id){
    case '_lampa': {
      const tu = hraci().filter(p=>p.id!==PID && p.room===mistnost && p.role==='dite');
      h = `<h2>🔦 UV lampa</h2><p>Malá kouzelná lampa, která ukazuje neviditelný inkoust. Svítit s ní může jen ten, kdo ji drží.</p>`;
      if (!maUV()) h += `<p class="mala">Lampu už nemáš.</p>`;
      else if (tu.length) h += `<p>Předat lampu jinému dědici v této místnosti:</p>` + tu.map(p=>`<button class="btn-2" data-akce="predat" data-pid="${esc(p.id)}">Předat – ${esc(p.name)}</button>`).join('');
      else h += `<p class="mala">Lampu můžeš předat jen jinému dědici, který je ve stejné místnosti jako ty.</p>`;
      break;
    }
    // ----- SÍŇ -----
    case 'kabat':
      h = `<h2>Kabát na věšáku</h2><p>V kapse kabátu je složený dopis:</p>
        <div class="napis">Vítejte v mém sídle, milí dědicové.<br><br>Každé dveře tu mají dvě světla a každé světlo své tlačítko.
        Tlačítko ale nemusí být tam, kde svítí jeho světlo. Zámek povolí jen tehdy, když obě světla září <b>naráz</b> – a každé tlačítko drží <b>jiná ruka jiného člověka</b>.<br><br>
        Mé tváři nevěřte. Skrývá víc, než se zdá.<br><br>— Baron Mistera z Hané</div>`;
      break;
    case 'portret':
      if (!f.portret){
        h = `<h2>Portrét barona</h2><p>Baron Mistera přísně shlíží z pozlaceného rámu. Obraz visí trochu nakřivo.</p>
          <button class="btn-hl" data-akce="zaObraz">Podívat se za obraz</button>${napovedaHtml('portret')}`;
      } else {
        h = `<h2>Portrét barona</h2><p>Obraz je odklopený. Ve zdi za ním je výklenek s ${barva('red')} tlačítkem.</p>`;
        if (maUV() && sviti){ const r = await odmena('star'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
        else if (maUV()) h += `<button class="btn-hl" data-akce="uv">🔦 Posvítit UV lampou na zadní stranu plátna</button>`;
        else h += `<p class="mala">Zadní strana plátna je prázdná… nebo se to jen zdá?</p>`;
      }
      break;
    case 'komoda':
      h = `<h2>Stará komoda</h2>`;
      if (s.komoda) h += `<p>Horní zásuvka je otevřená. Bylo v ní ${barva('yellow')} tlačítko – teď je na komodě.</p>`;
      else h += `<p>Horní zásuvka nemá klíčovou dírku, jen mosaznou destičku s nápisem:</p>
        <div class="napis rytina">Čím víc z ní odebereš, tím je větší.</div>${formular('Odpověď…')}${napovedaHtml('komoda')}`;
      break;
    case 'modra':
      h = `<h2>Modrá skříňka</h2>`;
      if (s.modra) h += `<p>Dvířka jsou otevřená. Uvnitř bylo ${barva('blue')} tlačítko.</p>`;
      else h += `<p>Na dvířkách je namalováno:</p><div class="napis">Mám hrdlo, ale nemám hlavu.<br>Mám břicho, ale nemám nohy.<br>Místo klobouku nosím zátku.</div>
        ${formular('Co jsem?')}${napovedaHtml('modra')}`;
      break;
    case 'pismena':
      h = `<h2>Plechová skříňka</h2>`;
      if (s.pismena){ const r = await odmena('candle'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
      else h += `<p>Zámek má čtyři kolečka s písmeny. Pod ním je vyryto:</p><div class="napis rytina">Čas vám to poví.</div>
        ${formular('Čtyři písmena')}${napovedaHtml('pismena')}`;
      break;
    case 'dvere_dL':
      h = dverePanel('dL', 'Levé dveře', 1, 'Nízké dveře z tmavého dřeva.', 'Kdo chce spát, musí nejdřív bdít.');
      break;
    case 'dvere_d1':
      h = dverePanel('d1', 'Pravé dveře', 2, 'Těžké dubové dveře. Zpoza nich je cítit vůně starých knih.', 'Obě světla, jeden okamžik.');
      break;
    // ----- LOŽNICE -----
    case 'stolek':
      h = `<h2>Noční stolek</h2>`;
      if (s.stolek) h += `<p>Šuplík je otevřený. Leželo v něm ${barva('white')} tlačítko.</p>`;
      else h += `<p>Šuplík nočního stolku nejde otevřít. Do dřeva je vyřezáno:</p>
        <div class="napis rytina">Všechna tajemství, co znám, jsou u mě jako v sejfu.<br>Mám jazyk, a přesto nepromluvím.</div>${formular('Co jsem?')}${napovedaHtml('stolek')}`;
      break;
    case 'abeceda': {
      const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const radek = (od, do_) => `<tr><td>${A.slice(od,do_).split('').join(' ')}</td></tr><tr><td style="color:#8fc3ff">${A.slice(od,do_).split('').map(c=>A[(A.indexOf(c)+23)%26]).join(' ')}</td></tr>`;
      h = `<h2>Vyšívaná abeceda</h2><p>Na plátně je červenou nití vyšitá abeceda a pod každým písmenem modrou nití jiné:</p>
        <div class="napis rytina" style="text-align:center"><table class="abc">${radek(0,13)}${radek(13,26)}</table>
        Pro mé dědice, aby se v mých dopisech vyznali. — M.</div>`;
      break;
    }
    // ----- KNIHOVNA -----
    case 'globus':
      h = `<h2>Glóbus</h2><p>Na mosazném podstavci je vyryto:</p><div class="napis rytina">Za hvězdou putovali mudrci z Východu.<br>Kolik jich bylo, o tolik písmen se vrať.</div>`;
      break;
    case 'dopis':
      h = `<h2>Dopis na stole</h2><p>Na stole leží dopis psaný baronovou rukou. Dává smysl jen napůl:</p>
        <div class="napis"><div class="sifra">CD DWODVHP</div><br>Tam, kde je celý svět, najdete zelenou.</div>${napovedaHtml('dopis')}`;
      break;
    case 'suplik':
      h = `<h2>Zásuvka psacího stolu</h2>`;
      if (s.suplik){
        const maj = hraci().find(p=>p.id===majitelUV());
        if (maUV()) h += `<p>V zásuvce ležela malá <b>UV lampa</b> – ta, co ukazuje neviditelný inkoust. Máš ji u sebe (🔦 dole).</p>`;
        else if (maj) h += `<p>Zásuvka je prázdná. UV lampu nese <b>${esc(maj.name)}</b>.</p>`;
        else if (DITE()) h += `<p>V zásuvce leží malá kouzelná <b>UV lampa</b>.</p><button class="btn-hl" data-akce="vzitLampu">🔦 Vzít lampu</button>`;
        else h += `<p>V zásuvce leží malá kouzelná <b>UV lampa</b>. Zkusíš ji zvednout – a nejde to.</p><div class="napis">${MLADI}</div><p class="mala">Zavolej sem někoho z dědiců. Lampa tu na něj počká.</p>`;
      }
      else h += `<p>Na zámku zásuvky je vyryto:</p><div class="napis rytina">Čím víc mě je, tím méně vidíš.</div>${formular('Odpověď…')}${napovedaHtml('suplik')}`;
      break;
    case 'police':
      h = `<h2>Knihovna</h2>`;
      if (s.police){ const r = await odmena('snow'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
      else h += `<p>Police až ke stropu. Stovky knih – romány, slovníky, kuchařky, básně, cestopisy, encyklopedie…</p>
        <p>Za kterou knihu sáhnete?</p>${formular('Název knihy / druh knihy')}${napovedaHtml('police')}`;
      break;
    case 'dvere_dK':
      h = dverePanel('dK', 'Gotické dveře', 3, 'Úzké dveře s lomeným obloukem. Zpoza nich je cítit kadidlo.', 'Kdo se chce modlit, ať se nejdřív vrátí.');
      break;
    case 'dvere_d2': {
      const [a,b] = DVERE.d2;
      if (odemceno(4)){ h = `<h2>Dveře do pracovny</h2><p>Zámek povolil a světla září.</p><button class="btn-hl" data-akce="jdi" data-m="4">Projít: Pracovna ➜</button>`; break; }
      h = `<h2>Dveře s číselným zámkem</h2><p>Nad dveřmi jsou dvě světýlka – ${barva(a)} a ${barva(b)} ${f.d2?'(už svítí ✔)':''}. A k tomu číselný zámek ${s.dvere2?'(kód už sedí ✔)':''}.</p>`;
      if (!s.dvere2) h += `<p>Někdo už tu zkoušel kódy a do dřeva si vyryl poznámky:</p>
        <div class="napis rytina"><table class="tabulka">
          <tr><td>6417</td><td>nic nesedí</td></tr>
          <tr><td>6315</td><td>jedna číslice správně, ale na špatném místě</td></tr>
          <tr><td>8061</td><td>dvě číslice správně, obě na špatném místě</td></tr>
          <tr><td>1384</td><td>jedna číslice správně a na správném místě</td></tr>
          <tr><td>2736</td><td>jedna číslice správně a na správném místě</td></tr>
        </table>Číslice se v kódu neopakují.</div>${formular('Kód','cislo')}${napovedaHtml('dvere2')}`;
      else h += `<div class="napis rytina">Kód nestačí. Obě světla, jeden okamžik.</div>`;
      break;
    }
    // ----- KAPLE -----
    case 'svice':
      h = `<h2>Oltář</h2>`;
      if (s.svice) h += `<p>Pod oltářním plátnem se odklopila dvířka. Je za nimi ${barva('purple')} tlačítko.</p>`;
      else h += `<p>Na oltáři hoří svíce. Do kamene pod nimi je vytesáno:</p>
        <div class="napis rytina">Na oltáři hořelo devět svící. Průvan jich sfoukl čtyři, ostatní hořely dál, až do rána.<br><br>Kolik svící zbylo ráno na oltáři?</div>
        ${formular('Počet svící','cislo')}${napovedaHtml('svice')}`;
      break;
    case 'knizka':
      h = `<h2>Modlitební knížka</h2><p>Na pultíku leží stará knížka. Na první stránce je baronovou rukou připsáno:</p>
        <div class="napis">Vstával jsem, když se stmívalo, a uléhal s prvním kuropěním.<br>Mé hodiny nikdy neznaly poledne – jen půlnoc.</div>`;
      break;
    // ----- PRACOVNA -----
    case 'hodiny':
      h = `<h2>Hodiny na zdi</h2><p>Čtvery hodiny. Všechny stojí.</p><div style="display:flex;justify-content:center;gap:4px;flex-wrap:wrap">
        ${[[8,'I'],[12,'II'],[1,'III'],[4,'IV']].map(([x,t])=>SC.hodiny(x,t)).join('')}</div>
        <div class="napis rytina">Malá ručička ví víc než velká.<br>Jedna je A.</div>${napovedaHtml('hodiny')}`;
      break;
    case 'kalendar':
      h = `<h2>Trhací kalendář</h2>`;
      if (s.kalendar) h += `<p>Za kalendářem byla ve zdi skrýš s ${barva('orange')} tlačítkem.</p>`;
      else h += `<p>Kalendář ukazuje <b>1. ledna</b>. Na okraji je připsáno:</p>
        <div class="napis">Předevčírem mi bylo 17.<br>Příští rok mi bude 20.<br><br>Kdy mám narozeniny?</div>${formular('Datum')}${napovedaHtml('kalendar')}`;
      break;
    case 'okno':
      h = `<h2>Okno</h2><p>Venku tiše sněží. Na zamlženém skle někdo prstem napsal:</p><div class="napis">Kdo chce poklad, nesmí být sám.</div>`;
      break;
    case 'denik':
      h = `<h2>Baronův deník</h2><p>Poslední zápis:</p><div class="napis">Pokladnici jsem zamkl tak, jak to ještě nikdo neudělal.
        Modrá hlídá vstup, stříbrná hlídá nebe. Až zazáří obě v jediném okamžiku, dveře se otevřou.<br><br>
        Škoda jen, že člověk nemůže být na dvou místech zároveň.</div>`;
      break;
    case 'krabicka':
      h = `<h2>Dřevěná krabička</h2>`;
      if (s.krabicka){ const r = await odmena('bell'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
      else h += `<p>Zámek krabičky má jen jedno číselné kolečko. Na víku je baronovou rukou vyřezáno:</p>
        <div class="napis">Pracoval jsem po nocích a denní čas jsem skoro neznal.</div>
        <div class="napis rytina radky">I + II = 44<br>I + III = 33<br>IV − III = ?</div>
        ${formular('Číslice','cislo')}${napovedaHtml('krabicka')}`;
      break;
    case 'dvere_dV':
      h = dverePanel('dV', 'Dveře na schodiště', 5, 'Úzké dveře, za nimi točité schody nahoru.', 'Kdo chce ke hvězdám, musí se vrátit k posteli.');
      break;
    case 'dvere_d3':
      h = dverePanel('d3', 'Okované dveře', 6, 'Žádná klika, žádná klíčová dírka.', 'Kdo přijde sám, zůstane stát přede dveřmi.');
      break;
    // ----- VĚŽ -----
    case 'zvon':
      h = `<h2>Zvon</h2>`;
      if (s.vez) h += `<p>Když jsi nahlas vyslovil(a) odpověď, zvon se tiše zachvěl a ve zdi pod ním se otevřela skrýš se ${barva('silver')} tlačítkem.</p>`;
      else h += `<p>Starý bronzový zvon. Kolem okraje je vyryto:</p><div class="napis rytina">Stačí mě vyslovit, a už nejsem.</div>${formular('Odpověď…')}${napovedaHtml('vez')}`;
      break;
    case 'mapa':
      h = `<h2>Hvězdná mapa</h2><p>Na stole je rozvinutá mapa noční oblohy. Na okraji baron připsal:</p>
        <div class="napis">Hvězdy nejsou ve dne vidět. A některé nejsou vidět vůbec – dokud na ně nezasvítíš fialovým světlem.<br><br>Jednu takovou jsem schoval za svou tváří.</div>`;
      break;
    // ----- POKLADNICE -----
    case 'truhla':
      if (f.chest) h = `<h2>Baronova truhla</h2><p>Na dně truhly leží obálky zapečetěné baronovou pečetí. Jedna z nich je pro tebe, ${esc(JMENO)}.</p>
        ${G.finishedAt ? `<div class="odmena" style="text-align:center">⏱️ Sídlo jste otevřeli za <b>${esc(delkaHry())}</b></div>` : ''}
        ${SC.obalka().replace('<svg','<svg data-akce="obalka"')}<p class="mala" style="text-align:center">Klepni na obálku.</p><div id="obsah-obalky">${obsahObalky}</div>`;
      else {
        h = `<h2>Baronova truhla</h2><p>Na víku je vyryto pět symbolů:</p><div class="napis rytina" style="text-align:center;font-size:1.7rem">🕯 ★ 🌙 ❄ 🔔</div>
          <p>Pod nimi je zámek s pěti číslicemi. Vedle zámku drobné písmo: <i>„Kdo se splete, počká.“</i></p>`;
        if (DITE()) h += formular('Kód','cislo') + napovedaHtml('truhla');
        else h += `<div class="napis">Truhla poslouchá jen dědice rodu Misterů. Kód jim můžeš pošeptat, ale zámkem otočí dědic.</div>${napovedaHtml('truhla')}`;
      }
      break;
    case 'vahy':
      h = `<h2>Zlaté váhy</h2><p>Na stěně nad truhlou visí baronovy váhy. Na závaží ve tvaru měsíce je vyryto 🌙. Vedle je cedulka:</p>
        <div class="napis rytina">Jedna mince 🪙 váží přesně jeden lot.<br>Všechny tři váhy jsou v rovnováze.</div>
        ${SC.vaha('💍','🪙🪙🪙')}${SC.vaha('👑🪙','💍💍💍')}${SC.vaha('🌙🌙💍','👑🪙🪙🪙🪙🪙')}
        <p class="mala" style="text-align:center">Kolik lotů váží měsíc?</p>${napovedaHtml('vahy')}`;
      break;
    default:
      if (PRIBEHY[id]) h = `<h2>${esc(PRIBEHY[id][0])}</h2><div class="napis">${esc(PRIBEHY[id][1])}</div>`;
  }
  if (panelId !== id) return;
  $('#panel-obsah').innerHTML = h;
  if (fokus !== null && $('#odp')){ $('#odp').value = fokus; $('#odp').focus(); }
  const inp = $('#odp'); if (inp) inp.onkeydown = e=>{ if (e.key==='Enter') akce('zkusit'); };
  $('#panel-obsah').querySelectorAll('[data-akce]').forEach(el=>el.onclick = ()=>akce(el.dataset.akce, el));
  tikZamku();
}

// panel → id hádanky (pod tímto id jsou otisky odpovědí)
const RESENI = { komoda:'komoda', modra:'modra', pismena:'pismena', suplik:'suplik', police:'police', dvere_d2:'dvere2', krabicka:'krabicka', truhla:'truhla',
  stolek:'stolek', svice:'svice', kalendar:'kalendar', zvon:'vez' };
// panel → id nápovědy
const NAP_PANELU = { dvere_d2:'dvere2', zvon:'vez' };
async function akce(a, el){
  const id = panelId;
  if (a==='napoveda'){
    if (DITE()) Sync.update({['hk/'+(NAP_PANELU[id]||id)+'/'+ROLE.kus]: true});
    return;
  }
  if (a==='jdi'){ jdi(+el.dataset.m); return; }
  if (a==='zaObraz'){ zvuk.ok(); Sync.update({'flags/portret': true}); return; }
  if (a==='uv'){ zvuk.ok(); sviti = true; klicPanelu=''; obnovPanel(); return; }
  if (a==='vzitLampu'){ if (DITE() && lampaVolna()){ zvuk.ok(); Sync.update({uvOwner: PID}); } return; }
  if (a==='predat'){ zvuk.klik(); Sync.update({uvOwner: el.dataset.pid}); zavriPanel(); toast('Lampu jsi předal(a).'); return; }
  if (a==='obalka'){ otevriObalku(); return; }
  if (a==='zkusit'){
    const inp = $('#odp'); const v = inp.value.trim(); if (!v) return;
    const pid = RESENI[id];
    if (pid==='truhla' && !DITE()) return;
    if (ZAMKY[pid] && zamekZbyva(pid) > 0){ zvuk.spatne(); tikZamku(); return; }
    if (await overOdpoved(pid, v)){
      zvuk.ok();
      const z = {['solved/'+pid]: norm(v)};
      if (pid==='suplik' && DITE()) z.uvOwner = PID;
      if (pid==='truhla'){ z['flags/chest'] = true; if (!G.finishedAt) z.finishedAt = now(); }
      Sync.update(z);
    } else {
      zvuk.spatne(); $('#chyba').textContent = 'Nic se nestalo…'; inp.select();
      if (ZAMKY[pid]){
        const pokusy = ((((G.locks||{})[pid]||{})[PID]||{}).fails||0) + 1;
        // truhla: pokaždé 3 minuty; ostatní: 1 min, 2 min, 3 min… max 5 min
        const cekani = (pid==='truhla' ? 180 : Math.min(60*pokusy, 300)) * 1000;
        await Sync.update({['locks/'+pid+'/'+PID]: {fails: pokusy, until: now() + cekani}});
        tikZamku();
      }
      const po=$('#panel-obsah'); po.classList.remove('cvak'); void po.offsetWidth; po.classList.add('cvak');
    }
  }
}

// Každý hráč má vlastní obálku: soubor obalka-XXXX.enc zašifrovaný kódem truhly + osobním kódem z odkazu.
let obsahObalky = '';
async function otevriObalku(){
  const box = $('#obsah-obalky'); box.innerHTML = '<p class="mala">Lámu pečeť…</p>';
  try{
    const soubor = 'obalka-' + (await sha('ZSF|'+norm(TOKEN))).slice(0,12) + '.enc';
    const r = await fetch(soubor, {cache:'no-store'});
    if (!r.ok) throw new Error('chybí ' + soubor);
    const data = JSON.parse(await desifruj(SV().truhla + norm(TOKEN), await r.text()));
    zvuk.ok();
    obsahObalky = `<div class="napis" style="white-space:pre-wrap">${esc(data.text||'')}</div>${data.img && data.img.startsWith('data:image/')?`<img class="foto-obalka" alt="Fotka" src="${esc(data.img)}">`:''}`;
    box.innerHTML = obsahObalky; box.scrollIntoView({behavior:'smooth', block:'start'});
  } catch(e){
    console.error(e);
    box.innerHTML = '<p class="chyba">Pečeť nejde zlomit. (Je nahraný tvůj soubor s obálkou?)</p>';
  }
}

function panelCas(){
  panelId = '_cas';
  const hr = hraci();
  let h = `<h2>⏱️ ${G.finishedAt ? 'Celkový čas' : 'Ve hře už'}: ${esc(delkaHry() || '0 min')}</h2>`;
  h += `<h2 style="margin-top:18px">Kdo je kde</h2>` + hr.map(x=>`<div class="nalez"><span class="dot" style="background:${barvaHrace(x.id)};text-align:center">${esc(x.name.slice(0,1).toUpperCase())}</span><span>${esc(x.name)}${x.id===PID?' (ty)':''} – ${esc(MISTNOSTI[x.room]||'?')}</span></div>`).join('');
  $('#panel-obsah').innerHTML = h;
  document.body.classList.add('panel-on');
}

// ===================== START =====================
async function main(){
  snih();
  await urciRoli();
  if (CFG.firebase && window.firebase) { try { initFirebase(); } catch(e){ console.error(e); initLokalni(); } }
  else initLokalni();
  if (params.get('reset') && params.get('reset') === CFG.RESET_KEY){
    if (confirm('Opravdu smazat celý postup hry „'+CFG.GAME_ID+'“?')){ await Sync.reset(); MOJE.removeItem('zs_mist_'+CFG.GAME_ID); alert('Hotovo, hra je od začátku.'); }
    location.href = location.pathname; return;
  }
  if (params.get('jmeno')==='zmenit'){ MOJE.removeItem('zs_jmeno'); JMENO=''; }
  spust();
}
main();
})();
