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

  // světlo nad dveřmi: svítí, když někdo drží tlačítko té barvy (nebo když jsou dveře otevřené)
  function svetlo(btn, dvere, x, y, barva){
    return `<g><circle cx="${x}" cy="${y}" r="9" fill="#222" stroke="#6d5a33" stroke-width="2"/>
      <circle class="svetlo" data-btn="${btn}" data-dvere="${dvere}" data-barva="${barva}" cx="${x}" cy="${y}" r="6" fill="#3a3a3a"/></g>`;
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
  const B = { yellow:'#ffd23f', red:'#ff4b3e', blue:'#3f8cff', white:'#f2f2f2', green:'#37d67a', purple:'#b36bff', orange:'#ff9a3c', silver:'#c8d2dc' };
  // dveře s dvěma světly; id = klíč dveří (dL, d1, dK, d2, dV, d3)
  function dvere(id, otevreno, x, y, w, h, b1, b2, kov, extra){
    return `<g class="hs" data-id="dvere_${id}">${otevreno?dvereOtevrene(x,y,w,h):dvereZavrene(x,y,w,h,kov)}${otevreno?'':(extra||'')}</g>`
      + svetlo(b1, id, x+w*0.3, y-20, B[b1]) + svetlo(b2, id, x+w*0.7, y-20, B[b2]);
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

  // ---------------- 0: VSTUPNÍ SÍŇ ----------------
  function sin(S){
    const f=S.f, s=S.s;
    const tapeta = Array.from({length:8},(_,i)=>Array.from({length:6},(_,j)=>`<text x="${i*55+(j%2)*27}" y="${j*55+30}" font-size="14" fill="#fff" opacity=".05">❦</text>`).join('')).join('');
    let o = shell('#5b1f24','#3a1216','#4a2a16','#38200f', tapeta);
    // lustr
    o += `<g class="hs" data-id="x_lustr" opacity=".95"><line x1="200" y1="0" x2="200" y2="40" stroke="#8a6a2a" stroke-width="2"/>
      <path d="M160 48 Q200 70 240 48" stroke="url(#zlato)" stroke-width="4" fill="none"/>
      ${[160,180,200,220,240].map(x=>`<rect x="${x-2}" y="34" width="4" height="12" fill="#f3ead7"/><circle cx="${x}" cy="30" r="4" fill="#ffd27a" filter="url(#zar)"/>`).join('')}
      <rect x="150" y="0" width="100" height="72" fill="transparent"/></g>`;
    o += `<ellipse cx="200" cy="472" rx="150" ry="28" fill="#6b1d22" stroke="#c99a3c" stroke-width="3"/>`;
    // levé dveře (ložnice) a pravé dveře (knihovna)
    o += dvere('dL', f.dL, 16, 186, 80, 238, 'yellow', 'blue');
    o += dvere('d1', f.d1, 306, 186, 80, 238, 'red', 'white');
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
      o += `<g class="hs" data-id="portret"><rect x="112" y="104" width="76" height="92" rx="4" fill="#24090c"/>
        <rect x="112" y="104" width="76" height="92" rx="4" fill="none" stroke="#000" opacity=".5" stroke-width="4"/>
        <g transform="translate(184,100) skewY(-8) scale(.45,.85)">${portret}</g></g>`;
      o += tlacitko('red',150,150,B.red);
    } else {
      o += `<g class="hs" data-id="portret" transform="translate(108,96) rotate(-3 42 53) scale(.85)">${portret}</g>`;
    }
    // věšák s kabátem
    o += `<g class="hs" data-id="kabat" transform="translate(40 0)">
      <rect x="225" y="140" width="6" height="284" fill="url(#drevo2)"/><ellipse cx="228" cy="424" rx="22" ry="5" fill="#2a170a"/>
      <path d="M214 150 L242 150" stroke="#5a3518" stroke-width="5" stroke-linecap="round"/>
      <path d="M209 158 Q228 150 247 158 L256 296 Q228 308 200 296Z" fill="#2c3a5a" filter="url(#stin)"/>
      <path d="M228 160 L228 292" stroke="#1b2540" stroke-width="2"/>
      <rect x="207" y="228" width="15" height="20" rx="2" fill="#24304d"/>
      <path d="M209 158 Q219 170 228 162 Q237 170 247 158" fill="#1b2540"/>
      <path d="M222 152 Q229 128 244 140" stroke="#8b1e1e" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
    // komoda (žluté tlačítko) + plechová skříňka na ní
    o += `<g class="hs" data-id="komoda">
      <rect x="106" y="334" width="96" height="90" rx="4" fill="url(#drevo)" stroke="#2a170a" stroke-width="2" filter="url(#stin)"/>
      <rect x="100" y="326" width="108" height="10" rx="3" fill="#5a3518"/>
      ${[0,1,2].map(i=>`<rect x="113" y="${344+i*26}" width="82" height="21" rx="2" fill="#6a3e1f" stroke="#2a170a"/><circle cx="154" cy="${354+i*26}" r="3.5" fill="url(#zlato)"/>`).join('')}
      ${s.komoda?`<rect x="113" y="337" width="82" height="9" fill="#2a170a"/>`:''}</g>`;
    if (s.komoda) o += tlacitko('yellow',124,308,B.yellow,14);
    o += `<g class="hs" data-id="pismena">
      <rect x="150" y="272" width="46" height="54" rx="4" fill="#6f7377" stroke="#2f3133" stroke-width="2" filter="url(#stin)"/>
      ${s.pismena?`<rect x="154" y="276" width="38" height="46" fill="#1a1a1a"/><path d="M150 272 L134 280 L134 320 L150 326Z" fill="#5a5d61"/>
        <rect x="170" y="302" width="5" height="18" fill="#f3ead7"/><circle cx="172.5" cy="298" r="4" fill="#ffd27a" filter="url(#zar)"/>`:
      `${[0,1,2,3].map(i=>`<rect x="${154+i*10}" y="291" width="8" height="17" rx="2" fill="#2b2b2b"/><text x="${158+i*10}" y="303" font-size="9" fill="#e8c36a" text-anchor="middle" font-family="monospace">?</text>`).join('')}`}</g>`;
    // modrá skříňka
    o += `<g class="hs" data-id="modra">
      <rect x="236" y="368" width="62" height="58" rx="4" fill="#2f5ea8" stroke="#16305a" stroke-width="2" filter="url(#stin)"/>
      <rect x="232" y="362" width="70" height="9" rx="3" fill="#24497f"/>
      <line x1="267" y1="374" x2="267" y2="420" stroke="#16305a" stroke-width="2"/>
      <circle cx="261" cy="397" r="3" fill="url(#zlato)"/><circle cx="273" cy="397" r="3" fill="url(#zlato)"/>
      ${s.modra?`<rect x="240" y="374" width="25" height="48" fill="#0b1630"/>`:''}</g>`;
    if (s.modra) o += tlacitko('blue',267,342,B.blue,14);
    o += vignette;
    return wrap(o);
  }

  // ---------------- 1: LOŽNICE ----------------
  function loznice(S){
    const s=S.s;
    const vzor = Array.from({length:9},(_,i)=>Array.from({length:7},(_,j)=>`<circle cx="${i*48+(j%2)*24}" cy="${j*46+20}" r="3" fill="#fff" opacity=".05"/>`).join('')).join('');
    let o = shell('#2b2a4f','#1b1a35','#4a3020','#36220f', vzor);
    // obraz od Hvězdoslava
    o += `<g class="hs" data-id="x_obraz"><rect x="40" y="110" width="150" height="104" fill="url(#zlato)" filter="url(#stin)"/>
      <rect x="48" y="118" width="134" height="88" fill="#8fb4d8"/>
      <path d="M48 176 Q90 150 126 168 Q156 150 182 166 L182 206 L48 206Z" fill="#6f8f45"/>
      <path d="M48 190 Q100 178 182 192 L182 206 L48 206Z" fill="#c9b04a"/>
      <path d="M130 150 L134 132 L138 150Z M128 152 h12 v14 h-12z" fill="#7a6a5a"/>
      <circle cx="160" cy="132" r="8" fill="#f6efd0"/></g>`;
    // vyšívaná abeceda
    o += `<g class="hs" data-id="abeceda"><rect x="232" y="112" width="132" height="96" fill="#5a3518" filter="url(#stin)"/>
      <rect x="239" y="119" width="118" height="82" fill="#efe3c4"/>
      ${['ABCDEF','GHIJKL','MNOPQR'].map((t,i)=>`<text x="298" y="${140+i*20}" text-anchor="middle" font-size="13" font-family="Courier New,monospace" fill="#8b1e1e" letter-spacing="3">${t}</text>`).join('')}
      <path d="M244 196 h108" stroke="#2c5a8a" stroke-width="2" stroke-dasharray="4 3"/></g>`;
    // postel
    o += `<g class="hs" data-id="x_postel">
      <rect x="20" y="268" width="16" height="156" fill="url(#drevo2)"/><rect x="184" y="300" width="14" height="124" fill="url(#drevo2)"/>
      <path d="M20 268 Q28 250 36 268" fill="#7d4d27"/>
      <rect x="36" y="300" width="148" height="34" rx="6" fill="#f1ead8"/>
      <rect x="44" y="290" width="46" height="22" rx="10" fill="#fff"/>
      <rect x="36" y="320" width="160" height="64" rx="6" fill="#8b2c3c"/>
      <path d="M36 330 h160 M36 350 h160 M36 370 h160" stroke="#6d1f2d" stroke-width="2"/>
      <rect x="30" y="384" width="168" height="16" fill="#5a3518"/></g>`;
    // noční stolek
    o += `<g class="hs" data-id="stolek">
      <rect x="214" y="356" width="70" height="68" rx="3" fill="url(#drevo)" stroke="#2a170a" stroke-width="2" filter="url(#stin)"/>
      <rect x="208" y="350" width="82" height="9" rx="2" fill="#5a3518"/>
      <rect x="222" y="368" width="54" height="20" rx="2" fill="#6a3e1f" stroke="#2a170a"/><circle cx="249" cy="378" r="3" fill="url(#zlato)"/>
      ${s.stolek?`<rect x="222" y="362" width="54" height="8" fill="#1a0f07"/>`:''}
      <rect x="270" y="326" width="7" height="24" fill="#f3ead7"/><circle cx="273.5" cy="321" r="4" fill="#ffd27a" filter="url(#zar)"/></g>`;
    if (s.stolek) o += tlacitko('white',238,330,B.white,13);
    // šatní skříň
    o += `<g class="hs" data-id="x_skrin"><rect x="304" y="232" width="86" height="192" rx="4" fill="url(#drevo)" stroke="#2a170a" stroke-width="3" filter="url(#stin)"/>
      <rect x="298" y="224" width="98" height="12" rx="3" fill="#5a3518"/><line x1="347" y1="240" x2="347" y2="420" stroke="#2a170a" stroke-width="2"/>
      <rect x="312" y="248" width="28" height="150" fill="none" stroke="#3d2310" stroke-width="2"/><rect x="354" y="248" width="28" height="150" fill="none" stroke="#3d2310" stroke-width="2"/>
      <circle cx="341" cy="330" r="3" fill="url(#zlato)"/><circle cx="353" cy="330" r="3" fill="url(#zlato)"/></g>`;
    o += `<ellipse cx="250" cy="470" rx="110" ry="22" fill="#3c4a7a" stroke="#c99a3c" stroke-width="2" opacity=".9"/>`;
    o += vignette;
    return wrap(o);
  }

  // ---------------- 2: KNIHOVNA ----------------
  function knihovna(S){
    const f=S.f, s=S.s;
    const pruhy = Array.from({length:20},(_,i)=>`<rect x="${i*20}" y="0" width="10" height="300" fill="#fff" opacity=".025"/>`).join('');
    let o = shell('#1f3b2c','#132619','#3e2412','#2b180b', pruhy);
    const barvy=['#7b2d26','#2d4a7b','#6b5a1e','#3e6b3a','#5a2d6b','#8a4b20','#26505a','#7a6a55','#4a1e1e','#a0823c'];
    let knihy='';
    for (let r=0;r<5;r++){
      let x=18, k=0;
      while (x<104){
        const w=7+((r*7+k*13)%8), h=44+((r*5+k*11)%14);
        const chybi = s.police && r===2 && k===3;
        if (!chybi) knihy += `<rect x="${x}" y="${104+r*64+(58-h)}" width="${w}" height="${h}" fill="${barvy[(r*3+k)%barvy.length]}" stroke="#0005"/>
          <rect x="${x+1}" y="${104+r*64+(58-h)+8}" width="${w-2}" height="2" fill="#e8c36a" opacity=".5"/>`;
        x+=w+1; k++;
      }
    }
    o += `<g class="hs" data-id="police">
      <rect x="8" y="94" width="112" height="330" fill="url(#drevo)" stroke="#2a170a" stroke-width="3" filter="url(#stin)"/>
      ${[0,1,2,3,4].map(r=>`<rect x="14" y="${104+r*64}" width="100" height="58" fill="#1a0f07"/><rect x="10" y="${162+r*64}" width="108" height="6" fill="#5a3518"/>`).join('')}
      ${knihy}</g>`;
    if (s.police) o += tlacitko('green', 64, 251, B.green, 13);
    // dveře do kaple
    o += dvere('dK', f.dK, 132, 200, 66, 224, 'green', 'red');
    // glóbus na polici
    o += `<g class="hs" data-id="globus">
      <rect x="206" y="214" width="84" height="8" fill="#5a3518"/><rect x="244" y="196" width="6" height="18" fill="url(#zlato)"/>
      <circle cx="247" cy="160" r="36" fill="#2f6f8f" stroke="url(#zlato)" stroke-width="4" filter="url(#stin)"/>
      <path d="M222 144 Q234 134 243 146 Q238 160 226 158Z M252 136 Q271 132 276 149 Q266 166 256 160 Q260 148 252 136Z M232 175 Q244 170 250 183 Q240 191 232 175Z" fill="#c9b27a"/></g>`;
    o += `<g class="hs" data-id="x_svicen"><rect x="216" y="184" width="4" height="30" fill="url(#zlato)"/><rect x="211" y="210" width="14" height="4" fill="url(#zlato)"/><circle cx="218" cy="180" r="5" fill="#ffd27a" filter="url(#zar)"/></g>`;
    // psací stůl
    o += `<rect x="204" y="364" width="90" height="10" fill="#5a3518"/>
      <rect x="208" y="374" width="10" height="52" fill="#4c2b14"/><rect x="280" y="374" width="10" height="52" fill="#4c2b14"/>`;
    o += `<g class="hs" data-id="suplik"><rect x="222" y="376" width="54" height="20" rx="2" fill="#6a3e1f" stroke="#2a170a"/>
      <circle cx="249" cy="386" r="3.5" fill="url(#zlato)"/>${s.suplik?`<rect x="224" y="378" width="50" height="6" fill="#1a0f07"/>`:''}</g>`;
    o += `<g class="hs" data-id="dopis"><g transform="rotate(-6 236 352)"><rect x="214" y="342" width="42" height="24" fill="#efe3c4" filter="url(#stin)"/>
      ${[0,1,2].map(i=>`<line x1="219" y1="${349+i*6}" x2="${249-i*4}" y2="${349+i*6}" stroke="#5a4a2a" stroke-width="1.2"/>`).join('')}</g>
      <path d="M264 360 l14 -20" stroke="#222" stroke-width="2"/><path d="M276 340 q5 -9 10 -12" stroke="#ddd" stroke-width="3"/></g>`;
    // dveře do pracovny (kód + dvě světla)
    const klavesnice = `<rect x="352" y="270" width="22" height="34" rx="3" fill="#333" stroke="#8a7440"/>
      ${[0,1,2].map(r=>[0,1,2].map(c=>`<rect x="${355+c*6}" y="${274+r*9}" width="4" height="6" fill="#bbb"/>`).join('')).join('')}`;
    o += dvere('d2', f.d2 && s.dvere2, 302, 150, 84, 274, 'green', 'purple', false, klavesnice);
    o += vignette;
    return wrap(o);
  }

  // ---------------- 3: KAPLE ----------------
  function kaple(S){
    const s=S.s;
    const kameny = Array.from({length:12},(_,r)=>Array.from({length:7},(_,c)=>`<rect x="${c*62-(r%2)*31}" y="${r*28}" width="60" height="26" fill="#fff" opacity=".04"/>`).join('')).join('');
    let o = shell('#3a3a44','#24242c','#4a4a50','#38383e', kameny);
    // vitráž
    o += `<g class="hs" data-id="x_vitraz"><path d="M150 230 L150 110 Q200 40 250 110 L250 230Z" fill="#1a1a22" stroke="#6d5a33" stroke-width="6"/>
      ${[['#b8322a',156,116,44,50],['#2c5aa8',200,116,44,50],['#d7a52a',156,170,44,56],['#2e8a4a',200,170,44,56]].map(([c,x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity=".85"/>`).join('')}
      <path d="M156 112 Q200 54 244 112Z" fill="#7a3ab0" opacity=".85"/>
      <path d="M200 60 L200 228 M150 168 L250 168" stroke="#222" stroke-width="3"/>
      <circle cx="200" cy="96" r="10" fill="#ffe7a8" opacity=".9"/></g>`;
    // socha světce
    o += `<g class="hs" data-id="x_socha"><path d="M22 330 L22 150 Q60 112 98 150 L98 330Z" fill="#2a2a32"/>
      <ellipse cx="60" cy="182" rx="13" ry="15" fill="#b9b4a8"/><circle cx="60" cy="166" r="16" fill="none" stroke="#d9b65a" stroke-width="2"/>
      <path d="M40 316 Q42 204 60 198 Q78 204 80 316Z" fill="#a7a296"/><rect x="34" y="316" width="52" height="14" fill="#7a766c"/></g>`;
    // modlitební knížka na pultíku
    o += `<g class="hs" data-id="knizka"><rect x="334" y="300" width="8" height="124" fill="url(#drevo2)"/><ellipse cx="338" cy="424" rx="22" ry="5" fill="#2a170a"/>
      <polygon points="306,300 372,300 362,280 316,280" fill="#5a3518"/>
      <path d="M316 284 Q328 276 339 284 Q350 276 362 284 L360 298 Q350 292 339 298 Q328 292 318 298Z" fill="#efe3c4" stroke="#8a6a3a"/></g>`;
    // oltář se svícemi
    const svice = [0,1,2,3,4,5,6,7,8].map(i=>{ const x=128+i*18, h=26+(i*7)%14; return `<rect x="${x-4}" y="${330-h}" width="8" height="${h}" fill="#f3ead7"/><ellipse cx="${x}" cy="${330-h-6}" rx="3.5" ry="6" fill="#ffcf5a" filter="url(#zar)"/>`; }).join('');
    o += `<g class="hs" data-id="svice"><rect x="110" y="330" width="180" height="94" fill="#6a6a72" stroke="#2a2a30" stroke-width="2" filter="url(#stin)"/>
      <rect x="104" y="326" width="192" height="8" fill="#8a8a92"/><rect x="118" y="334" width="164" height="40" fill="#efe3c4"/>
      <path d="M118 374 l12 10 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10 l8 -6" fill="#efe3c4"/>
      <text x="200" y="360" text-anchor="middle" font-size="16" fill="#b89a3c">✠</text>${svice}</g>`;
    if (s.svice) o += tlacitko('purple',200,402,B.purple,13);
    // lavice
    o += `<g class="hs" data-id="x_lavice"><rect x="0" y="384" width="96" height="12" fill="#5a3518"/><rect x="6" y="396" width="8" height="28" fill="#4c2b14"/><rect x="80" y="396" width="8" height="28" fill="#4c2b14"/>
      <rect x="0" y="352" width="96" height="10" fill="#6a3e1f"/></g>`;
    o += vignette;
    return wrap(o);
  }

  // ---------------- 4: PRACOVNA ----------------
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
    o += `<g class="hs" data-id="hodiny"><rect x="30" y="40" width="340" height="66" rx="8" fill="#2a1a0c" opacity=".6"/>
      ${hodiny(75,73,25,8)}${hodiny(158,73,25,12)}${hodiny(242,73,25,1)}${hodiny(325,73,25,4)}
      ${[[75,'I'],[158,'II'],[242,'III'],[325,'IV']].map(([x,t])=>`<rect x="${x-14}" y="108" width="28" height="14" rx="2" fill="url(#zlato)"/><text x="${x}" y="119" text-anchor="middle" font-size="10" font-family="Georgia" fill="#3a2a12">${t}</text>`).join('')}</g>`;
    // dveře do věže
    o += dvere('dV', f.dV, 14, 190, 80, 234, 'orange', 'white');
    // trhací kalendář
    o += `<g class="hs" data-id="kalendar"><rect x="104" y="190" width="38" height="52" rx="2" fill="#efe3c4" stroke="#8a6a3a" filter="url(#stin)"/>
      <rect x="104" y="190" width="38" height="13" fill="#a3221a"/><text x="123" y="200" text-anchor="middle" font-size="8" fill="#fff" font-family="Georgia">LEDEN</text>
      <text x="123" y="230" text-anchor="middle" font-size="22" fill="#3a2a12" font-family="Georgia">1</text>
      <circle cx="123" cy="186" r="2" fill="#999"/></g>`;
    if (s.kalendar) o += tlacitko('orange',123,272,B.orange,13);
    // dveře do pokladnice
    o += dvere('d3', f.d3, 154, 176, 102, 248, 'blue', 'silver', true);
    // okno
    o += `<g class="hs" data-id="okno">
      <rect x="282" y="146" width="100" height="140" rx="50" ry="50" fill="#0a1022" stroke="#5a3518" stroke-width="7"/>
      <circle cx="350" cy="186" r="12" fill="#f6efd0" opacity=".9"/><circle cx="355" cy="182" r="11" fill="#0a1022"/>
      ${Array.from({length:14},(_,i)=>`<circle cx="${292+(i*29)%82}" cy="${171+(i*41)%105}" r="${i%3?1.3:2}" fill="#fff" opacity=".85"/>`).join('')}
      <line x1="332" y1="146" x2="332" y2="286" stroke="#5a3518" stroke-width="4"/><line x1="282" y1="221" x2="382" y2="221" stroke="#5a3518" stroke-width="4"/>
      <rect x="278" y="284" width="108" height="8" fill="#5a3518"/></g>`;
    // stůl s deníkem a krabičkou
    o += `<rect x="266" y="368" width="126" height="9" fill="#5a3518"/><rect x="272" y="377" width="9" height="48" fill="#4c2b14"/><rect x="377" y="377" width="9" height="48" fill="#4c2b14"/>
      <g class="hs" data-id="denik"><rect x="270" y="350" width="48" height="18" rx="2" fill="#6b1d22" filter="url(#stin)"/><rect x="272" y="352" width="44" height="3" fill="#efe3c4"/>
      <rect x="290" y="350" width="4" height="18" fill="url(#zlato)"/></g>
      <g class="hs" data-id="krabicka" transform="translate(28 0)">
      ${s.krabicka?`<rect x="298" y="344" width="58" height="24" fill="#7a4a26" stroke="#2a170a"/><polygon points="298,344 356,344 364,322 306,322" fill="#8d5a2e" stroke="#2a170a"/>
        <path d="M322 350 q5 -12 10 0z" fill="url(#zlato)"/>`:
      `<rect x="298" y="338" width="58" height="30" fill="#7a4a26" stroke="#2a170a" filter="url(#stin)"/><rect x="296" y="334" width="62" height="8" fill="#8d5a2e" stroke="#2a170a"/>
        <rect x="320" y="346" width="14" height="14" rx="2" fill="url(#zlato)"/>`}</g>`;
    o += vignette;
    return wrap(o);
  }

  // ---------------- 5: VĚŽ ----------------
  function vez(S){
    const s=S.s;
    const kameny = Array.from({length:12},(_,r)=>Array.from({length:8},(_,c)=>`<rect x="${c*54-(r%2)*27}" y="${r*26}" width="52" height="24" fill="#fff" opacity=".035"/>`).join('')).join('');
    let o = shell('#2e2a26','#1e1b18','#3b3128','#2a221b', kameny);
    // velké okno s výhledem na Hanou
    o += `<g class="hs" data-id="x_vyhled"><path d="M128 250 L128 110 Q200 30 272 110 L272 250Z" fill="#0b1430" stroke="#5a4a3a" stroke-width="8"/>
      ${Array.from({length:22},(_,i)=>`<circle cx="${140+(i*37)%124}" cy="${80+(i*23)%120}" r="${i%4?1:1.8}" fill="#fff" opacity=".9"/>`).join('')}
      <circle cx="236" cy="104" r="12" fill="#f6efd0"/><circle cx="242" cy="99" r="11" fill="#0b1430"/>
      <path d="M132 226 Q170 206 200 220 Q232 204 268 222 L268 246 L132 246Z" fill="#1d2a1a"/>
      <path d="M182 216 l4 -14 l4 14z" fill="#2a2a2a"/><circle cx="214" cy="222" r="2" fill="#ffcf5a"/><circle cx="160" cy="230" r="1.6" fill="#ffcf5a"/>
      <rect x="122" y="248" width="156" height="10" fill="#5a4a3a"/></g>`;
    // krkavec na parapetu
    o += `<g class="hs" data-id="x_krkavec"><ellipse cx="258" cy="238" rx="10" ry="7" fill="#111"/><circle cx="266" cy="231" r="5" fill="#111"/>
      <path d="M270 231 l7 2 l-7 2z" fill="#444"/><circle cx="267" cy="230" r="1" fill="#ddd"/><path d="M248 240 l-10 4 l10 0z" fill="#111"/></g>`;
    // zvon
    o += `<g class="hs" data-id="zvon"><rect x="16" y="56" width="104" height="8" fill="#4c2b14"/><rect x="64" y="64" width="6" height="12" fill="#555"/>
      <path d="M40 150 Q42 84 67 78 Q92 84 94 150 Q100 156 96 160 L38 160 Q34 156 40 150Z" fill="url(#zlato)" filter="url(#stin)"/>
      <circle cx="67" cy="166" r="6" fill="#8a6420"/><path d="M48 124 Q67 118 86 124" stroke="#8a6420" stroke-width="2" fill="none"/></g>`;
    if (s.vez) o += tlacitko('silver',67,214,B.silver,13);
    // stůl s hvězdnou mapou
    o += `<rect x="124" y="364" width="150" height="9" fill="#5a3518"/><rect x="130" y="373" width="9" height="51" fill="#4c2b14"/><rect x="259" y="373" width="9" height="51" fill="#4c2b14"/>
      <g class="hs" data-id="mapa"><rect x="138" y="338" width="122" height="28" fill="#1d2a4a" stroke="#c99a3c" filter="url(#stin)"/>
      ${Array.from({length:12},(_,i)=>`<circle cx="${146+(i*41)%108}" cy="${344+(i*17)%18}" r="1.4" fill="#ffe7a8"/>`).join('')}
      <path d="M150 360 L170 348 L192 356 L214 344" stroke="#ffe7a8" stroke-width=".8" fill="none"/>
      <circle cx="138" cy="352" r="5" fill="#c99a3c"/><circle cx="260" cy="352" r="5" fill="#c99a3c"/></g>`;
    // dalekohled
    o += `<g class="hs" data-id="x_dalekohled"><g transform="rotate(-28 340 290)"><rect x="300" y="280" width="84" height="16" rx="5" fill="url(#zlato)"/><rect x="376" y="277" width="12" height="22" rx="3" fill="#8a6420"/></g>
      <line x1="340" y1="300" x2="316" y2="420" stroke="#5a3518" stroke-width="4"/><line x1="340" y1="300" x2="364" y2="420" stroke="#5a3518" stroke-width="4"/><line x1="340" y1="300" x2="340" y2="424" stroke="#5a3518" stroke-width="4"/></g>`;
    // točité schody
    o += `<g class="hs" data-id="x_schody">${[0,1,2,3,4,5].map(i=>`<polygon points="${0},${424-i*22} ${96-i*8},${424-i*22} ${92-i*8},${412-i*22} 0,${412-i*22}" fill="#5a4e44" stroke="#2a221b"/>`).join('')}</g>`;
    o += vignette;
    return wrap(o);
  }

  // ---------------- 6: POKLADNICE ----------------
  function pokladnice(S){
    const f=S.f;
    const cihly = Array.from({length:12},(_,r)=>Array.from({length:9},(_,c)=>`<rect x="${c*48-(r%2)*24}" y="${r*26}" width="46" height="24" fill="#fff" opacity=".035"/>`).join('')).join('');
    let o = shell('#3b2a12','#251a0a','#2e2010','#20160a', cihly);
    const svicka = (x)=>`<rect x="${x-6}" y="250" width="12" height="60" fill="#efe3c4"/><ellipse cx="${x}" cy="244" rx="5" ry="9" fill="#ffcf5a" filter="url(#zar)"/>
      <rect x="${x-14}" y="310" width="28" height="6" fill="url(#zlato)"/><rect x="${x-3}" y="316" width="6" height="108" fill="url(#zlato)"/><ellipse cx="${x}" cy="424" rx="16" ry="4" fill="url(#zlato)"/>`;
    o += `<g class="hs" data-id="x_svicny">${svicka(50)}</g>` + svicka(350);
    o += `<g class="hs" data-id="vahy">
      <rect x="196" y="70" width="8" height="140" fill="url(#zlato)"/><ellipse cx="200" cy="212" rx="34" ry="7" fill="url(#zlato)"/>
      <circle cx="200" cy="70" r="7" fill="url(#zlato)"/>
      <rect x="130" y="76" width="140" height="6" rx="3" fill="url(#zlato)"/>
      <line x1="138" y1="82" x2="122" y2="140" stroke="#c99a3c" stroke-width="1.5"/><line x1="138" y1="82" x2="154" y2="140" stroke="#c99a3c" stroke-width="1.5"/>
      <line x1="262" y1="82" x2="246" y2="140" stroke="#c99a3c" stroke-width="1.5"/><line x1="262" y1="82" x2="278" y2="140" stroke="#c99a3c" stroke-width="1.5"/>
      <path d="M116 140 Q138 162 160 140Z" fill="url(#zlato)"/><path d="M240 140 Q262 162 284 140Z" fill="url(#zlato)"/>
      <text x="138" y="137" text-anchor="middle" font-size="16">🌙</text><text x="262" y="137" text-anchor="middle" font-size="14">🪙🪙</text>
    </g>`;
    o += `<g class="hs" data-id="x_mince" opacity=".9">${Array.from({length:14},(_,i)=>`<ellipse cx="${80+(i*37)%250}" cy="${440+(i*13)%60}" rx="11" ry="4" fill="url(#zlato)"/>`).join('')}</g>`;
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
      <circle cx="150" cy="108" r="20" fill="#a3221a"/><text x="150" y="116" text-anchor="middle" font-size="20" fill="#f6dc8e" font-family="Georgia">M</text>
    </svg>`;
  }

  return { mistnosti:[sin, loznice, knihovna, kaple, pracovna, vez, pokladnice], hrad, obalka, vaha, hodiny:(h,stitek)=>`<svg viewBox="0 0 80 100" width="70">${defs}${hodiny(40,40,32,h)}${stitek?`<rect x="24" y="80" width="32" height="16" rx="2" fill="url(#zlato)"/><text x="40" y="92.5" text-anchor="middle" font-size="11" font-family="Georgia" fill="#3a2a12">${stitek}</text>`:''}</svg>` };
})();
