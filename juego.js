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
  const cx = -H
