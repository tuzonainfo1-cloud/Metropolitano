"use strict";

const cars = [];
const peds = [];
const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf8fafc, 0xfb923c, 0x1f2937];
let carCount = 0;

function getRoadCells(){
  const arr = [];
  for(const k in state.cells){
    const t = state.cells[k].type;
    if(t === "road" || t === "avenue"){
      const p = k.split(",");
      arr.push({ x: +p[0], z: +p[1] });
    }
  }
  return arr;
}

function spawnCarOnNetwork(){
  if(carCount >= 90) return;
  const roads = getRoadCells();
  if(!roads.length) return;
  carCount++;
  const s = roads[Math.floor(Math.random() * roads.length)];
  const cx = -HALF + s.x * CELL + CELL / 2;
  const cz = -HALF + s.z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz) + 0.13;
  const g = new THREE.Group();
  const col = carColors[Math.floor(Math.random() * carColors.length)];

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.28, 2.1),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.55 })
  );
  body.position.y = 0.22; body.castShadow = true; g.add(body);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.24, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 })
  );
  cab.position.set(0, 0.47, -0.05); g.add(cab);

  const wMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 1 });
  const wGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8);
  const coords = [[-0.46,0.65],[0.46,0.65],[-0.46,-0.65],[0.46,-0.65]];
  coords.forEach(c => {
    const w = new THREE.Mesh(wGeo, wMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(c[0], 0.14, c[1]);
    g.add(w);
  });

  const hm = new THREE.MeshBasicMaterial({ color: 0xfff8c0 });
  [-0.24, 0.24].forEach(x => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.04), hm);
    h.position.set(x, 0.25, 1.06); g.add(h);
  });
  const tm = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  [-0.24, 0.24].forEach(x => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), tm);
    t.position.set(x, 0.25, -1.06); g.add(t);
  });

  g.position.set(cx, cy, cz);
  g.userData = {
    cellX: s.x, cellZ: s.z, targetX: s.x, targetZ: s.z,
    dir: Math.random() * Math.PI * 2,
    speed: 0.03 + Math.random() * 0.03
  };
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
    if(cell && (cell.type === "road" || cell.type === "avenue")){
      valid.push({ x: nx, z: nz });
    }
  }
  if(!valid.length){ car.userData.targetX = cx; car.userData.targetZ = cz; return; }
  const next = valid[Math.floor(Math.random() * valid.length)];
  car.userData.targetX = next.x;
  car.userData.targetZ = next.z;
  const tx = -HALF + next.x * CELL + CELL / 2;
  const tz = -HALF + next.z * CELL + CELL / 2;
  car.userData.dir = Math.atan2(tz - car.position.z, tx - car.position.x);
}

function updateTraffic(){
  for(let i = 0; i < cars.length; i++){
    const c = cars[i];
    c.position.x += Math.cos(c.userData.dir) * c.userData.speed;
    c.position.z += Math.sin(c.userData.dir) * c.userData.speed;
    c.position.y = terrainHeight(c.position.x, c.position.z) + 0.13;
    c.rotation.y = -c.userData.dir + Math.PI / 2;
    const tx = -HALF + c.userData.targetX * CELL + CELL / 2;
    const tz = -HALF + c.userData.targetZ * CELL + CELL / 2;
    if(Math.hypot(tx - c.position.x, tz - c.position.z) < 0.4){
      c.userData.cellX = c.userData.targetX;
      c.userData.cellZ = c.userData.targetZ;
      pickNextRoad(c);
    }
  }
  for(let i = 0; i < peds.length; i++){
    const p = peds[i];
    p.position.x += Math.cos(p.userData.dir) * p.userData.speed;
    p.position.z += Math.sin(p.userData.dir) * p.userData.speed;
    if(Math.random() < 0.02) p.userData.dir += (Math.random() - 0.5) * 1.5;
    if(Math.abs(p.position.x) > HALF || Math.abs(p.position.z) > HALF) p.userData.dir += Math.PI;
    p.position.y = terrainHeight(p.position.x, p.position.z) + 0.15;
  }
}

function spawnPedestrian(x, z){
  if(peds.length >= 50) return;
  const cx = -HALF + x * CELL + CELL / 2 + (Math.random() - 0.5) * CELL * 0.6;
  const cz = -HALF + z * CELL + CELL / 2 + (Math.random() - 0.5) * CELL * 0.6;
  const cy = terrainHeight(cx, cz) + 0.15;
  const g = new THREE.Group();
  const shirt = [0xf87171, 0x60a5fa, 0x4ade80, 0xfacc15, 0xf472b6][Math.floor(Math.random() * 5)];
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 0.62, 6),
    new THREE.MeshStandardMaterial({ color: shirt })
  );
  body.position.y = 0.5; g.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  head.position.y = 0.92; g.add(head);
  g.position.set(cx, cy, cz);
  g.userData = { dir: Math.random() * Math.PI * 2, speed: 0.012 + Math.random() * 0.015 };
  world.add(g);
  peds.push(g);
}
