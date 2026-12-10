import * as THREE from "three";
import { makeTexture, seededRandom } from "./tree.js";

// A warm core and curling translucent edges share the same moving noise field.
function makeFire() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 vUv;
      uniform float time;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
      }
      void main() {
        vec2 p = vUv;
        float t = time * .85;
        float drift = noise(vec2(p.y*4.-t, t*.37)) - .5;
        float x = p.x + drift*.16*p.y;
        float n = noise(vec2(x*7., p.y*3.-t*2.))*.68
                + noise(vec2(x*17., p.y*6.-t*3.))*.32;
        float envelope = max(0., 1.-pow(abs(p.x*2.-1.), 2.));
        float heat = (.20 + n*.84)*envelope - p.y;
        float alpha = smoothstep(-.018,.08,heat)*smoothstep(0.,.1,p.y);
        vec3 col = mix(vec3(1.,.085,.005),vec3(1.,.51,.033),smoothstep(.015,.21,heat));
        col = mix(col,vec3(1.,.92,.48),smoothstep(.18,.45,heat));
        gl_FragColor = vec4(col,alpha);
        #include <colorspace_fragment>
      }`
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.83), material);
}

function wreath(parent) {
  const random = seededRandom(165);
  const group = new THREE.Group();
  group.position.set(0, 2.31, 0.21);
  parent.add(group);
  const core = new THREE.Mesh(new THREE.TorusGeometry(.42,.063,10,72), new THREE.MeshStandardMaterial({ color: 0x183e2d }));
  group.add(core);
  const sprigs = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2, 5),
    new THREE.MeshStandardMaterial({ roughness: .91 }), 720);
  const berries = new THREE.InstancedMesh(new THREE.SphereGeometry(.019, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xa42427, roughness: .36 }), 48);
  const transform = new THREE.Object3D();
  const greens = [0x28563b,0x36654a,0x497453,0x234e39,0x5a7b52].map(tint => new THREE.Color(tint));
  for (let i = 0; i < sprigs.count; i++) {
    const a = i * 2.4, r = .415 + (random()-.5)*.14;
    transform.position.set(r*Math.cos(a), r*Math.sin(a), .012+random()*.065);
    transform.rotation.set(.4*random(),0,a+(random()-.5)*1.8);
    transform.scale.set(.014+random()*.012,.042+random()*.055,.013);
    transform.updateMatrix();
    sprigs.setMatrixAt(i,transform.matrix);
    sprigs.setColorAt(i,greens[i % greens.length]);
  }
  for (let i = 0; i < berries.count; i++) {
    const a = Math.floor(i/3)*2.4 + (i%3)*.065, r = .418+(i%3 === 1 ? .031 : 0);
    berries.setMatrixAt(i,new THREE.Matrix4().makeTranslation(r*Math.cos(a),r*Math.sin(a),.10));
  }
  group.add(sprigs,berries);
  const velvet = new THREE.MeshStandardMaterial({color:0x9d2836, side:THREE.DoubleSide, roughness:.72});
  for (const side of [-1,1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0,0);
    shape.bezierCurveTo(side*.07,.04,side*.17,.135,side*.195,.075);
    shape.bezierCurveTo(side*.22,-.09,side*.11,-.07,0,0);
    shape.closePath();
    const tail = new THREE.Shape();
    tail.moveTo(0,0);
    tail.quadraticCurveTo(side*.015,-.14,side*.10,-.23);
    tail.lineTo(side*.11,-.17);
    tail.lineTo(side*.16,-.18);
    tail.quadraticCurveTo(side*.065,-.06,side*.027,0);
    const ribbon = new THREE.Mesh(new THREE.ExtrudeGeometry([shape,tail],{depth:.014,bevelEnabled:false}),velvet);
    ribbon.position.set(0,-.39,.13);
    group.add(ribbon);
  }
}

function stocking(group, x, tint) {
  const sock = new THREE.Shape();
  sock.moveTo(-.085,0); sock.lineTo(.085,0); sock.lineTo(.065,-.24);
  sock.quadraticCurveTo(.08,-.41,-.075,-.42);
  sock.lineTo(-.18,-.395); sock.quadraticCurveTo(-.27,-.32,-.145,-.285);
  sock.lineTo(-.09,-.255); sock.closePath();
  const hanging = new THREE.Group();
  hanging.position.set(x,1.30,.52);
  hanging.rotation.z = -.10;
  group.add(hanging);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sock, {depth:.035,bevelThickness:.013,bevelSize:.012,bevelSegments:3}),
    new THREE.MeshStandardMaterial({color:tint,roughness:.92}));
  const cuff = new THREE.Mesh(new THREE.CapsuleGeometry(.039,.13,4,12),new THREE.MeshStandardMaterial({color:0xf4dfb9}));
  cuff.rotation.z = Math.PI/2;
  cuff.position.set(0,-.025,.024);
  hanging.add(body,cuff);
}

export function buildHearth(scene, box, material) {
  const group = new THREE.Group();
  group.position.set(-2.06, 0, -4.12);
  scene.add(group);
  const ivory = material(0xd9c3a0), molding = material(0xe8d5b6);
  const slate = material(0x44332a), iron = material(0x28231e, {metalness:.46});
  const brass = material(0xb58a4a, {metalness:.64,roughness:.34});
  // The chimney breast rises past the mantel, with a recessed brick firebox between the pilasters.
  const panel = material(0x536557), bead = material(0x697867);
  box(group,2.05,3.66,.37,0,1.83,-.12,panel);
  for (const x of [-.88,.88]) box(group,.028,1.62,.029,x,2.36,.081,bead);
  for (const y of [1.55,3.17]) box(group,1.78,.028,.029,0,y,.081,bead);
  box(group,2.40,.12,.96,0,.06,.19,slate);
  box(group,2.24,.05,.82,0,.142,.20,molding);
  const bricks = makeTexture(512,384,(ctx,w,h) => {
    const random = seededRandom(351);
    ctx.fillStyle="#211b18"; ctx.fillRect(0,0,w,h);
    for(let row=0;row<8;row++) for(let col=-1;col<6;col++) {
      const x=(col+(row%2)*.5)*98, y=row*48;
      const value=Math.floor(random()*16);
      ctx.fillStyle=`rgb(${64+value},${42+value},${36+value})`;
      ctx.fillRect(x+2,y+2,94,44);
      for (let fleck=0;fleck<320;fleck++) {
        ctx.fillStyle=fleck%2 ? "rgba(241,158,94,.09)" : "rgba(28,18,17,.18)";
        ctx.fillRect(x+2+random()*91,y+2+random()*42,1+random()*4,1);
      }
    }
    const soot=ctx.createLinearGradient(0,0,0,h);
    soot.addColorStop(0,"rgba(11,9,9,.86)");
    soot.addColorStop(.60,"rgba(28,12,8,.53)");
    soot.addColorStop(1,"rgba(140,44,10,.35)");
    ctx.fillStyle=soot;
    ctx.fillRect(0,0,w,h);
  });
  const brick = new THREE.MeshBasicMaterial({map:bricks});
  box(group,1.54,1,.06,0,.65,.085,brick);
  for (const x of [-.92,.92]) {
    box(group,.35,1.08,.51,x,.69,.22,ivory);
    for(const dx of [-.10,-.035,.035,.10]) box(group,.022,.81,.038,x+dx,.68,.481,molding);
    for(const y of [.23,1.12]) box(group,.39,.12,.55,x,y,.22,molding);
    box(group,.065,.96,.31,x*.80,.64,.25,iron);
  }
  box(group,1.49,.085,.36,0,1.085,.22,iron);
  box(group,2.21,.18,.54,0,1.206,.22,ivory);
  box(group,2.28,.052,.58,0,1.313,.22,molding);
  box(group,2.38,.073,.65,0,1.37,.22,slate);
  for(const x of [-.66,.66]) stocking(group,x,x<0 ? 0x972e37 : 0x365849);
  wreath(group);
  const wax = material(0xffdfac);
  const wick = new THREE.MeshBasicMaterial({color:0xffd07d});
  for (const [x,h] of [[-.89,.17],[-.72,.26],[.83,.22]]) {
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(.044,.045,h,16),wax);
    candle.position.set(x,1.41+h/2,.25);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(.017,8,8),wick);
    flame.position.set(x,1.432+h,.25); flame.scale.y=1.9;
    group.add(candle,flame);
  }
  const fire = makeFire();
  fire.position.set(0,.60,.29);
  group.add(fire);
  const bark = material(0x372019,{roughness:.95});
  for (const [x,y,z,angle] of [[-.05,.244,.34,.20],[.10,.27,.39,-.20],[-.12,.30,.29,.08]]) {
    const log=new THREE.Mesh(new THREE.CylinderGeometry(.056,.069,.90,11),bark);
    log.position.set(x,y,z); log.rotation.set(0,angle,Math.PI/2+angle*.42);
    group.add(log);
  }
  box(group,1.34,.036,.05,0,.31,.47,iron);
  for (const x of [-.61,-.32,0,.32,.61]) box(group,.019,.145,.027,x,.31,.48,brass);
  const glow = new THREE.PointLight(0xff893b,6,4);
  glow.position.set(0,.61,.66);
  group.add(glow);
  return {group, update(time) {
    fire.material.uniforms.time.value = time;
    glow.intensity = 5.8 + .28*Math.sin(time*4.1) + .16*Math.sin(time*7.7);
  }};
}
