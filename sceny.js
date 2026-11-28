// Kresby místností (SVG). Každá funkce dostane stav hry a vrátí SVG.
window.SCENY = (function(){
  const W = 400, H = 520;

  const defs = `
  <defs>
    <filter id="zar" x="-150%" y="-150%" width="400%" height="400%">
      <feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="stin" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity=".5"/></filter>
    <linearGradient id="drevo" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7a4a26"/><stop offset="1" stop-color="#4c2b14"/></linearGradient>
    <linearGradient id="drevo2" x1="0" x2="1"><stop offset="0" stop-color="#5a3518"/><stop offset=".5" stop-color="#7d4d27"/><stop offset="1" stop-color="#5a3518"/></linearGradient>
    <linearGradient id="zlato" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f6dc8e"/><stop offset=".5" stop-color="#c99a3c"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
    <radialGradient id="tma" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <radialGradient id="otvor" cx=".5" cy=".6" r=".7"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#6b4a12"/></radialGradient>
  </defs>`;

  function shell(stena1, stena2, podlaha1, podlaha2, vzor){
    return `
    <rect x="0" y="0" width="${W}" height="${H}" fill="${stena2}"/>
    <rect x="0" y="0" width="${W}" height="430" fill="${stena1}"/>
    ${vzor||''}
    <rect x="0" y="300" width="${W}" height="130" fill="#000" opacity=".12"/>
    <rect x="0" y="296" width="${W}" height="6" fill="#000" opacity=".25"/>
    <polygon points="0,430 400,430 400,520 0,520" fill="${podlaha1}"/>
    ${Array.from({length:9},(_,i)=>`<line x1="${i*50}" y1="430" x2="${i*50-40}" y2="520" stroke="${podlaha2}" stroke-width="2"/>`).join('')}
    <rect x="0" y="424" width="${W}" height="10" fill="#2a170a"/>`;
  }
  const vignette = `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#tma)" pointer-events="none"/>`;

  function svetlo(id, x, y, barva){
    return `<g><circle cx="${x}" cy="${y}" r="9" fill="#222" stroke="#6d5a33" stroke-width="2"/>
      <circle id="sv-${id}" class="svetlo" data-barva="${barva}" cx="${x}" cy="${y}" r="6" fill="#3a3a3a"/></g>`;
  }
  function tlacitko(id, x, y, barva, r){
    r = r||17;
    return `<g class="hold" data-btn="${id}">
      <circle cx="${x}" cy="${y+3}" r="${r+5}" fill="#111" opacity=".55"/>
      <circle cx="${x}" cy="${y}" r="${r+5}" fill="#3b3b3b" stroke="#8a7440" stroke-width="2"/>
      <g class="kruh"><circle cx="${x}" cy="${y}" r="${r}" fill="${barva}"/>
      <ellipse class="lesk" cx="${x-r*.3}" cy="${y-r*.35}" rx="${r*.45}" ry="${r*.28}" fill="#fff" opacity=".45"/></g>
      <circle cx="${x}" cy="${y}" r="${r+14}" fill="transparent"/>
    </g>`;
  }
  function dvereZavrene(x,y,w,h, kov){
    return `<rect x="${x-8}" y="${y-8}" width="${w+16}" height="${h+8}" rx="6" fill="#2b1a0c"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="url(#drevo)" stroke="#2a170a" stroke-width="3"/>
      <rect x="${x+10}" y="${y+14}" width="${w/2-15}" height="${h*0.38}" fill="none" stroke="#3d2310" stroke-width="3"/>
      <rect x="${x+w/2+5}" y="${y+14}" width="${w/2-15}" height="${h*0.38}" fill="none" stroke="#3d2310" stroke-width="3"/>
      <rect x="${x+10}" y="${y+h*0.5}" width="${w/2-15}" height="${h*0.42}" fill="none" stroke="#3d2310" stroke-width="3"/>
      <rect x="${x+w/2+5}" y="${y+h*0.5}" width="${w/2-15}" height="${h*0.42}" fill="none" stroke="#3d2310" stroke-width="3"/>
      ${kov?`<rect x="${x}" y="${y+40}" width="${w}" height="9" fill="#555"/><rect x="${x}" y="${y+h-55}" width="${w}" height="9" fill="#555"/>
        ${[0,1,2,3,4].map(i=>`<circle cx="${x+10+i*(w-20)/4}" cy="${y+44}" r="2.5" fill="#999"/><circle cx="${x+10+i*(w-20)/4}" cy="${y+h-51}" r="2.5" fill="#999"/>`).join('')}`:
        `<circle cx="${x+w-16}" cy="${y+h*0.52}" r="6" fill="url(#zlato)"/>`}`;
  }
  function dvereOtevrene(x,y,w,h){
    return `<rect x="${x-8}" y="${y-8}" width="${w+16}" height="${h+8}" rx="6" fill="#2b1a0c"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#otvor)"/>
      <polygon points="${x},${y} ${x+22},${y+14} ${x+22},${y+h-6} ${x},${y+h}" fill="#5a3518" stroke="#2a170a" stroke-width="2"/>
      <text x="${x+w/2+8}" y="${y+h/2}" text-anchor="middle" font-size="28" fill="#5a3a0a" opacity=".7">➜</text>`;
  }

  // ---------------- MÍSTNOST 1: VSTUPNÍ SÍŇ ----------------
  function sin(S){
    const f=S.f, s=S.s;
    const tapeta = Array.from({length:8},(_,i)=>Array.from({length:6},(_,j)=>`<text x="${i*55+(j%2)*27}" y="${j*55+30}" font-size="14" fill="#fff" opacity=".05">❦</text>`).join('')).join('');
    let o = shell('#5b1f24','#3a1216','#4a2a16','#38200f', tapeta);
    // lustr
    o += `<g opacity=".95"><line x1="200" y1="0" x2="200" y2="40" stroke="#8a6a2a" stroke-width="2"/>
      <path d="M160 48 Q200 70 240 48" stroke="url(#zlato)" stroke-width="4" fill="none"/>
      ${[160,180,200,220,240].map(x=>`<rect x="${x-2}" y="34" width="4" height="12" fill="#f3ead7"/><circle cx="${x}" cy="30" r="4" fill="#ffd27a" filter="url(#zar)"/>`).join('')}</g>`;
    // koberec
    o += `<ellipse cx="200" cy="472" rx="150" ry="28" fill="#6b1d22" stroke="#c99a3c" stroke-width="3"/>`;
    // dveře
    o += `<g class="hs" data-id="dvere1">${f.d1?dvereOtevrene(150,150,100,274):dvereZavrene(150,150,100,274)}</g>`;
    o += svetlo('yellow',180,128,'#ffd23f') + svetlo('red',220,128,'#ff4b3e');
    // portrét
    const portret = `<rect x="0" y="0" width="100" height="126" fill="url(#zlato)" filter="url(#stin)"/>
      <rect x="8" y="8" width="84" height="110" fill="#2c2433"/>
      <ellipse cx="50" cy="56" rx="20" ry="25" fill="#d9b48f"/>
      <path d="M24 118 Q26 84 50 82 Q74 84 76 118Z" fill="#1d1a2a"/>
      <path d="M30 46 Q50 18 70 46 Q62 34 50 36 Q38 34 30 46Z" fill="#cfcfcf"/>
      <path d="M38 66 Q50 76 62 66 Q56 80 50 80 Q44 80 38 66Z" fill="#e8e8e8"/>
      <circle cx="42" cy="54" r="2.2" fill="#222"/><circle cx="58" cy="54" r="2.2" fill="#222"/>
      <rect x="40" y="96" width="20" height="5" fill="url(#zlato)"/>`;
    if (f.portret){
      o += `<g class="hs" data-id="portret"><rect x="38" y="120" width="80" height="100" rx="4" fill="#24090c"/>
        <rect x="38" y="120" width="80" height="100" rx="4" fill="none" stroke="#000" opacity=".5" stroke-width="4"/>
        <g transform="translate(108,118) skewY(-8) scale(.55,1)">${portret}</g></g>`;
      o += tlacitko('red',78,170,'#ff4b3e');
    } else {
      o += `<g class="hs" data-id="portret" transform="translate(28,108) rotate(-3 50 63)">${portret}</g>`;
    }
    // skříňka s písmeny
    o += `<g class="hs" data-id="pismena">
      <rect x="266" y="190" width="58" height="66" rx="4" fill="#6f7377" stroke="#2f3133" stroke-width="2" filter="url(#stin)"/>
      ${s.pismena?`<rect x="270" y="194" width="50" height="58" fill="#1a1a1a"/><path d="M266 190 L246 200 L246 250 L266 256Z" fill="#5a5d61"/>
        <rect x="287" y="225" width="5" height="22" fill="#f3ead7"/><circle cx="289.5" cy="221" r="4" fill="#ffd27a" filter="url(#zar)"/>`:
      `${[0,1,2,3].map(i=>`<rect x="${271+i*12.5}" y="215" width="10" height="20" rx="2" fill="#2b2b2b"/><text x="${276+i*12.5}" y="229" font-size="10" fill="#e8c36a" text-anchor="middle" font-family="monospace">?</text>`).join('')}`}
    </g>`;
    // věšák s kabátem
    o += `<g class="hs" data-id="kabat">
      <rect x="352" y="140" width="6" height="284" fill="url(#drevo2)"/><ellipse cx="355" cy="424" rx="26" ry="6" fill="#2a170a"/>
      <path d="M340 150 L370 150" stroke="#5a3518" stroke-width="5" stroke-linecap="round"/>
      <path d="M335 158 Q355 150 375 158 L385 300 Q355 312 325 300Z" fill="#2c3a5a" filter="url(#stin)"/>
      <path d="M355 160 L355 296" stroke="#1b2540" stroke-width="2"/>
      <rect x="333" y="230" width="16" height="22" rx="2" fill="#24304d"/>
      <path d="M335 158 Q345 170 355 162 Q365 170 375 158" fill="#1b2540"/>
      <path d="M348 152 Q356 128 372 140" stroke="#8b1e1e" stroke-width="7" fill="none" stroke-linecap="round"/>
    </g>`;
    // komoda (žluté tlačítko)
    o += `<g class="hs" data-id="komoda">
      <rect x="20" y="328" width="122" height="96" rx="4" fill="url(#drevo)" stroke="#2a170a" stroke-width="2" filter="url(#stin)"/>
      <rect x="14" y="322" width="134" height="10" rx="3" fill="#5a3518"/>
      ${[0,1,2].map(i=>`<rect x="28" y="${340+i*27}" width="106" height="22" rx="2" fill="#6a3e1f" stroke="#2a170a"/><circle cx="81" cy="${351+i*27}" r="3.5" fill="url(#zlato)"/>`).join('')}
      ${s.komoda?`<rect x="28" y="333" width="106" height="10" fill="#2a170a"/>`:``}
      <rect x="40" y="300" width="20" height="22" rx="3" fill="#c7d6e8" opacity=".7"/><rect x="47" y="292" width="6" height="9" fill="#c7d6e8" opacity=".7"/>
    </g>`;
    if (s.komoda) o += tlacitko('yellow',105,304,'#ffd23f',15);
    // modrá skříňka
    o += `<g class="hs" data-id="modra">
      <rect x="268" y="368" width="104" height="58" rx="4" fill="#2f5ea8" stroke="#16305a" stroke-width="2" filter="url(#stin)"/>
      <rect x="262" y="362" width="116" height="9" rx="3" fill="#24497f"/>
      <line x1="320" y1="374" x2="320" y2="420" stroke="#16305a" stroke-width="2"/>
      <circle cx="312" cy="397" r="3" fill="url(#zlato)"/><circle cx="328" cy="397" r="3" fill="url(#zlato)"/>
      ${s.modra?`<rect x="272" y="374" width="44" height="48" fill="#0b1630"/>`:''}
    </g>`;
    if (s.modra) o += tlacitko('blue',320,344,'#3f8cff',15);
    o += vignette;
    return wrap(o);
  }

  // ---------------- MÍSTNOST 2: KNIHOVNA ----------------
  function knihovna(S){
    const f=S.f, s=S.s;
    const pruhy = Array.from({length:20},(_,i)=>`<rect x="${i*20}" y="0" width="10" height="300" fill="#fff" opacity=".025"/>`).join('');
    let o = shell('#1f3b2c','#132619','#3e2412','#2b180b', pruhy);
    // police s knihami
    const barvy=['#7b2d26','#2d4a7b','#6b5a1e','#3e6b3a','#5a2d6b','#8a4b20','#26505a','#7a6a55','#4a1e1e','#a0823c'];
    let knihy='';
    for (let r=0;r<5;r++){
      let x=26, k=0;
      while (x<146){
        const w=8+((r*7+k*13)%9), h=44+((r*5+k*11)%14);
        const chybi = s.police && r===2 && k===4;
        if (!chybi) knihy += `<rect x="${x}" y="${104+r*64+(58-h)}" width="${w}" height="${h}" fill="${barvy[(r*3+k)%barvy.length]}" stroke="#0005"/>
          <rect x="${x+1}" y="${104+r*64+(58-h)+8}" width="${w-2}" height="2" fill="#e8c36a" opacity=".5"/>`;
        x+=w+1; k++;
      }
    }
    o += `<g class="hs" data-id="police">
      <rect x="16" y="94" width="140" height="330" fill="url(#drevo)" stroke="#2a170a" stroke-width="3" filter="url(#stin)"/>
      ${[0,1,2,3,4].map(r=>`<rect x="22" y="${104+r*64}" width="128" height="58" fill="#1a0f07"/><rect x="18" y="${162+r*64}" width="136" height="6" fill="#5a3518"/>`).join('')}
      ${knihy}</g>`;
    if (s.police) o += tlacitko('green', 90, 251, '#37d67a', 13);
    // glóbus
    o += `<g class="hs" data-id="globus">
      <rect x="196" y="320" width="8" height="70" fill="url(#zlato)"/><ellipse cx="200" cy="392" rx="30" ry="7" fill="#5a3518"/>
      <circle cx="200" cy="270" r="44" fill="#2f6f8f" stroke="url(#zlato)" stroke-width="5" filter="url(#stin)"/>
      <path d="M170 250 Q185 238 196 252 Q190 268 176 266Z M205 240 Q228 236 234 256 Q222 276 210 268 Q214 254 205 240Z M182 286 Q196 280 204 296 Q192 306 182 286Z" fill="#c9b27a"/>
      <path d="M156 270 A44 44 0 0 0 244 270" fill="none" stroke="#c99a3c" stroke-width="2" opacity=".6"/>
    </g>`;
    // psací stůl
    o += `<rect x="162" y="364" width="112" height="10" fill="#5a3518"/>
      <rect x="168" y="374" width="12" height="52" fill="#4c2b14"/><rect x="256" y="374" width="12" height="52" fill="#4c2b14"/>`;
    o += `<g class="hs" data-id="suplik"><rect x="184" y="376" width="68" height="22" rx="2" fill="#6a3e1f" stroke="#2a170a"/>
      <circle cx="218" cy="387" r="3.5" fill="url(#zlato)"/>${s.suplik?`<rect x="186" y="378" width="64" height="6" fill="#1a0f07"/>`:''}</g>`;
    o += `<g class="hs" data-id="dopis"><g transform="rotate(-6 200 352)"><rect x="180" y="342" width="44" height="26" fill="#efe3c4" filter="url(#stin)"/>
      ${[0,1,2].map(i=>`<line x1="185" y1="${349+i*6}" x2="${215-i*4}" y2="${349+i*6}" stroke="#5a4a2a" stroke-width="1.2"/>`).join('')}</g>
      <path d="M236 360 l18 -22" stroke="#222" stroke-width="2"/><path d="M252 338 q6 -10 12 -14" stroke="#ddd" stroke-width="3"/></g>`;
    // dveře 2 se zámkem
    o += `<g class="hs" data-id="dvere2">${s.dvere2?dvereOtevrene(286,146,96,278):dvereZavrene(286,146,96,278)}
      ${s.dvere2?'':`<rect x="352" y="270" width="22" height="34" rx="3" fill="#333" stroke="#8a7440"/>
      ${[0,1,2].map(r=>[0,1,2].map(c=>`<rect x="${355+c*6}" y="${274+r*9}" width="4" height="6" fill="#bbb"/>`).join('')).join('')}`}</g>`;
    // svícen
    o += `<rect x="222" y="160" width="4" height="40" fill="url(#zlato)"/><circle cx="224" cy="156" r="5" fill="#ffd27a" filter="url(#zar)"/>`;
    o += vignette;
    return wrap(o);
  }

  // ---------------- MÍSTNOST 3: PRACOVNA ----------------
  function hodiny(cx, cy, r, hod){
    const a = (hod%12)/12*Math.PI*2;
    const hx = cx + Math.sin(a)*r*.5, hy = cy - Math.cos(a)*r*.5;
    return `<circle cx="${cx}" cy="${cy}" r="${r+4}" fill="url(#zlato)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#f4ecd8"/>
      ${Array.from({length:12},(_,i)=>{const b=i/12*Math.PI*2;return `<line x1="${cx+Math.sin(b)*r*.8}" y1="${cy-Math.cos(b)*r*.8}" x2="${cx+Math.sin(b)*r*.92}" y2="${cy-Math.cos(b)*r*.92}" stroke="#333" stroke-width="${i%3?1:2}"/>`}).join('')}
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy-r*.78}" stroke="#555" stroke-width="1.6"/>
      <line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="2.5" fill="#111"/>`;
  }
  function pracovna(S){
    const f=S.f, s=S.s;
    const hvezdy = Array.from({length:40},(_,i)=>`<circle cx="${(i*97)%400}" cy="${(i*53)%290}" r="1" fill="#fff" opacity=".06"/>`).join('');
    let o = shell('#1c2647','#11182e','#3a2a1a','#291c10', hvezdy);
    // hodiny
    o += `<g class="hs" data-id="hodiny"><rect x="30" y="54" width="340" height="66" rx="8" fill="#2a1a0c" opacity=".6"/>
      ${hodiny(75,87,25,8)}${hodiny(158,87,25,12)}${hodiny(242,87,25,1)}${hodiny(325,87,25,4)}
      ${[[75,'I'],[158,'II'],[242,'III'],[325,'IV']].map(([x,t])=>`<rect x="${x-14}" y="122" width="28" height="14" rx="2" fill="url(#zlato)"/><text x="${x}" y="133" text-anchor="middle" font-size="10" font-family="Georgia" fill="#3a2a12">${t}</text>`).join('')}</g>`;
    // okno
    o += `<g class="hs" data-id="okno">
      <rect x="22" y="150" width="100" height="140" rx="50" ry="50" fill="#0a1022" stroke="#5a3518" stroke-width="7"/>
      <circle cx="90" cy="190" r="12" fill="#f6efd0" opacity=".9"/><circle cx="95" cy="186" r="11" fill="#0a1022"/>
      ${Array.from({length:14},(_,i)=>`<circle cx="${32+(i*29)%82}" cy="${175+(i*41)%105}" r="${i%3?1.3:2}" fill="#fff" opacity=".85"/>`).join('')}
      <line x1="72" y1="150" x2="72" y2="290" stroke="#5a3518" stroke-width="4"/><line x1="22" y1="225" x2="122" y2="225" stroke="#5a3518" stroke-width="4"/>
      <rect x="18" y="288" width="108" height="8" fill="#5a3518"/>
    </g>`;
    // dveře do pokladnice
    o += `<g class="hs" data-id="dvere3">${f.d3?dvereOtevrene(146,166,108,258):dvereZavrene(146,166,108,258,true)}</g>`;
    o += svetlo('blue',180,146,'#3f8cff') + svetlo('green',220,146,'#37d67a');
    // stolek s deníkem
    o += `<rect x="16" y="368" width="114" height="9" fill="#5a3518"/><rect x="22" y="377" width="9" height="48" fill="#4c2b14"/><rect x="115" y="377" width="9" height="48" fill="#4c2b14"/>
      <g class="hs" data-id="denik"><rect x="44" y="350" width="56" height="18" rx="2" fill="#6b1d22" filter="url(#stin)"/><rect x="46" y="352" width="52" height="3" fill="#efe3c4"/>
      <rect x="66" y="350" width="4" height="18" fill="url(#zlato)"/></g>`;
    // stolek s krabičkou
    o += `<rect x="270" y="368" width="114" height="9" fill="#5a3518"/><rect x="276" y="377" width="9" height="48" fill="#4c2b14"/><rect x="369" y="377" width="9" height="48" fill="#4c2b14"/>
      <g class="hs" data-id="krabicka" transform="translate(-14 0)">
      ${s.krabicka?`<rect x="298" y="344" width="58" height="24" fill="#7a4a26" stroke="#2a170a"/><polygon points="298,344 356,344 364,322 306,322" fill="#8d5a2e" stroke="#2a170a"/>
        <path d="M322 350 q5 -12 10 0z" fill="url(#zlato)"/>`:
      `<rect x="298" y="338" width="58" height="30" fill="#7a4a26" stroke="#2a170a" filter="url(#stin)"/><rect x="296" y="334" width="62" height="8" fill="#8d5a2e" stroke="#2a170a"/>
        <rect x="320" y="346" width="14" height="14" rx="2" fill="url(#zlato)"/>`}</g>`;
    // dalekohled
    o += `<g pointer-events="none"><g transform="rotate(-25 370 300)"><rect x="345" y="292" width="56" height="10" rx="4" fill="url(#zlato)"/></g>
      <line x1="372" y1="302" x2="364" y2="366" stroke="#5a3518" stroke-width="3"/><line x1="372" y1="302" x2="380" y2="366" stroke="#5a3518" stroke-width="3"/></g>`;
    o += vignette;
    return wrap(o);
  }

  // ---------------- MÍSTNOST 4: POKLADNICE ----------------
  function pokladnice(S){
    const f=S.f;
    const cihly = Array.from({length:12},(_,r)=>Array.from({length:9},(_,c)=>`<rect x="${c*48-(r%2)*24}" y="${r*26}" width="46" height="24" fill="#fff" opacity=".035"/>`).join('')).join('');
    let o = shell('#3b2a12','#251a0a','#2e2010','#20160a', cihly);
    const svicka = (x)=>`<rect x="${x-6}" y="250" width="12" height="60" fill="#efe3c4"/><ellipse cx="${x}" cy="244" rx="5" ry="9" fill="#ffcf5a" filter="url(#zar)"/>
      <rect x="${x-14}" y="310" width="28" height="6" fill="url(#zlato)"/><rect x="${x-3}" y="316" width="6" height="108" fill="url(#zlato)"/><ellipse cx="${x}" cy="424" rx="16" ry="4" fill="url(#zlato)"/>`;
    o += svicka(50) + svicka(350);
    o += `<g class="hs" data-id="vahy">
      <rect x="196" y="70" width="8" height="140" fill="url(#zlato)"/><ellipse cx="200" cy="212" rx="34" ry="7" fill="url(#zlato)"/>
      <circle cx="200" cy="70" r="7" fill="url(#zlato)"/>
      <rect x="130" y="76" width="140" height="6" rx="3" fill="url(#zlato)"/>
      <line x1="138" y1="82" x2="122" y2="140" stroke="#c99a3c" stroke-width="1.5"/><line x1="138" y1="82" x2="154" y2="140" stroke="#c99a3c" stroke-width="1.5"/>
      <line x1="262" y1="82" x2="246" y2="140" stroke="#c99a3c" stroke-width="1.5"/><line x1="262" y1="82" x2="278" y2="140" stroke="#c99a3c" stroke-width="1.5"/>
      <path d="M116 140 Q138 162 160 140Z" fill="url(#zlato)"/><path d="M240 140 Q262 162 284 140Z" fill="url(#zlato)"/>
      <text x="138" y="137" text-anchor="middle" font-size="16">🌙</text><text x="262" y="137" text-anchor="middle" font-size="14">🪙🪙</text>
    </g>`;
    o += `<g opacity=".9">${Array.from({length:14},(_,i)=>`<ellipse cx="${80+(i*37)%250}" cy="${440+(i*13)%60}" rx="11" ry="4" fill="url(#zlato)"/>`).join('')}</g>`;
    o += `<g class="hs" data-id="truhla">`;
    if (f.chest){
      o += `<ellipse cx="200" cy="330" rx="140" ry="90" fill="#ffd77a" opacity=".25" filter="url(#zar)"/>
        <polygon points="105,300 295,300 280,220 120,220" fill="#5a3518" stroke="#2a170a" stroke-width="3"/>
        <rect x="100" y="300" width="200" height="110" rx="6" fill="url(#drevo)" stroke="#2a170a" stroke-width="3"/>
        <rect x="108" y="300" width="184" height="16" fill="#ffe7a8"/>
        <g transform="rotate(-8 170 300)"><rect x="140" y="270" width="70" height="44" fill="#f1e4c4" stroke="#b99a5a"/><polygon points="140,270 175,296 210,270" fill="#e5d3a8" stroke="#b99a5a"/><circle cx="175" cy="294" r="7" fill="#a3221a"/></g>
        <g transform="rotate(7 230 300)"><rect x="200" y="272" width="70" height="44" fill="#f1e4c4" stroke="#b99a5a"/><polygon points="200,272 235,298 270,272" fill="#e5d3a8" stroke="#b99a5a"/><circle cx="235" cy="296" r="7" fill="#a3221a"/></g>
        ${[0,1,2].map(i=>`<rect x="${100+i*92}" y="300" width="16" height="110" fill="url(#zlato)" opacity=".85"/>`).join('')}`;
    } else {
      o += `<path d="M100 300 Q200 230 300 300Z" fill="#6a3e1f" stroke="#2a170a" stroke-width="3"/>
        <rect x="100" y="300" width="200" height="110" rx="6" fill="url(#drevo)" stroke="#2a170a" stroke-width="3" filter="url(#stin)"/>
        ${[0,1,2].map(i=>`<rect x="${100+i*92}" y="262" width="16" height="148" fill="url(#zlato)" opacity=".85"/>`).join('')}
        <text x="200" y="290" text-anchor="middle" font-size="15" fill="#f6dc8e">🕯 ★ 🌙 ❄ 🔔</text>
        <rect x="172" y="322" width="56" height="56" rx="6" fill="url(#zlato)"/>
        ${[0,1,2,3,4].map(i=>`<rect x="${178+i*9}" y="342" width="7" height="16" rx="1" fill="#2b2b2b"/>`).join('')}`;
    }
    o += `</g>` + vignette;
    return wrap(o);
  }

  function wrap(inner){ return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${defs}${inner}</svg>`; }

  // ---------------- HRAD (odpočet) ----------------
  function hrad(){
    const okna = [[150,190],[250,190],[200,150],[120,240],[280,240],[200,230],[62,210],[338,210]];
    return `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">${defs}
      <circle cx="320" cy="60" r="26" fill="#f6efd0" opacity=".95"/><circle cx="332" cy="54" r="24" fill="#16213d" opacity=".0"/>
      ${Array.from({length:30},(_,i)=>`<circle cx="${(i*131)%400}" cy="${(i*73+i*i*17)%150}" r="${i%4?1:1.8}" fill="#fff" opacity="${.4+(i%3)*.2}"/>`).join('')}
      <path d="M0 250 Q100 210 200 240 Q300 205 400 245 L400 300 L0 300Z" fill="#dfe8f5"/>
      <g fill="#0a0f1d">
        <rect x="90" y="150" width="220" height="110"/>
        <rect x="40" y="170" width="44" height="90"/><polygon points="34,170 62,118 90,170"/>
        <rect x="316" y="170" width="44" height="90"/><polygon points="310,170 338,118 366,170"/>
        <rect x="170" y="100" width="60" height="70"/><polygon points="162,100 200,40 238,100"/>
        ${[0,1,2,3,4,5,6,7,8,9].map(i=>`<rect x="${92+i*22}" y="140" width="12" height="12"/>`).join('')}
        <path d="M180 260 L180 228 Q200 206 220 228 L220 260Z" fill="#2a1a0c"/>
      </g>
      <line x1="200" y1="40" x2="200" y2="22" stroke="#0a0f1d" stroke-width="2"/><path d="M200 22 L216 27 L200 32Z" fill="#a3221a"/>
      ${okna.map(([x,y])=>`<rect x="${x-6}" y="${y-9}" width="12" height="18" rx="6" fill="#ffcf5a" filter="url(#zar)" opacity=".9"/>`).join('')}
      <path d="M0 262 Q100 240 200 266 Q300 240 400 262 L400 300 L0 300Z" fill="#f4f8ff"/>
    </svg>`;
  }

  function vaha(levo, pravo){
    return `<svg viewBox="0 0 300 120" width="100%" style="max-width:340px;display:block;margin:4px auto" xmlns="http://www.w3.org/2000/svg">
      <rect x="146" y="22" width="8" height="84" fill="#c99a3c"/><ellipse cx="150" cy="108" rx="40" ry="7" fill="#c99a3c"/><circle cx="150" cy="22" r="6" fill="#e8c36a"/>
      <rect x="40" y="26" width="220" height="6" rx="3" fill="#e8c36a"/>
      <line x1="60" y1="32" x2="30" y2="80" stroke="#c99a3c"/><line x1="60" y1="32" x2="90" y2="80" stroke="#c99a3c"/>
      <line x1="240" y1="32" x2="210" y2="80" stroke="#c99a3c"/><line x1="240" y1="32" x2="270" y2="80" stroke="#c99a3c"/>
      <path d="M20 80 Q60 104 100 80Z" fill="#e8c36a"/><path d="M200 80 Q240 104 280 80Z" fill="#e8c36a"/>
      <text x="60" y="76" text-anchor="middle" font-size="${levo.length>4?15:20}">${levo}</text>
      <text x="240" y="76" text-anchor="middle" font-size="${pravo.length>8?13:pravo.length>4?15:20}">${pravo}</text>
    </svg>`;
  }

  function obalka(){
    return `<svg class="obalka-svg" viewBox="0 0 300 190" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="20" width="280" height="160" rx="6" fill="#f1e4c4" stroke="#b99a5a" stroke-width="3"/>
      <polygon points="10,20 150,110 290,20" fill="#e5d3a8" stroke="#b99a5a" stroke-width="3"/>
      <circle cx="150" cy="108" r="20" fill="#a3221a"/><text x="150" y="116" text-anchor="middle" font-size="20" fill="#f6dc8e" font-family="Georgia">Z</text>
    </svg>`;
  }

  return { mistnosti:[sin, knihovna, pracovna, pokladnice], hrad, obalka, vaha, hodiny:(h,stitek)=>`<svg viewBox="0 0 80 100" width="70">${defs}${hodiny(40,40,32,h)}${stitek?`<rect x="24" y="80" width="32" height="16" rx="2" fill="url(#zlato)"/><text x="40" y="92.5" text-anchor="middle" font-size="11" font-family="Georgia" fill="#3a2a12">${stitek}</text>`:''}</svg>` };
})();
