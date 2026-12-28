"use strict";

/* --- Cámara orbital --- */
const orbit = {
  target: new THREE.Vector3(0, 0, 0),
  theta: Math.PI / 4,
  phi: Math.PI / 3.2,
  radius: 95,
  dragging: false,
  panning: false,
  lastX: 0,
  lastY: 0,
  wasDrag: false
};

function updateCamera(){
  camera.position.x = orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta);
  camera.position.z = orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta);
  camera.position.y = orbit.target.y + orbit.radius * Math.cos(orbit.phi);
  camera.lookAt(orbit.target);
}
updateCamera();

const dom = renderer.domElement;

dom.addEventListener("mousedown", e => {
  if(e.button === 0) orbit.dragging = true;
  else if(e.button === 2 || e.button === 1) orbit.panning = true;
  orbit.lastX = e.clientX;
  orbit.lastY = e.clientY;
  orbit.wasDrag = false;
});
dom.addEventListener("contextmenu", e => e.preventDefault());

window.addEventListener("mousemove", e => {
  const dx = e.clientX - orbit.lastX;
  const dy = e.clientY - orbit.lastY;

  if(orbit.dragging){
    if(Math.abs(dx) > 3 || Math.abs(dy) > 3){
      orbit.theta -= dx * 0.008;
      orbit.phi = Math.max(0.25, Math.min(1.38, orbit.phi - dy * 0.008));
      updateCamera();
      orbit.wasDrag = true;
    }
  } else if(orbit.panning){
    const panSpeed = orbit.radius * 0.0016;
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    camera.getWorldDirection(up);
    right.crossVectors(camera.up, up).normalize();
    const forward = new THREE.Vector3().crossVectors(right, camera.up).normalize();
    orbit.target.addScaledVector(right, -dx * panSpeed);
    orbit.target.addScaledVector(forward, dy * panSpeed);
    orbit.target.x = Math.max(-HALF, Math.min(HALF, orbit.target.x));
    orbit.target.z = Math.max(-HALF, Math.min(HALF, orbit.target.z));
    updateCamera();
  }
  orbit.lastX = e.clientX;
  orbit.lastY = e.clientY;
  updateHover(e);
});

window.addEventListener("mouseup", e => {
  if(orbit.dragging && !orbit.wasDrag && e.button === 0) handleClick();
  orbit.dragging = false;
  orbit.panning = false;
});

dom.addEventListener("wheel", e => {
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
  const hits = raycaster.intersectObject(terrain, true);
  if(!hits.length){
    hoverMesh.visible = false;
    hoverCell = null;
    return;
  }
  const p = hits[0].point;
  const x = Math.floor((p.x + HALF) / CELL);
  const z = Math.floor((p.z + HALF) / CELL);
  if(x < 0 || x >= GRID || z < 0 || z >= GRID){
    hoverMesh.visible = false;
    hoverCell = null;
    return;
  }
  hoverCell = { x, z };
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  hoverMesh.position.set(cx, terrainHeight(cx, cz) + 0.15, cz);
  hoverMesh.visible = true;
  updateHoverColor();
}

function updateHoverColor(){
  const tc = {
    road:0x94a3b8, avenue:0xcbd5e1, sidewalk:0xe2e8f0,
    res:0x4ade80, house:0xfbcfe8, skyscraper:0xa78bfa,
    com:0x38bdf8, ind:0xfbbf24, park:0x34d399,
    water:0x60a5fa, power:0xfde047, service:0xf472b6,
    bulldoze:0xf87171
  };
  hoverMesh.material.color.setHex(tc[currentTool] || 0x38bdf8);
}

/* --- Click para construir --- */
function handleClick(){
  if(!hoverCell) return;
  const x = hoverCell.x;
  const z = hoverCell.z;
  const key = x + "," + z;

  if(currentTool === "bulldoze"){
    if(state.cells[key]){
      const cell = state.cells[key];
      state.money += Math.floor((COSTS[cell.type] || 1000) * 0.4);
      removeCellMesh(x, z);
      delete state.cells[key];
      updateStats();
      renderStats();
      drawMinimap();
      toast("🚜 Demolido");
    }
    return;
  }

  if(state.cells[key]){ toast("⚠️ Celda ocupada"); return; }
  const cost = COSTS[currentTool];
  if(!cost){ toast("⚠️ Herramienta no disponible"); return; }
  if(state.money < cost){ toast("❌ Fondos insuficientes"); return; }

  state.money -= cost;
  const autoBuilt = (currentTool === "road" || currentTool === "avenue" ||
    currentTool === "sidewalk" || currentTool === "park" || currentTool === "water" ||
    currentTool === "power" || currentTool === "service" || currentTool === "house" ||
    currentTool === "skyscraper");

  state.cells[key] = { type: currentTool, built: autoBuilt };
  createCellMesh(x, z, currentTool);

  if(currentTool === "road" || currentTool === "avenue"){
    spawnCar(x, z);
    spawnCar(x, z);
  }
  if(currentTool === "sidewalk" || currentTool === "park") spawnPedestrian(x, z);

  updateStats();
  renderStats();
  drawMinimap();
}

/* --- Guardado automático --- */
let autoSaveTimer = null;
function scheduleAutoSave(){
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }catch(e){}
  }, 4000);
}

/* --- Bucle principal --- */
let lastTime = performance.now();
let acc = 0;

function animate(now){
  requestAnimationFrame(animate);
  const dt = now - lastTime;
  lastTime = now;

  if(state.speed > 0){
    acc += dt * state.speed;
    while(acc >= 3000){
      acc -= 3000;
      simulateDay();
    }
  }

  updateTraffic();
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* --- Arranque --- */
initUI();
updateStats();
renderStats();
drawMinimap();
animate(performance.now());
