(function(){
'use strict';
const CFG = window.HRA_CONFIG, T = window.HRA_TAJNE, SC = window.SCENY;
const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const params = new URLSearchParams(location.search);
const MISTNOSTI = ['Vstupní síň','Knihovna','Pracovna','Pokladnice'];
const BARVY_HRACU = ['#ffd23f','#ff8a65','#7fdbff','#b8f28c','#f7a8ff','#ffffff'];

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
let G = {};               // sdílený stav hry
let offset = 0;           // rozdíl hodin vůči serveru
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
  Sync.odpojeni = (cesta) => root.child(cesta).onDisconnect().remove();
  Sync.reset = () => root.remove();
}

// ===================== HRÁČ =====================
// V testovacím režimu (bez Firebase) má každá záložka vlastního hráče, aby šlo zkoušet ve dvou oknech.
const MOJE = CFG.firebase ? localStorage : sessionStorage;
let PID = MOJE.getItem('zs_pid');
if (!PID){ PID = 'p' + Math.random().toString(36).slice(2,10); MOJE.setItem('zs_pid', PID); }
let JMENO = MOJE.getItem('zs_jmeno') || '';
let mistnost = +(MOJE.getItem('zs_mist_'+CFG.GAME_ID) || 0);

function heartbeat(){
  if (!JMENO || !Sync.update) return;
  Sync.update({ ['players/'+PID]: { name: JMENO, room: mistnost, seen: now() } });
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
const odemceno = i => i===0 || (i===1 && F().d1) || (i===2 && SV().dvere2) || (i===3 && F().d3);
// UV lampa patří jednomu hráči. Když jeho telefon zmizí ze hry, lampa „leží v zásuvce“.
const majitelUV = () => SV().suplik ? (G.uvOwner || null) : null;
const maUV = () => !!SV().suplik && majitelUV() === PID;
const lampaVolna = () => !!SV().suplik && !hraci().some(p=>p.id===majitelUV());

// ===================== ZVUKY =====================
let AC = null;
function ton(f, d, typ, hl){
  try{
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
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

function toast(txt){ const t=$('#toast'); t.textContent=txt; t.classList.add('on'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove('on'),2600); }

// ===================== OBRAZOVKY =====================
function obrazovka(id){ document.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on', s.id===id)); }

function snih(){
  const s = $('#snih'); let h='';
  for (let i=0;i<40;i++) h += `<span class="vlocka" style="left:${Math.random()*100}vw;font-size:${8+Math.random()*12}px;animation-duration:${6+Math.random()*10}s;animation-delay:${-Math.random()*15}s">❄</span>`;
  s.innerHTML = h;
}

function odpocet(){
  const start = new Date(CFG.START).getTime();
  $('#hrad').innerHTML = SC.hrad();
  $('#prani').textContent = CFG.PRANI || '';
  $('#start-txt').textContent = new Date(start).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
  const tik = () => {
    const z = start - Date.now();
    if (z <= 0){ clearInterval(iv); spust(); return; }
    const d=Math.floor(z/864e5), h=Math.floor(z/36e5)%24, m=Math.floor(z/6e4)%60, s=Math.floor(z/1e3)%60;
    const bl = (v,t)=>`<div><b>${String(v).padStart(2,'0')}</b><span>${t}</span></div>`;
    $('#odpocet').innerHTML = (d?bl(d,'dní'):'') + bl(h,'hod') + bl(m,'min') + bl(s,'sek');
  };
  const iv = setInterval(tik, 1000); tik();
  obrazovka('scr-odpocet');
}

function spust(){
  if (!JMENO){
    obrazovka('scr-uvod');
    const inp = $('#jmeno');
    const go = () => { const j = inp.value.trim(); if (!j){ inp.focus(); return; } JMENO = j.slice(0,16); MOJE.setItem('zs_jmeno', JMENO); zvuk.ok(); startHry(); };
    $('#vstoupit').onclick = go; inp.onkeydown = e=>{ if (e.key==='Enter') go(); };
  } else startHry();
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
  $('#btn-nalezeno').onclick = panelNalezeno;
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
  // zvuk cvaknutí při otevření dveří (u všech hráčů)
  if (predchoziF){
    for (const k of ['d1','d3','chest']) if (f[k] && !predchoziF[k]){ zvuk.cvak(); setTimeout(zvuk.ok, 250); toast(k==='chest' ? 'Truhla je otevřená!' : 'Cvak! Dveře se otevřely.'); }
    if (s.dvere2 && !predchoziF._d2) { zvuk.cvak(); }
  }
  predchoziF = {...f, _d2: !!s.dvere2};
  if (!odemceno(mistnost)) mistnost = 0;

  // mapa
  const hr = hraci();
  $('#mapa').innerHTML = MISTNOSTI.map((n,i)=>{
    const tu = hr.filter(p=>p.room===i);
    return `<div class="mchip ${odemceno(i)?'':'zamceno'} ${i===mistnost?'ja':''}" data-m="${i}">${odemceno(i)?esc(n):'🔒 '+(i+1)}
      <div class="dots">${tu.map(p=>`<span class="dot" style="background:${barvaHrace(p.id)}" title="${esc(p.name)}">${esc((p.name||'?').slice(0,1).toUpperCase())}</span>`).join('')}</div></div>`;
  }).join('');
  document.querySelectorAll('.mchip').forEach(el=>el.onclick=()=>jdi(+el.dataset.m));

  // scéna – překreslit jen když se změnilo něco viditelného (aby se nepřerušilo držení tlačítek)
  const k = JSON.stringify([mistnost, f, Object.keys(s).sort()]);
  if (k !== klicSceny){ klicSceny = k; $('#scena').innerHTML = SC.mistnosti[mistnost]({f, s}); $('#nazev-mistnosti').textContent = MISTNOSTI[mistnost]; obnovStiskle(); }
  svetla();

  // inventář
  $('#inventar').innerHTML = maUV() ? `<button class="predmet" id="btn-lampa">🔦 UV lampa</button>` : '';
  if ($('#btn-lampa')) $('#btn-lampa').onclick = ()=>otevriPanel('_lampa');

  if (Sync.nacteno && JMENO && !G.startedAt) Sync.update({startedAt: now()});
  zkontrolujDvere();
  const pk = JSON.stringify([f, s, G.hints||{}, G.uvOwner||'', panelId==='_lampa'||panelId==='suplik' ? hraci().map(p=>p.id+p.room) : 0]);
  if (panelId && (panelId[0] !== '_' || panelId==='_lampa') && pk !== klicPanelu) { klicPanelu = pk; obnovPanel(); }
}

// ---------- tlačítka držená současně ----------
const BTN_DVERE = { yellow:'d1', red:'d1', blue:'d3', green:'d3' };
const DVERE = { d1:['yellow','red'], d3:['blue','green'] };
const drzim = new Map();          // pointerId -> barva
const mojeDrzene = new Set();
let obnovaDrzeni = null;

function aktivni(btn){
  const h = (G.held||{})[btn] || {}, t = now();
  return Object.values(h).some(ts => t - ts < 9000);
}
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
    const b = el.id.slice(3);
    const on = aktivni(b) || f[BTN_DVERE[b]];
    el.classList.toggle('on', !!on);
    el.setAttribute('fill', on ? el.dataset.barva : '#3a3a3a');
  });
}
let kontrolaT = null;
function zkontrolujDvere(){
  const f = F();
  for (const [d, btns] of Object.entries(DVERE)){
    if (f[d]) continue;
    if (btns.every(aktivni)){
      if (!kontrolaT) kontrolaT = setTimeout(()=>{ kontrolaT=null; if (!F()[d] && btns.every(aktivni)) Sync.update({['flags/'+d]: true}); }, 500);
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

// ===================== PANEL (detail předmětu) =====================
let panelId = null;
const NAPOVEDY = {
  komoda: 'Představte si, že kopete lopatou na zahradě.',
  modra: 'Najdete ji ve sklepě u vína, ve spíži i v lékárničce.',
  portret: 'Baron v dopise píše, že jeho tváři se nemá věřit. Co je za ní?',
  pismena: 'Čtyři písmena… Kde v sídle je spousta času? Až to místo najdete, počítejte: 1 = A, 2 = B…',
  suplik: 'Zhasněte světlo. Čím je toho víc, tím hůř vidíte.',
  police: 'Dopis na stole je zašifrovaný – každé písmeno je posunuté. Kolik kroků zpátky? To prozradí glóbus.',
  dopis: 'Kolik bylo mudrců (tří králů)? O tolik písmen v abecedě se u každého písmene vraťte: D → A.',
  dvere2: 'Začněte řádkem 6417 – ty číslice v kódu vůbec nejsou. Pak porovnejte řádky 1384 a 2736.',
  hodiny: 'Dívejte se jen na krátkou (hodinovou) ručičku. 8 hodin = 8. písmeno abecedy.',
  krabicka: 'Římská čísla najdete pod hodinami na zdi. 8 + 12 není 44 – ale co když je večer? Osm večer je 20:00…',
  dvere3: 'Kde jste viděli modré a zelené tlačítko? Jeden člověk nemůže být na dvou místech zároveň…',
  vahy: 'Začněte prstenem 💍 – kolik mincí váží? Pak spočítejte korunu 👑. Nakonec měsíc 🌙 (jsou dva!).',
  truhla: 'Každý symbol jste už někde v sídle viděli i s číslicí. Vraťte se na ta místa – a nezapomeňte, že něco je vidět jen ve správném světle.'
};

let sviti = false;
function otevriPanel(id){ panelId = id; klicPanelu = ''; sviti = false; obnovPanel(); document.body.classList.add('panel-on'); }
function zavriPanel(){ panelId = null; document.body.classList.remove('panel-on'); }
$('#panel-bg').onclick = zavriPanel; $('#panel-zavrit').onclick = zavriPanel;

function napovedaHtml(id){
  if (!NAPOVEDY[id]) return '';
  if ((G.hints||{})[id]) return `<div class="napoveda">💡 ${esc(NAPOVEDY[id])}</div>`;
  return `<button class="btn-2" data-akce="napoveda">💡 Nápověda</button>`;
}
function formular(placeholder, typ){
  return `<input id="odp" ${typ==='cislo'?'inputmode="numeric"':''} autocomplete="off" autocapitalize="off" placeholder="${placeholder}">
    <div class="chyba" id="chyba"></div><div class="chyba" id="zamek-info"></div><button class="btn-hl" data-akce="zkusit">Zkusit</button>`;
}

// ---------- časový zámek po špatném pokusu (sdílený pro všechny hráče) ----------
const ZAMKY = { krabicka: true, truhla: true };
function zamekZbyva(pid){ const l = (G.locks||{})[pid]; return l ? Math.max(0, (l.until||0) - now()) : 0; }
function tikZamku(){
  const el = $('#zamek-info'), btn = document.querySelector('#panel-obsah [data-akce="zkusit"]');
  if (!el || !btn) return;
  const pid = RESENI[panelId], z = pid && ZAMKY[pid] ? zamekZbyva(pid) : 0;
  if (z > 0){
    const sec = Math.ceil(z/1000);
    el.textContent = '🔒 Zámek se po špatném pokusu zasekl. Další pokus za ' + Math.floor(sec/60) + ':' + String(sec%60).padStart(2,'0');
    btn.disabled = true; btn.style.opacity = .45;
  } else { el.textContent = ''; btn.disabled = false; btn.style.opacity = ''; }
}
setInterval(tikZamku, 1000);

async function obnovPanel(){
  const id = panelId, f = F(), s = SV();
  const fokus = document.activeElement && document.activeElement.id==='odp' ? $('#odp').value : null;
  let h = '';
  switch(id){
    case '_lampa': {
      const tu = hraci().filter(p=>p.id!==PID && p.room===mistnost);
      h = `<h2>🔦 UV lampa</h2><p>Malá lampa, která ukazuje neviditelný inkoust. Svítit s ní může jen ten, kdo ji drží.</p>`;
      if (!maUV()) h += `<p class="mala">Lampu už nemáš.</p>`;
      else if (tu.length) h += `<p>Předat lampu hráči v této místnosti:</p>` + tu.map(p=>`<button class="btn-2" data-akce="predat" data-pid="${esc(p.id)}">Předat – ${esc(p.name)}</button>`).join('');
      else h += `<p class="mala">Lampu můžeš předat jen někomu, kdo je ve stejné místnosti jako ty.</p>`;
      break;
    }
    // ----- SÍŇ -----
    case 'kabat':
      h = `<h2>Kabát na věšáku</h2><p>V kapse kabátu je složený dopis:</p>
        <div class="napis">Vítejte v mém sídle.<br><br>Každé dveře tu mají svá světla a každé světlo své tlačítko.
        Tlačítko ale nemusí svítit tam, kde ho mačkáte. A pozor – zámek povolí jen tehdy, když všechna jeho světla září <b>naráz</b>.<br><br>
        Mé tváři nevěřte. Skrývá víc, než se zdá.<br><br>— Baron Z.</div>`;
      break;
    case 'portret':
      if (!f.portret){
        h = `<h2>Portrét barona</h2><p>Baron Zimoslav přísně shlíží z pozlaceného rámu. Obraz visí trochu nakřivo.</p>
          <button class="btn-hl" data-akce="zaObraz">Podívat se za obraz</button>${napovedaHtml('portret')}`;
      } else {
        h = `<h2>Portrét barona</h2><p>Obraz je odklopený. Ve zdi za ním je výklenek s <b style="color:#ff6b5e">červeným tlačítkem</b>.</p>`;
        if (maUV() && sviti){ const r = await odmena('star'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
        else if (maUV()) h += `<button class="btn-hl" data-akce="uv">🔦 Posvítit UV lampou na zadní stranu plátna</button>`;
        else h += `<p class="mala">Zadní strana plátna je prázdná… nebo se to jen zdá?</p>`;
      }
      break;
    case 'komoda':
      h = `<h2>Stará komoda</h2>`;
      if (s.komoda) h += `<p>Horní zásuvka je otevřená. Bylo v ní <b style="color:var(--zluta)">žluté tlačítko</b> – teď je na komodě.</p>`;
      else h += `<p>Horní zásuvka nemá klíčovou dírku, jen mosaznou destičku s nápisem:</p>
        <div class="napis rytina">Čím víc z ní odebereš, tím je větší.</div>${formular('Odpověď…')}${napovedaHtml('komoda')}`;
      break;
    case 'modra':
      h = `<h2>Modrá skříňka</h2>`;
      if (s.modra) h += `<p>Dvířka jsou otevřená. Uvnitř bylo <b style="color:var(--modra)">modré tlačítko</b>.</p>`;
      else h += `<p>Na dvířkách je namalováno:</p><div class="napis">Mám hrdlo, ale nemám hlavu.<br>Mám břicho, ale nemám nohy.<br>Místo klobouku nosím zátku.</div>
        ${formular('Co jsem?')}${napovedaHtml('modra')}`;
      break;
    case 'pismena':
      h = `<h2>Plechová skříňka</h2>`;
      if (s.pismena){ const r = await odmena('candle'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
      else h += `<p>Zámek má čtyři kolečka s písmeny. Pod ním je vyryto:</p><div class="napis rytina">Čas vám to poví.</div>
        ${formular('Čtyři písmena')}${napovedaHtml('pismena')}`;
      break;
    case 'dvere1':
      if (f.d1) h = `<h2>Dveře do knihovny</h2><p>Dveře jsou odemčené.</p><button class="btn-hl" data-akce="jdi" data-m="1">Projít do knihovny ➜</button>`;
      else h = `<h2>Těžké dubové dveře</h2><p>Klika nepovolí. Nad dveřmi jsou dvě světýlka – <b style="color:var(--zluta)">žluté</b> a <b style="color:#ff6b5e">červené</b>.
        Pod nimi je vyryto:</p><div class="napis rytina">Obě světla, jeden okamžik.</div>`;
      break;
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
        else if (maj) h += `<p>Zásuvka je prázdná. UV lampu si vzal(a) <b>${esc(maj.name)}</b>.</p>`;
        else h += `<p>V zásuvce leží malá <b>UV lampa</b>.</p><button class="btn-hl" data-akce="vzitLampu">🔦 Vzít lampu</button>`;
      }
      else h += `<p>Na zámku zásuvky je vyryto:</p><div class="napis rytina">Čím víc mě je, tím méně vidíš.</div>${formular('Odpověď…')}${napovedaHtml('suplik')}`;
      break;
    case 'police':
      h = `<h2>Knihovna</h2>`;
      if (s.police){ const r = await odmena('snow'); h += `<div class="odmena">${esc(r?r.text:'')}</div>`; }
      else h += `<p>Police až ke stropu. Stovky knih – romány, slovníky, kuchařky, básně, cestopisy, encyklopedie…</p>
        <p>Za kterou knihu sáhnete?</p>${formular('Název knihy / druh knihy')}${napovedaHtml('police')}`;
      break;
    case 'dvere2':
      if (s.dvere2) h = `<h2>Dveře do pracovny</h2><p>Zámek povolil.</p><button class="btn-hl" data-akce="jdi" data-m="2">Projít do pracovny ➜</button>`;
      else h = `<h2>Dveře s číselným zámkem</h2><p>Někdo už tu zkoušel kódy a do dřeva si vyryl poznámky:</p>
        <div class="napis rytina"><table class="tabulka">
          <tr><td>6417</td><td>nic nesedí</td></tr>
          <tr><td>6315</td><td>jedna číslice správně, ale na špatném místě</td></tr>
          <tr><td>8061</td><td>dvě číslice správně, obě na špatném místě</td></tr>
          <tr><td>1384</td><td>jedna číslice správně a na správném místě</td></tr>
          <tr><td>2736</td><td>jedna číslice správně a na správném místě</td></tr>
        </table>Číslice se v kódu neopakují.</div>${formular('Kód','cislo')}${napovedaHtml('dvere2')}`;
      break;
    // ----- PRACOVNA -----
    case 'hodiny':
      h = `<h2>Hodiny na zdi</h2><p>Čtvery hodiny. Všechny stojí.</p><div style="display:flex;justify-content:center;gap:4px;flex-wrap:wrap">
        ${[[8,'I'],[12,'II'],[1,'III'],[4,'IV']].map(([x,t])=>SC.hodiny(x,t)).join('')}</div>
        <div class="napis rytina">Malá ručička ví víc než velká.<br>Jedna je A.</div>${napovedaHtml('hodiny')}`;
      break;
    case 'okno':
      h = `<h2>Okno</h2><p>Venku tiše sněží. Na zamlženém skle je někdo prstem napsal:</p><div class="napis">Kdo chce poklad, nesmí být sám.</div>`;
      break;
    case 'denik':
      h = `<h2>Baronův deník</h2><p>Poslední zápis:</p><div class="napis">Pokladnici jsem zamkl tak, jak to ještě nikdo neudělal.
        Modrá hlídá vstup, zelená hlídá moudrost. Až zazáří obě v jediném okamžiku, dveře se otevřou.<br><br>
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
    case 'dvere3':
      if (f.d3) h = `<h2>Dveře do pokladnice</h2><p>Okované dveře jsou otevřené. Zevnitř je cítit vůni vosku a staré dřevo.</p><button class="btn-hl" data-akce="jdi" data-m="3">Vstoupit do pokladnice ➜</button>`;
      else h = `<h2>Okované dveře</h2><p>Žádná klika, žádná klíčová dírka. Nad dveřmi jsou dvě světýlka – <b style="color:var(--modra)">modré</b> a <b style="color:var(--zelena)">zelené</b>.</p>
        <div class="napis rytina">Kdo přijde sám, zůstane stát přede dveřmi.</div>${napovedaHtml('dvere3')}`;
      break;
    // ----- POKLADNICE -----
    case 'truhla':
      if (f.chest) h = `<h2>Baronova truhla</h2><p>Na dně truhly leží obálky zapečetěné baronovou pečetí. Jedna z nich je pro tebe, ${esc(JMENO)}.</p>
        ${G.finishedAt ? `<div class="odmena" style="text-align:center">⏱️ Sídlo jste otevřeli za <b>${esc(delkaHry())}</b></div>` : ''}
        ${SC.obalka().replace('<svg','<svg data-akce="obalka"')}<p class="mala" style="text-align:center">Klepni na obálku.</p><div id="obsah-obalky">${obsahObalky}</div>`;
      else h = `<h2>Baronova truhla</h2><p>Na víku je vyryto pět symbolů:</p><div class="napis rytina" style="text-align:center;font-size:1.7rem">🕯 ★ 🌙 ❄ 🔔</div>
        <p>Pod nimi je zámek s pěti číslicemi. Vedle zámku drobné písmo: <i>„Kdo se splete, počká.“</i></p>${formular('Kód','cislo')}${napovedaHtml('truhla')}`;
      break;
    case 'vahy':
      h = `<h2>Zlaté váhy</h2><p>Na stěně nad truhlou visí baronovy váhy. Na závaží ve tvaru měsíce je vyryto 🌙. Vedle je cedulka:</p>
        <div class="napis rytina">Jedna mince 🪙 váží přesně jeden lot.<br>Všechny tři váhy jsou v rovnováze.</div>
        ${SC.vaha('💍','🪙🪙🪙')}${SC.vaha('👑🪙','💍💍💍')}${SC.vaha('🌙🌙💍','👑🪙🪙🪙🪙🪙')}
        <p class="mala" style="text-align:center">Kolik lotů váží měsíc?</p>${napovedaHtml('vahy')}`;
      break;
    default: h = '';
  }
  if (panelId !== id) return;
  $('#panel-obsah').innerHTML = h;
  if (fokus !== null && $('#odp')){ $('#odp').value = fokus; $('#odp').focus(); }
  const inp = $('#odp'); if (inp) inp.onkeydown = e=>{ if (e.key==='Enter') akce('zkusit'); };
  $('#panel-obsah').querySelectorAll('[data-akce]').forEach(el=>el.onclick = ()=>akce(el.dataset.akce, el));
  tikZamku();
}

const RESENI = { komoda:'komoda', modra:'modra', pismena:'pismena', suplik:'suplik', police:'police', dvere2:'dvere2', krabicka:'krabicka', truhla:'truhla' };
async function akce(a, el){
  const id = panelId;
  if (a==='napoveda'){
    if (confirm('Opravdu chcete nápovědu? Uvidí ji všichni hráči.')) Sync.update({['hints/'+id]: true});
    return;
  }
  if (a==='jdi'){ jdi(+el.dataset.m); return; }
  if (a==='zaObraz'){ zvuk.ok(); Sync.update({'flags/portret': true}); return; }
  if (a==='uv'){ zvuk.ok(); sviti = true; klicPanelu=''; obnovPanel(); return; }
  if (a==='vzitLampu'){ if (lampaVolna()){ zvuk.ok(); Sync.update({uvOwner: PID}); } return; }
  if (a==='predat'){ zvuk.klik(); Sync.update({uvOwner: el.dataset.pid}); zavriPanel(); toast('Lampu jsi předal(a).'); return; }
  if (a==='obalka'){ otevriObalku(); return; }
  if (a==='zkusit'){
    const inp = $('#odp'); const v = inp.value.trim(); if (!v) return;
    const pid = RESENI[id];
    if (ZAMKY[pid] && zamekZbyva(pid) > 0){ zvuk.spatne(); tikZamku(); return; }
    if (await overOdpoved(pid, v)){
      zvuk.ok();
      const z = {['solved/'+pid]: norm(v)};
      if (pid==='suplik') z.uvOwner = PID;
      if (pid==='truhla'){ z['flags/chest'] = true; if (!G.finishedAt) z.finishedAt = now(); }
      Sync.update(z);
    } else {
      zvuk.spatne(); $('#chyba').textContent = 'Nic se nestalo…'; inp.select();
      if (ZAMKY[pid]){
        const pokusy = (((G.locks||{})[pid]||{}).fails||0) + 1;
        // truhla: pokaždé 3 minuty; krabička: 1 min, 2 min, 3 min… max 5 min
        const cekani = (pid==='truhla' ? 180 : Math.min(60*pokusy, 300)) * 1000;
        await Sync.update({['locks/'+pid]: {fails: pokusy, until: now() + cekani}});
        tikZamku();
      }
      const po=$('#panel-obsah'); po.classList.remove('cvak'); void po.offsetWidth; po.classList.add('cvak');
    }
  }
}

let obsahObalky = '';
async function otevriObalku(){
  const box = $('#obsah-obalky'); box.innerHTML = '<p class="mala">Lámu pečeť…</p>';
  try{
    const r = await fetch('obalka.enc', {cache:'no-store'});
    const data = JSON.parse(await desifruj(SV().truhla, await r.text()));
    zvuk.ok();
    obsahObalky = `<div class="napis" style="white-space:pre-wrap">${esc(data.text||'')}</div>${data.img && data.img.startsWith('data:image/')?`<img class="foto-obalka" alt="Fotka" src="${esc(data.img)}">`:''}`;
    box.innerHTML = obsahObalky; box.scrollIntoView({behavior:'smooth', block:'start'});
  } catch(e){
    box.innerHTML = '<p class="chyba">Obálku se nepodařilo otevřít. (Je nahraný soubor obalka.enc a zašifrovaný správným kódem?)</p>';
  }
}

async function panelNalezeno(){
  panelId = '_nalezeno';
  const hr = hraci();
  let h = `<h2>⏱️ ${G.finishedAt ? 'Celkový čas' : 'Ve hře už'}: ${esc(delkaHry() || '0 min')}</h2>`;
  h += `<h2 style="margin-top:18px">Kdo je kde</h2>` + hr.map(x=>`<div class="nalez"><span class="dot" style="background:${barvaHrace(x.id)};text-align:center">${esc(x.name.slice(0,1).toUpperCase())}</span><span>${esc(x.name)}${x.id===PID?' (ty)':''} – ${esc(MISTNOSTI[x.room]||'?')}</span></div>`).join('');
  $('#panel-obsah').innerHTML = h;
  document.body.classList.add('panel-on');
}

// ===================== START =====================
async function main(){
  snih();
  if (CFG.firebase && window.firebase) { try { initFirebase(); } catch(e){ console.error(e); initLokalni(); } }
  else initLokalni();
  if (params.get('reset') && params.get('reset') === CFG.RESET_KEY){
    if (confirm('Opravdu smazat celý postup hry „'+CFG.GAME_ID+'“?')){ await Sync.reset(); MOJE.removeItem('zs_mist_'+CFG.GAME_ID); alert('Hotovo, hra je od začátku.'); }
    location.href = location.pathname; return;
  }
  if (params.get('jmeno')==='zmenit'){ MOJE.removeItem('zs_jmeno'); JMENO=''; }
  const start = new Date(CFG.START).getTime();
  if (Date.now() >= start || params.get('test') === CFG.TEST_KEY) spust(); else odpocet();
}
main();
})();
