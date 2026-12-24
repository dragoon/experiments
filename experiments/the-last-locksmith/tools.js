// Draw each tool in its own coordinates so that close-ups and the bench use identical parts.
function prop(id) {
  if(id==='key') return key({fixed:state.fixed});
  const [width,height,draw] = {
    lamp:[220,328,lampArt], lens:[222,222,magnifier], vise:[297,201,viseArt],
    paper:[320,278,gazette], photo:[192,267,cabinetCard], ledger:[460,332,bookArt]
  }[id];
  return `<svg class="prop ${id}" viewBox="0 0 ${width} ${height}" aria-hidden="true" stroke="#291d18" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${draw()}</svg>`;
}

function lampArt() {
  return `
    <path d="M55 265C-5 151 4 69 48 39C80 16 135 28 135 63" fill="none" stroke-width="18"/>
    <path d="M55 265C-5 151 4 69 48 39C80 16 135 28 135 63" fill="none" stroke="#b57430" stroke-width="12"/>
    <path d="M59 263C0 151 8 74 51 43C82 20 131 31 131 61" fill="none" stroke="#ffd07e" stroke-width="4"/>
    
    ${circle(27,81,13,'url(#brass)')}${circle(27,81,5,'#89532c')}
    <path d="M86 171V229" stroke-width="2" stroke-dasharray="2 3"/>
    <path d="M86 221q-13 21 0 21t0 -21Z" fill="#dfa249"/>
    <ellipse cx="134" cy="169" rx="75" ry="20" fill="#c27735"/>
    ${circle(134,164,34,'#fff3bc','#c68838',3)}
    <path d="M108 86Q102 58 134 58Q166 58 160 86Z" fill="url(#roundBrass)"/>
    <path d="M54 171C67 156 52 104 108 80H160Q201 91 209 145L215 171Q200 185 184 173Q157 190 135 176Q109 190 85 173Q70 186 54 171Z" fill="url(#silk)"/>
    <g fill="none" stroke="#925123" stroke-width="2.6">
      <path d="M85 173Q82 119 117 80M135 176V80M184 173Q184 119 153 80"/>
      <path d="M57 157Q71 168 85 157Q110 175 135 160Q160 175 184 157Q198 167 210 157" stroke-width="4"/>
    </g>
    <g fill="#d98b35" stroke="#ad652c" stroke-width="1.8">
      ${diamond(109,134,12)}${diamond(160,134,12)}${diamond(72,138,8)}${diamond(197,138,8)}
    </g>
    <rect x="102" y="74" width="64" height="10" rx="4" fill="url(#brass)"/>
    <path d="M109 68h49" stroke="#ffe28a"/>
    <path d="M5 302Q12 282 72 281Q142 282 151 302V314Q77 335 5 314Z" fill="url(#roundBrass)"/>
    <ellipse cx="78" cy="302" rx="72" ry="17" fill="url(#brass)"/>
    <path d="M20 298Q39 286 42 263H76Q80 288 124 298Q75 316 20 298Z" fill="url(#roundBrass)"/>
    <path d="M29 296Q60 303 105 295" fill="none" stroke="#774329"/>
    ${circle(58,252,19,'url(#brass)')}${circle(53,246,5,'#ffe491','none')}
    <rect x="34" y="264" width="48" height="9" rx="4" fill="url(#brass)"/>`;
}

function magnifier() {
  return `
    <g transform="translate(72 72) rotate(-45)">
      <path d="M-10 57H10V112H-10Z" fill="url(#roundBrass)"/>
      <path d="M-14 104C-3 128 -24 150 -15 174Q0 186 15 174C24 150 3 128 14 104Z" fill="url(#veneer)"/>
      <ellipse cx="0" cy="185" rx="12" ry="5" fill="url(#brass)"/><path d="M-6 115Q-3 128 -10 159" fill="none" stroke="#dea062" stroke-width="3"/>
      ${[82,95,104,170,177].map((y,i)=>`<rect x="${i?-16:-12}" y="${y}" width="${i?32:24}" height="8" rx="3" fill="url(#brass)"/>`).join('')}
    </g>
    ${circle(73,74,69,'#7a4729')}${circle(72,71,67,'url(#brass)')}
    ${circle(72,71,58,'#544237')}${circle(72,71,54,'#a1c3c5bd','#e7c576',2)}
    <path d="M24 74Q21 31 70 23L29 81ZM30 89L80 24L91 29L35 98ZM62 118Q105 121 117 82L110 67Z" fill="#fff9d8" opacity=".58" stroke="none"/>
    <path d="M14 57Q22 17 62 10" stroke="#fff1ae" fill="none"/>`;
}

function viseArt() {
  return `
    <path fill="url(#iron)" d="M36 162L54 141H214L235 162V183Q186 205 36 188Z"/>
    <path fill="#7f8780" d="M36 162L57 140H211L235 162Q166 184 36 169Z"/>
    ${[62,204].map(x=>place(x,162,'<ellipse rx="12" ry="6" fill="#243035"/><path d="M-8 0l7 -4h8l3 5 -5 4H-6Z" fill="url(#brass)" stroke-width="2"/>')).join('')}
    <path d="M46 92H252" stroke-width="33"/>
    <path d="M46 92H252" stroke="#b88243" stroke-width="27"/>
    ${repeat(11,i=>`<path d="M${62+6*i} 78l-5 27" stroke="#623f2a" stroke-width="3"/>`)}
    <path d="M4 70L41 20H98V58L74 69V112H133V11H193L220 53L231 118H189Q173 127 172 159Q125 174 85 157L79 139H21L11 105Z" fill="url(#iron)"/>
    <path d="M5 71H43L61 56H98V21H41ZM133 11H193L220 53L176 52L165 39H133Z" fill="#839091"/>
    <path d="M105 112H133V39H168L182 53H221L228 121H190Q172 129 171 153L151 161H86L78 137H26L21 125H99Z" fill="#425156"/>
    <path d="M86 135H145Q164 130 166 107L172 64H215M16 83H42V112" fill="none" stroke="#74878a" stroke-width="4"/>
    <path d="M60 40L83 8H107L85 40V70H60ZM120 40L141 6H165L145 40V70H120Z" fill="#bbb19c"/>
    <path d="M60 40H85L107 8V36L85 70V40ZM120 40H145L165 6V36L145 70V40Z" fill="#746d64"/>
    <path fill="url(#etched)" d="M60 41H85V69H60ZM120 41H145V69H120Z" stroke="none"/>
    <path d="M218 78Q226 63 256 69V113H218Z" fill="url(#iron)"/>
    <rect x="241" y="65" width="38" height="52" rx="12" fill="url(#brass)"/>
    <g transform="translate(260 91) rotate(12)">
      <rect x="-6" y="-68" width="12" height="150" fill="url(#roundBrass)"/>
      ${circle(0,-67,13,'url(#brass)')}${circle(0,81,14,'url(#brass)')}
    </g>
    <path d="M183 78h21v21h-21Z" fill="#b78041" transform="rotate(45 194 89)"/>
    <path d="M188 88h12m-6 -6v12" stroke-width="2"/>`;
}

function bookArt() {
  const left='M52 27Q161 3 228 32L226 282Q161 250 20 276Z';
  const right='M228 32Q302 3 412 26L440 276Q315 253 226 282Z';
  const linework = repeat(7,i=>`<path d="M248 ${75+24*i}q59 -15 151 -4" stroke="#956f50" stroke-width="1.3" fill="none"/>`);
  return `
    <path d="M30 30L205 17L227 34L252 18L427 31L457 302L259 307Q231 325 200 307L4 305Z" fill="#723c2b"/>
    <path d="M9 292H34V300H9ZM425 278H451V299H425Z" fill="url(#brass)"/>
    <path d="M241 280L247 331L266 316L282 324L274 274" fill="#92352c"/>
    ${[17,12,6,0].map(y=>place(0,y,`<path d="${left}${right}" stroke="#774d30" stroke-width="${y?1.8:2.6}" fill="${y?'#d8b682':'url(#page)'}"/>`)).join('')}
    <path d="M227 34Q210 134 225 280L243 42Z" fill="#79461c" opacity=".29" stroke="none"/>
    <g fill="#5e3925" stroke="none" text-anchor="middle" font-size="18" font-family="Georgia,serif">
      <text x="140" y="59" font-style="italic">Trade marks</text>
      <text x="322" y="52" letter-spacing="4">ORDERS</text>
    </g>
    <g stroke="#815231" stroke-width="2.4" fill="none">
      <path d="M70 69Q120 59 204 72M65 201Q135 190 200 203M49 220Q74 207 96 212T165 214M53 236Q93 225 128 232"/>
      <path d="M99 115C81 86 127 84 113 113C145 98 149 137 115 125C134 157 86 154 101 126Q64 141 65 119Q65 105 99 115ZM126 113H200V124H127M178 124V142H185V132H192V140H200V124" transform="rotate(-25 125 122)"/>
      <path d="M75 171L164 129V173L111 174M145 137L153 170M96 183H186" stroke-width="1.4"/>
      ${linework}<path d="M275 61L283 244M371 57L386 241" stroke-width="1.6"/>
    </g>
    <g transform="rotate(-2 330 150)" fill="#694329" stroke="none" font-family="Georgia,serif" font-size="14" font-style="italic">
      ${['P. Reed','C. Wells','R. Bell','A. Bell','F. Moss','J. Wren'].map((label,i)=>`<text x="249" y="${91+24*i}">${424+i}</text><text x="287" y="${89+24*i}">${label}</text><text x="385" y="${89+24*i}">${[2,8,5,7,3,9][i]}/–</text>`).join('')}
    </g>
    <path d="M379 265l54 -38 7 49Z" fill="#c59763" stroke="#996635" stroke-width="1.8"/>`;
}

function gazette() {
  const column=(x,y,w,n)=>place(x,y,`<g stroke="#614737" stroke-width="2.1" opacity=".74">
    ${repeat(n,i=>`<path d="M0 ${5*i}h${w-(i*17)%9}" stroke-dasharray="${i%4+7} 2 ${i%5+13} 3"/>`)}
  </g>`);
  return `<path fill="#b68e61" d="M3 15L299 5L318 261L11 277Z"/>
    <path fill="url(#page)" d="M8 6L307 3L311 259L5 268Z"/>
    <path fill="none" stroke="#543b29" stroke-width="1.8" d="M19 16H294M22 62H296M22 82H295M22 87H295"/>
    <g text-anchor="middle" stroke="none" fill="#423123" font-family="Georgia,serif">
      <text x="159" y="52" font-weight="bold" font-size="43" letter-spacing="-2">The Gazette</text>
      <text x="160" y="77" font-size="13" letter-spacing="2">14 OCTOBER 1897</text>
      <text x="265" y="77" font-size="12">1d.</text>
      <text x="50" y="77" font-size="12">No. 7842</text>
    </g>
    ${column(22,98,53,30)}${column(244,98,52,30)}
    <g stroke="#66432a" stroke-width="2">
      <path d="M83 98H236V191H83Z" fill="url(#etched)"/>
      <path fill="#d0ac78" d="M84 122L130 148V190H84ZM235 132L202 147V190H235ZM149 179V127H155L162 99L168 127H173V180Z"/>
      ${repeat(3,i=>`<path d="M${92+i*13} 151v12m0 6v10M${210+i*9} 151v12m0 6v10" stroke-width="4"/>`)}
      <path d="M83 182H235M122 190L150 174M212 191L173 174" fill="none"/>
    </g>
    <text x="160" y="211" font-size="13" font-weight="bold" text-anchor="middle" stroke="none" fill="#543b29">NEW TRAM LINE OPENS</text>
    ${column(85,220,151,7)}
    <path fill="#d1af7b" d="M305 222L271 258L311 259Z" stroke-width="1.8"/>`;
}

// A small sepia cabinet print. The father's hair and moustache echo his adult portrait.
function cabinetCard() {
  return `
    <rect x="3" y="3" width="186" height="261" rx="6" fill="url(#page)" stroke-width="2.4"/>
    <rect x="13" y="13" width="166" height="217" rx="52" fill="#977557" stroke="#986337"/>
    <g fill="#d1a472" stroke="#624432" stroke-width="2">
      ${[70,111,148].map(y=>place(13,y,`${repeat(3,i=>`<path d="M${6+i*23} 0q-3 -17 9 -17t11 17Z"/>`)}<path d="M0 0H150V8H0Z" fill="#664232"/>`)).join('')}
    </g>
    <path d="M69 227Q64 95 97 94L136 97Q174 95 175 188L151 227Z" fill="#68503f"/>
    <path d="M80 225L93 99H100L99 143H141L140 101L153 111L160 220L151 229H92Z" fill="#e5c08d"/>
    <path d="M99 87V106L118 124L137 103V86" fill="#dcab7e"/>
    <path d="M82 61Q82 22 119 27Q155 25 154 66Q150 103 120 105Q89 100 82 61Z" fill="#e9be89"/>
    <path d="M83 69C62 9 138 17 136 27Q164 26 152 67L143 46Q138 31 117 44Q107 53 92 49Z" fill="#483123"/>
    <path d="M104 85Q113 76 120 80Q127 75 135 85L120 83Z" fill="#4e3324"/>
    <g stroke-width="2" fill="none"><path d="M96 62q4 -5 12 -3m20 0l11 2M118 66l-2 9h4M115 90h11"/></g>
    <path d="M19 216Q19 169 58 172Q98 170 112 229H39Z" fill="#75553d"/>
    <path d="M41 181l21 17 19 -17L65 174Z" fill="#edcd98"/>
    <path d="M28 138Q25 102 60 103Q94 102 96 141Q89 177 60 179Q29 174 28 138Z" fill="#edc38b"/>
    <path d="M28 148Q11 89 61 100Q108 95 95 151Q86 131 79 124L66 128L58 113Q46 131 34 128Z" fill="#4f3528"/>
    ${[25,95].map(x=>place(x,143,`<path d="M5 0Q16 5 10 15T10 30Q20 39 2 55Q-5 51 -2 39Q-9 24 -5 18Q-10 6 5 0Z" fill="#55372a"/>
      <path d="M-6 47L15 53V44L-6 56Z" fill="#ecbd83" stroke-width="2"/>`)).join('')}
    ${[[103,65],[133,65],[46,142],[75,142]].map(([x,y])=>circle(x,y,3,'#38241c','none')).join('')}
    <path d="M51 158Q60 166 70 158M42 136L50 135M72 135L80 137M59 147v4" fill="none" stroke-width="2"/>
    <text x="96" y="251" text-anchor="middle" font-family="Georgia,serif" font-size="12" font-style="italic" stroke="none" fill="#765139">Fenn &amp; Co.   ·   Portraits</text>`;
}
