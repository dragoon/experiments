'use strict';
const $=q=>document.querySelector(q);
const modal=$('dialog');
const storeKey='last-locksmith.bakery.v1';
const clone=value=>JSON.parse(JSON.stringify(value));
const items=Object.keys(defaults);
let state=initial(), mornings={2:initial()}, muted=false;
function valid(s) {
  if(!s || !['work','return','evening','visit','meeting','end'].includes(s.phase)) return false;
  if(!Array.isArray(s.order)||s.order.length!==items.length||!items.every(id=>s.order.includes(id))) return false;
  if(!items.every(id=>s.layout && Object.hasOwn(s.layout,id) && (s.layout[id]===null ||
    Array.isArray(s.layout[id]) && s.layout[id].length===2 && s.layout[id].every(x=>Number.isFinite(x)&&x>=0&&x<=100)))) return false;
  if(!Array.isArray(s.evidence)||s.evidence.length>2||new Set(s.evidence).size!==s.evidence.length||
    s.evidence.some(id=>!['photo','paper'].includes(id))) return false;
  if(['asked','surname','stamp','address','shadow','fixed','prepared','consent'].some(k=>typeof s[k]!=='boolean')) return false;
  if(s.fitted!=null&&(!s.shadow||s.fixed||![0,1,2].includes(s.fitted))) return false;
  if(s.address&&!(s.stamp&&s.surname)||s.shadow&&!s.address||s.fixed&&!s.shadow||s.fixed!==(s.phase!=='work')) return false;
  return ['meeting','end'].includes(s.phase) ? Object.hasOwn(endings,s.outcome)&&Number.isInteger(s.line)&&
    !!endings[s.outcome].lines[s.line] : s.outcome===null;
}
const day=()=>['work','return','evening'].includes(state.phase)?2:3;
try {
  const stored=localStorage.getItem(storeKey);
  if(stored) {
    const data=JSON.parse(stored);
    if(!valid(data.state)||!valid(data.mornings[2])||data.mornings[2].phase!=='work'||
      (['visit','meeting','end'].includes(data.state.phase)&&(!valid(data.mornings[3])||data.mornings[3].phase!=='visit'))) throw Error();
    state=data.state;
    mornings=data.mornings;
    muted=data.muted===true;
  }
} catch {
  $('#warning').textContent='Save unavailable · Starting a fresh case';
  $('#warning').hidden=false;
}
function save() {
  try {
    localStorage.setItem(storeKey,JSON.stringify({state,mornings,muted}));
    $('#warning').hidden=true;
  } catch {
    $('#warning').textContent='Temporary session · Browser storage unavailable';
    $('#warning').hidden=false;
  }
}

// Rain and brief mechanical sounds are synthesised locally after the first interaction.
let audio,volume,noticeTimer;
function tone(frequency=560,length=.16,level=.08) {
  if(!audio||muted||document.hidden) return;
  const osc=audio.createOscillator(), gain=audio.createGain();
  osc.frequency.value=frequency;
  gain.gain.setValueAtTime(level,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+length);
  osc.connect(gain).connect(volume);
  osc.start();
  osc.stop(audio.currentTime+length);
}
function sound() {
  if(muted || audio || !window.AudioContext) return;
  try {
    audio=new AudioContext();
    volume=audio.createGain();
    volume.connect(audio.destination);
    const rain=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);
    const samples=rain.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*.085-.0425;
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter();
    filter.frequency.value=1150;
    src.buffer=rain;
    src.loop=true;
    src.connect(filter).connect(volume);
    src.start();
    let tick=false;
    setInterval(()=>tone((tick=!tick)?790:550,.045,.016),1180);
    document.addEventListener('visibilitychange',()=>volume.gain.value=muted||document.hidden?0:1);
  } catch {muted=true;}
}
function notice(text) {
  clearTimeout(noticeTimer);
  $('#notice').textContent=text;
  noticeTimer=setTimeout(()=>$('#notice').textContent='',3000);
}
const action=(id,text)=>`<button class="action" data-do="${id}">${text}</button>`;
const row=(id,text)=>`<button class="row" data-do="${id}">${icon('arrow')}${text}</button>`;
const actions=(...buttons)=>'<div class="actions">'+buttons.map(b=>action(...b)).join('')+'</div>';
function openPanel(title,body,narrow=false) {
  $('#tip').textContent='';
  modal.className=narrow?'narrow':'';
  modal.innerHTML=`<button class="close" data-do="close" aria-label="Close">${icon('close')}</button><h2 id="title">${title}</h2>${body}`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
  modal.querySelector('.close').focus({preventScroll:true});
}
function render() {
  const s=state;
  $('#date').innerHTML=`Day ${day()===2?'II':'III'} ${icon('dot')} ${day()+12} October 1897`;
  $('nav').innerHTML=[['notes','book','Case notes'],['drawer','drawer','Storage'],['sound',muted?'mute':'sound',muted?'Enable sound':'Mute sound'],['menu','menu','Game menu']].map(([id,img,label])=>
    `<button data-do="${id}" aria-label="${label}" title="${label}">${icon(img)}${id==='notes'?label:''}</button>`).join('');
  $('#room').classList.toggle('restored',s.fixed);
  const talk=conversation(s);
  let faces=[];
  if(talk) faces=[talk[0].split(' ')[0]];
  if(s.phase==='meeting'&&s.outcome!=='letter') faces=['Margaret','Arthur'];
  const guests=$('#visitors');
  if(guests.dataset.people!==faces.join()) {
    guests.dataset.people=faces.join();
    guests.className=faces.length===2?'pair':'';
    guests.innerHTML=faces.map(portrait).join('');
  }
  let [speaker,line,options]=talk||[];
  guests.classList.toggle('reunion',s.phase==='meeting' && s.outcome==='warm' && s.line>0);
  for (const face of guests.children) {
    face.classList.toggle('speaking',speaker.startsWith(face.getAttribute('aria-label')));
  }
  const panel=$('#dialogue');
  panel.className=faces.length===2?'paper pair':'paper';
  if(s.phase==='return') {
    panel.className='paper reveal';
    speaker='No. 7, Blackthorn Street';
    line='The lock gives a second click, somewhere across the street. In the gap between the houses, an oven door swings open. You smell warm bread.';
    options=[['evening','Turn back to Margaret']];
  } else if(s.phase==='end') {
    panel.className='paper end';
    speaker=endings[s.outcome].title;
    line=endings[s.outcome].after;
    options=[['notes','Read the case notes'],['restart3','Replay the reunion'],['restart2','Restart the bakery case']];
  }
  panel.innerHTML=`<h2>${speaker}</h2><p>${talk?'“'+line+'”':line}</p><div class="choices">${options.map(([id,label])=>`<button data-do="${id}">${icon('arrow')}${label}</button>`).join('')}</div>`;
  $('#objects').innerHTML=s.order.filter(id=>s.layout[id]).map(id=>{
    const [x,y]=s.layout[id], [,,width,tilt]=defaults[id];
    return `<button class="object ${id}" aria-label="${names[id]}" data-item="${id}" data-do="${id}" style="left:${x}%;top:${y}%;width:${width}%;--tilt:${tilt}deg">${prop(id)}</button>`;
  }).join('');
  $('#tip').textContent='';
}
function commit() {
  save();
  render();
}
function finish(text) {
  modal.close();
  commit();
  if(text) notice(text);
}
function notes() {
  const s=state;
  const facts=[
    'Margaret brought in a key with a red ribbon. The bit at the end has broken off.',
    s.asked&&'The street disappeared while she was fetching milk.',
    s.stamp&&'Two ears of wheat. The clockmaker uses a crescent moon, so his key is out.',
    s.surname&&'Margaret Ellis was born Margaret Bell. The photograph was taken in 1857.',
    s.address&&'Order 427 · A. Bell, bakery, 7 Blackthorn Street. The street is missing from my map.',
    s.shadow&&'A broken key casts a whole shadow. The missing bit has three teeth, with a short middle tooth.',
    s.fixed&&'The bakery appeared across the street the moment the key turned.',
    day()===3&&'Arthur Bell, 34, is asking for his nine-year-old daughter. Margaret is now 49.',
    s.evidence.includes('paper')&&'Arthur has seen the date. Forty years passed outside the bakery.',
    s.evidence.includes('photo')&&'Arthur recognized Margaret’s plaits in the photograph.',
    s.prepared&&'Arthur wants me to ask Margaret whether she is ready to meet him.',
    s.consent&&'Margaret wants an introduction by her full name.',
    s.outcome&&'The reunion · '+endings[s.outcome]?.title
  ].filter(Boolean);
  const leads=[!s.stamp&&'Clockmaker', 'Bakery', !s.surname&&'Mill'].filter(Boolean);
  openPanel('Case notes',`<small>${s.address?'Blackthorn Street · The bakery':'The key with the red ribbon'}</small>
    ${s.address?'':'<p>Possible matches · '+leads.join(' / ')+'</p>'}
    <ul class="rules">${facts.map(f=>'<li>'+f+'</li>').join('')}</ul>
    <p><strong>${objective(s)}</strong></p>${actions(['close','Back to the counter'])}`,true);
}
function drawer() {
  openPanel('Workshop storage',`<p>Select an object to store it or return it to the counter. Take everything out and tidy the desk with Reset layout.</p>
    <div class="shelf">${items.map(id=>`<button data-do="store-${id}">${prop(id)}${names[id]}<span>${state.layout[id]?'Store':'Take out'}</span></button>`).join('')}</div>
    ${actions(['close','Done'],['tidy','Reset layout'])}`);
}
function retrieve(id) {
  if(!state.layout[id]) {
    state.layout[id]=defaults[id].slice(0,2);
    state.order=state.order.filter(i=>i!==id).concat(id);
    commit();
  }
}
function inspectKey() {
  const s=state;
  const next=s.fixed?['close','Return to the counter']:!s.stamp?['flip','Turn the key over']:!s.address?['ledger','Compare orders']:!s.shadow?['lamp','Try the lamp']:['vise','Fit the bit'];
  openPanel(s.fixed?'Restored key':'The broken key',`<div class="desk">${key({fixed:s.fixed,mark:s.stamp})}
    ${s.stamp?`<div class="stamp"><svg viewBox="0 0 100 100" stroke="#66381e" stroke-width="3" fill="#f2bc5b">
      ${[-1,1].map(d=>`<g transform="translate(50 0) scale(${d} 1)"><path fill="none" d="M-8 88Q15 73 27 23"/>
      ${[0,1,2].map(n=>`<path transform="translate(${-6*n} ${14*n})" d="M24 40Q11 36 14 21Q24 24 24 40Q26 25 39 26Q37 41 24 40Z"/>`).join('')}<path d="M25 29Q20 19 32 9Q36 21 25 29Z"/></g>`).join('')}</svg></div>`:''}</div>
    <p>${s.fixed?'The bit sits flush against the brass. A little flour has settled in the grooves.':s.stamp?'Under the lens, two ears of wheat appear on the shank. A trade mark. Who ordered the key?':'A red ribbon, worn almost white at the knot. On this side, the shaft is smooth. The bit that lifts the lock is missing.'}</p>
    ${s.fixed?actions(next):actions(next,['close','Put it down'])}`);
}
function evidence(id) {
  const photo=id==='photo';
  const s=state;
  const canShow=s.phase==='visit'&&!s.evidence.includes(id);
  const options=[];
  if(photo&&!s.surname) options.push(['turn','Read the back']);
  if(canShow) options.push(['show-'+id,'Show Arthur']);
  if(photo&&s.surname&&s.phase==='work'&&!s.address) options.push(s.stamp?['ledger','Compare orders']:['key','Examine the key']);
  options.push(['close','Put it down']);
  openPanel(names[id],`<div class="split">${prop(id)}<div><small>${photo?'A cabinet portrait':'Thursday · 14 October 1897'}</small>
    <p>${photo?(s.surname?'On the back, in faded pencil —<br><br><i>Arthur Bell &amp; Margaret Bell, aged nine.<br>Our first day in the new shop.<br>October 1857.</i>':'A little girl in plaits and a man with flour on his cuffs. There’s writing on the back.'):'<b>New tram line opens</b><br><br>The newsagent left this copy at the workshop. The map of the route shows a blank space between Market Row and the chapel.'}</p>
    ${photo&&s.surname&&s.phase==='work'?'<p>“Ellis is my married name. Father called me Maggie Bell.”</p>':''}
    ${s.evidence.includes(id)?'<p><i>Arthur has seen this.</i></p>':''}</div></div>${actions(...options)}`);
}
function ledger() {
  const s=state;
  const orders=[['426','Bell · Clockmaker','Crescent moon · 2 Market Row'],['427','Bell · Bakery','Twin wheat · 7 Blackthorn Street'],['428','Moss · Mill','Twin wheat · 9 Chapel Lane']];
  const prompt=!s.stamp?'I need the mark on the key.':!s.surname?'The family name should be on the photograph.':'Which order matches both clues?';
  openPanel('Elias’s order ledger',`<div class="split ledger-entry"><div class="diagram">
    <small>Trade keys · Plate VII</small>${key({mark:true})}
    <i>“Mark the trade on the shank. Enter the family name with the order.”</i>
    </div><div><small>October 1857 · Folio 23</small>
    ${orders.map(([num,who,mark])=>`<button class="row" data-do="order-${num}"><span style="opacity:.65">${num}</span><span><strong>${who}</strong><span class="description">${mark}</span></span></button>`).join('')}
    </div></div>
    <p><strong>${s.stamp?'Twin wheat':'Unknown mark'} &nbsp; · &nbsp; ${s.surname?'Bell':'Unknown surname'}</strong></p>
    <p class="result" role="status">${s.address?'Beside 427, Elias wrote “If the metal is broken, let the lamp cast its memory on a blank page.”':prompt}</p>
    ${actions(!s.stamp?['key','Inspect the key']:!s.surname?['photo','Inspect the photograph']:s.address&&!s.shadow?['lamp','Try the lamp']:['close','Close ledger'])}`);
}
function lamp() {
  const s=state;
  openPanel('The lamplight',`<div class="desk light ${s.shadow?'done':''}">${prop('lamp')}
    ${s.shadow?key({fixed:true,shadow:true}):''}
    <button data-do="cast" aria-label="Hold the key to the light">${key({fixed:s.fixed})}</button></div>
    <p>${s.shadow?'Where the brass broke away, the shadow continues. Three teeth. The middle one is shorter.':s.address?'Move the key into the bright pool of light, or lift it above the page.':'The light catches the ragged edge. Perhaps there’s a repair note in the ledger.'}</p>
    ${actions(!s.address?['ledger','Check the ledger']:!s.shadow?['cast','Lift the key']:!s.fixed?['vise','Take it to the vise']:['close','Put it down'])}`);
}
function vise() {
  if(!state.shadow||state.fixed) {
    openPanel('Bench vise',`<div class="split">${prop('vise')}<p>${state.fixed?'A dusting of brass and the smell of hot bread. The work is done.':'The spare bits all fit this size of key. I need to see the missing teeth before I choose one.'}</p></div>${actions(state.fixed?['close','Return']:state.address?['lamp','Try the lamp']:['ledger','Check the ledger'])}`);
    return;
  }
  const selected=state.fitted!=null;
  openPanel('Fit the missing bit',`<div class="desk repair">
      ${key({repair:true,choice:state.fitted})}${prop('vise')}</div>
    <div class="bits">${cuts.map((_,i)=>`<button data-bit="${i}" data-do="bit-${i}" aria-label="Fit bit ${i+1}"><svg viewBox="-4 -4 66 50">${bit(i)}</svg></button>`).join('')}</div>
    <p class="result" role="status">${selected?'The brass is seated. Test the key or try another piece.':'Drag a bit to the outline, or select a piece to fit it.'}</p>
    ${actions(...(selected?[['test','Test the key']]:[]),['lamp','Check the shadow'])}`);
}
function menu() {
  openPanel('The Last Locksmith',`<small>The bakery case</small>
    <p>Click an object to inspect it. Drag it to rearrange the desk, or try the key with a tool. Use Case notes for a lead and Storage to find or tidy objects.</p>
    <p>Actions save automatically in this browser. Take as long as you need.</p>
    ${row('close','Continue')}${day()===3?row('restart3','Restart day III · Arthur’s visit'):''}${row('restart2','Restart day II · Margaret’s key')}`,true);
}
function choose(id) {
  const s=state;
  const [verb,arg]=id.split('-');
  if(items.includes(id)) retrieve(id);
  switch(verb) {
    case 'close': modal.close(); return;
    case 'menu': return menu();
    case 'notes': return notes();
    case 'drawer': return drawer();
    case 'tidy': s.layout=initial().layout; s.order=initial().order; return finish('Workbench restored');
    case 'store':
      if(s.layout[arg]) s.layout[arg]=null;
      else retrieve(arg);
      commit();
      return drawer();
    case 'sound':
      muted=!muted;
      if(!muted) sound();
      if(volume) volume.gain.value=muted?0:1;
      commit();
      return;
    case 'restart2':case 'restart3': {
      const d=id.slice(-1);
      return openPanel('Restart day '+(d==='2'?'II':'III')+'?',`<p>Replace everything from ${d==='2'?'Margaret’s arrival':'Arthur’s arrival'} onward, including later choices and desk positions? This cannot be undone.</p>${actions(['reset-'+d,'Restart day'],['close','Cancel'])}`,true);
    }
    case 'reset':
      state=clone(mornings[arg]);
      if(arg==='2') delete mornings[3];
      return finish('Morning restored');
    case 'lock': return openPanel('The master lock',`<p>${s.fixed?'One tiny brass stud is warm. There is flour in the keyhole.':'The pendulum is keeping time. There’s no clock face, only a deep keyhole.'}</p>${actions(['close','Step back'])}`,true);
    case 'ask': s.asked=true; return commit();
    case 'key':return inspectKey();
    case 'lens':
      retrieve('key');
      return inspectKey();
    case 'flip':
      retrieve('lens');
      s.stamp=true;
      commit();
      return inspectKey();
    case 'photo':case 'paper':return evidence(id);
    case 'turn': s.surname=true;commit();return evidence('photo');
    case 'ledger': return ledger();
    case 'order':
      if(!s.stamp||!s.surname) {
        $('.result').textContent='Check both the maker’s mark and the photograph to be certain.';
        return;
      }
      if(arg!=='427') {
        $('.result').textContent=arg==='426'?'The surname fits, but a moon is engraved on this key.':'The mill uses the wheat mark, but the family name is Moss.';
        return;
      }
      s.address=true;
      commit();
      tone(780,.36);
      return ledger();
    case 'lamp': retrieve('key');return lamp();
    case 'cast':
      if(!s.address || s.shadow) return;
      s.shadow=true;
      commit();
      tone(440,.85);
      setTimeout(()=>tone(660,1),230);
      return lamp();
    case 'vise':retrieve('key');return vise();
    case 'bit':
      s.fitted=Number(arg);
      save();
      tone(1000,.13);
      return vise();
    case 'test':
      if(s.fitted!==1) {
        $('.result').textContent=s.fitted===0?'It catches on the left. The wide tooth needs another notch.':'The middle doesn’t lift the pin. Look for a short middle tooth.';
        tone(135,.3);
        return;
      }
      s.fixed=true;
      s.phase='return';
      s.fitted=null;
      [350,525,700,880].forEach((f,i)=>setTimeout(()=>tone(f,1.6,.1),i*220));
      return finish();
    case 'evening':s.phase='evening';return commit();
    case 'sleep':
      s.phase='visit';
      mornings[3]=clone(s);
      return finish('Day III · The bell above the door rings');
    case 'show':
      if(s.phase!=='visit'||s.evidence.includes(arg)) return;
      retrieve(arg);
      s.evidence.push(arg);
      return finish();
    case 'prepare':s.prepared=true;return commit();
    case 'consent':s.consent=true;return commit();
    case 'warm':case 'rush':case 'letter':
      s.outcome=id==='rush'?'hurt':id;
      s.phase='meeting';
      return commit();
    case 'next':
      if(s.line+1===endings[s.outcome].lines.length) {
        s.phase='end';
        tone(523,.8);
      } else s.line++;
      return commit();
  }
}

// Pointer previews stay outside the save. Releasing the pointer commits one placement or interaction.
let drag=null;
function hint(el) {
  if(drag||!el) return;
  const box=el.getBoundingClientRect(),room=$('#room').getBoundingClientRect();
  const tip=$('#tip');
  tip.textContent=names[el.dataset.item];
  tip.style.left=Math.min(room.width-tip.offsetWidth/2-4,Math.max(tip.offsetWidth/2+4,box.left-room.left+box.width/2))+'px';
  tip.style.top=(box.top-room.top-5)+'px';
}
document.addEventListener('pointerover',e=>hint(e.target.closest('.object')));
document.addEventListener('pointerout',e=>{if(e.target.closest('.object')) $('#tip').textContent='';});
document.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag) return;
  sound();
  const el=e.target.closest('.object,[data-bit],.light button');
  if(!el) return;
  const area=el.parentNode.getBoundingClientRect();
  drag={el,area,x:e.clientX,y:e.clientY,id:el.dataset.item,pointer:e.pointerId};
  el.setPointerCapture(e.pointerId);
});
function over(el,x,y,pad=0) {
  const r=el.getBoundingClientRect();
  return x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;
}
function targetAt(d,x,y) {
  const drawer=$('[data-do=drawer]');
  if(over(drawer,x,y,8)) return drawer;
  if(state.phase==='visit'&&['paper','photo'].includes(d.id)&&y<d.area.top+d.area.height*.59&&x>d.area.left+d.area.width*.15&&x<d.area.left+d.area.width*.77) return $('#dialogue');
  return [...document.querySelectorAll('.object')].reverse().find(el=>
    el!==d.el && (d.id==='key'||el.dataset.item==='key') &&
    ['lamp','vise','lens','ledger'].includes(d.id==='key'?el.dataset.item:d.id) && over(el,x,y,5));
}
document.addEventListener('pointermove',e=>{
  const d=drag;
  if(!d||d.pointer!==e.pointerId) return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<6) return;
  d.moved=true;
  $('#tip').textContent='';
  if(d.id) {
    const w=d.area.width,h=d.area.height;
    const [px,py]=state.layout[d.id];
    const half=d.el.offsetWidth/w*50;
    d.pos=[Math.max(half,Math.min(100-half,px+100*dx/w)),Math.max(60,Math.min(99-d.el.offsetHeight/h*50,py+100*dy/h))];
    d.el.classList.add('dragging');
    d.el.style.left=d.pos[0]+'%';
    d.el.style.top=d.pos[1]+'%';
    d.target?.classList.remove('target');
    d.target=targetAt(d,e.clientX,e.clientY);
    d.target?.classList.add('target');
  } else if(d.el.dataset.bit) {
    if(!d.ghost) {
      d.ghost=document.createElement('div');
      d.ghost.className='floating';
      d.ghost.innerHTML=d.el.innerHTML;
      modal.append(d.ghost);
    }
    d.ghost.style.left=e.clientX+'px';
    d.ghost.style.top=e.clientY+'px';
  } else d.el.style.transform='translate('+dx+'px,'+dy+'px)';
});
function clearDrag() {
  const d=drag;
  drag=null;
  if(!d) return;
  d.target?.classList.remove('target');
  d.ghost?.remove();
  if(d.moved) {
    if(d.id) render();
    else d.el.style.transform='';
  }
}
document.addEventListener('pointercancel',clearDrag);
window.addEventListener('blur',clearDrag);
window.addEventListener('resize',clearDrag);
modal.addEventListener('close',clearDrag);
document.addEventListener('pointerup',e=>{
  const d=drag;
  if(!d||d.pointer!==e.pointerId) return;
  drag=null;
  if(!d.moved) return;
  // A drag must not also trigger the click action on release.
  d.el.addEventListener('click',stopClick,{once:true});
  setTimeout(()=>d.el.removeEventListener('click',stopClick),100);
  if(d.id) {
    d.target?.classList.remove('target');
    if(d.target?.dataset.do==='drawer') {
      state.layout[d.id]=null;
      notice(names[d.id]+' stored');
    } else if(d.target) {
      const action=d.target.id==='dialogue'?'show-'+d.id:d.id==='key'?d.target.dataset.item:d.id;
      render();
      choose(action);
      return;
    } else {
      state.layout[d.id]=d.pos;
      state.order=state.order.filter(id=>id!==d.id).concat(d.id);
    }
    commit();
  } else if(d.ghost) {
    d.ghost.remove();
    if(over($('.slot'),e.clientX,e.clientY,48)) choose(d.el.dataset.do);
    else $('.result').textContent='Bring the piece closer to the outline, or click it to fit.';
  } else {
    d.el.style.transform='';
    if(e.clientX>d.area.left+.38*d.area.width&&over(d.el.parentNode,e.clientX,e.clientY,22)) choose('cast');
  }
});
function stopClick(e){e.stopPropagation();}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(!el) return;
  sound();
  tone(330,.065,.04);
  choose(el.dataset.do);
});
$('#scenery').innerHTML=workshop();
$('#crest').innerHTML=icon('key');
$('#rain').innerHTML=Array.from({length:80},()=>`<i style="left:${Math.random()*100}%;animation-duration:${.5+Math.random()*1.2}s;animation-delay:-${Math.random()*3}s;opacity:${Math.random()*.6}"></i>`).join('');
$('#mat').innerHTML=mat();
render();
