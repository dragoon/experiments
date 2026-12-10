import * as THREE from "three";
import { material, box, softBox } from "./room-geometry.js";
import { ENTRY, addHall, addCoffeeTable, addSideboard, addFloorLamp, addLogBasket, wallpaper } from "./interior.js";
import { makeTexture, seededRandom } from "./tree.js";

import { buildHearth } from "./hearth.js";

const FLOOR_EDGE = 4.55;

function floorTexture() {
  const random = seededRandom(901);
  const lumber = ["#72503a", "#78533a", "#825c41", "#795139", "#6c4a37", "#8c6143", "#805942"];
  const texture = makeTexture(1024, 1024, (ctx, width, height) => {
    for (let row = 0; row < 8; row++) {
      const y = row * height / 8;
      const rowHeight = height / 8;
      const joint = width * (0.10 + random() * 0.80);
      ctx.fillStyle = lumber[Math.floor(random() * lumber.length)];
      ctx.fillRect(0, y, joint, rowHeight);
      ctx.fillStyle = lumber[Math.floor(random() * lumber.length)];
      ctx.fillRect(joint, y, width - joint, rowHeight);
      const wash = ctx.createLinearGradient(0, y, 0, y + rowHeight);
      wash.addColorStop(0, "rgba(255,222,176,.15)");
      wash.addColorStop(0.045, "rgba(255,222,176,.035)");
      wash.addColorStop(0.56, "rgba(0,0,0,0)");
      wash.addColorStop(1, "rgba(26,11,5,.23)");
      ctx.fillStyle = wash;
      ctx.fillRect(0, y, width, rowHeight);
      for (let grain = 0; grain < 212; grain++) {
        const left = random() * width;
        const cy = y + random() * rowHeight;
        const span = 25 + random() * 930;
        const warp = (random() - 0.5) * 11;
        ctx.strokeStyle = grain % 3 ? "rgba(39,21,13,.11)" : "rgba(255,209,155,.17)";
        ctx.lineWidth = 0.3 + random() * 1.8;
        ctx.beginPath();
        ctx.moveTo(left, cy);
        ctx.bezierCurveTo(left + span * 0.23, cy + warp, left + span * 0.78, cy - warp * 0.4, left + span, cy + warp * 0.3);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(24,13,7,.60)";
      ctx.fillRect(0, y, width, 2);
      ctx.fillRect(joint, y, 2.5, rowHeight);
      const knotX = width * random();
      const knotY = y + rowHeight * (0.2 + random() * 0.65);
      ctx.strokeStyle = "rgba(46,23,13,.26)";
      for (let ring = 1; ring < 9; ring++) {
        ctx.beginPath();
        ctx.ellipse(knotX + ring * 1.9, knotY, ring * 9, ring * 1.45, 0.035, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3.3, 5.65);
  return texture;
}

function fabricTexture(baseColor, threadColor, seed) {
  const random = seededRandom(seed);
  return makeTexture(256, 256, (ctx, width, height) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = threadColor;
    for (let line = 0; line < height; line += 2) ctx.fillRect(0, line, width, 0.58);
    for (let line = 0; line < width; line += 2) ctx.fillRect(line, 0, 0.4, height);
    for (let fleck = 0; fleck < 19000; fleck++) {
      ctx.fillStyle = fleck % 2 ? "rgba(255,243,221,.042)" : "rgba(15,10,7,.15)";
      ctx.fillRect(random() * width, random() * height, 0.6 + random() * 2.6, 0.45 + random());
    }
  });
}

function addRug(scene) {
  const random = seededRandom(9169);
  const map = makeTexture(768, 768, (ctx, width, height) => {
    const cx = width / 2;
    const cy = height / 2;
    ctx.fillStyle = "#803f41";
    ctx.fillRect(0, 0, width, height);
    for (let row = 0; row < height; row += 2) {
      ctx.fillStyle = row % 4 ? "#a25c50" : "#673530";
      ctx.fillRect(0, row, width, 0.65);
    }
    for (let fleck = 0; fleck < 41000; fleck++) {
      ctx.fillStyle = fleck % 2 ? "rgba(211,179,133,.22)" : "rgba(30,20,17,.32)";
      ctx.fillRect(random() * width, random() * height, 0.5 + random() * 3.5, 0.45 + random() * 1.1);
    }
    [363, 350, 324, 315].forEach((radius, index) => {
      ctx.strokeStyle = index === 1 ? "#a38a66" : "#9a795a";
      ctx.lineWidth = index === 1 ? 5 : 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.strokeStyle = "rgba(181,141,96,.50)";
    ctx.lineWidth = 1.1;
    for (let index = 0; index < 100; index++) {
      const angle = index / 100 * Math.PI * 2;
      ctx.beginPath();
      for (const [radius, offset] of [[329, 0], [338, 0.022], [346, 0], [338, -0.022], [329, 0]]) {
        ctx.lineTo(cx + Math.cos(angle + offset) * radius, cy + Math.sin(angle + offset) * radius);
      }
      ctx.stroke();
    }
  });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 92), material(0xffffff, { map, bumpMap: map, bumpScale: 0.002 }));
  rug.rotation.x = -Math.PI / 2;
  rug.scale.set(1.66, 1.48, 1);
  rug.position.set(0, 0.004, 0.055);
  rug.receiveShadow = true;
  scene.add(rug);
}

function winterWindow() {
  const random = seededRandom(29199);
  return makeTexture(768, 768, (ctx, width, height) => {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#122a49");
    sky.addColorStop(0.53, "#39566f");
    sky.addColorStop(1, "#8899a7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const haze = ctx.createRadialGradient(152, 382, 10, 152, 382, 430);
    haze.addColorStop(0, "rgba(172,190,211,.40)");
    haze.addColorStop(1, "rgba(172,190,211,0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
    for (let flake = 0; flake < 155; flake++) {
      const x = random() * width;
      const y = random() * height * 0.86;
      const size = (0.25 + random() * 1.95) * (0.6 + y / height);
      ctx.fillStyle = `rgba(239,247,255,${random() * 0.54})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let layer = 0; layer < 4; layer++) {
      const foot = 529 + layer * 66;
      ctx.fillStyle = ["#426071", "#536f80", "#6c8595", "#90a7b4"][layer];
      ctx.beginPath();
      ctx.moveTo(-30, foot);
      for (let x = -30; x < width + 45; x += 8) {
        const crest = Math.sin(x * 0.009 + layer * 1.46) * (31 - layer * 6);
        ctx.lineTo(x, foot + crest + random() * 3);
      }
      ctx.lineTo(width + 45, height);
      ctx.lineTo(-30, height);
      ctx.fill();
      for (let tree = 0; tree < 28 - layer * 5; tree++) {
        const x = random() * width;
        const y = foot + Math.sin(x * 0.009 + layer * 1.46) * (31 - layer * 6) + random() * 37;
        const treeHeight = (21 + layer * 12 + random() * (65 + layer * 22)) * (layer === 3 ? 0.84 : 1);
        const spread = treeHeight * (0.14 + random() * 0.12);
        for (let step = 0; step < 8; step++) {
          const crown = y - treeHeight + (treeHeight * step) / 8;
          const span = spread * (0.12 + step / 8) * (0.78 + random() * 0.32);
          const branchHeight = treeHeight * 0.28;
          ctx.fillStyle = ["#2e4c64", "#304c60", "#294858", "#203849"][layer];
          ctx.beginPath();
          ctx.moveTo(x + random() * 4 - 2, crown);
          ctx.lineTo(x - span, crown + branchHeight);
          ctx.lineTo(x + span * 0.88, crown + branchHeight * 0.97);
          ctx.fill();
          ctx.strokeStyle = `rgba(174,201,218,${0.22 + layer * 0.065})`;
          ctx.lineWidth = Math.max(0.6, treeHeight * 0.012);
          ctx.beginPath();
          ctx.moveTo(x, crown + branchHeight * 0.47);
          ctx.lineTo(x - span * 0.85, crown + branchHeight * 0.94);
          ctx.stroke();
        }
      }
    }
  });
}

function makeWindow(parent) {
  const frame = material(0x8a7258, { roughness: 0.58 });
  const inner = material(0x584c40);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.22, 2.13),
    new THREE.MeshBasicMaterial({ map: winterWindow(), color: 0xb5c8d7, toneMapped: false })
  );
  glass.position.set(-1.89, 1.87, -4.415);
  parent.add(glass);
  for (const x of [-3.04, -0.74]) {
    box(parent, 0.125, 2.29, 0.155, x, 1.87, -4.35, frame);
    box(parent, 0.023, 2.17, 0.042, x === -3.04 ? x + 0.064 : x - 0.064, 1.87, -4.305, inner);
  }
  for (const y of [0.77, 2.97]) box(parent, 2.40, 0.12, 0.155, -1.89, y, -4.35, frame);
  box(parent, 0.054, 2.15, 0.078, -1.89, 1.87, -4.35, frame);
  box(parent, 2.22, 0.046, 0.079, -1.89, 1.90, -4.35, frame);
  box(parent, 2.49, 0.068, 0.242, -1.89, 0.75, -4.305, frame);
  const brass = material(0xa8885a, { metalness: 0.72, roughness: 0.38 });
  softBox(parent, [0.068, 0.026, 0.031], [-1.90, 1.81, -4.30], brass, 0.012);
}

function addCurtains(scene) {
  const textile = fabricTexture("#686653", "rgba(201,188,148,.13)", 69821);
  textile.wrapS = textile.wrapT = THREE.RepeatWrapping;
  textile.repeat.set(2.5, 7);
  const linen = material(0xffffff, {
    map: textile, bumpMap: textile, bumpScale: 0.004, side: THREE.DoubleSide
  });
  const bronze = material(0x66533c, { metalness: 0.66, roughness: 0.45 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.47, 16), bronze);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(-1.89, 3.12, -4.19);
  scene.add(rod);

  for (const side of [-1, 1]) {
    const center = -1.89 + side * 1.35;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.040, 16, 12), bronze);
    finial.position.set(-1.89 + side * 1.75, 3.12, -4.19);
    scene.add(finial);
    const geometry = new THREE.PlaneGeometry(1, 1, 48, 44);
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let index = 0; index < positions.count; index++) {
      const x = uv.getX(index);
      const drop = 1 - uv.getY(index);
      const width = 0.54 - Math.sin(drop * Math.PI) * 0.105 + drop * 0.07;
      const pleat = Math.sin(x * 11 * Math.PI + drop * 0.19);
      const sweep = Math.sin(drop * Math.PI) * 0.090 * side;
      positions.setXYZ(index,
        center + (x - 0.5) * width + sweep,
        3.085 - drop * (2.95 + pleat * 0.016),
        -4.18 + pleat * (0.041 + drop * 0.018) + Math.sin(x * Math.PI) * 0.028
      );
    }
    geometry.computeVertexNormals();
    const curtain = new THREE.Mesh(geometry, linen);
    curtain.receiveShadow = true;
    scene.add(curtain);
  }
}

function lampTable(scene) {
  const group = new THREE.Group();
  group.position.set(3.52, 0, -2.68);
  group.rotation.y = 0.18;
  scene.add(group);
  const walnut = material(0x694631, { roughness: 0.52 });
  const bronze = material(0x8f6841, { metalness: 0.77, roughness: 0.36 });
  softBox(group, [0.71, 0.054, 0.58], [0, 0.63, 0], walnut, 0.024);
  softBox(group, [0.62, 0.075, 0.50], [0, 0.573, 0], walnut, 0.015);
  for (const x of [-0.259, 0.259]) {
    for (const z of [-0.206, 0.206]) {
      const leg = box(group, 0.058, 0.55, 0.058, x, 0.282, z, walnut, true);
      leg.rotation.z = -Math.sign(x) * 0.077;
    }
  }
  const stand = new THREE.Mesh(new THREE.LatheGeometry([
    [0, 0], [0.117, 0], [0.125, 0.015], [0.11, 0.03], [0.053, 0.044],
    [0.033, 0.071], [0.024, 0.31], [0.04, 0.346], [0.032, 0.372], [0, 0.375]
  ].map(([x, y]) => new THREE.Vector2(x, y)), 40), bronze);
  stand.position.set(0.10, 0.658, -0.06);
  stand.castShadow = true;
  group.add(stand);

  const fabric = fabricTexture("#cbb290", "rgba(98,64,40,.19)", 621);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.218, 0.275, 64, 1, true),
    material(0xffe7b9, {
      map: fabric, bumpMap: fabric, bumpScale: 0.0013, side: THREE.DoubleSide,
      emissive: 0xf6b36c, emissiveMap: fabric, emissiveIntensity: 0.47, roughness: 1
    })
  );
  shade.position.set(0.10, 1.103, -0.06);
  group.add(shade);
  const binding = material(0x94714e);
  for (const [radius, y] of [[0.218, 0.966], [0.132, 1.242]]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0045, 5, 56), binding);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0.10, y, -0.06);
    group.add(rim);
  }
  const point = new THREE.PointLight(0xffb878, 5.8, 4);
  point.position.set(0.10, 1.00, -0.061);
  group.add(point);

  for (const [index, color] of [0x3d4a40, 0x765048, 0x4e5551].entries()) {
    const book = new THREE.Group();
    book.position.set(-0.155, 0.662 + index * 0.027, 0.094);
    book.rotation.y = 0.17 - index * 0.21;
    group.add(book);
    box(book, 0.196, 0.023, 0.144, 0, 0, 0, material(0xbca385));
    const cover = material(color);
    box(book, 0.202, 0.004, 0.151, 0, -0.012, 0, cover);
    box(book, 0.202, 0.004, 0.151, 0, 0.012, 0, cover);
    box(book, 0.012, 0.023, 0.151, -0.095, 0, 0, cover);
  }
  return group;
}

function makeChair(scene) {
  const chair = new THREE.Group();
  chair.position.set(2.77, 0, -2.54);
  chair.rotation.y = -0.33;
  scene.add(chair);
  const upholstery = fabricTexture("#7e343c", "rgba(173,152,113,.12)", 858);
  const cloth = material(0xffffff, { map: upholstery, bumpMap: upholstery, bumpScale: 0.004 });
  const feet = material(0x553b2c);
  for (const x of [-0.31, 0.31]) {
    for (const z of [-0.28, 0.30]) {
      const foot = box(chair, 0.065, 0.195, 0.065, x, 0.10, z, feet, true);
      foot.rotation.z = -Math.sign(x) * 0.13;
    }
  }
  softBox(chair, [0.84, 0.28, 0.80], [0, 0.30, 0], cloth, 0.081);
  softBox(chair, [0.80, 0.77, 0.215], [0, 0.64, -0.29], cloth, 0.099).rotation.x = -0.12;
  softBox(chair, [0.65, 0.14, 0.65], [0, 0.45, 0.037], cloth, 0.058);
  for (const x of [-0.369, 0.369]) softBox(chair, [0.17, 0.34, 0.73], [x, 0.53, 0.015], cloth, 0.081);
  const pillow = fabricTexture("#b8a174", "rgba(207,160,133,.18)", 7879);
  const cushion = softBox(chair, [0.41, 0.39, 0.16], [-0.08, 0.668, -0.16],
    material(0xffffff, { map: pillow, bumpMap: pillow, bumpScale: 0.005 }), 0.078);
  cushion.rotation.set(-0.19, -0.15, -0.15);
  return chair;
}

function picture(scene, x, y, width, height, seed) {
  const random = seededRandom(seed);
  const print = makeTexture(256, 312, (ctx, w, h) => {
    ctx.fillStyle = "#aaa18a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#303c35";
    ctx.fillRect(19, 19, w - 38, h - 38);
    ctx.lineCap = "round";
    for (let stem = 0; stem < 6; stem++) {
      const root = [w * 0.5 + random() * 19, h * 0.79];
      const tip = [w * (0.25 + random() * 0.51), h * (0.20 + random() * 0.31)];
      ctx.strokeStyle = "#aaa17a";
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(...root);
      ctx.quadraticCurveTo(root[0] - 14, h * 0.53, ...tip);
      ctx.stroke();
      for (let leaf = 0; leaf < 13; leaf++) {
        const t = leaf / 13;
        const x = root[0] * (1 - t) ** 2 + 2 * (root[0] - 14) * t * (1 - t) + tip[0] * t ** 2;
        const py = root[1] * (1 - t) ** 2 + 2 * h * 0.53 * t * (1 - t) + tip[1] * t ** 2;
        const side = leaf % 2 ? -1 : 1;
        ctx.strokeStyle = leaf % 3 ? "#79856c" : "#a2a283";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.quadraticCurveTo(x + side * 10, py - 9, x + side * (10 + random() * 21) * (1.25 - t * 0.70), py - 12 - random() * 9);
        ctx.stroke();
      }
    }
  });
  box(scene, width + 0.049, height + 0.049, 0.053, x, y, -4.47, material(0x6b4b36), true);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material(0xffffff, { map: print }));
  art.position.set(x, y, -4.441);
  scene.add(art);
}

function addSettee(scene) {
  const settee = new THREE.Group();
  settee.position.set(-1.56,0,3.66);
  settee.rotation.y = Math.PI;
  scene.add(settee);
  const feet = material(0x583c30);
  const linen = fabricTexture("#6c8273", "rgba(214,208,167,.16)", 987);
  const cloth = material(0xffffff, {map:linen, bumpMap:linen, bumpScale:.004});
  for (const x of [-.94,.94]) for (const z of [-.30,.32]) {
    box(settee,.09,.22,.08,x,.11,z,feet);
  }
  softBox(settee,[2.14,.23,.85],[0,.29,0],cloth,.07);
  softBox(settee,[2.11,.71,.23],[0,.65,-.32],cloth,.105).rotation.x = -.10;
  for (const side of [-1,1]) {
    softBox(settee,[.87,.16,.69],[side*.44,.46,.055],cloth,.06);
    softBox(settee,[.21,.39,.82],[side*.98,.53,0],cloth,.09);
    const pillow = softBox(settee,[.37,.39,.15],[side*.73,.67,-.13],material(0x98454a),.06);
    pillow.rotation.set(-.20,side*.15,-side*.22);
  }
  return settee;
}

function furnitureShadows(placements) {
  const map = makeTexture(128,128,(ctx) => {
    const shade=ctx.createRadialGradient(64,64,3,64,64,64);
    shade.addColorStop(0,"rgba(40,23,18,.58)");
    shade.addColorStop(.55,"rgba(40,23,18,.38)");
    shade.addColorStop(1,"rgba(40,23,18,0)");
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,128,128);
  });
  const surface = new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false, toneMapped:false });
  const plane = new THREE.PlaneGeometry(1,1);
  for (const [prop,width,depth] of placements) {
    const shadow = new THREE.Mesh(plane,surface);
    shadow.rotation.x = -Math.PI/2;
    shadow.scale.set(width,depth,1);
    shadow.position.y=.005;
    prop.add(shadow);
  }
}

function bookcase(scene) {
  const shelf = new THREE.Group();
  shelf.position.set(-4.04, 0, -.21);
  shelf.rotation.y = Math.PI / 2;
  scene.add(shelf);
  const oak = material(0x795339);
  box(shelf, 1.86, 1.88, .065, 0, .97, -.17, material(0x503b2c));
  for (const x of [-.91,.91]) box(shelf,.07,1.91,.37,x,.97,0,oak);
  const cloth = [0x873e3e,0x3a5650,0x506579,0xac8758,0x5d4840].map(tint => material(tint));
  const gilt = material(0xd1ad72);
  const random = seededRandom(229);
  for (let row=0; row<4; row++) {
    const y = .11 + row*.445;
    box(shelf,1.84,.053,.39,0,y,0,oak);
    let x = -.84 + random()*.13;
    for (let i=0; i<13 && x<.78; i++) {
      const w = .055+random()*.075, h=.20+random()*.16;
      const z = .015+random()*.035;
      box(shelf,w,h,.24,x+w/2,y+.028+h/2,z,cloth[(row*3+i)%cloth.length]);
      box(shelf,w*.77,.013,.004,x+w/2,y+h*.75,z+.122,gilt);
      x += w+.009 + (i===5 ? .13 : 0);
    }
  }
  box(shelf,1.98,.077,.44,0,1.94,0,oak);
  return shelf;
}

function windowBench(scene) {
  const bench = new THREE.Group();
  bench.position.set(3.30,0,-3.90);
  scene.add(bench);
  const wood = material(0x725039);
  for (const x of [-.81,.81]) for (const z of [-.20,.20]) {
    box(bench,.07,.39,.07,x,.20,z,wood);
  }
  softBox(bench,[1.86,.12,.54],[0,.42,0],wood,.035);
  softBox(bench,[1.78,.13,.52],[0,.53,0],material(0x566d56),.052);
  const cushion = material(0xa64949);
  for (const x of [-.60,.65]) {
    const pillow = softBox(bench,[.36,.27,.14],[x,.70,-.12],cushion,.055);
    pillow.rotation.z = x*.19;
  }
  return bench;
}

export function buildRoom(scene) {
  const walls = new THREE.Group();
  scene.add(walls);
  const plaster = wallpaper();
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping;
  plaster.repeat.set(8, 3.2);
  const wall = material(0xffffff, { map: plaster, bumpMap: plaster, bumpScale: 0.0010 });
  const lowerWall = material(0x4e574d);
  const trim = material(0x63675a, { roughness: 0.61 });
  const skirting = material(0x353c32, { roughness: 0.68 });
  for (let side = 0; side < 4; side++) {
    const plane = new THREE.Group();
    plane.rotation.y = side * Math.PI / 2;
    walls.add(plane);
    const halfWall = FLOOR_EDGE + 0.05;
    const leftJamb = ENTRY.x - ENTRY.width / 2;
    const rightJamb = ENTRY.x + ENTRY.width / 2;
    const spans = side === 0 ? [[-halfWall, leftJamb], [rightJamb, halfWall]] : [[-halfWall, halfWall]];
    function wallpaperPanel(left, right, bottom, top) {
      const map = plaster.clone();
      map.repeat.set(8 * (right - left) / (2 * halfWall), 3.2 * (top - bottom) / 3.70);
      map.offset.set(8 * (left + halfWall) / (2 * halfWall), 3.2 * bottom / 3.70);
      const finish = wall.clone();
      finish.map = map;
      box(plane, right - left, top - bottom, 0.12, (left + right) / 2, (top + bottom) / 2, -FLOOR_EDGE, finish);
    }
    for (const [left, right] of spans) {
      const width = right - left, x = (left + right) / 2;
      wallpaperPanel(left, right, 0, 3.70);
      box(plane, width, 0.71, 0.075, x, 0.39, -4.455, lowerWall);
      box(plane, width, 0.055, 0.111, x, 0.735, -4.43, trim);
      box(plane, width, 0.11, 0.107, x, 0.055, -4.432, skirting);
      for (let panel = -5; panel <= 5; panel++) {
        const panelX = panel * 0.81;
        if (panelX > left + 0.02 && panelX < right - 0.02)
          box(plane, 0.036, 0.57, 0.027, panelX, 0.407, -4.403, trim);
      }
    }
    if (side === 0) wallpaperPanel(leftJamb, rightJamb, ENTRY.height, 3.70);
    box(plane, 9.1, 0.062, 0.113, 0, 3.35, -4.432, trim);
  }

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 9.3), material(0x56534b));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.67;
  scene.add(ceiling);
  const windowBay = new THREE.Group();
  windowBay.scale.x = 0.67;
  windowBay.position.x = 4.57;
  scene.add(windowBay);
  makeWindow(windowBay);
  addCurtains(windowBay);
  const sideWindow = new THREE.Group();
  sideWindow.rotation.y = Math.PI / 2;
  sideWindow.position.z = 0.69;
  scene.add(sideWindow);
  makeWindow(sideWindow);
  addCurtains(sideWindow);
  const artWall = new THREE.Group();
  artWall.rotation.y = Math.PI;
  scene.add(artWall);
  picture(artWall, 1.96, 1.97, 0.79, 1.05, 251);
  picture(artWall, 1.09, 1.84, 0.54, 0.74, 652);

  const wood = floorTexture();
  addHall(scene, wood, FLOOR_EDGE);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.28, 9.28),
    material(0xffffff, { map: wood, bumpMap: wood, bumpScale: 0.007, roughness: 0.64 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  addRug(scene);

  const hearth = buildHearth(scene, box, material);
  const table = lampTable(scene), chair = makeChair(scene), shelf = bookcase(scene);
  const bench = windowBench(scene), settee = addSettee(scene);
  const coffeeTable = addCoffeeTable(scene), sideboard = addSideboard(scene);
  const floorLamp = addFloorLamp(scene), basket = addLogBasket(scene);
  furnitureShadows([[floorLamp,0.84,0.84],[basket,0.81,0.84],[coffeeTable,2.08,1.20],[sideboard,2.55,1.21],[table,1.25,1.1],[chair,1.46,1.34],[shelf,2.62,1.05],
    [bench,2.46,1.18],[settee,3.08,1.69],[hearth.group,3.04,1.79]]);
  const furniture = [table, chair, shelf, bench, settee, coffeeTable, sideboard, floorLamp, basket, hearth.group];
  return {
    update(camera, time) {
      // Keep foreground furniture out of the camera during a full turn.
      for (const prop of furniture) {
        const radius = Math.hypot(prop.position.x, prop.position.z);
        const projection = prop.position.x * camera.position.x + prop.position.z * camera.position.z;
        const viewRadius = Math.hypot(camera.position.x, camera.position.z);
        prop.visible = viewRadius < radius - 0.48 || projection / (radius * viewRadius) < 0.94;
      }
      hearth.update(time);
      return hearth.group.visible && camera.position.distanceToSquared(hearth.group.position) > 1;
    }
  };
}
