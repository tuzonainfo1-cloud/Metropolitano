"use strict";

const GRID = 48, CELL = 4, HALF = GRID * CELL / 2;
const SAVE_KEY = "metropolis_real_v7";

const COSTS = {
  road:1500, avenue:3200, sidewalk:600, bridge:4000, rotate:0,
  res:1500, house:1200, skyscraper:9000,
  com:2000, ind:2500, park:800,
  water:1200, power:3200, service:4200,
  forest:1000, lake:1500,
  busstop:800, bus:2500
};

let state = {
  money: 80000, day: 1, happy: 78,
  demand: { res:60, com:40, ind:50 },
  cells: {}, stats: { houses:0, shops:0, factories:0, roads:0 },
  speed: 1
};

/* ---------- ESCENA ---------- */
const app = document.getElementById("app");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x89c4ee);
scene.fog = new THREE.Fog(0xa5d6f5, 150, 450);

const camera = new THREE.PerspectiveCamera(48, innerWidth/innerHeight, 0.1, 1600);
camera.position.set(85, 55, 85);

const renderer = new THREE.WebGLRenderer({ antialias:true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
app.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdfeeff, 0x3b4a2f, 1.05));
const sun = new THREE.DirectionalLight(0xfff3d6, 2.2);
sun.position.set(120, 170, 90);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.left = -160; sun.shadow.camera.right = 160;
sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
scene.add(sun);
scene.add(new THREE.DirectionalLight(0x9ec7ff, 0.45));

/* ---------- RELIEVE Y RÍO ---------- */
function hash(x, z){
  const n = Math.sin(x*12.9898 + z*78.233) * 43758.5453;
  return n - Math.floor(n);
}
function noise(x, z){
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx*fx*(3-2*fx), uz = fz*fz*(3-2*fz);
  const a = hash(ix, iz), b = hash(ix+1, iz), c = hash(ix, iz+1), d = hash(ix+1, iz+1);
  return a*(1-ux)*(1-uz) + b*ux*(1-uz) + c*(1-ux)*uz + d*ux*uz;
}
function riverCenterX(z){
  return Math.sin(z*0.022)*36 + Math.cos(z*0.045)*10 + noise(z*0.1, 0)*6 - 3;
}
function riverWidth(z){
  return 8.5 + noise(z*0.07, 4)*3.5;
}
function terrainHeight(x, z){
  let h = noise(x*0.016+10, z*0.016+10)*17 + noise(x*0.05+20, z*0.05+20)*6 + noise(x*0.13, z*0.13)*2;
  const dist = Math.sqrt(x*x + z*z);
  const flat = Math.max(0, Math.min(1, (dist - 42)/38));
  h = (h - 9.5) * flat;
  const rc = riverCenterX(z), rw = riverWidth(z);
  const dRiver = Math.abs(x - rc);
  if(dRiver < rw + 4){
    const t = Math.max(0, 1 - dRiver/(rw + 4));
    h -= t*t*2.8;
  }
  return h;
}

const grassCv = document.createElement("canvas");
grassCv.width = 1024; grassCv.height = 1024;
const gctx = grassCv.getContext("2d");
gctx.fillStyle = "#3f5e2b"; gctx.fillRect(0, 0, 1024, 1024);
for(let i = 0; i < 24; i++){
  const x = Math.random()*1024, y = Math.random()*1024, r = 90 + Math.random()*180;
  const rg = gctx.createRadialGradient(x, y, 10, x, y, r);
  rg.addColorStop(0, "rgba(48,72,32,.35)");
  rg.addColorStop(1, "rgba(48,72,32,0)");
  gctx.fillStyle = rg; gctx.beginPath(); gctx.arc(x, y, r, 0, Math.PI*2); gctx.fill();
}
for(let i = 0; i < 22000; i++){
  gctx.fillStyle = "rgb(" + (28+Math.random()*26) + "," + (58+Math.random()*48) + "," + (24+Math.random()*20) + ")";
  gctx.fillRect(Math.random()*1024, Math.random()*1024, 2, 2);
}
const grassTex = new THREE.CanvasTexture(grassCv);
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
grassTex.repeat.set(14, 14);

const terrainGeo = new THREE.PlaneGeometry(GRID*CELL, GRID*CELL, 130, 130);
terrainGeo.rotateX(-Math.PI/2);
const posA = terrainGeo.attributes.position;
const cols = [];
for(let i = 0; i < posA.count; i++){
  const x = posA.getX(i), z = posA.getZ(i);
  const h = terrainHeight(x, z);
  posA.setY(i, h);
  const rc = riverCenterX(z), rw = riverWidth(z);
  const d = Math.abs(x - rc);
  if(d < rw - 2){ cols.push(0.18, 0.30, 0.48); }
  else if(d < rw + 3){ cols.push(0.62, 0.56, 0.38); }
  else {
    const k = 0.6 + h*0.012;
    cols.push(k, k+0.09, k*0.62);
  }
}
terrainGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
terrainGeo.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({ map:grassTex, vertexColors:true, roughness:0.95 })
);
terrain.receiveShadow = true; terrain.castShadow = true;
scene.add(terrain);

/* Río */
const waterCv = document.createElement("canvas");
waterCv.width = 256; waterCv.height = 256;
const wctx = waterCv.getContext("2d");
wctx.fillStyle = "#2a6cb5"; wctx.fillRect(0, 0, 256, 256);
for(let i = 0; i < 900; i++){
  wctx.fillStyle = "rgba(255,255,255," + (0.04 + Math.random()*0.14) + ")";
  wctx.fillRect(Math.random()*256, Math.random()*256, 8 + Math.random()*16, 1.4);
}
const waterTex = new THREE.CanvasTexture(waterCv);
waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
waterTex.repeat.set(4, 22);

const riverGeo = new THREE.PlaneGeometry(GRID*CELL, GRID*CELL, 130, 130);
riverGeo.rotateX(-Math.PI/2);
const rp = riverGeo.attributes.position;
for(let i = 0; i < rp.count; i++){
  const x = rp.getX(i), z = rp.getZ(i);
  const rc = riverCenterX(z), rw = riverWidth(z);
  const d = Math.abs(x - rc);
  if(d < rw + 2) rp.setY(i, terrainHeight(x, z) + 1.0);
  else rp.setY(i, -999);
}
riverGeo.computeVertexNormals();
const riverMesh = new THREE.Mesh(
  riverGeo,
  new THREE.MeshStandardMaterial({ map:waterTex, color:0x3d86e0, roughness:0.15, metalness:0.5, transparent:true, opacity:0.86 })
);
scene.add(riverMesh);

/* Montañas */
for(let i = 0; i < 26; i++){
  const a = (i/26)*Math.PI*2;
  const d = 320 + Math.random()*120;
  const h = 95 + Math.random()*120;
  const geo = new THREE.ConeGeometry(58 + Math.random()*48, h, 7);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color:0x6e808e, roughness:1 }));
  m.position.set(Math.cos(a)*d, h/2 - 15, Math.sin(a)*d);
  scene.add(m);
}

/* Árboles */
function makeTree(scale){
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 6),
    new THREE.MeshStandardMaterial({ color:0x4b2e16 }));
  t.position.y = 0.45; g.add(t);
  const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1),
    new THREE.MeshStandardMaterial({ color:0x1f5e2a }));
  f.position.y = 1.35; f.castShadow = true; g.add(f);
  g.scale.setScalar(scale || 1);
  return g;
}
const trees = new THREE.Group();
for(let i = 0; i < 260; i++){
  const x = (Math.random()-0.5)*GRID*CELL*0.95;
  const z = (Math.random()-0.5)*GRID*CELL*0.95;
  if(Math.sqrt(x*x + z*z) < 38) continue;
  if(Math.abs(x - riverCenterX(z)) < riverWidth(z) + 6) continue;
  const t = makeTree(0.6 + Math.random());
  t.position.set(x, terrainHeight(x, z), z);
  trees.add(t);
}
scene.add(trees);

const world = new THREE.Group();
scene.add(world);

const hoverMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(CELL*0.94, CELL*0.94),
  new THREE.MeshBasicMaterial({ color:0x38bdf8, transparent:true, opacity:0.55 })
);
hoverMesh.rotation.x = -Math.PI/2;
hoverMesh.visible = false;
scene.add(hoverMesh);

/* Cámara */
const orbit = { target:new THREE.Vector3(0,0,0), theta:Math.PI/4, phi:Math.PI/3.2, radius:95,
  dragging:false, panning:false, lastX:0, lastY:0, wasDrag:false };
function updateCamera(){
  camera.position.x = orbit.target.x + orbit.radius*Math.sin(orbit.phi)*Math.cos(orbit.theta);
  camera.position.z = orbit.target.z + orbit.radius*Math.sin(orbit.phi)*Math.sin(orbit.theta);
  camera.position.y = orbit.target.y + orbit.radius*Math.cos(orbit.phi);
  camera.lookAt(orbit.target);
}
updateCamera();

const dom = renderer.domElement;
dom.addEventListener("mousedown", e => {
  if(e.button === 0) orbit.dragging = true;
  else if(e.button === 2 || e.button === 1) orbit.panning = true;
  orbit.lastX = e.clientX; orbit.lastY = e.clientY; orbit.wasDrag = false;
});
dom.addEventListener("contextmenu", e => e.preventDefault());

window.addEventListener("mousemove", e => {
  const dx = e.clientX - orbit.lastX, dy = e.clientY - orbit.lastY;
  if(orbit.dragging){
    if(Math.abs(dx) > 3 || Math.abs(dy) > 3){
      orbit.theta -= dx*0.008;
      orbit.phi = Math.max(0.25, Math.min(1.38, orbit.phi - dy*0.008));
      updateCamera(); orbit.wasDrag = true;
    }
  } else if(orbit.panning){
    const sp = orbit.radius*0.0016;
    const right = new THREE.Vector3(), up = new THREE.Vector3();
    camera.getWorldDirection(up);
    right.crossVectors(camera.up, up).normalize();
    const fwd = new THREE.Vector3().crossVectors(right, camera.up).normalize();
    orbit.target.addScaledVector(right, -dx*sp);
    orbit.target.addScaledVector(fwd, dy*sp);
    orbit.target.x = Math.max(-HALF, Math.min(HALF, orbit.target.x));
    orbit.target.z = Math.max(-HALF, Math.min(HALF, orbit.target.z));
    updateCamera();
  }
  orbit.lastX = e.clientX; orbit.lastY = e.clientY;
  updateHover(e);
});

window.addEventListener("mouseup", e => {
  if(orbit.dragging && !orbit.wasDrag && e.button === 0) handleClick();
  orbit.dragging = false; orbit.panning = false;
});

dom.addEventListener("wheel", e => {
  e.preventDefault();
  orbit.radius = Math.max(25, Math.min(210, orbit.radius + e.deltaY*0.05));
  updateCamera();
}, { passive:false });

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoverCell = null;
let currentTool = "road";

function updateHover(e){
  mouse.x = (e.clientX/innerWidth)*2 - 1;
  mouse.y = -(e.clientY/innerHeight)*2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(terrain, true);
  if(!hits.length){ hoverMesh.visible = false; hoverCell = null; return; }
  const p = hits[0].point;
  const x = Math.floor((p.x + HALF)/CELL);
  const z = Math.floor((p.z + HALF)/CELL);
  if(x < 0 || x >= GRID || z < 0 || z >= GRID){ hoverMesh.visible = false; hoverCell = null; return; }
  hoverCell = { x, z };
  const cx = -HALF + x*CELL + CELL/2;
  const cz = -HALF + z*CELL + CELL/2;
  hoverMesh.position.set(cx, terrainHeight(cx, cz) + 0.15, cz);
  hoverMesh.visible = true;
  updateHoverColor();
}

function updateHoverColor(){
  const tc = { road:0x94a3b8, avenue:0xcbd5e1, sidewalk:0xe2e8f0, bridge:0x78716c,
    rotate:0xfacc15, res:0x4ade80, house:0xfbcfe8, skyscraper:0xa78bfa,
    com:0x38bdf8, ind:0xfbbf24, park:0x34d399, water:0x60a5fa,
    power:0xfde047, service:0xf472b6, forest:0x22c55e, lake:0x3b82f6,
    busstop:0xfde047, bus:0x60a5fa, bulldoze:0xf87171 };
  hoverMesh.material.color.setHex(tc[currentTool] || 0x38bdf8);
}

/* Construcción */
const cellMeshes = {};
function addBox(parent, w, h, d, color, x, y, z, opts){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness:0.85 }, opts || {})));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

function buildConstructionLot(g){
  addBox(g, CELL*0.88, 0.08, CELL*0.88, 0x8b7355, 0, 0.04, 0);
  addBox(g, CELL*0.88, 0.20, 0.06, 0xd97706, 0, 0.15, CELL*0.44);
  addBox(g, CELL*0.88, 0.20, 0.06, 0xd97706, 0, 0.15, -CELL*0.44);
  addBox(g, 0.06, 0.20, CELL*0.88, 0xd97706, CELL*0.44, 0.15, 0);
  addBox(g, 0.06, 0.20, CELL*0.88, 0xd97706, -CELL*0.44, 0.15, 0);
  addBox(g, 1.3, 0.22, 1.3, 0x9ca3af, -0.8, 0.11, -0.8);
  addBox(g, 0.6, 0.6, 0.6, 0xf5f5f4, 0.8, 0.3, 0.8);
  const crane = new THREE.Group();
  crane.position.set(0.8, 0, -0.8);
  addBox(crane, 0.14, 3.4, 0.14, 0xfacc15, 0, 1.7, 0);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.12),
    new THREE.MeshStandardMaterial({ color:0xfacc15 }));
  jib.position.set(-1.0, 3.45, 0); crane.add(jib);
  g.add(crane);
}

function makeHouse(scale){
  const g = new THREE.Group();
  const w = CELL*0.6*scale;
  addBox(g, w, 1.8*scale, w, 0xf5e6c8, 0, 0.9*scale, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w*0.78, 0.9*scale, 4),
    new THREE.MeshStandardMaterial({ color:0x9a3412 }));
  roof.position.y = 2.25*scale; roof.rotation.y = Math.PI/4;
  roof.castShadow = true; g.add(roof);
  addBox(g, 0.4*scale, 0.35*scale, 0.08, 0xfef08a, 0, 1.15*scale, w/2 + 0.02);
  addBox(g, 0.35*scale, 0.7*scale, 0.08, 0x451a03, 0, 0.35*scale, w/2 + 0.02);
  addBox(g, 0.22*scale, 0.8*scale, 0.22*scale, 0x7f1d1d, -w*0.28, 2.6*scale, -w*0.28);
  return g;
}

function makeCommercial(scale){
  const g = new THREE.Group();
  const w = CELL*0.7*scale, h = 3.2*scale;
  addBox(g, w, h, w, 0x4a7aa5, 0, h/2, 0);
  addBox(g, w*1.05, 0.2, w*1.05, 0x1e3a5f, 0, h + 0.1, 0);
  addBox(g, w*0.7, 0.7, 0.06, 0x7dd3fc, 0, 1.1, w/2 + 0.02, { roughness:0.15, metalness:0.4 });
  addBox(g, w*0.55, 0.16, 0.5, 0xef4444, 0, 2.6, w/2 + 0.15);
  return g;
}

function makeIndustry(scale){
  const g = new THREE.Group();
  const w = CELL*0.72*scale, h = 2.4*scale;
  addBox(g, w, h, w, 0x8a6f4b, 0, h/2, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, w),
    new THREE.MeshStandardMaterial({ color:0x57534e }));
  roof.position.y = h + 0.1; g.add(roof);
  addBox(g, 0.26*scale, 2.8*scale, 0.26*scale, 0x78716c, w*0.25, h + 1.4, 0);
  return g;
}

function makeSkyscraper(scale){
  const g = new THREE.Group();
  const w = CELL*0.6*scale, h = (9 + Math.random()*6)*scale;
  addBox(g, w, h, w, 0x6b7c93, 0, h/2, 0);
  for(let k = 1; k < Math.floor(h/1.0); k++){
    const winMat = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xfef08a : 0x38bdf8 });
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(w*0.78, 0.12, 0.04), winMat);
    w1.position.set(0, k*1.0, w/2 + 0.02); g.add(w1);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, w*0.78), winMat);
    w2.position.set(w/2 + 0.02, k*1.0, 0); g.add(w2);
  }
  addBox(g, w*0.6, 0.9, w*0.6, 0x334155, 0, h + 0.45, 0);
  addBox(g, 0.08, 1.7, 0.08, 0x94a3b8, 0, h + 1.75, 0);
  return g;
}

function createCellMesh(x, z, type){
  const cx = -HALF + x*CELL + CELL/2;
  const cz = -HALF + z*CELL + CELL/2;
  const cy = terrainHeight(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  if(type === "road" || type === "avenue" || type === "bridge"){
    const wide = type === "avenue";
    const isBridge = type === "bridge";
    addBox(g, CELL*0.96, 0.10, CELL*0.96, isBridge ? 0x78716c : 0x30343a, 0, 0.05, 0);
    addBox(g, 0.55, 0.12, CELL*0.96, 0xb9bec5, -CELL*0.42, 0.06, 0);
    addBox(g, 0.55, 0.12, CELL*0.96, 0xb9bec5, CELL*0.42, 0.06, 0);
    const dashMat = new THREE.MeshBasicMaterial({ color:0xf8fafc });
    for(let k = -1; k <= 1; k += 2){
      const d = new THREE.Mesh(new THREE.BoxGeometry(wide ? 0.1 : 0.08, 0.015, CELL*0.3), dashMat);
      d.position.set(0, 0.11, k*CELL*0.25); g.add(d);
    }
    for(let k = -1; k <= 1; k += 2){
      const zc = k*CELL*0.47;
      const zebraMat = new THREE.MeshBasicMaterial({ color:0xf8fafc });
      for(let j = -1; j <= 1; j++){
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.28), zebraMat);
        s.position.set(j*0.22, 0.11, zc); g.add(s);
      }
    }
    addBox(g, 0.06, 3.4, 0.06, 0x475569, -CELL*0.42, 1.75, 0);
    addBox(g, 0.06, 3.4, 0.06, 0x475569, CELL*0.42, 1.75, 0);
    const lm = new THREE.MeshBasicMaterial({ color:0xfff3c4 });
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), lm);
    l1.position.set(-CELL*0.42, 3.5, 0); g.add(l1);
    const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), lm);
    l2.position.set(CELL*0.42, 3.5, 0); g.add(l2);
  }
  else if(type === "sidewalk"){
    addBox(g, CELL*0.94, 0.10, CELL*0.94, 0xb9bec5, 0, 0.05, 0);
  }
  else if(type === "res" || type === "com" || type === "ind"){
    buildConstructionLot(g);
  }
  else if(type === "park"){
    addBox(g, CELL*0.9, 0.08, CELL*0.9, 0x4d7c3a, 0, 0.04, 0);
    for(let i = 0; i < 3; i++){
      const t = makeTree(0.5 + Math.random()*0.3);
      t.position.set((Math.random()-0.5)*CELL*0.5, 0.06, (Math.random()-0.5)*CELL*0.5);
      g.add(t);
    }
    addBox(g, 1.1, 0.14, 0.3, 0x8b5a2b, 0, 0.22, 0.8);
  }
  else if(type === "forest"){
    for(let i = 0; i < 6; i++){
      const t = makeTree(0.7 + Math.random()*0.7);
      t.position.set((Math.random()-0.5)*CELL*0.8, 0, (Math.random()-0.5)*CELL*0.8);
      g.add(t);
    }
  }
  else if(type === "lake" || type === "water"){
    addBox(g, CELL*0.94, 0.08, CELL*0.94, 0x3b82f6, 0, 0.04, 0,
      { roughness:0.12, metalness:0.4, transparent:true, opacity:0.85 });
  }
  else if(type === "power"){
    addBox(g, CELL*0.65, 0.14, CELL*0.65, 0x475569, 0, 0.07, 0);
    addBox(g, 0.22, 5.2, 0.22, 0xe2e8f0, 0, 2.6, 0);
    for(let b = 0; b < 3; b++){
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.10, 0.08),
        new THREE.MeshStandardMaterial({ color:0xe2e8f0 }));
      blade.position.set(0, 5.25, 0);
      blade.rotation.z = (b/3)*Math.PI; g.add(blade);
    }
  }
  else if(type === "service"){
    addBox(g, CELL*0.82, 3.2, CELL*0.82, 0xe2e8f0, 0, 1.6, 0);
    addBox(g, CELL*0.86, 0.16, CELL*0.86, 0xef4444, 0, 3.28, 0);
  }
  else if(type === "house"){
    g.add(makeHouse(1));
  }
  else if(type === "skyscraper"){
    g.add(makeSkyscraper(1));
  }
  else if(type === "busstop"){
    addBox(g, 0.12, 2.2, 0.12, 0x2563eb, 0, 1.1, 0);
    addBox(g, 0.9, 0.16, 0.7, 0x1e40af, 0, 2.2, 0);
  }
  else if(type === "bus"){
    addBox(g, 1.0, 0.85, 2.8, 0xfacc15, 0, 0.55, 0);
    addBox(g, 0.85, 0.35, 2.2, 0x0f172a, 0, 1.05, 0);
  }
  world.add(g);
  cellMeshes[x + "," + z] = g;
}

function removeCellMesh(x, z){
  const key = x + "," + z;
  if(cellMeshes[key]){ world.remove(cellMeshes[key]); delete cellMeshes[key]; }
}

function growBuildings(){
  Object.keys(state.cells).forEach(key => {
    const cell = state.cells[key];
    if(cell.built) return;
    if(cell.type !== "res" && cell.type !== "com" && cell.type !== "ind") return;
    if(Math.random() < 0.14){
      cell.built = true;
      const parts = key.split(",").map(Number);
      const x = parts[0], z = parts[1];
      const cx = -HALF + x*CELL + CELL/2;
      const cz = -HALF + z*CELL + CELL/2;
      const cy = terrainHeight(cx, cz);
      let g = cellMeshes[key];
      if(!g){ g = new THREE.Group(); g.position.set(cx, cy, cz); world.add(g); cellMeshes[key] = g; }
      while(g.children.length > 0) g.remove(g.children[0]);
      if(cell.type === "res") g.add(makeHouse(1));
      else if(cell.type === "com") g.add(makeCommercial(1));
      else g.add(makeIndustry(1));
      updateStats(); renderStats();
      syncTrafficWithCity();
    }
  });
}

/* Vehículos y peatones según población */
const cars = [];
const peds = [];
const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf8fafc, 0xfb923c, 0x1f2937];
let carCount = 0;

function getRoadCells(){
  const arr = [];
  for(const k in state.cells){
    const t = state.cells[k].type;
    if(t === "road" || t === "avenue" || t === "bridge"){
      const p = k.split(",");
      arr.push({ x:+p[0], z:+p[1] });
    }
  }
  return arr;
}

function desiredCars(){
  const pop = state.stats.houses*8;
  const jobs = state.stats.shops*4 + state.stats.factories*6;
  return Math.min(80, Math.floor((pop + jobs) / 6));
}

function syncTrafficWithCity(){
  const targetCars = desiredCars();
  while(carCount < targetCars && getRoadCells().length > 0){
    spawnCarOnNetwork();
  }
  const targetPeds = Math.min(55, state.stats.houses*3);
  while(peds.length < targetPeds){
    const houses = Object.keys(state.cells).filter(k => state.cells[k].type === "res" || state.cells[k].type === "house");
    if(!houses.length) break;
    const hk = houses[Math.floor(Math.random()*houses.length)];
    const p = hk.split(",").map(Number);
    spawnPedestrian(p[0], p[1]);
  }
}

function spawnCarOnNetwork(){
  if(carCount >= 90) return;
  const roads = getRoadCells();
  if(!roads.length) return;
  carCount++;
  const s = roads[Math.floor(Math.random()*roads.length)];
  const cx = -HALF + s.x*CELL + CELL/2;
  const cz = -HALF + s.z*CELL + CELL/2;
  const cy = terrainHeight(cx, cz) + 0.13;
  const g = new THREE.Group();
  const col = carColors[Math.floor(Math.random()*carColors.length)];
  addBox(g, 0.9, 0.28, 2.1, col, 0, 0.22, 0, { roughness:0.35, metalness:0.55 });
  addBox(g, 0.78, 0.24, 0.95, 0x0f172a, 0, 0.47, -0.05, { roughness:0.15, metalness:0.7 });
  const hm = new THREE.MeshBasicMaterial({ color:0xfff8c0 });
  [-0.24, 0.24].forEach(x => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.04), hm);
    h.position.set(x, 0.25, 1.06); g.add(h);
  });
  const tm = new THREE.MeshBasicMaterial({ color:0xff3b3b });
  [-0.24, 0.24].forEach(x => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), tm);
    t.position.set(x, 0.25, -1.06); g.add(t);
  });
  g.position.set(cx, cy, cz);
  g.userData = { cellX:s.x, cellZ:s.z, targetX:s.x, targetZ:s.z,
    dir:Math.random()*Math.PI*2, speed:0.03 + Math.random()*0.03, isBus:false };
  world.add(g);
  cars.push(g);
  pickNextRoad(g);
}

function spawnBusOnNetwork(){
  const roads = getRoadCells();
  if(!roads.length) return;
  const s = roads[Math.floor(Math.random()*roads.length)];
  const cx = -HALF + s.x*CELL + CELL/2;
  const cz = -HALF + s.z*CELL + CELL/2;
  const cy = terrainHeight(cx, cz) + 0.25;
  const g = new THREE.Group();
  addBox(g, 1.0, 0.85, 2.8, 0xfacc15, 0, 0.55, 0, { roughness:0.4, metalness:0.3 });
  addBox(g, 0.85, 0.35, 2.2, 0x0f172a, 0, 1.05, 0);
  g.position.set(cx, cy, cz);
  g.userData = { cellX:s.x, cellZ:s.z, targetX:s.x, targetZ:s.z,
    dir:Math.random()*Math.PI*2, speed:0.025, isBus:true };
  world.add(g);
  cars.push(g);
  pickNextRoad(g);
}

function pickNextRoad(car){
  const cx = car.userData.cellX, cz = car.userData.cellZ;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  const valid = [];
  for(let i = 0; i < 4; i++){
    const nx = cx + dirs[i][0], nz = cz + dirs[i][1];
    const cell = state.cells[nx + "," + nz];
    if(cell && (cell.type === "road" || cell.type === "avenue" || cell.type === "bridge")) valid.push({ x:nx, z:nz });
  }
  if(!valid.length){ car.userData.targetX = cx; car.userData.targetZ = cz; return; }
  const next = valid[Math.floor(Math.random()*valid.length)];
  car.userData.targetX = next.x; car.userData.targetZ = next.z;
  const tx = -HALF + next.x*CELL + CELL/2;
  const tz = -HALF + next.z*CELL + CELL/2;
  car.userData.dir = Math.atan2(tz - car.position.z, tx - car.position.x);
}

function spawnPedestrian(x, z){
  if(peds.length >= 55) return;
  const cx = -HALF + x*CELL + CELL/2 + (Math.random()-0.5)*CELL*0.6;
  const cz = -HALF + z*CELL + CELL/2 + (Math.random()-0.5)*CELL*0.6;
  const cy = terrainHeight(cx, cz) + 0.15;
  const g = new THREE.Group();
  const shirt = [0xf87171, 0x60a5fa, 0x4ade80, 0xfacc15, 0xf472b6][Math.floor(Math.random()*5)];
  addBox(g, 0.24, 0.62, 0.2, shirt, 0, 0.5, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
    new THREE.MeshStandardMaterial({ color:0xfde68a }));
  head.position.y = 0.92; g.add(head);
  g.position.set(cx, cy, cz);
  g.userData = { homeX:x, homeZ:z, dir:Math.random()*Math.PI*2, speed:0.012 + Math.random()*0.015 };
  world.add(g);
  peds.push(g);
}

function updateTraffic(){
  for(let i = 0; i < cars.length; i++){
    const c = cars[i];
    c.position.x += Math.cos(c.userData.dir)*c.userData.speed;
    c.position.z += Math.sin(c.userData.dir)*c.userData.speed;
    c.position.y = terrainHeight(c.position.x, c.position.z) + (c.userData.isBus ? 0.25 : 0.13);
    c.rotation.y = -c.userData.dir + Math.PI/2;
    const tx = -HALF + c.userData.targetX*CELL + CELL/2;
    const tz = -HALF + c.userData.targetZ*CELL + CELL/2;
    if(Math.hypot(tx - c.position.x, tz - c.position.z) < 0.4){
      c.userData.cellX = c.userData.targetX;
      c.userData.cellZ = c.userData.targetZ;
      pickNextRoad(c);
    }
  }
  for(let i = 0; i < peds.length; i++){
    const p = peds[i];
    p.position.x += Math.cos(p.userData.dir)*p.userData.speed;
    p.position.z += Math.sin(p.userData.dir)*p.userData.speed;
    if(Math.random() < 0.02) p.userData.dir += (Math.random()-0.5)*1.5;
    const hx = -HALF + p.userData.homeX*CELL + CELL/2;
    const hz = -HALF + p.userData.homeZ*CELL + CELL/2;
    if(Math.hypot(p.position.x - hx, p.position.z - hz) > CELL*3){
      p.userData.dir = Math.atan2(hz - p.position.z, hx - p.position.x);
    }
    p.position.y = terrainHeight(p.position.x, p.position.z) + 0.15;
  }
}

/* Click para construir */
function handleClick(){
  if(!hoverCell) return;
  const x = hoverCell.x, z = hoverCell.z, key = x + "," + z;
  if(currentTool === "rotate"){
    if(cellMeshes[key]){
      cellMeshes[key].rotation.y += Math.PI/2;
      if(state.cells[key]) state.cells[key].rot = ((state.cells[key].rot || 0) + 1) % 4;
      toast("↻ Girado 90°");
    }
    return;
  }
  if(currentTool === "bulldoze"){
    if(state.cells[key]){
      state.money += Math.floor((COSTS[state.cells[key].type] || 1000)*0.4);
      removeCellMesh(x, z); delete state.cells[key];
      updateStats(); renderStats(); drawMinimap();
      toast("🚜 Demolido");
    }
    return;
  }
  if(state.cells[key]){ toast("⚠️ Celda ocupada"); return; }
  const cost = COSTS[currentTool];
  if(!cost){ toast("⚠️ Herramienta no disponible"); return; }
  if(state.money < cost){ toast("❌ Fondos insuficientes"); return; }
  state.money -= cost;
  const autoBuilt = ["road","avenue","sidewalk","bridge","park","water","lake","power","service","house","skyscraper","forest","busstop","bus"].includes(currentTool);
  state.cells[key] = { type:currentTool, built:autoBuilt, rot:0 };
  createCellMesh(x, z, currentTool);
  if(currentTool === "road" || currentTool === "avenue" || currentTool === "bridge"){ spawnCarOnNetwork(); spawnCarOnNetwork(); }
  if(currentTool === "bus") spawnBusOnNetwork();
  if(currentTool === "sidewalk" || currentTool === "park" || currentTool === "house") spawnPedestrian(x, z);
  updateStats(); renderStats(); drawMinimap();
  syncTrafficWithCity();
}

/* Interfaz y estadísticas */
function updateStats(){
  let h = 0, s = 0, f = 0, r = 0;
  Object.values(state.cells).forEach(c => {
    if(c.type === "road" || c.type === "avenue" || c.type === "bridge" || c.type === "sidewalk") r++;
    if((c.type === "res" || c.type === "house") && c.built) h++;
    if(c.type === "com" && c.built) s++;
    if(c.type === "ind" && c.built) f++;
  });
  state.stats = { houses:h, shops:s, factories:f, roads:r };
}

function renderStats(){
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
  set("ui-money", Math.floor(state.money).toLocaleString("es-ES"));
  set("ui-pop", Math.floor(state.stats.houses*8));
  set("ui-happy", state.happy + "%");
  set("ui-day", state.day);
  set("ui-houses", state.stats.houses);
  set("ui-shops", state.stats.shops);
  set("ui-factories", state.stats.factories);
  set("ui-roads", state.stats.roads);
  set("ui-cars", cars.filter(c => !c.userData.isBus).length);
  set("ui-buses", cars.filter(c => c.userData.isBus).length);
  const rr = document.getElementById("rci-res"); if(rr) rr.style.height = state.demand.res + "%";
  const rc = document.getElementById("rci-com"); if(rc) rc.style.height = state.demand.com + "%";
  const ri = document.getElementById("rci-ind"); if(ri) ri.style.height = state.demand.ind + "%";
}

function simulateDay(){
  const income = state.stats.houses*18 + state.stats.shops*32 + state.stats.factories*45;
  const expenses = state.stats.roads*8 + state.stats.houses*4;
  state.money += income - expenses;
  state.demand.res = Math.max(10, Math.min(100, state.demand.res + (Math.random()*8 - 3)));
  state.demand.com = Math.max(10, Math.min(100, state.demand.com + (Math.random()*8 - 3)));
  state.demand.ind = Math.max(10, Math.min(100, state.demand.ind + (Math.random()*8 - 3)));
  state.day++;
  growBuildings();
  syncTrafficWithCity();
  renderStats();
  drawMinimap();
}

function toast(msg){
  const t = document.getElementById("toast");
  if(!t) return;
  t.textContent = msg; t.classList.add("show");
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove("show"), 2000);
}

function drawMinimap(){
  const c = document.getElementById("minimap-canvas");
  if(!c) return;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1c3a24"; ctx.fillRect(0, 0, c.width, c.height);
  const s = c.width / GRID;
  for(const key in state.cells){
    const p = key.split(",");
    const x = +p[0], z = +p[1];
    const t = state.cells[key].type;
    ctx.fillStyle = t === "road" || t === "avenue" || t === "sidewalk" || t === "bridge" ? "#94a3b8" :
      t === "res" || t === "house" ? "#4ade80" :
      t === "skyscraper" ? "#a78bfa" :
      t === "com" ? "#38bdf8" : t === "ind" ? "#fbbf24" :
      t === "water" || t === "lake" ? "#60a5fa" :
      t === "forest" ? "#15803d" : t === "busstop" ? "#fde047" : "#f472b6";
    ctx.fillRect(x*s, z*s, Math.ceil(s), Math.ceil(s));
  }
}

/* UI */
document.querySelectorAll(".dock-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    if(btn.dataset.tool){
      document.querySelectorAll(".dock-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentTool = btn.dataset.tool;
      updateHoverColor(); return;
    }
    const cat = btn.dataset.cat;
    document.querySelectorAll(".dock-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".tool-category").forEach(c => c.classList.remove("active"));
    const catEl = document.getElementById("cat-" + cat);
    if(catEl) catEl.classList.add("active");
  });
});

document.querySelectorAll(".tool-item").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tool-item").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentTool = btn.dataset.tool;
    updateHoverColor();
    const ht = document.getElementById("hint-title");
    const hd = document.getElementById("hint-desc");
    if(ht) ht.textContent = btn.textContent.trim();
    if(hd) hd.textContent = "Coste: " + (COSTS[currentTool] || 0).toLocaleString("es-ES") + " €";
  });
});

document.querySelectorAll(".sp-btn").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".sp-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    state.speed = parseFloat(b.dataset.speed);
  });
});

document.getElementById("btn-save").addEventListener("click", () => {
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); toast("💾 Partida guardada"); }
  catch(e){ toast("❌ Error al guardar"); }
});

document.getElementById("btn-load").addEventListener("click", () => {
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw){ toast("⚠ No hay partida"); return; }
    const loaded = JSON.parse(raw);
    if(!loaded.cells) return;
    state = loaded;
    while(world.children.length > 0) world.remove(world.children[0]);
    for(const k in cellMeshes) delete cellMeshes[k];
    cars.length = 0; peds.length = 0; carCount = 0;
    for(const key in state.cells){
      const p = key.split(",");
      createCellMesh(+p[0], +p[1], state.cells[key].type);
    }
    updateStats(); renderStats(); drawMinimap();
    toast("📂 Partida cargada");
  }catch(e){ toast("❌ Error al cargar"); }
});

document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type:"application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "metropolis_partida.json"; a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("btn-reset").addEventListener("click", () => {
  if(confirm("¿Reiniciar la ciudad?")){
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  }
});

/* Bucle principal */
let lastTime = performance.now(), acc = 0;
function animate(now){
  requestAnimationFrame(animate);
  const dt = now - lastTime; lastTime = now;
  if(state.speed > 0){
    acc += dt * state.speed;
    while(acc >= 3000){ acc -= 3000; simulateDay(); }
  }
  waterTex.offset.y = (waterTex.offset.y + 0.0008) % 1;
  updateTraffic();
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

renderStats(); drawMinimap(); animate(performance.now());
