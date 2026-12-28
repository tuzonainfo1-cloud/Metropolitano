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
  if(carCount >= 80) return;
  const roads = getRoadCells();
  if(roads.length === 0) return;
  carCount++;
  const start = roads[Math.floor(Math.random() * roads.length)];
  const cx = -HALF + start.x * CELL + CELL / 2;
  const cz = -HALF + start.z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz) + 0.18;

  const g = new THREE.Group();
  const bodyColor = carColors[Math.floor(Math.random() * carColors.length)];

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.42, 2.0),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.4, metalness: 0.5 })
  );
  body.position.y = 0.3; body.castShadow = true; g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.36, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.6 })
  );
  cabin.position.set(0, 0.68, -0.05); g.add(cabin);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8c0 });
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.05), headMat);
  h1.position.set(-0.28, 0.34, 1.02); g.add(h1);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.05), headMat);
  h2.position.set(0.28, 0.34, 1.02); g.add(h2);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.05), tailMat);
  t1.position.set(-0.28, 0.34, -1.02); g.add(t1);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.05), tailMat);
  t2.position.set(0.28, 0.34, -1.02); g.add(t2);

  g.position.set(cx, cy, cz);
  g.userData = {
    cellX: start.x,
    cellZ: start.z,
    targetX: start.x,
    targetZ: start.z,
    dir: Math.random() * Math.PI * 2,
    speed: 0.03 + Math.random() * 0.04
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
    c.position.z += Math.sin(c.userData.dir) * c.userData.speed;
    c.position.y = terrainHeight(c.position.x, c.position.z) + 0.18;
    c.rotation.y = -c.userData.dir + Math.PI / 2;

    const tx = -HALF + c.userData.targetX * CELL + CELL / 2;
    const tz = -HALF + c.userData.targetZ * CELL + CELL / 2;
    const d = Math.hypot(tx - c.position.x, tz - c.position.z);
    if(d < 0.4){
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
    if(Math.abs(p.position.x) > HALF || Math.abs(p.position.z) > HALF){
      p.userData.dir += Math.PI;
    }
    p.position.y = terrainHeight(p.position.x, p.position.z) + 0.2;
  }
}

function spawnPedestrian(x, z){
  if(peds.length >= 50) return;
  const cx = -HALF + x * CELL + CELL / 2 + (Math.random() - 0.5) * CELL * 0.6;
  const cz = -HALF + z * CELL + CELL / 2 + (Math.random() - 0.5) * CELL * 0.6;
  const cy = terrainHeight(cx, cz) + 0.18;
  const g = new THREE.Group();
  const shirt = [0xf87171, 0x60a5fa, 0x4ade80, 0xfacc15, 0xf472b6][Math.floor(Math.random() * 5)];
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.7, 6),
    new THREE.MeshStandardMaterial({ color: shirt })
  );
  body.position.y = 0.55; g.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  head.position.y = 1.0; g.add(head);
  g.position.set(cx, cy, cz);
  g.userData = { dir: Math.random() * Math.PI * 2, speed: 0.015 + Math.random() * 0.015 };
  world.add(g);
  peds.push(g);
}
