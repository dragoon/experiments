// Workshop coordinates are 1600 × 900. The street sits behind the joinery.
// Shared ink and materials are defined once for the room and the movable objects.
const repeat = (count, draw) => Array.from({length:count}, (_,i)=>draw(i)).join('');
const place = (x,y,art,transform='') => `<g transform="translate(${x} ${y}) ${transform}">${art}</g>`;
const circle = (x,y,r,fill,stroke='#291e19',width=2) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const diamond = (x,y,s) => `<path d="M${x} ${y-s}l${s*.3} ${s*.7} ${s*.7} ${s*.3} -${s*.7} ${s*.3} -${s*.3} ${s*.7} -${s*.3} -${s*.7} -${s*.7} -${s*.3} ${s*.7} -${s*.3}Z"/>`;
function materials() {
  const ramp = (id,colors,across=false) => `<linearGradient id="${id}" x2="${across?1:0}" y2="${across?0:1}">
    ${colors.split(' ').map((c,i,list)=>`<stop offset="${i/(list.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
  return `<defs>
    ${ramp('brass','ffe094 d59a4a b37134 86522c')}
    ${ramp('roundBrass','89502b e6a74d ffd783 d38b38 8f5029',true)}
    ${ramp('iron','9ba6a0 5b6a69 394747 263338')}
    ${ramp('shelf','916040 663d2b 41271f')}
    ${ramp('panel','163431 28514a 203c39 142625')}
    ${ramp('walnut','4e2c23 83472e 9b5d38 844c32 693923')}
    ${ramp('veneer','643526 9a5936 a8653e 7c4229 52291f',true)}
    ${ramp('page','f8e5bd f0d5a1 d3ac73')}
    ${ramp('night','283952 556e8b 92a4b1 d3b397')}
    ${ramp('litGlass','e98a42 ffd98c ffc25d ac623e')}
    ${ramp('wet','2f4357 6c899c 344c64')}
    ${ramp('jade','45605b 27443f 213b37')}
    <radialGradient id="lightPool"><stop stop-color="#ffce69" stop-opacity=".7"/><stop offset="1" stop-color="#ffae47" stop-opacity="0"/></radialGradient>
    <radialGradient id="silk"><stop stop-color="#fffcca"/><stop offset=".65" stop-color="#ffcd68"/><stop offset="1" stop-color="#e68938"/></radialGradient>
    <pattern id="wallpaper" width="58" height="86" patternUnits="userSpaceOnUse">
      <g fill="none" stroke="#a0a469" stroke-width="1" opacity=".21">
        <path d="M29 0C29 20 0 23 0 43S29 68 29 86C29 67 58 63 58 43S29 20 29 0ZM29 19V70M10 43H48"/>
        <path d="M29 26Q30 35 44 43Q31 46 29 61Q28 50 14 43Q25 40 29 26Z" fill="#899061"/>
        <path d="M5 13Q24 23 0 38M53 13Q34 23 58 38M5 73Q24 63 0 48M53 73Q34 63 58 48"/>
      </g>
    </pattern>
    <pattern id="woodgrain" width="700" height="155" patternUnits="userSpaceOnUse">
      <g fill="none" stroke-linecap="round">${repeat(34,i=>{
        const x=(i*177)%643, y=(i*57)%152, w=56+(i*101)%300;
        return `<path d="M${x} ${y}q${w*.5} ${i%2?9:-10} ${w} 0t${w} -2" stroke="${i%3?'#40231b':'#fbc47c'}" opacity="${i%2?.17:.1}" stroke-width="${1+i%3*.45}"/>`;
      })}
      <path d="M-12 106Q124 109 175 96T295 95Q367 108 575 108M121 112q106 -30 169 -11t240 13M210 99q46 -9 61 0q-18 7 -61 0Z" stroke="#4c291b" opacity=".28"/></g>
    </pattern>
    <pattern id="tiles" width="34" height="20" patternUnits="userSpaceOnUse"><path d="M0 0H34M0 10H34M17 0V10M0 10V20" stroke="#182b3c" stroke-width="2" opacity=".45"/></pattern>
    <pattern id="etched" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#50321f" opacity=".4"/></pattern>
    <clipPath id="view"><path d="M354 491V124Q354 8 512 8H1080Q1246 8 1246 124V491Z"/></clipPath>
  </defs>`;
}

function townhouse(x,y,width,colour,lit) {
  const cols=Math.floor(width/59), wnd=(width-24)/cols;
  return place(x,y,`
    <path d="M18 -12V-88H45V-12M15 -92H48V-82H15Z" fill="#39495c"/>
    <path d="M0 0L17 -59H${width-13}L${width} 0V${395-y}H0Z" fill="${colour}"/>
    <path d="M0 0L17 -59H${width-13}L${width} 0Z" fill="#24394e"/>
    <path d="M0 0L17 -59H${width-13}L${width} 0Z" fill="url(#tiles)"/>
    <path d="M-3 0H${width+3}V8H-3Z" fill="#536373"/>
    ${repeat(cols,i=>place(18+i*wnd,27,`
      <path d="M-3 65V0H${wnd-9}V65Z" fill="${lit.includes(i)?'url(#litGlass)':'#354c62'}"/>
      <path d="M-4 27H${wnd-9}M${wnd/2-6} 0V64M-7 66H${wnd-5}V71H-7Z" fill="#74808c"/>
      <path d="M-7 -4L0 -10H${wnd-12}L${wnd-5} -4H-7Z" fill="#738393"/>`))}
    <path d="M0 114H${width}V${395-y}H0Z" fill="#243b48"/>
    <path d="M9 128H${width-10}V${373-y}H9Z" fill="${lit.length?'url(#litGlass)':'#39536a'}"/>
    ${repeat(cols*2,i=>`<path d="M${11+i*(width-21)/(cols*2)} 127V${385-y}" stroke-width="5"/>`)}
    <path d="M9 148H${width-8}M-4 111H${width+4}V120H-4Z" fill="#48616a" stroke-width="4"/>`);
}
function bakeryFacade() {
  const loaf = i=>place(26+i*35,0,`<path d="M0 0Q-3 -19 13 -19T28 0Z" fill="#ae6335"/><path d="M5 -10l6 -6m3 6l6 -6" stroke="#ffc674" stroke-width="3"/>`);
  return `<g id="bakery" transform="translate(977 0)">
    <path fill="#374556" d="M31 127V41H67V143M25 48V36H74V48ZM202 145V69H229V150Z"/>
    <path fill="#364863" d="M-1 169L31 96H240L277 169Z"/>
    <path fill="url(#tiles)" d="M-1 169L31 96H240L277 169Z"/>
    <path fill="#585864" d="M0 168H276V396H0Z"/>
    <path fill="#344157" d="M-4 165H280V174H-4Z"/>
    ${[35,158].map(x=>place(x,184,`<path d="M0 59V0H71V59Z" fill="url(#litGlass)"/><path d="M0 26H71M36 0V59M-5 59H76V65H-5Z" fill="#9e9584" stroke-width="4"/>`)).join('')}
    <path fill="#203d3b" d="M0 259H274V396H0Z"/>
    <path fill="#233934" stroke="#d4ad66" d="M3 262H269V293H3Z"/>
    <text stroke="none" fill="#ffe1a1" x="136" y="285" font-size="22" letter-spacing="1" font-family="Georgia,serif" text-anchor="middle">BELL’S BAKERY</text>
    <path d="M15 301H173V378H15ZM190 301H246V392H190Z" fill="url(#litGlass)"/>
    <path d="M190 362H246V392H190Z" fill="#325354"/>
    ${[347,376].map(y=>place(0,y,repeat(4,loaf))).join('')}
    <path d="M15 348H174M15 323H174M94 301V378M51 301V378M138 301V378M190 324H246M218 301V363" stroke-width="4"/>
    <path d="M8 291H173L182 308H0Z" fill="#613125"/>
    ${repeat(6,i=>place(8+27*i,292,'<path fill="#e8bb7c" d="M0 0H14L17 16Q9 30 0 16Z"/>'))}
    <path d="M9 378H178V384H9ZM187 389H250V396H187Z" fill="#6a6e69"/>
    <ellipse cx="109" cy="342" rx="125" ry="86" fill="url(#lightPool)" opacity=".53" stroke="none"/>
    ${reflections(110,'#ffbf64',29)}
  </g>`;
}
function reflections(x,colour,n) {
  return `<g fill="${colour}" stroke="none">${repeat(n,i=>`<path d="M${x-65+(i*31)%112} ${404+i*13%82}l${13+(i*17)%54} 1 -19 2h-24Z" opacity="${.18+i%5*.08}"/>`)}</g>`;
}
function street() {
  return `<g clip-path="url(#view)" stroke="#1b3041" stroke-width="2" stroke-linejoin="round">
    <rect width="1600" height="500" fill="url(#night)"/>
    <g fill="#455d77" stroke="none" opacity=".72">
      ${repeat(20,i=>place(337+i*51,163+i*31%70,'<path d="M0 195V0L25 -33L46 -5V-29H54V195Z"/>'))}
      <path d="M836 278V112H844L875 15L907 112H919V278Z"/>
    </g>
    <path fill="url(#wet)" d="M340 385H1280V500H340Z"/>
    <path d="M340 409H1280M340 446H1280M340 472H1280" stroke="#89a8b3" opacity=".22"/>
    ${townhouse(334,181,217,'#585866',[0,2])}
    ${townhouse(553,161,184,'#626273',[0,1])}
    ${townhouse(738,192,235,'#485971',[2])}
    ${townhouse(1223,177,172,'#475769',[0])}
    ${[460,612,843].map(x=>reflections(x,'#f6bf74',18)).join('')}
    ${repeat(86,i=>`<path d="M${340+(i*103)%870} ${397+(i*31)%95}h${10+(i*27)%62}" stroke="#a3bfcc" opacity=".29"/>`)}
    ${bakeryFacade()}
    <path d="M350 0H1250V493H350Z" fill="#416c8c" stroke="none" opacity=".16"/>
    <path d="M384 480L583 0H626L427 480ZM444 485L639 0H650L457 485ZM905 480L1113 0H1192L982 480Z" fill="#e8f8ff" opacity=".05" stroke="none"/>
    ${repeat(133,i=>`<path d="M${360+(i*317)%874} ${(i*181)%483}l-2 ${4+i%9}" stroke="#c1deeb" opacity="${.1+i%4*.065}" stroke-linecap="round"/>`)}
  </g>`;
}

function herb() {
  const leaf = (x,y,angle,scale,color) => place(x,y,`
    <path d="M0 0Q-33 -4 -7 -37L0 -52Q7 -40 14 -27Q25 -4 0 0Z" fill="${color}"/>
    <path d="M0 1L0 -38M0 -12L10 -22M0 -18L-8 -27" fill="none" stroke="#d8c976" opacity=".48" stroke-width="1.5"/>`,`rotate(${angle}) scale(${scale})`);
  const greens=['#697b43','#98a250','#405f40','#779054'];
  return place(85,92,`
    <g fill="none" stroke="#353c26" stroke-width="4"><path d="M0 25Q-18 -20 -54 19T-52 117Q-34 161 -68 181M-10 23Q17 -43 57 4T73 101"/></g>
    <path d="M-45 5Q-45 64 -28 72H27Q45 55 45 5Z" fill="#76a199"/>
    <path d="M-41 27Q-6 37 41 27L36 44Q0 53 -38 44Z" fill="#315860"/>
    ${repeat(5,i=>place(-29+i*14,39,`<g fill="#ebd095" stroke="none">${diamond(0,0,6)}</g>`))}
    <path d="M-48 -3Q0 4 48 -3L46 11Q0 18 -46 11Z" fill="#d8c795"/>
    ${[[-44,12,-29,.82],[-58,27,-88,.54],[-60,46,114,.68],[-67,75,205,.6],[-62,103,116,.7],[-50,137,170,.53],[-51,151,110,.5],[-60,176,209,.46],[-12,5,-59,.93],[0,4,-22,1.3],[13,5,5,1.13],[0,6,43,1.2],[29,2,70,.89],[48,1,109,.71],[60,25,153,.72],[69,52,109,.57],[73,84,176,.69],[-26,7,-114,.74],[4,8,147,.7]].map(([x,y,r,s],i)=>leaf(x,y,r,s,greens[i%4])).join('')}`);
}
function library() {
  const volume=(x,w,h,c,angle,ornament)=>place(x,166,`
    <rect x="0" y="-${h}" width="${w}" height="${h}" rx="4" fill="${c}"/>
    <path d="M4 -6V-${h-5}" stroke="#f2ce93" opacity=".3"/>
    <g stroke="#c49452" stroke-width="1.6" fill="#d6a968">
      <path d="M2 -${h-9}h${w-4}M2 -${h-13}h${w-4}M2 -12h${w-4}M2 -19h${w-4}"/>
      ${ornament?diamond(w/2,-h*.57,w*.28):`<path d="M5 -${h*.53}h${w-10}m0 5H5"/>`}
    </g>`,`rotate(${angle})`);
  const ward=(x,y,kind,metal)=>place(x,y,`
    <circle cy="-28" r="6" fill="url(#brass)"/>
    <path d="M0 -31V-10" stroke="#d19349" stroke-width="4"/>
    <path d="M-3 12V84H6V76H12V68H17V78H23V54H6V12Z" fill="${metal}"/>
    <path d="M0 12V81" stroke="${metal}" stroke-width="5"/>
    <path d="M-7 17H10V24H-7ZM-5 49H8V53H-5Z" fill="url(#brass)"/>
    ${['#271a16','#462a20'].map((color,i)=>`<path fill="none" stroke="${i?metal:color}" stroke-width="${i?5:10}" d="${kind===1?'M0 -20Q25 0 0 18Q-23 1 0 -20Z':kind===2?'M-7 -7C-21 -31 21 -31 7 -7C35 -14 19 22 5 10L0 17L-5 10C-19 23 -35 -14 -7 -7Z':'M0 -18A14 18 0 1 1 -.1 -18Z'}"/>`).join('')}
    <path d="M0 -28V-14q0 7 5 4" stroke="#efbe65" stroke-width="4.5" fill="none"/>
    <path d="M0 27V43" stroke="#f8d692" stroke-width="1.6"/>`,`rotate(${kind*7-7})`);
  return `<g stroke="#271b18" stroke-width="2.6" stroke-linejoin="round">
    <path fill="#241c19" d="M0 0H300V483H0Z"/>
    <path d="M1 0H295V479H1Z" fill="url(#shelf)" opacity=".5"/>
    <path d="M290 -5H313V506H290Z" fill="url(#veneer)"/>
    <path d="M295 0V486" stroke="#c48b55" opacity=".6"/>
    ${volume(160,29,119,'#345252',-6,1)}
    ${volume(193,23,132,'#75372c',-5,0)}
    ${volume(219,31,145,'#795338',0,1)}
    ${volume(255,20,104,'#364845',6,1)}
    <path d="M0 167H320V187H0M0 188H289L279 201H0" fill="url(#shelf)"/>
    <path d="M0 170H315M0 189H286" stroke="#d09251" opacity=".58"/>
    ${herb()}
    <path d="M60 229H268V259H60Z" fill="#895333"/>
    <path d="M64 234H262" stroke="#c4945d"/>
    ${ward(98,273,1,'#a0aba0')}${ward(165,274,2,'#dda84f')}${ward(239,272,0,'#bd8446')}
    <path fill="#d3b683" d="M224 292l-22 23 -5 46 27 4 5 -48Z"/>
    <path d="M215 314q-15 -29 13 -29" fill="none"/>
    <text x="201" y="343" stroke="none" font-size="15" fill="#573820">12</text>
    <path d="M0 366H312V381H0M0 474H313V491H0" fill="url(#shelf)"/>
    <path d="M0 370H312M0 477H312" stroke="#c1824e"/>
    <rect x="19" y="389" width="167" height="79" rx="3" fill="url(#veneer)"/>
    <path fill="none" stroke="#bb7950" d="M27 396H177V458H27Z"/>
    <path d="M75 420Q104 391 135 420V435H75Z" fill="url(#brass)"/><path d="M83 435Q103 414 127 435Z" fill="#402720"/>
    <g transform="translate(205 403) scale(1 .93)">
      <path d="M20 7L13 -15H48L42 7Z" fill="#b08154"/>
      <path fill="#315956" d="M15 1H47V13Q65 18 65 38V73Q32 80 0 73V38Q0 20 15 13Z"/>
      <path fill="#ddb87b" d="M5 30Q32 35 60 30V61Q30 67 5 61Z"/>
      <text fill="#65432d" stroke="none" x="32" y="53" text-anchor="middle" font-size="17" letter-spacing="2">OIL</text>
      <path d="M9 24L14 19M5 40v14" stroke="#bddbc4"/>
    </g>
  </g>`;
}

function mechanism() {
  const turn=(i,n,shape)=>`<g transform="rotate(${i*360/n})">${shape}</g>`;
  return place(1416,191,`
    <path fill="#251c17" opacity=".38" stroke="none" d="M-145 -65L-40 -159H44L150 -61V84L75 151H-74L-145 84Z" transform="translate(4 12)"/>
    <path fill="url(#shelf)" d="M-145 -65L-40 -159H44L150 -61V84L75 151H-74L-145 84Z"/>
    <path fill="#30291f" stroke="#b77e44" d="M-135 -61L-36 -149H39L140 -56V80L70 141H-70L-135 80Z"/>
    <g id="pendulum"><path d="M-106 103V219" stroke="#382319" stroke-width="14"/>
    <path d="M-106 103V219" stroke="#dfa955" stroke-width="6"/>
    ${circle(-106,222,23,'url(#brass)')}${circle(-106,222,15,'#a15d2c','#f5c77b')}</g>
    ${circle(0,0,136,'url(#brass)')}${circle(0,0,127,'#233434')}${circle(0,0,119,'#273637','#d1a85f')}
    <g stroke="#dfb469">${repeat(60,i=>turn(i,60,`<path d="M0 -117v${i%5?6:13}" stroke-width="${i%5?1.5:3}"/>`))}</g>
    ${repeat(8,i=>turn(i,8,`<path d="M-11 -56L0 -97L11 -56" fill="url(#brass)"/><path d="M0 -94L11 -56H0" fill="#92552e" stroke="none"/>`))}
    <g fill="#e9b967" stroke="none">${repeat(8,i=>turn(i,8,place(32,-77,diamond(0,0,9))))}</g>
    ${circle(0,0,68,'#9d612f')}${circle(0,0,61,'url(#brass)')}${circle(0,0,53,'none','#794624')}
    <path id="master-keyhole" d="M-10 1A19 19 0 1 1 10 1L18 34H-18Z" fill="#201d1c" stroke="#ffdc84" stroke-width="3"/>
    ${[[-119,-85],[119,-85],[-121,89],[121,89],[0,-146],[0,141]].map(([x,y])=>circle(x,y,7,'url(#brass)')).join('')}
    ${circle(0,-128,25,'#273739','#ba8b48',3)}
    <path d="M5 -146A17 17 0 1 0 16 -121A16 16 0 0 1 5 -146" fill="#ffcf74" stroke="none"/>
    <path d="M-49 122L-41 151H41L49 122Z" fill="url(#brass)"/>
    <text y="143" stroke="none" text-anchor="middle" font-size="16" font-family="Georgia,serif" fill="#36231c" letter-spacing="3">1857</text>`);
}

function workshop() {
  return `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" stroke="#2a1b17" stroke-width="3" stroke-linejoin="round">
    ${materials()}
    <rect width="1600" height="900" fill="url(#panel)"/>
    <path fill="url(#wallpaper)" d="M0 0H1600V529H0Z"/>
    <path d="M0 453H1600V531H0Z" fill="url(#shelf)"/>
    <path d="M0 462H1600" stroke="#bd8551"/>
    ${street()}
    <g fill="url(#veneer)">
      <path fill-rule="evenodd" d="M314 -40H1280V508H314Z M354 491V124Q354 8 512 8H1080Q1246 8 1246 124V491Z"/>
      <path d="M344 494V119Q344 0 512 0H1080Q1256 0 1256 124V494" fill="none" stroke="#cc965d" stroke-width="4"/>
      <path d="M597 0H617V492H597ZM958 0H978V492H958Z"/>
      <path d="M359 84H1242V101H359Z"/>
      <path d="M364 87H1237M601 107V482M962 107V482" fill="none" stroke="#b2794f" stroke-width="3"/>
      <path d="M306 486H1288V506H306ZM321 507H1273V527H321Z" fill="url(#shelf)"/>
      <path d="M310 490H1280" stroke="#d59961"/>
    </g>
    <g stroke="#202e34" stroke-width="4" fill="none" clip-path="url(#view)">
      ${repeat(9,i=>place(310+i*108,5,`<path d="M0 37L54 -6L108 37L54 80ZM0 37L-54 80M0 37L54 80"/>${circle(0,37,6,'#d0a559')}`))}
    </g>
    ${library()}${mechanism()}
    <rect y="528" width="1600" height="372" fill="url(#walnut)"/>
    <path fill="url(#woodgrain)" d="M0 529H1600V900H0Z"/>
    <path d="M0 531H1600M0 598H1600M0 716H1600M0 861H1600" stroke="#341d18" opacity=".67"/>
    <path d="M0 534H1600M0 601H1600M0 719H1600M0 864H1600" stroke="#e6a35e" opacity=".44"/>
    <path fill="url(#shelf)" d="M0 878H1600V900H0Z"/><path d="M0 882H1600" stroke="#d69851"/>
    
  </svg>`;
}
