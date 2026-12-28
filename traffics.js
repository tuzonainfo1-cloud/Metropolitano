"use strict";

const cars = [];
const peds = [];
const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf8fafc, 0xfb923c, 0x1f2937];
let carCount = 0;

function getRoadCells(){
  const arr = [];
  Object.keys(state.cells).forEach(k => {
    const t = state.cells[k].type;
    if(t === "road" || t === "avenue"){
      const p = k.split(",");
      arr.push({ x: Number(p[0]), z: Number(p[1]) });
    }
  });
  return arr;
}

function spawnCarOnNetwork(){
  if(carCount >= 90) return;
  const roads = getRoadCells();
  if(roads.length === 0) return;
  carCount++;
  const start = roads[Math.floor(Math.random() * roads.length)];
  const cx = -HALF + start.x * CELL + CELL / 2;
  const cz = -HALF + start.z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz) + 0.13;

  const g = new THREE.Group();
  const bodyColor = carColors[Math.floor(Math.random() * carColors.length)];

  // Coche ~1.8 x 0.55 x 4.2 m (en unidades: 0.9 x 0.28 x 2.1)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.28, 2.1),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.55 })
  );
  body.position.y = 0.22; body.castShadow = true; g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.24, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 })
  );
  cabin.position.set(0, 0.47, -0.05); g.add(cabin);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 1 });
  const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8), wheelMat);
  w1.rotation.z = Math.PI / 2; w1.position.set(-0.46, 0.14, 0.65); g.add(w1);
  const w2 = w1.clone(); w2.position.set(0.46, 0.14, 0.65); g.add(w2);
  const w3 = w1.clone(); w3.position.set(-0.46, 0.14, -0.65); g.add(w3);
  const w4 = w1.clone(); w4.position.set(0.46, 0.14, -0.65); g.add(w4);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8c0 });
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.04), headMat);
  h1.position.set(-0.24, 0.25, 1.06); g.add(h1);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.04), headMat);
  h2.position.set(0.24, 0.25, 1.06); g.add(h2);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), tailMat);
  t1.position.set(-0.24, 0.25, -1.06); g.add(t1);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), tailMat);
  t2.position.set(0.24, 0.25, -1.06); g.add(t2);

  g.position.set(cx, cy, cz);
  g.userData = {
    cellX: start.x, cellZ: start.z,
    targetX: start.x, targetZ: start.z,
    dir: Math.random() * Math.PI * 2,
    speed: 0.025 + Math.random() * 0.035
  };
  world.add(g);
  cars.push(g);
  pickNextRoad(cars[cars.length - 1]);
}

function pickNextRoad(car){
  const cx = car.userData.cellX;
  const cz = car.userData.cellZ;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  const valid = [];
  for(let i = 0; i < dirs.length; i++){
    const nx = cx + dirs[i][0];
    const nz = cz + dirs[i][1];
    const k = nx + "," + nz;
    if(state.cells[k] && (state.cells[k].type === "road" || state.cells[k].type === "avenue")){
      valid.push({ x: nx, z: nz });
    }
  }
  if(valid.length === 0){
    car.userData.targetX = cx;
    car.userData.targetZ = cz;
    return;
  }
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
    c.position.z += Math.sin(c.userData.dir) *
