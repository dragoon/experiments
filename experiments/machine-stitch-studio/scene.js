const machineScene = (() => {
  const ns = 'http://www.w3.org/2000/svg';
  const origin = {x:498,y:220}, angle = -10;
  const radians = angle*Math.PI/180;
  const repeats = 20, lead = 7, beat = 445, release = 520;
  const duration = repeats*beat+release;
  const cap = n => Math.max(0,Math.min(1,n));
  function ease(n) { const t=cap(n); return t*t*(3-2*t); }
  function el(tag, attrs, parent) {
    const node=document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    parent.append(node);
    return node;
  }
  function path(parent,d,attrs) { return el('path',{d,...attrs},parent); }
  // All the cloth, thread and tool artwork is local SVG, including the textile weaves.
  const defs = `<defs>
    <linearGradient id="bed" x2=".85" y2="1"><stop stop-color="#cbd0c5"/><stop offset=".53" stop-color="#dee0d5"/><stop offset="1" stop-color="#abb5ad"/></linearGradient>
    <linearGradient id="plate" x1="0" x2=".6" y2="1"><stop stop-color="#899996"/><stop offset=".23" stop-color="#c6ceca"/><stop offset=".6" stop-color="#adb9b6"/><stop offset="1" stop-color="#d6dbd5"/></linearGradient>
    <linearGradient id="ivory" x1="0" x2=".76" y2="1"><stop stop-color="#fffae9"/><stop offset=".48" stop-color="#e9e4d2"/><stop offset=".78" stop-color="#d1ccb9"/><stop offset="1" stop-color="#a6a89a"/></linearGradient>
    <linearGradient id="chrome"><stop stop-color="#495857"/><stop offset=".13" stop-color="#adb8b1"/><stop offset=".29" stop-color="#edf2df"/><stop offset=".42" stop-color="#a8b4af"/><stop offset=".67" stop-color="#778886"/><stop offset=".86" stop-color="#cbd2c8"/><stop offset="1" stop-color="#51615f"/></linearGradient>
    <linearGradient id="shoe" x2=".2" y2="1"><stop stop-color="#e4e9de"/><stop offset=".32" stop-color="#b6c1bb"/><stop offset=".7" stop-color="#91a09e"/><stop offset="1" stop-color="#d4dbce"/></linearGradient>
    <radialGradient id="dial" cx=".31" cy=".25" r=".8"><stop stop-color="#fffbee"/><stop offset=".64" stop-color="#dad7c8"/><stop offset=".83" stop-color="#c2c1b3"/><stop offset="1" stop-color="#8f978a"/></radialGradient>
    <linearGradient id="fold-light" x2="0" y2="1"><stop stop-color="#111e33" stop-opacity=".18"/><stop offset=".15" stop-color="#fff9df" stop-opacity=".045"/><stop offset=".58" stop-color="#fff9df" stop-opacity=".12"/><stop offset="1" stop-color="#142338" stop-opacity=".16"/></linearGradient>
    <pattern id="knit" width="5.8" height="5.2" patternUnits="userSpaceOnUse"><path d="M.6 -1q.1 3 2.1 5Q4.4 2.6 5 0 M.6 4.2q.2 2 2 4.8" fill="none" stroke="#142237" stroke-opacity=".29" stroke-width="1.1"/><path d="M.9 0q.5 2.6 1.8 3.4M3.4 3l1.3 -2.5" fill="none" stroke="#fff1dd" stroke-opacity=".3" stroke-width=".8"/></pattern>
    <pattern id="woven" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 .7h6M.6 0v6" stroke="#292627" opacity=".33" stroke-width="1"/><path d="M0 2.4h6M2.3 0v6" stroke="#fff3de" opacity=".42" stroke-width="1.2"/><path d="M3 4h2" stroke="#ffecd5" opacity=".45"/></pattern>
    <pattern id="denim" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-3 3l6 -6 M-1 9L9 -1 M5 11l6 -6" stroke="#d3d9ce" opacity=".55" stroke-width="1.3"/><path d="M0 5l5 -5M5 8l3 -3" stroke="#111b30" opacity=".6" stroke-width="2"/></pattern>
    <pattern id="rib" width="4" height="6" patternUnits="userSpaceOnUse"><path d="M0 0v6" stroke="#352e36" opacity=".5" stroke-width="1.6"/><path d="M1.6 0v6" stroke="#fff0da" opacity=".34"/></pattern>
    <pattern id="brushing" width="7" height="5" patternUnits="userSpaceOnUse"><path d="M0 1h7 M1 4h4" stroke="#f7f7e5" opacity=".21" stroke-width=".6"/></pattern>
    <pattern id="scale" width="16" height="13" patternUnits="userSpaceOnUse"><path d="M0 0v12 M8 0v6" stroke="#667471" stroke-width="1"/></pattern>
    <g id="screw"><ellipse rx="7" ry="5.3" fill="#d4dad0" stroke="#7e8b84"/><path d="M-4 1.8l8 -3.6" stroke="#6a7774" stroke-width="1.8"/></g>
  </defs>`;
  function bed(svg) {
    svg.insertAdjacentHTML('beforeend',`<rect width="760" height="352" fill="url(#bed)"/>
      <path d="M-40 332L420 198Q441 192 462 193l338 15v170H-40Z" fill="#c1c8bc" stroke="#a2aca1" stroke-width="2"/>
      <g transform="rotate(-10 498 220)">
        <rect x="246" y="138" width="620" height="182" rx="24" fill="#83908c" transform="translate(0 4)"/>
        <rect x="246" y="138" width="620" height="182" rx="24" fill="url(#plate)" stroke="#818d86" stroke-width="1.6"/>
        <rect x="247" y="139" width="618" height="180" rx="23" fill="url(#brushing)"/>
        <g stroke="#728480" fill="none" stroke-width="1"><path d="M354 258h388 M341 272h401 M329 286h413 M323 300h419"/></g>
        <g fill="#4f5e5b" stroke="#d9dfd3" stroke-width="1.5"><rect x="456" y="176" width="88" height="8" rx="4"/><rect x="457" y="190" width="108" height="8" rx="4"/><rect x="457" y="207" width="108" height="8" rx="4"/></g>
        <use href="#screw" x="274" y="291"/><use href="#screw" x="696" y="293"/>
      </g>
      <rect x="18" y="330" width="204" height="13" fill="url(#scale)" opacity=".8"/>`);
  }
  function surface(parent,x,y,w,h,color,texture,light=true) {
    const box={x,y,width:w,height:h};
    el('rect',{...box,fill:color},parent);
    el('rect',{...box,fill:'url(#'+texture+')'},parent);
    if (light) el('rect',{...box,fill:'url(#fold-light)'},parent);
  }
  function fabric(parent,sample,reverse,frayed=true) {
    const x=-920,w=2250, y=-152;
    const hem=sample.build==='fold', elastic=sample.build==='elastic';
    const stacked=['stack','stacked-edge'].includes(sample.build);
    const edge=hem||elastic?36:0;
    el('rect',{x,y:y+4,width:w,height:edge-y+4,fill:'#263937',opacity:'.23'},parent);
    if(stacked) surface(parent,x,y+3,w,edge-y+1,sample.cloth[1],sample.textile);
    surface(parent,x,y,w,edge-y,sample.cloth[reverse?1:0],sample.textile);
    path(parent,'M'+x+' '+(y+1)+'h'+w,{stroke:'#f4eddb',opacity:.32,'stroke-dasharray':'3 2',fill:'none'});
    path(parent,'M'+x+' '+edge+'h'+w,{stroke:sample.cloth[1],'stroke-width':2.4,fill:'none'});
    if(hem && reverse) {
      const raw=sample.id==='406'?-19:-24;
      surface(parent,x,raw,w,edge-raw,sample.cloth[0],sample.textile);
      path(parent,'M'+x+' '+raw+'h'+w,{stroke:'#e5dcca','stroke-width':3,'stroke-dasharray':'1.3 2.8',opacity:.76,fill:'none'});
    }
    if(elastic && !reverse) {
      surface(parent,x,-19,w,51,sample.cloth[1],'rib');
      path(parent,'M'+x+' -19h'+w,{stroke:'#3b3644','stroke-width':2,opacity:.7});
    }
    if(hem) path(parent,'M'+x+' 33h'+w,{stroke:'#fff2d1','stroke-width':1.8,opacity:.43});
    if(!frayed || !['stacked-edge','single-edge'].includes(sample.build)) return null;
    const fibers=el('g',{fill:'none','stroke-linecap':'round'},parent);
    for(let i=-52;i<120;i++){
      const a=i*8, length=4+Math.abs(Math.sin(i*7.3))*9;
      path(fibers,'M'+a+' -1q3 4 '+(3+Math.sin(i*5)*6)+' '+length,{stroke:i%3?sample.cloth[0]:'#d4c9ae','stroke-width':i%3?1.7:1.1});
    }
    return fibers;
  }
  function strands(parent,sample,index,reverse) {
    const node=el('g',{transform:'translate('+index*sample.pitch+' 0)',fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},parent);
    for(const {d,color,role} of seams.stitch(sample,index,reverse)) {
      const weight=role==='edge'?1.9:2.7;
      path(node,d,{stroke:'#152128',opacity:.5,'stroke-width':weight+1.3,transform:'translate(.4 1)'});
      path(node,d,{stroke:color,'stroke-width':weight});
      path(node,d,{stroke:'#fff4d4',opacity:.43,'stroke-width':.7,transform:'translate(0 -.55)','stroke-dasharray':'2 .9'});
    }
    return node;
  }
  function thumbnail(svg,sample) {
    svg.setAttribute('viewBox','0 0 92 54');
    svg.setAttribute('preserveAspectRatio','xMidYMid slice');
    el('rect',{width:92,height:54,fill:'#d8d9ce'},svg);
    const g=el('g',{transform:'translate(-9 43) rotate(-11) scale(.78)'},svg);
    fabric(g,sample,false,false);
    for(let i=-2;i<=10;i++) strands(g,sample,i,false);
  }
  function hardware(parent,sample) {
    // Coordinates here are local to the penetration point of the inner needle.
    const machine=el('g',{},parent);
    const span=sample.rows.at(-1)-sample.rows[0];
    machine.innerHTML=`<g id="foot-lift">
      <ellipse cx="7" cy="1" rx="59" ry="14" fill="#162523" opacity=".19" transform="rotate(-10)"/>
      <path d="M-39 -136h17v103l-5 19 -12 2Z" fill="url(#chrome)" stroke="#5d6a63"/>
      <path d="M-41 -45l20 -3 9 27 16 6 -4 11 -31 -1 -9 -20Z" fill="url(#chrome)" stroke="#566862" stroke-width="1.4"/>
      <g transform="rotate(-10)">
        <path d="M-43 -9q7 -7 24 -6l48 2q11 0 20 -6l10 3q-4 10 -20 13l-45 1 -1 ${15+span} 40 1q14 0 26 -9l7 6q-7 12 -28 13l-72 -2q-11 -1 -11 -11Z" fill="#65746f" stroke="#485751"/>
        <path d="M-43 -12q7 -7 24 -6l48 2q11 0 20 -6l10 3q-4 10 -20 13l-45 1 -1 ${15+span} 40 1q14 0 26 -9l7 6q-7 12 -28 13l-72 -2q-11 -1 -11 -11Z" fill="url(#shoe)" stroke="#6d7a73"/>
        <path d="M-32 -11l65 1q13 0 19 -6M-29 ${16+span}l59 1q17 0 25 -6" fill="none" stroke="#fbfff0" stroke-width="2" opacity=".83"/>
      </g></g>
      <g id="needle-set"></g>
      <path d="M-72 -244h245l-13 92q-1 17 -18 22l-65 21 -7 24q-3 8 -13 10l-74 8q-12 1 -17 -10l-38 -104Z" fill="url(#ivory)" stroke="#878d80" stroke-width="2"/>
      <path d="M-60 -175l36 86q4 10 16 9l73 -9" fill="none" stroke="#fffbea" stroke-width="3" opacity=".73"/>
      <path d="M69 -112l89 -28M62 -95l8 -17" fill="none" stroke="#8b9184" opacity=".8"/>
      <g stroke="#858b7e" stroke-width="3" stroke-linecap="round"><path d="M-36 -140l58 -6 M-34 -134l58 -6 M-31 -128l58 -6"/></g>
      <use href="#screw" x="47" y="-104"/>`;
    machine.insertAdjacentHTML('beforeend',`<g transform="translate(79 -158) rotate(-10)">
      <ellipse cx="3" cy="4" rx="23" ry="21" fill="#8a9285"/>
      <ellipse rx="23" ry="21" fill="url(#dial)" stroke="#8b9183"/>
      <ellipse rx="18.5" ry="17" fill="none" stroke="#737e73" stroke-width="2" stroke-dasharray="1.2 4.3"/>
      <ellipse cx="-.8" cy="-1" rx="12" ry="11" fill="url(#ivory)" stroke="#b7b9a8"/>
      <path d="M-1 -4v-7" stroke="#a2573c" stroke-width="2.6" stroke-linecap="round"/>
    </g>
    <path d="M-11 -87q10 1 16 -3l8 -9" fill="none" stroke="#66746b" stroke-width="3.5"/>
    <path d="M-11 -88q10 1 16 -3l8 -9" fill="none" stroke="#e2e7d6" stroke-width="1.4"/>`);
    const set=machine.querySelector('#needle-set');
    const needles=sample.id==='304'?[sample.rows[0]]:sample.rows;
    const leads=[];
    for(const [index,row] of needles.entries()){
      const dy=row-sample.rows[0],dx=-Math.sin(radians)*dy, sy=Math.cos(radians)*dy;
      const g=el('g',{transform:'translate('+dx+' '+sy+')'},set);
      path(g,'M-3 -133h6v82l-2 7h-2l-2 -7Z',{fill:'url(#chrome)',stroke:'#5b6661','stroke-width':.7});
      path(g,'M-1.1 -52h2.2v50L0 0l-1.1 -3Z',{fill:'#d7dfd5',stroke:'#52615d','stroke-width':.65});
      path(g,'M.2 -8v3',{stroke:'#354542','stroke-width':.85});
      path(g,'M-7 -93Q-8 -61 -3 -35T0 -5',{fill:'none',stroke:sample.thread[index],'stroke-width':1.2});
      const lead=path(machine,'',{fill:'none',stroke:sample.thread[index],'stroke-width':1.45});
      leads.push({lead,offset:dy});
    }
    let knife;
    if(sample.build.endsWith('edge')){
      knife=el('g',{},machine);
      knife.innerHTML=`<path d="M-4 -93h9v73l-3 12 -9 7 1 -20z" fill="url(#chrome)" stroke="#596a63"/>
        <path d="M-7 -1l9 -7 1 -6 -10 7z" fill="#edf0e0"/><path d="M-6 -68h13v12H-6z" fill="url(#shoe)" stroke="#778278"/>
        <circle cx=".4" cy="-62" r="2" fill="#4f5c57"/>`;
      machine.insertBefore(knife,set);
    }
    return {machine,set,foot:machine.querySelector('#foot-lift'),leads,knife};
  }
  function stateAt(time,sample) {
    const count=Math.min(repeats,Math.floor(time/beat));
    const phase=count===repeats?1:(time%beat)/beat;
    const feed=ease(phase/.29);
    const down=ease((phase-.30)/.23)*(1-ease((phase-.6)/.24));
    const lift=ease((time-repeats*beat)/release);
    return {count,phase,feed:count===repeats?repeats:count+feed,down,lift,
      form:count===repeats?1:ease((phase-.46)/.43),
      row:sample.id==='304' ? sample.rows[count%2]+(sample.rows[(count+1)%2]-sample.rows[count%2])*(count===repeats?0:feed) : sample.rows[0]};
  }
  function setup(svg,sample) {
    svg.innerHTML=defs;
    bed(svg);
    const reverseGroup=el('g',{},svg);
    const fabricPlane=el('g',{},reverseGroup);
    const faces=[];
    for(const reverse of [false,true]){
      const face=el('g',{'data-face':reverse?'reverse':'sewing'},fabricPlane);
      const fuzz=fabric(face,sample,reverse);
      let boundary;
      if(fuzz){
        const clip=el('clipPath',{id:'cut-'+Number(reverse),clipPathUnits:'userSpaceOnUse'},face);
        boundary=el('rect',{y:-4,width:1500,height:30},clip);
        fuzz.setAttribute('clip-path','url(#cut-'+Number(reverse)+')');
      }
      const pieces=[];
      for(let i=-lead;i<repeats;i++){
        const piece=strands(face,sample,i,reverse);
        if(i>=0) pieces.push(piece);
      }
      faces.push({face,pieces,boundary,prior:-1});
    }
    const tools=hardware(svg,sample);
    function render(time,reverse){
      const s=stateAt(time,sample);
      const sign=reverse?-1:1;
      const pivot=sample.rows[0];
      reverseGroup.setAttribute('transform','translate('+origin.x+' '+origin.y+') rotate('+angle+') translate(0 '+pivot+') scale(1 '+sign+') translate(0 '+(-pivot)+')');
      fabricPlane.setAttribute('transform','translate('+(-s.feed*sample.pitch)+' 0)');
      faces.forEach(({face},i)=>face.style.display=i===Number(reverse)?'':'none');
      const face=faces[Number(reverse)];
      if(face.boundary) face.boundary.setAttribute('x',s.feed*sample.pitch+34);
      // Install completed paths once per cycle. Only the current repeat changes each frame.
      if(face.prior!==s.count) {
        face.pieces.forEach((g,i)=>{
          g.style.display=i<=s.count?'':'none';
          g.removeAttribute('stroke-dasharray');
          g.removeAttribute('stroke-dashoffset');
          g.removeAttribute('opacity');
          for(const p of g.children) {
            if(i===s.count){
              p.setAttribute('pathLength','1');
              p.style.strokeDasharray='1 1';
            } else {
              p.removeAttribute('pathLength');
              p.style.removeProperty('stroke-dasharray');
            }
          }
        });
        face.prior=s.count;
      }
      if(s.count<repeats){
        const current=face.pieces[s.count];
        current.setAttribute('stroke-dasharray','1 1');
        current.setAttribute('stroke-dashoffset',1-s.form);
        current.setAttribute('opacity',s.form===0?0:1);
      }
      // The fabric is being inspected from underneath, so the head is occluded.
      tools.machine.style.display=reverse?'none':'';
      const x=origin.x-Math.sin(radians)*sample.rows[0], y=origin.y+Math.cos(radians)*sample.rows[0];
      tools.machine.setAttribute('transform','translate('+x+' '+y+')');
      tools.foot.setAttribute('transform','translate(0 '+(-s.lift*31)+')');
      const swing=s.row-sample.rows[0];
      const rise=-30*(1-s.down)-s.lift*19;
      tools.set.setAttribute('transform','translate('+(-Math.sin(radians)*swing)+' '+(rise+Math.cos(radians)*swing)+')');
      if(tools.knife){
        const dx=34*Math.cos(radians)+Math.sin(radians)*sample.rows[0];
        const dy=34*Math.sin(radians)-Math.cos(radians)*sample.rows[0];
        tools.knife.setAttribute('transform','translate('+dx+' '+(dy-10*(1-s.down)-s.lift*24)+')');
      }
      for(const {lead,offset} of tools.leads) {
        const eyeX=-Math.sin(radians)*(swing+offset);
        const eyeY=rise+Math.cos(radians)*(swing+offset)-5;
        // During feed the free thread reaches back to the previous puncture.
        // Once the stitch sets, its anchor is the new hole under the needle.
        const carry=(s.feed-s.count)*(1-s.form);
        const anchorRow=sample.id==='304' ? sample.rows[s.count%2]*(1-s.form)+s.row*s.form : sample.rows[0]+offset;
        const localX=-carry*sample.pitch, localY=anchorRow-sample.rows[0];
        const anchorX=localX*Math.cos(radians)-localY*Math.sin(radians);
        const anchorY=localX*Math.sin(radians)+localY*Math.cos(radians);
        lead.setAttribute('d','M'+eyeX+' '+eyeY+' Q'+(eyeX-5)+' '+(eyeY*.45+anchorY*.55)+' '+anchorX+' '+anchorY);
      }
      return s;
    }
    return render;
  }
  return {setup,thumbnail,stateAt,duration,beat,repeats};
})();
