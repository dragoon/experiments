(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const scene=get('scene'), play=get('play'), flip=get('flip'), face=get('face');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let sample, render, elapsed=0, rate=1, playing=false, reverse=false, frame=0, previous=null;
  const choices=seams.samples.map((item,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='sample';
    const swatch=document.createElementNS('http://www.w3.org/2000/svg','svg');
    swatch.setAttribute('aria-hidden','true');
    machineScene.thumbnail(swatch,item);
    const label=document.createElement('span');
    const name=document.createElement('strong');
    name.textContent=item.garment;
    const type=document.createElement('small');
    type.textContent=item.name;
    label.append(name,type);
    button.append(swatch,label);
    button.addEventListener('click',()=>select(i));
    get('samples').append(button);
    return button;
  });
  function draw(){
    render(elapsed,reverse);
    get('progress').style.transform='scaleX('+elapsed/machineScene.duration+')';
  }
  function controls(){
    face.textContent=reverse?'Reverse face':'Sewing face';
    flip.setAttribute('aria-pressed',reverse);
    get('detail').textContent=sample.faces[Number(reverse)];
    const caption=playing?'Pause':elapsed===0||elapsed>=machineScene.duration?'Play':'Resume';
    play.querySelector('span').textContent=caption;
    get('play-shape').setAttribute('d',playing?'M3 2h3.5v12H3zM9.5 2H13v12H9.5z':'M4 2l10 6-10 6z');
  }
  function stop(){
    cancelAnimationFrame(frame);
    previous=null;
    playing=false;
  }
  function tick(now){
    if(previous!==null) elapsed=Math.min(machineScene.duration,elapsed+(now-previous)*rate);
    previous=now;
    draw();
    if(elapsed>=machineScene.duration){stop();controls();}
    else frame=requestAnimationFrame(tick);
  }
  function start(restart=false){
    stop();
    if(restart){elapsed=0;reverse=false;}
    playing=true;
    controls();
    draw();
    frame=requestAnimationFrame(tick);
  }
  function select(i){
    stop();
    reverse=false;
    sample=seams.samples[i];
    choices.forEach((button,n)=>button.setAttribute('aria-pressed',i===n));
    get('garment').textContent=sample.garment;
    get('type').textContent=sample.name+' · '+sample.id;
    render=machineScene.setup(scene,sample);
    if(motion.matches){elapsed=machineScene.duration;draw();controls();}
    else start(true);
  }
  play.addEventListener('click',()=>{
    if(playing){stop();controls();}
    else start(elapsed>=machineScene.duration);
  });
  get('replay').addEventListener('click',()=>start(true));
  flip.addEventListener('click',()=>{
    stop();reverse=!reverse;
    draw();controls();
    if(!motion.matches) scene.animate([{opacity:.66,transform:'scaleY(.97)'},{opacity:1,transform:'scaleY(1)'}],{duration:200,easing:'ease-out'});
  });
  const rates=[...document.querySelectorAll('[data-rate]')];
  rates.forEach(button=>button.addEventListener('click',()=>{
    rate=Number(button.dataset.rate);
    rates.forEach(b=>b.setAttribute('aria-pressed',b===button));
  }));
  motion.addEventListener('change',()=>{
    if(motion.matches){stop();elapsed=machineScene.duration;scene.getAnimations().forEach(a=>a.cancel());draw();controls();}
  });
  document.addEventListener('visibilitychange',()=>{previous=null;});
  select(0);
})();
