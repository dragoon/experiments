// Both generations of the Bell family share the same eyes and brows.
function eyes(lashes) {
  return [-1,1].map(side=>place(0,0,`
    <path class="brows" d="M24 -26C39 -14 51 -21 63 -11" fill="none" stroke-width="3.6"/>
    <path d="M27 7Q40 -10 58 5Q43 22 27 7" fill="#fff7e7" stroke="none"/>
    <circle cx="42" cy="6" r="7.8" fill="#3b251d" stroke="none"/>
    <circle cx="39" cy="3" r="1.9" fill="white" stroke="none"/>
    <path d="M27 6Q39 -10 57 5" stroke-width="3.1" fill="none"/>
    ${lashes?'<path d="M51 1l4 -4M55 4l5 -3" stroke-width="2"/><path d="M32 18q9 8 20 0" fill="none" stroke-width="1.6" stroke="#b37b5c"/>':''}`,`scale(${side} 1)`)).join('');
}
function portrait(who) {
  const woman=who==='Margaret';
  return `<svg class="portrait" role="img" aria-label="${who}" viewBox="-201 -163 402 520" stroke="#2d1c18" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.4">
    ${woman?`<path fill="#6d5548" d="M-66 52Q-122 55 -97 113Q-83 143 -43 129L-24 84Z"/>
      <path d="M-76 66Q-107 113 -58 123M-73 81Q-89 104 -55 115" stroke="#422e26" fill="none"/>
      <path fill="#806658" d="M-97 43Q-122 31 -114 4Q-129 -35 -100 -75Q-65 -161 1 -141Q67 -155 97 -74Q127 -36 110 20L92 42Z"/>`:
      `<path fill="#50362b" d="M-102 26Q-129 -6 -103 -67Q-81 -155 16 -150Q56 -148 68 -120Q123 -114 112 -20L99 23Z"/>`}
    <path fill="#e6b18a" d="M-42 97H42V163L0 197L-42 158Z"/>
    <path stroke="none" fill="#c48b68" d="M-41 110Q-5 159 41 116V96H-41Z"/>
    <path fill="#e6b08e" d="M-83 60Q-103 61 -108 29Q-111 2 -94 5Q-81 5 -79 16M83 60Q103 61 108 29Q111 2 94 5Q81 5 79 16"/>
    <path fill="#efc39e" d="M-88 3Q-93 -97 0 -111Q92 -111 88 3L79 57Q74 98 27 128Q0 143 -27 128Q-75 99 -80 56Z"/>
    ${woman?`
      <path fill="#877266" stroke="none" d="M-111 5L-90 13Q-86 -26 -47 -55Q-6 -71 0 -97Q9 -78 40 -62Q80 -40 90 11L105 -7L88 -81L39 -134L-38 -134L-89 -97Z"/>
      <path fill="#c2b6a0" stroke="none" d="M-110 9Q-104 -33 -49 -52Q-93 -20 -89 12Q-100 1 -110 9M106 6Q101 -31 46 -58Q90 -18 88 12Q97 2 106 6"/>
      <path d="M-89 11Q-85 -26 -49 -54C-27 -73 -6 -70 0 -97L1 -133M0 -98C5 -77 27 -76 52 -50Q86 -19 89 10" fill="none"/>
      ${[-1,1].map(d=>`<path transform="scale(${d} 1)" d="M8 -128Q46 -139 69 -101M11 -113Q47 -127 85 -70L105 -51M22 -97C60 -100 61 -62 97 -51M54 -72Q65 -54 91 -44" stroke="#4f382e" fill="none" stroke-width="2.6"/>`).join('')}
    `:`<path d="M-96 4Q-103 -75 -51 -65C-6 -56 5 -109 57 -103Q87 -94 84 -42L90 4L101 -18L91 -75L63 -115L2 -137L-69 -108Z" fill="#50362b" stroke="none"/>
      <path d="M-88 5Q-95 -68 -58 -64C-8 -52 14 -115 58 -102Q85 -87 84 -42L90 4M56 -103L67 -119" fill="none"/>
      <path d="M-94 -64C-32 -84 -24 -139 47 -110M-80 -89Q-14 -159 45 -122M-80 -77Q-38 -77 -17 -95M-44 -131Q23 -159 57 -120M69 -104Q94 -89 103 -59M79 -86Q102 -67 99 -22" stroke="#321f1a" fill="none" stroke-width="2.8"/>`}
    ${eyes(woman)}
    <path d="M-3 26L-6 48M-7 53l4 3M10 55l3 -2" fill="none" stroke-width="2.5"/>
    ${woman?'<path d="M29 73Q37 79 36 92" stroke="#b98061" stroke-width="2" fill="none"/>':
    '<path d="M0 70C-8 60 -26 67 -31 84Q-9 85 0 78Q11 85 31 84C25 67 9 60 0 70Z" fill="#53382b"/>'}
    <path class="mouth" d="M-12 90Q0 92 12 90" fill="none"/><path d="M-6 99H7" stroke="#b5765b" stroke-width="4"/>
    ${woman?`
    <path d="M-182 367Q-178 221 -136 204L-48 165Q0 199 48 165L136 204Q178 222 182 367Z" fill="#40394d"/>
    <path d="M-112 288L-108 358M108 358L112 288M-7 213L-8 357" stroke-width="2.5"/>
    <path d="M-47 141Q-39 157 0 159Q38 157 47 141L51 167Q0 207 -51 167ZM0 160V183" fill="#f2dfc2"/>
    <ellipse cy="200" rx="15" ry="23" fill="#ecbc71"/>
    <ellipse cy="200" rx="11" ry="18" fill="#965e34"/>
    <path d="M-4 189l-1 5" stroke="#ffdb91"/>
    ${[246,286,326].map(y=>circle(3,y,5,'#dcb579')).join('')}`:
    `<path d="M-199 366Q-191 222 -149 204L-58 161L0 184L58 161L149 204Q191 222 199 366Z" fill="#717452"/>
    <path d="M-56 141Q-41 170 0 184L-34 216L-71 168ZM56 141Q41 170 0 184L34 216L71 168ZM0 184V271" fill="#5a6344"/>
    ${[211,248].map(y=>circle(12,y,6,'#e6d8be')).join('')}
    <path d="M-115 363Q-112 247 -96 178L-71 167L-87 263H87L71 167L96 178Q112 247 115 363Z" fill="#e6d3b7"/>
    <path d="M-104 279Q0 286 104 279" fill="none" stroke-width="2"/>`}
  </svg>`;
}
