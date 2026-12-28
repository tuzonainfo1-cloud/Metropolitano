"use strict";

/* ============================================================
   METRÓPOLIS JS v2 — Motor 3D con relieve, río y vida urbana
   ============================================================ */
const GRID = 48;
const CELL = 4;
const HALF = GRID * CELL / 2;
const SAVE_KEY = "metropolis_js_v4";

let state = {
  money: 80000, day: 1, happy: 78,
  demand: { res: 60, com: 40, ind: 50 },
  cells: {},
  stats: { houses:0, shops:0, factories:0, roads:0 },
  speed: 1
};

/* --- Escena y render --- */
const app = document.getElementById("app");
const scene = new THREE.Scene();

// Cielo con degradado
const skyCanvas = document.createElement("canvas");
skyCanvas.width = 2; skyCanvas.height = 256;
const skyCtx = skyCanvas.getContext("2d");
const grad = skyCtx.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0, "#1e3a8a");
grad.addColorStop(0.45, "#60a5fa");
grad.addColorStop(0.75, "#fbbf24");
grad.addColorStop(1, "#fef3c7");
skyCtx.fillStyle = grad;
skyCtx.fillRect(0, 0, 2, 256);
scene.background = new THREE.CanvasTexture(skyCanvas);
scene.fog = new THREE.Fog(0x9ad0f0, 110, 320);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 800);
camera.position.set(70, 55, 70);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x3a5a40, 1.0));
const sun = new THREE.DirectionalLight(0xfff2d0, 1.7);
sun.position.set(80, 120, 60);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.left = -120;
sun.shadow.camera.right = 120;
sun.shadow.camera.top = 120;
sun.shadow.camera.bottom = -120;
scene.add(sun);

/* --- Terreno con relieve --- */
function hash(x, z){
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
function smoothNoise(x, z){
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a * (1 - ux) * (1 - uz) + b * ux * (1 - uz) + c * (1 - ux) * uz + d * ux * uz;
}
function terrainHeight(x, z){
  let h = 0;
  h += smoothNoise(x * 0.03 + 10, z * 0.03 + 10) * 9;
  h += smoothNoise(x * 0.08 + 20, z * 0.08 + 20) * 3;
  h += smoothNoise(x * 0.16, z * 0.16) * 1.2;
  const dist = Math.sqrt(x * x + z * z);
  const flat = Math.max(0, Math.min(1, (dist - 34) / 26));
  return (h - 5) * flat;
}

const terrainGeo = new THREE.PlaneGeometry(GRID * CELL, GRID * CELL, 70, 70);
terrainGeo.rotateX(-Math.PI / 2);
const posAttr = terrainGeo.attributes.position;
for(let i = 0; i < posAttr.count; i++){
  const x = posAttr.getX(i), z = posAttr.getZ(i);
  posAttr.setY(i, terrainHeight(x, z));
}
terrainGeo.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({ color: 0x3d7a45, roughness: 0.95 })
);
terrain.receiveShadow = true;
terrain.castShadow = true;
scene.add(terrain);

/* --- Río --- */
const riverPts = [];
for(let t = 0; t <= 1; t += 0.05){
  const z = -HALF + t * GRID * CELL;
  const x = Math.sin(t * Math.PI * 2) * 30 + Math.cos(t * Math.PI * 4) * 8;
  riverPts.push(new THREE.Vector3(x, terrainHeight(x, z) + 0.25, z));
}
const river = new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(riverPts), 90, 4, 8, false),
  new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.88 })
);
scene.add(river);

/* --- Árboles --- */
function makeTree(){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x5b3a1e })
  );
  trunk.position.y = 0.6;
  g.add(trunk);
  const foliage = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 7, 5),
    new THREE.MeshStandardMaterial({ color: 0x166534 })
  );
  foliage.position.y = 1.6;
  g.add(foliage);
  return g;
}

const treesGroup = new THREE.Group();
for(let i = 0; i < 160; i++){
  const x = (Math.random() - 0.5) * GRID * CELL * 0.95;
  const z = (Math.random() - 0.5) * GRID * CELL * 0.95;
  if(Math.sqrt(x * x + z * z) < 32) continue;
  const tree = makeTree();
  tree.position.set(x, terrainHeight(x, z), z);
  tree.scale.setScalar(0.7 + Math.random() * 0.9);
  treesGroup.add(tree);
}
scene.add(treesGroup);

/* --- Mundo y hover --- */
const world = new THREE.Group();
scene.add(world);

const hoverMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(CELL * 0.94, CELL * 0.94),
  new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55 })
);
hoverMesh.rotation.x = -Math.PI / 2;
hoverMesh.visible = false;
scene.add(hoverMesh);

/* --- Cámara orbital --- */
const orbit = {
  target: new THREE.Vector3(0, 0, 0),
  theta: Math.PI / 4, phi: Math.PI / 3.2, radius: 95,
  dragging: false, panning: false, lastX: 0, lastY: 0, wasDrag: false
};
function updateCamera(){
  camera.position.x = orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta);
  camera.position.z = orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta);
  camera.position.y = orbit.target.y + orbit.radius * Math.cos(orbit.phi);
  camera.lookAt(orbit.target);
}
updateCamera();

renderer.domElement.addEventListener("mousedown", e => {
  if(e.button === 0) orbit.dragging = true;
  else if(e.button === 2 || e.button === 1) orbit.panning = true;
  orbit.lastX = e.clientX; orbit.lastY = e.clientY; orbit.wasDrag = false;
});
renderer.domElement.addEventListener("contextmenu", e => e.preventDefault());

window.addEventListener("mousemove", e => {
  const dx = e.clientX - orbit.lastX, dy = e.clientY - orbit.lastY;
  if(orbit.dragging){
    if(Math.abs(dx) > 3 || Math.abs(dy) > 3){
      orbit.theta -= dx * 0.008;
      orbit.phi = Math.max(0.25, Math.min(1.38, orbit.phi - dy * 0.008));
      updateCamera();
      orbit.wasDrag = true;
    }
  } else if(orbit.panning){
    const panSpeed = orbit.radius * 0.0016;
    const right = new THREE.Vector3(), up = new THREE.Vector3();
    camera.getWorldDirection(up);
    right.crossVectors(camera.up, up).normalize();
    const forward = new THREE.Vector3().crossVectors(right, camera.up).normalize();
    orbit.target.addScaledVector(right, -dx * panSpeed);
    orbit.target.addScaledVector(forward, dy * panSpeed);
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

renderer.domElement.addEventListener("wheel", e => {
  e.preventDefault();
  orbit.radius = Math.max(25, Math.min(200, orbit.radius + e.deltaY * 0.05));
  updateCamera();
}, { passive: false });

/* --- Raycast y hover --- */
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoverCell = null;

function updateHover(e){
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects([terrain, river], true);
  if(!hits.length){ hoverMesh.visible = false; hoverCell = null; return; }
  const p = hits[0].point;
  const x = Math.floor((p.x + HALF) / CELL);
  const z = Math.floor((p.z + HALF) / CELL);
  if(x < 0 || x >= GRID || z < 0 || z >= GRID){ hoverMesh.visible = false; hoverCell = null; return; }
  hoverCell = { x, z };
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  hoverMesh.position.set(cx, terrainHeight(cx, cz) + 0.15, cz);
  hoverMesh.visible = true;
  const tc = { road:0x94a3b8, res:0x4ade80, house:0xfbcfe8, skyscraper:0xa78bfa,
    com:0x38bdf8, ind:0xfbbf24, park:0x34d399, water:0x60a5fa, power:0xfde047,
    service:0xf472b6, bulldoze:0xf87171 };
  hoverMesh.material.color.setHex(tc[currentTool] || 0x22c55e);
}

/* --- Herramientas --- */
let currentTool = "road";
document.querySelectorAll(".tool").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tool").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentTool = btn.dataset.tool;
  });
});

const COSTS = { road:2000, res:1500, house:1200, skyscraper:8000, com:2000, ind:2500,
  park:800, water:1200, power:3000, service:4000 };
const cellMeshes = {};
let carCount = 0;

/* --- Click en el mapa --- */
function handleClick(){
  if(!hoverCell) return;
  const { x, z } = hoverCell;
  const key = x + "," + z;
  if(currentTool === "bulldoze"){
    if(state.cells[key]){
      const cell = state.cells[key];
      state.money += Math.floor((COSTS[cell.type] || 1000) * 0.4);
      removeCellMesh(x, z);
      delete state.cells[key];
      updateStats(); renderStats();
    }
    return;
  }
  if(state.cells[key]){ toast("⚠️ Celda ocupada"); return; }
  const cost = COSTS[currentTool];
  if(state.money < cost){ toast("❌ Fondos insuficientes"); return; }
  state.money -= cost;
  state.cells[key] = {
    type: currentTool,
    built: (currentTool === "road" || currentTool === "park" || currentTool === "water" ||
            currentTool === "power" || currentTool === "service" || currentTool === "house" ||
            currentTool === "skyscraper")
  };
  createCellMesh(x, z, currentTool);
  if(currentTool === "road") spawnCar(x, z);
  updateStats(); renderStats();
}

/* --- Mallas por celda --- */
function createCellMesh(x, z, type){
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  if(type === "road"){
    const r = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.96, 0.16, CELL * 0.96),
      new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 })
    );
    r.position.y = 0.08; g.add(r);
    const l = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.08, 0.02, CELL * 0.5),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    l.position.y = 0.17; g.add(l);
  }
  else if(type === "park"){
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.9, 0.12, CELL * 0.9),
      new THREE.MeshStandardMaterial({ color: 0x4ade80 })
    );
    base.position.y = 0.06; g.add(base);
    for(let i = 0; i < 3; i++){
      const t = makeTree();
      t.position.set((Math.random() - 0.5) * CELL * 0.5, 0.1, (Math.random() - 0.5) * CELL * 0.5);
      t.scale.setScalar(0.6 + Math.random() * 0.4);
      g.add(t);
    }
  }
  else if(type === "water"){
    const w = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.95, 0.1, CELL * 0.95),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
    );
    w.position.y = 0.05; g.add(w);
  }
  else if(type === "power"){
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.7, 0.25, CELL * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x475569 })
    );
    b.position.y = 0.12; g.add(b);
    const t = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.25, 3.6, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    t.position.y = 2.0; g.add(t);
    const fan = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.18, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xfde047 })
    );
    fan.position.y = 3.8; g.add(fan);
  }
  else if(type === "service"){
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.85, 2.4, CELL * 0.85),
      new THREE.MeshStandardMaterial({ color: 0xf472b6 })
    );
    b.position.y = 1.2; g.add(b);
  }
  else if(type === "house"){
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.65, 1.8, CELL * 0.65),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
    );
    b.position.y = 0.9; g.add(b);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(CELL * 0.48, 1.0, 4),
      new THREE.MeshStandardMaterial({ color: 0xb45309 })
    );
    roof.position.y = 2.3; roof.rotation.y = Math.PI / 4; g.add(roof);
  }
  else if(type === "skyscraper"){
    const h = 8 + Math.random() * 6;
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.65, h, CELL * 0.65),
      new THREE.MeshStandardMaterial({ color: 0x6d28d9 })
    );
    b.position.y = h / 2; g.add(b);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.4, 1.2, CELL * 0.4),
      new THREE.MeshStandardMaterial({ color: 0x312e81 })
    );
    top.position.y = h + 0.6; g.add(top);
  }
  else {
    const zc = { res:0x4ade80, com:0x38bdf8, ind:0xfbbf24 }[type];
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.9, 0.08, CELL * 0.9),
      new THREE.MeshStandardMaterial({ color: zc, transparent: true, opacity: 0.45 })
    );
    m.position.y = 0.04; g.add(m);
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
    if(cell.built || (cell.type !== "res" && cell.type !== "com" && cell.type !== "ind")) return;
    if(Math.random() < 0.14){
      cell.built = true;
      const [x,z] = key.split(",").map(Number);
      const cx = -HALF + x * CELL + CELL / 2;
      const cz = -HALF + z * CELL + CELL / 2;
      const cy = terrainHeight(cx, cz);
      const h = 2 + Math.random() * 5;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(CELL * 0.72, h, CELL * 0.72),
        new THREE.MeshStandardMaterial({
          color: cell.type === "res" ? 0xe8dcc7 : cell.type === "com" ? 0x4b6b8a : 0x8a6f4b
        })
      );
      mesh.position.set(cx, cy + h / 2, cz);
      mesh.castShadow = true;
      world.add(mesh);
      updateStats(); renderStats();
    }
  });
}

/* --- Vehículos --- */
const cars = [];
const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf8fafc, 0xfb923c];
function spawnCar(x, z){
  if(carCount >= 55) return;
  carCount++;
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz) + 0.25;
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 2.2),
    new THREE.MeshStandardMaterial({ color: carColors[Math.floor(Math.random() * carColors.length)] })
  );
  body.position.y = 0.4; g.add(body);
  g.position.set(cx, cy, cz);
  g.userData = { dir: Math.random() * Math.PI * 2, speed: 0.04 + Math.random() * 0.05 };
  world.add(g);
  cars.push(g);
}

function updateCars(){
  cars.forEach(c => {
    c.position.x += Math.cos(c.userData.dir) * c.userData.speed;
    c.position.z += Math.sin(c.userData.dir) * c.userData.speed;
    if(Math.abs(c.position.x) > HALF || Math.abs(c.position.z) > HALF) c.userData.dir += Math.PI;
    c.position.y = terrainHeight(c.position.x, c.position.z) + 0.25;
  });
}

/* --- Estadísticas --- */
function updateStats(){
  let h = 0, s = 0, f = 0, r = 0;
  Object.values(state.cells).forEach(c => {
    if(c.type === "road") r++;
    if(c.type === "res" && c.built) h++;
    if(c.type === "com" && c.built) s++;
    if(c.type === "ind" && c.built) f++;
  });
  state.stats = { houses: h, shops: s, factories: f, roads: r };
}

function renderStats(){
  document.getElementById("ui-money").textContent = Math.floor(state.money).toLocaleString("es-ES");
  document.getElementById("ui-pop").textContent = Math.floor(state.stats.houses * 8);
  document.getElementById("ui-happy").textContent = state.happy + "%";
  document.getElementById("ui-day").textContent = state.day;
  document.getElementById("ui-houses").textContent = state.stats.houses;
  document.getElementById("ui-shops").textContent = state.stats.shops;
  document.getElementById("ui-factories").textContent = state.stats.factories;
  document.getElementById("ui-roads").textContent = state.stats.roads;
  document.getElementById("ui-cars").textContent = cars.length;
  document.getElementById("bar-res").style.width = state.demand.res + "%";
  document.getElementById("bar-com").style.width = state.demand.com + "%";
  document.getElementById("bar-ind").style.width = state.demand.ind + "%";
}

function simulateDay(){
  const income = state.stats.houses * 18 + state.stats.shops * 32 + state.stats.factories * 45;
  const expenses = state.stats.roads * 8 + state.stats.houses * 4;
  state.money += income - expenses;
  state.day++;
  growBuildings();
  renderStats();
}

function toast(msg){
  const t = document.getElementById("toast");
  if(!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove("show"), 2000);
}

/* --- Minimapa --- */
function drawMinimap(){
  const c = document.getElementById("minimap-canvas");
  if(!c) return;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#132a1a";
  ctx.fillRect(0, 0, c.width, c.height);
  const s = c.width / GRID;
  Object.keys(state.cells).forEach(key => {
    const [x, z] = key.split(",").map(Number);
    const t = state.cells[key].type;
    ctx.fillStyle = t === "road" ? "#94a3b8" :
                    t === "res" ? "#4ade80" :
                    t === "com" ? "#38bdf8" :
                    t === "ind" ? "#fbbf24" :
                    t === "water" ? "#60a5fa" : "#f472b6";
    ctx.fillRect(x * s, z * s, Math.ceil(s), Math.ceil(s));
  });
}

/* --- Botones --- */
document.getElementById("btn-save").addEventListener("click", () => {
  try{
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    toast("💾 Partida guardada");
  }catch(e){ toast("❌ Error al guardar"); }
});
document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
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
document.querySelectorAll(".speed-btn").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".speed-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    state.speed = parseFloat(b.dataset.speed);
  });
});

/* --- Bucle de animación --- */
let lastTime = performance.now(), acc = 0;
function animate(now){
  requestAnimationFrame(animate);
  const dt = now - lastTime;
  lastTime = now;
  if(state.speed > 0){
    acc += dt * state.speed;
    while(acc >= 3000){ acc -= 3000; simulateDay(); }
  }
  updateCars();
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* --- Arranque --- */
renderStats();
drawMinimap();
setInterval(drawMinimap, 1500);
animate(performance.now());
