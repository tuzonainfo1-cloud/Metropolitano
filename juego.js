"use strict";

const GRID = 48, CELL = 4, HALF = GRID * CELL / 2;
const SAVE_KEY = "metropolis_real_v5";

const COSTS = {
  road:1500, avenue:3200, sidewalk:600,
  res:1500, house:1200, skyscraper:9000,
  com:2000, ind:2500, park:800,
  water:1200, power:3200, service:4200,
  busstop:800, bus:2500
};

let state = {
  money:80000, day:1, happy:78,
  demand:{res:60, com:40, ind:50},
  cells:{}, stats:{houses:0, shops:0, factories:0, roads:0},
  speed:1
};

const app = document.getElementById("app");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x82b9e8);
scene.fog = new THREE.Fog(0x9ad0f0, 140, 420);

const camera = new THREE.PerspectiveCamera(48, innerWidth/innerHeight, 0.1, 1600);
camera.position.set(85, 55, 85);

const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdce9ff, 0x3b4a2f, 1.0));
const sun = new THREE.DirectionalLight(0xfff4da, 2.2);
sun.position.set(120, 170, 90);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
scene.add(sun);
scene.add(new THREE.DirectionalLight(0x99c2ff, 0.45));

/* Terreno */
function hash(x, z){
  const n = Math.sin(x*12.9898 + z*78.233)*43758.5453;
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
  return Math.sin(z*0.025)*34 + Math.cos(z*0.05)*9;
}
function terrainHeight(x, z){
  let h = noise(x*0.018+10, z*0.018+10)*16 + noise(x*0.05+20, z*0.05+20)*6 + noise(x*0.13, z*0.13)*2;
  const dist = Math.sqrt(x*x + z*z);
  const flat = Math.max(0, Math.min(1, (dist - 40)/38));
  h = (h - 9) * flat;
  const rc = riverCenterX(z);
  const dRiver = Math.abs(x - rc);
  if(dRiver < 14){
    const t = Math.max(0, 1 - dRiver/14);
    h -= t*t*2.4;
  }
  return h;
}

const grassCv = document.createElement("canvas");
grassCv.width = 512; grassCv.height = 512;
const gctx = grassCv.getContext("2d");
gctx.fillStyle = "#3d5a2a"; gctx.fillRect(0, 0, 512, 512);
for(let i = 0; i < 16000; i++){
  gctx.fillStyle = "rgb(" + (28+Math.random()*25) + "," + (58+Math.random()*48) + "," + (24+Math.random()*20) + ")";
  gctx.fillRect(Math.random()*512, Math.random()*512, 2, 2);
}
const grassTex = new THREE.CanvasTexture(grassCv);
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
grassTex.repeat.set(14, 14);

const terrainGeo = new THREE.PlaneGeometry(GRID*CELL, GRID*CELL, 110, 110);
terrainGeo.rotateX(-Math.PI/2);
const posA = terrainGeo.attributes.position;
const cols = [];
for(let i = 0; i < posA.count; i++){
  const x = posA.getX(i), z = posA.getZ(i);
  const h = terrainHeight(x, z);
  posA.setY(i, h);
  const rc = riverCenterX(z);
  const dRiver = Math.abs(x - rc);
  if(dRiver < 9){ cols.push(0.22, 0.34, 0.5); }
  else if(dRiver < 13){ cols.push(0.55, 0.5, 0.34); }
  else {
    const k = 0.6 + h*0.012;
    cols.push(k, k+0.08, k*0.62);
  }
}
terrainGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
terrainGeo.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({map:grassTex, vertexColors:true, roughness:0.95})
);
terrain.receiveShadow = true; terrain.castShadow = true;
scene.add(terrain);

/* Río: agua plana animada siguiendo el cauce */
const waterCv = document.createElement("canvas");
waterCv.width = 256; waterCv.height = 256;
const wctx = waterCv.getContext("2d");
wctx.fillStyle = "#2563a8"; wctx.fillRect(0, 0, 256, 256);
for(let i = 0; i < 800; i++){
  wctx.fillStyle = "rgba(255,255,255," + (0.04 + Math.random()*0.12) + ")";
  wctx.fillRect(Math.random()*256, Math.random()*256, 8 + Math.random()*16, 1.5);
}
const waterTex = new THREE.CanvasTexture(waterCv);
waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
waterTex.repeat.set(4, 20);

const riverGeo = new THREE.PlaneGeometry(GRID*CELL, GRID*CELL, 80, 80);
riverGeo.rotateX(-Math.PI/2);
const rp = riverGeo.attributes.position;
for(let i = 0; i < rp.count; i++){
  const x = rp.getX(i), z = rp.getZ(i);
  const rc = riverCenterX(z);
  const d = Math.abs(x - rc);
  if(d < 13) rp.setY(i, terrainHeight(x, z) + 1.0);
  else rp.setY(i, -999);
}
riverGeo.computeVertexNormals();
const riverMesh = new THREE.Mesh(
  riverGeo,
  new THREE.MeshStandardMaterial({map:waterTex, color:0x3b82f6, roughness:0.15, metalness:0.5, transparent:true, opacity:0.85})
);
scene.add(riverMesh);

/* Montañas */
for(let i = 0; i < 26; i++){
  const a = (i/26)*Math.PI*2;
  const d = 310 + Math.random()*110;
  const h = 90 + Math.random()*120;
  const geo = new THREE.ConeGeometry(55 + Math.random()*45, h, 7);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color:0x6b7d8a, roughness:1}));
  m.position.set(Math.cos(a)*d, h/2 - 14, Math.sin(a)*d);
  scene.add(m);
}

/* Árboles */
function makeTree(scale){
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 6),
    new THREE.MeshStandardMaterial({color:0x4b2e16}));
  t.position.y = 0.45; g.add(t);
  const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1),
    new THREE.MeshStandardMaterial({color:0x1f5e2a}));
  f.position.y = 1.35; f.castShadow = true; g.add(f);
  g.scale.setScalar(scale || 1);
  return g;
}
const trees = new THREE.Group();
for(let i = 0; i < 240; i++){
  const x = (Math.random()-0.5)*GRID*CELL*0.94;
  const z = (Math.random()-0.5)*GRID*CELL*0.94;
  if(Math.sqrt(x*x + z*z) < 38) continue;
  if(Math.abs(x - riverCenterX(z)) < 16) continue;
  const t = makeTree(0.6 + Math.random());
  t.position.set(x, terrainHeight(x, z), z);
  trees.add(t);
}
scene.add(trees);

const world = new THREE.Group();
scene.add(world);

const hoverMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(CELL*0.94, CELL*0.94),
  new THREE.MeshBasicMaterial({color:0x38bdf8, transparent:true, opacity:0.55})
);
hoverMesh.rotation.x = -Math.PI/2;
hoverMesh.visible = false;
scene.add(hoverMesh);

/* Cámara orbital */
const orbit = {target:new THREE.Vector3(0,0,0), theta:Math.PI/4, phi:Math.PI/3.2, radius:95,
  dragging:false, panning:false, lastX:0, lastY:0, wasDrag:false};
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
  orbit.radius = Math.max(25, Math.min(200, orbit.radius + e.deltaY*0.05));
  updateCamera();
}, {passive:false});

/* Hover y click */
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
  const tc = {road:0x94a3b8, avenue:0xcbd5e1, sidewalk:0xe2e8f0, res:0x4ade80,
    house:0xfbcfe8, skyscraper:0xa78bfa, com:0x38bdf8, ind:0xfbbf24, park:0x34d399,
    water:0x60a5fa, power:0xfde047, service:0xf472b6, busstop:0xfde047, bus:0x60a5fa, bulldoze:0xf87171};
  hoverMesh.material.color.setHex(tc[currentTool] || 0x38bdf8);
}

/* Construcción */
const cellMeshes = {};
function addBox(parent, w, h, d, color, x, y, z, opts){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial(Object.assign({color, roughness:0.85}, opts || {})));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

function buildConstructionLot(g){
  addBox(g, CELL*0.88, 0.08, CELL*0.88, 0x8b7355, 0, 0.04, 0);
  addBox(g, CELL*0.88, 0.20, 0.06, 0xd97706, 0, 0.15, CELL*0.44);
  addBox(g, CELL*0.88, 0.20, 0.06, 0xd97706, 0, 0.15, -CELL*0.44);
  addBox(g, 0.06, 0.20, CELL*0.88, 0xd97706, CELL*0.44, 0.15, 0);
  addBox(g, 0.06, 0.20, CELL*0.88, 0xd97706, -CELL*0.44, 0.
