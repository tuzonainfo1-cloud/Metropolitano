"use strict";

const cars = [];
const peds = [];
const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf8fafc, 0xfb923c, 0x1f2937];
let carCount = 0;

function spawnCar(x, z){
  if(carCount >= 70) return;
  carCount++;
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz) + 0.18;
  const g = new THREE.Group();

  const bodyColor = carColors[Math.floor(Math.random() * carColors.length)];
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.48, 2.1),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.5, metalness: 0.3 })
  );
  body.position.y = 0.32;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.4, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 })
  );
  cabin.position.y = 0.74;
  cabin.position.z = -0.1;
  g.add(cabin);

  // faros delanteros
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff9c4 });
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.05), headMat);
  h1.position.set(-0.3, 0.38, 1.06); g.add(h1);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.05), headMat);
  h2.position.set(0.3, 0.38, 1.06); g.add(h2);

  // pilotos rojos
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.05), tailMat);
  t1.position.set(-0.3, 0.38, -1.06); g.add(t1);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.05), tailMat);
  t2.position.set(0.3, 0.38, -1.06); g.add(t2);

  g.position.set(cx, cy, cz);
  g.userData = {
    dir: Math.random() * Math.PI * 2,
    speed: 0.04 + Math.random() * 0.06
  };
  world.add(g);
  cars.push(g);
}

function spawnPedestrian(x, z){
  if(peds.length >= 40) return;
  const cx = -HALF + x * CELL + CELL / 2 + (Math.random() - 0.5) * CELL * 0.6;
  const cz = -HALF + z * CELL + CELL / 2 + (Math.random() - 0.5) * CELL * 0.6;
  const cy = terrainHeight(cx, cz) + 0.22;
  const g = new THREE.Group();
  const shirt = [0xf87171, 0x60a5fa, 0x4ade80, 0xfacc15, 0xf472b6][Math.floor(Math.random() * 5)];
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.75, 6),
    new THREE.MeshStandardMaterial({ color: shirt })
  );
  body.position.y = 0.55; g.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  head.position.y = 1.05; g.add(head);
  g.position.set(cx, cy, cz);
  g.userData = { dir: Math.random() * Math.PI * 2, speed: 0.02 + Math.random() * 0.02 };
  world.add(g);
  peds.push(g);
}

function updateTraffic(){
  for(let i = 0; i < cars.length; i++){
    const c = cars[i];
    c.position.x += Math.cos(c.userData.dir) * c.userData.speed;
    c.position.z += Math.sin(c.userData.dir) * c.userData.speed;
    if(Math.abs(c.position.x) > HALF || Math.abs(c.position.z) > HALF){
      c.userData.dir += Math.PI;
    }
    c.position.y = terrainHeight(c.position.x, c.position.z) + 0.18;
    c.rotation.y = -c.userData.dir + Math.PI / 2;
  }
  for(let i = 0; i < peds.length; i++){
    const p = peds[i];
    p.position.x += Math.cos(p.userData.dir) * p.userData.speed;
    p.position.z += Math.sin(p.userData.dir) * p.userData.speed;
    if(Math.random() < 0.01) p.userData.dir += (Math.random() - 0.5) * 1.2;
    if(Math.abs(p.position.x) > HALF || Math.abs(p.position.z) > HALF){
      p.userData.dir += Math.PI;
    }
    p.position.y = terrainHeight(p.position.x, p.position.z) + 0.22;
  }
}
