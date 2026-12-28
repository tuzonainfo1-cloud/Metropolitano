"use strict";

/* Cámara orbital */
const orbit = { target:new THREE.Vector3(0,0,0), theta:Math.PI/4, phi:Math.PI/3.2,
  radius:95, dragging:false, panning:false, lastX:0, lastY:0, wasDrag:false };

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
  hoverMesh.material.color.setHex(toolColor(state.tool));
}

function toolColor(t){
  const m = { road:0x94a3b8, avenue:0xcbd5e1, sidewalk:0xe2e8f0, bridge:0x78716c,
    rotate:0xfacc15, res:0x4ade80, com:0x38bdf8, ind:0xfbbf24, house:0xfbcfe8,
    skyscraper:0xa78bfa, park:0x34d399, forest:0x22c55e, water:0x60a5fa,
    power:0xfde047, service:0xf472b6, busstop:0xfde047, bulldoze:0xf87171 };
  return m[t] || 0x38bdf8;
}

/* Bloque de utilidades para construir */
const cellMeshes = {};

function addBox(parent, w, h, d, color, x, y, z, opts){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness:0.85 }, opts || {})));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

function makeHouse(scale){
  const g = new THREE.Group();
  const w = CELL*0.58*scale;
  addBox(g, w, 1.7*scale, w, 0xf5e6c8, 0, 0.85*scale, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w*0.76, 0.85*scale, 4),
    new THREE.MeshStandardMaterial({ color:0x9a3412 }));
  roof.position.y = 2.15*scale; roof.rotation.y = Math.PI/4;
  roof.castShadow = true; g.add(roof);
  addBox(g, 0.35*scale, 0.3*scale, 0.06, 0xfef08a, 0, 1.1*scale, w/2 + 0.02);
  addBox(g, w*1.1, 0.06, w*1.1, 0x4d7c3a, 0, 0.03, 0);
  return g;
}

function makeCommercial(scale){
  const g = new THREE.Group();
  const w = CELL*0.68*scale, h = 3.0*scale;
  addBox(g, w, h, w, 0x4a7aa5, 0, h/2, 0);
  addBox(g, w*1.05, 0.18, w*1.05, 0x1e3a5f, 0, h + 0.09, 0);
  addBox(g, w*0.65, 0.65, 0.06, 0x7dd3fc, 0, 1.05, w/2 + 0.02, { roughness:0.15, metalness:0.4 });
  addBox(g, w*0.5, 0.14, 0.45, 0xef4444, 0, 2.45, w/2 + 0.12);
  return g;
}

function makeIndustry(scale){
  const g = new THREE.Group();
  const w = CELL*0.7*scale, h = 2.2*scale;
  addBox(g, w, h, w, 0x8a6f4b, 0, h/2, 0);
  addBox(g, w, 0.18, w, 0x57534e, 0, h + 0.09, 0);
  addBox(g, 0.24*scale, 2.6*scale, 0.24*scale, 0x78716c, w*0.24, h + 1.3, 0);
  return g;
}

function makeSkyscraper(scale){
  const g = new THREE.Group();
  const w = CELL*0.58*scale, h = (8 + Math.random()*6)*scale;
  addBox(g, w, h, w, 0x6b7c93, 0, h/2, 0);
  for(let k = 1; k < Math.floor(h/1.0); k++){
    const winMat = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xfef08a : 0x38bdf8 });
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(w*0.78, 0.11, 0.04), winMat);
    w1.position.set(0, k*1.0, w/2 + 0.02); g.add(w1);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, w*0.78), winMat);
    w2.position.set(w/2 + 0.02, k*1.0, 0); g.add(w2);
  }
  addBox(g, w*0.6, 0.85, w*0.6, 0x334155, 0, h + 0.42, 0);
  addBox(g, 0.08, 1.7, 0.08, 0x94a3b8, 0, h + 1.7, 0);
  return g;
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

function createCellMesh(x, z, type){
  const cx = -HALF + x*CELL + CELL/2;
  const cz = -HALF + z*CELL + CELL/2;
  const cy = terrainHeight(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  if(type === "road" || type === "avenue" || type === "bridge"){
    const wide = type === "avenue";
    addBox(g, CELL*0.96, 0.10, CELL*0.96, 0x2e3238, 0, 0.05, 0);
    addBox(g, 0.42, 0.12, CELL*0.96, 0xb9bec5, -CELL*0.42, 0.06, 0);
    addBox(g, 0.42, 0.12, CELL*0.96, 0xb9bec5, CELL*0.42, 0.06, 0);
    const dashMat = new THREE.MeshBasicMaterial({ color:0xf8fafc });
    for(let k = -1; k <= 1; k += 2){
      const d = new THREE.Mesh(new THREE.BoxGeometry(wide ? 0.1 : 0.08, 0.015, CELL*0.3), dashMat);
      d.position.set(0, 0.11, k*CELL*0.25); g.add(d);
    }
    for(let k = -1; k <= 1; k += 2){
      const zc = k*CELL*0.47;
      for(let j = -1; j <= 1; j++){
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.28), dashMat);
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
    addBox(g, CELL*0.94, 0.12, CELL*0.94, 0xd6d3ce, 0, 0.06, 0);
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
  else if(type === "water"){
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
    }
  });
}

/* Vehículos y peatones */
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
  return Math.min(70, Math.floor((pop + jobs) / 8));
}

function syncTraffic(){
  const roads = getRoadCells();
  const target = roads.length ? desiredCars() : 0;
  while(carCount > target && cars.length){
    const c = cars.pop(); world.remove(c); carCount--;
  }
  while(carCount < target) spawnCar();

  const targetPeds = Math.min(45, state.stats.houses*3);
  while(peds.length > targetPeds){
    const p = peds.pop(); world.remove(p);
  }
  const homes = Object.keys(state.cells).filter(k => {
    const c = state.cells[k];
    return (c.type === "res" || c.type === "house") && c.built;
  });
  while(peds.length < targetPeds && homes.length){
    const hk = homes[Math.floor(Math.random()*homes.length)];
    const p = hk.split(",").map(Number);
    spawnPed(p[0], p[1]);
  }
}

function spawnCar(){
  if(carCount >= 80) return;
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
    dir:Math.random()*Math.PI*2, speed:0.03 + Math.random()*0.03 };
  world.add(g); cars.push(g); pickNextRoad(g);
}

function spawnPed(x, z){
  if(peds.length >= 50) return;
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
  world.add(g); peds.push(g);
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

function updateTraffic(){
  for(let i = 0; i < cars.length; i++){
    const c = cars[i];
    c.position.x += Math.cos(c.userData.dir)*c.userData.speed;
    c.position.z += Math.sin(c.userData.dir)*c.userData.speed;
    c.position.y = terrainHeight(c.position.x, c.position.z) + 0.13;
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
  const tool = state.tool;

  if(tool === "rotate"){
    if(cellMeshes[key]){
      cellMeshes[key].rotation.y += Math.PI/2;
      if(state.cells[key]) state.cells[key].rot = ((state.cells[key].rot || 0) + 1) % 4;
      toast("↻ Girado 90°");
    }
    return;
  }
  if(tool === "bulldoze"){
    if(state.cells[key]){
      state.money += Math.floor((COSTS[state.cells[key].type] || 1000)*0.4);
      removeCellMesh(x, z); delete state.cells[key];
      updateStats(); renderStats(); drawMinimap(); syncTraffic();
      toast("🚜 Demolido");
    }
    return;
  }
  if(state.cells[key]){ toast("⚠️ Celda ocupada"); return; }
  const cost = COSTS[tool] || 0;
  if(state.money < cost){ toast("❌ Fondos insuficientes"); return; }
  state.money -= cost;
  const autoBuilt = ["road","avenue","sidewalk","bridge","park","water","power","service","house","skyscraper","forest","busstop"].includes(tool);
  state.cells[key] = { type:tool, built:autoBuilt, rot:0 };
  createCellMesh(x, z, tool);
  if(tool === "sidewalk" || tool === "park" || tool === "house") spawnPed(x, z);
  updateStats(); renderStats(); drawMinimap(); syncTraffic();
}

/* Estadísticas */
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
  set("ui-h", state.stats.houses);
  set("ui-s", state.stats.shops);
  set("ui-f", state.stats.factories);
  set("ui-r", state.stats.roads);
  set("ui-c", cars.length);
  set("ui-p", peds.length);
  const rr = document.getElementById("r-res"); if(rr) rr.style.height = state.demand.res + "%";
  const rc = document.getElementById("r-com"); if(rc) rc.style.height = state.demand.com + "%";
  const ri = document.getElementById("r-ind"); if(ri) ri.style.height = state.demand.ind + "%";
}

function simulateDay(){
  const income = state.stats.houses*18 + state.stats.shops*32 + state.stats.factories*45;
  const expenses = state.stats.roads*8 + state.stats.houses*4;
  state.money += income - expenses;
  state.demand.res = Math.max(10, Math.min(100, state.demand.res + (Math.random()*8 - 3)));
  state.demand.com = Math.max(10, Math.min(100, state.demand.com + (Math.random()*8 - 3)));
  state.demand.ind = Math.max(10, Math.min(100, state.demand.ind + (Math.random()*8 - 3)));
  state.day++;
  growBuildings(); syncTraffic(); renderStats(); drawMinimap();
}

function toast(msg){
  const t = document.getElementById("toast");
  if(!t) return;
  t.textContent = msg; t.classList.add("on");
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove("on"), 1800);
}

function drawMinimap(){
  const c = document.getElementById("mm");
  if(!c) return;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1a3320"; ctx.fillRect(0, 0, c.width, c.height);
  const s = c.width / GRID;
  for(const key in state.cells){
    const p = key.split(",");
    const x = +p[0], z = +p[1];
    const t = state.cells[key].type;
    ctx.fillStyle = t === "road" || t === "avenue" || t === "sidewalk" || t === "bridge" ? "#94a3b8" :
      t === "res" || t === "house" ? "#4ade80" :
      t === "skyscraper" ? "#a78bfa" :
      t === "com" ? "#38bdf8" : t === "ind" ? "#fbbf24" :
      t === "water" ? "#60a5fa" : t === "forest" ? "#15803d" :
      t === "busstop" ? "#fde047" : "#f472b6";
    ctx.fillRect(x*s, z*s, Math.ceil(s), Math.ceil(s));
  }
}

/* Botones */
function setTool(tool, label){
  state.tool = tool;
  hoverMesh.material.color.setHex(toolColor(tool));
  const h = document.getElementById("hint");
  if(h) h.textContent = (label || tool) + " · Coste: " + (COSTS[tool] || 0).toLocaleString("es-ES") + " €";
}

document.querySelectorAll(".main-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    if(btn.dataset.tool){
      document.querySelectorAll(".main-btn").forEach(b => b.classList.remove("on"));
      btn.classList.add("on");
      setTool(btn.dataset.tool, btn.textContent.trim());
      return;
    }
    document.querySelectorAll(".main-btn").forEach(b => b.classList.remove("on"));
    btn.classList.add("on");
    document.querySelectorAll(".subtools").forEach(s => s.classList.remove("on"));
    const sub = document.getElementById("sub-" + btn.dataset.cat);
    if(sub){
      sub.classList.add("on");
      const first = sub.querySelector(".tool");
      if(first){
        document.querySelectorAll(".tool").forEach(b => b.classList.remove("on"));
        first.classList.add("on");
        setTool(first.dataset.tool, first.textContent.trim());
      }
    }
  });
});

document.querySelectorAll(".tool").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tool").forEach(b => b.classList.remove("on"));
    btn.classList.add("on");
    setTool(btn.dataset.tool, btn.textContent.trim());
  });
});

document.querySelectorAll(".sp").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".sp").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    state.speed = parseFloat(b.dataset.sp);
  });
});

document.getElementById("b-save").addEventListener("click", () => {
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); toast("💾 Guardada"); }
  catch(e){ toast("❌ Error"); }
});
document.getElementById("b-load").addEventListener("click", () => {
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw){ toast("⚠ Sin partida"); return; }
    state = JSON.parse(raw);
    while(world.children.length > 0) world.remove(world.children[0]);
    for(const k in cellMeshes) delete cellMeshes[k];
    cars.length = 0; peds.length = 0; carCount = 0;
    for(const key in state.cells){
      const p = key.split(",");
      createCellMesh(+p[0], +p[1], state.cells[key].type);
    }
    updateStats(); renderStats(); drawMinimap(); syncTraffic();
    toast("📂 Cargada");
  }catch(e){ toast("❌ Error"); }
});
document.getElementById("b-reset").addEventListener("click", () => {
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
