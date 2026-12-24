const icons = {
  book:'M12 6Q8 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q16 3 12 6V21M5 9L9 10M5 13L9 14M15 10L19 9M15 14L19 13',
  drawer:'M2 10L5 4H19L22 10V20H2ZM2 10H22M9 14V15H15V14',
  sound:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
  mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
  menu:'M3 6H21M3 12H21M3 18H21',
  close:'M5 5L19 19M5 19L19 5',
  key:'M8.6 12.3A4 4 0 1 1 11.7 9.4L21 18.7L18.7 21L16 18.3L14.5 19.8L12.8 18.1L14.2 16.7ZM6.4 6.4L7 7',
  arrow:'M3 12H20M14 6L20 12L14 18',
  back:'M21 12H4M10 6L4 12L10 18',
  dot:'M12 3L15 9L21 12L15 15L12 21L9 15L3 12L9 9Z',
  check:'M4 12L10 18L21 5',
  sun:'M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12'
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="${icons[name]}"/></svg>`;
}
const cuts = [
  'M0 0H58V39H43V23H32V39H0Z',
  'M0 0H58V40H45V23H34V32H22V15H12V40H0Z',
  'M0 0H58V40H33V18H21V40H0Z'
];
function bit(i) {
  return `<path d="${cuts[i]}" fill="#d59943" stroke="#361f14" stroke-width="3"/>
    <path d="M3 5H55M4 10V33M53 11V20" stroke="#ffdc84" stroke-width="3"/>`;
}
function key({fixed=false,shadow=false,mark=false,repair=false,choice=null}={}) {
  const bow='M65 42 C40 -5 122 -5 98 42 C148 16 150 100 99 76 C124 125 39 126 65 76 C14 102 14 16 65 42Z';
  return `<svg viewBox="0 0 390 169" class="key ${shadow?'shadow':''}" aria-hidden="true" stroke="#321b14" stroke-linejoin="round" stroke-width="3">
    <g transform="translate(0 12)">
      ${repair||fixed?`<g class="slot" transform="translate(301 66)">
        ${fixed||choice!==null?bit(fixed?1:choice):`<path d="${cuts[1]}" fill="#151f18" stroke="#f8d598" stroke-width="2" stroke-dasharray="5 3"/>`}
      </g>`:'<path d="M302 63H358V74L345 79L336 72L319 80L302 75Z" fill="#c08643"/>'}
      <path fill="#ad6028" d="M111 48H365Q376 48 376 59Q376 70 365 70H111Z"/>
      <path stroke="#f5b750" stroke-width="11" d="M123 56H373"/>
      <path stroke="#fff0a4" stroke-width="3" d="M168 53H366"/>
      <path stroke="#572d17" stroke-width="2" d="M176 65H358"/>
      <path fill="none" d="${bow}" stroke-width="21"/>
      <path fill="none" d="${bow}" stroke-width="15" stroke="#ab5a22"/>
      <path fill="none" d="${bow}" stroke-width="10" stroke="#ecae4d" transform="translate(0 -2)"/>
      <path fill="none" d="${bow}" stroke-width="3" stroke="#ffe397" transform="translate(0 -4)"/>
      <rect x="120" y="39" width="39" height="40" rx="9" fill="#c17932"/>
      <path fill="#af3430" d="M130 69Q118 92 34 130L63 131L58 148Q133 109 139 78L143 77Q152 116 129 150L117 133L97 141Q128 103 130 69Z"/>
      <path stroke="#eb7750" fill="none" d="M53 125Q113 101 132 73M133 98L114 131"/>
      ${[121,131,141,155,166].map(x=>`<rect x="${x}" y="42" width="10" height="35" rx="5" fill="${x<150?'#b64330':'#e19b37'}"/><path d="M${x+3} 48v13" stroke="${x<150?'#ed7351':'#ffdf85'}"/>`).join('')}
      ${mark?'<g fill="#4a291a" stroke="none"><path d="M223 65V53Q214 53 223 60Q232 53 223 53M223 64Q207 52 223 60Q239 52 223 64"/></g>':''}
    </g></svg>`;
}
function mat() {
  return `<svg viewBox="0 0 600 320" preserveAspectRatio="none">
    <path fill="#24251b" stroke="#24180f" stroke-width="5" d="M54 9H546Q563 9 565 27L598 296Q598 317 574 317H26Q2 317 2 296L35 27Q37 9 54 9"/>
    <path fill="url(#jade)" stroke="#19271d" stroke-width="4" d="M54 4H546Q563 4 565 22L598 288Q598 309 574 309H26Q2 309 2 288L35 22Q37 4 54 4"/>
    <path fill="none" stroke="#bc9355" stroke-dasharray="5 4" stroke-width="1.8" d="M60 15H540Q553 15 554 28L585 282Q585 297 570 297H30Q15 297 15 282L46 28Q47 15 60 15Z"/>
    <path fill="none" stroke="#1e2d22" stroke-width="2" d="M60 21H540Q547 21 548 28L579 282Q579 291 570 291H30Q21 291 21 282L52 28Q53 21 60 21Z"/>
    ${[[70,39],[530,39],[41,272],[559,272]].map(([x,y])=>`<path transform="translate(${x} ${y})" fill="#b68e54" d="M0 -11L3 -3L11 0L3 3L0 11L-3 3L-11 0L-3 -3Z"/>`).join('')}
    <g fill="none" stroke="#c39960" stroke-width="1.5" opacity=".84">
      ${[[70,39,1,1],[530,39,-1,1],[41,272,1,-1],[559,272,-1,-1]].map(([x,y,dx,dy])=>
        place(x,y,'<path d="M14 -2Q41 -2 45 7C49 18 32 16 37 9Q39 6 41 10M4 12Q8 38 17 37C28 34 18 24 16 30M11 9Q14 20 30 21Q20 10 11 9ZM-4 13L-8 48M14 -7H68"/>',`scale(${dx} ${dy})`)).join('')}
      <path d="M204 278H267L277 272H286M396 278H333L323 272H314"/>
      ${diamond(300,272,9)}
    </g>
    </svg>`;
}
