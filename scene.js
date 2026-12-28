"use strict";

const scene = new THREE.Scene();

/* Cielo procedural con nubes */
(function buildSky(){
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#2b4c7e");
  g.addColorStop(0.5, "#7ba7d7");
  g.addColorStop(0.8, "#c9dff0");
  g.addColorStop(1, "#e8eef5");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  for(let i = 0; i < 40; i++){
    const x = Math.random() * 512, y = 40 + Math.random() * 180;
    const r = 25 + Math.random() * 55;
    const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, "rgba(255,255,255,.75)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  scene.background = new THREE.CanvasTexture(cv);
  scene.fog = new THREE.Fog(0xb8d1e8, 120, 360);
})();

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 1200);
camera.position.set(75, 50, 75);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.getElementById("app").appendChild(renderer.domElement);

/* Luces */
scene.add(new THREE.HemisphereLight(0xdbeafe, 0x3b4a2f, 0.95));
const sun = new THREE.DirectionalLight(0xfff3d6, 2.0);
sun.position.set(95, 140, 70);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.left = -140; sun.shadow.camera.right = 140;
sun.shadow.camera.top = 140; sun.shadow.camera.bottom = -140;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x93c5fd, 0.5);
rim.position.set(-80, 50, -80);
scene.add(rim);

/* Terreno con textura de césped */
const grassCv = document.createElement("canvas");
grassCv.width = 512; grassCv.height = 512;
const gctx = grassCv.getContext("2d");
gctx.fillStyle = "#3f5e2f"; gctx.fillRect(0, 0, 512, 512);
for(let i = 0; i < 9000; i++){
  const x = Math.random() * 512, y = Math.random() * 512;
  const c = 45 + Math.random() * 45;
  gctx.fillStyle = "rgb(" + (35 + Math.random()*25) + "," + (c + 25) + "," + (25 + Math.random()*20) + ")";
  gctx.fillRect(x, y, 2, 2);
}
const grassTex = new THREE.CanvasTexture(grassCv);
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
grassTex.repeat.set(10, 10);

const terrainGeo = new THREE.PlaneGeometry(GRID * CELL, GRID * CELL, 80, 80);
terrainGeo.rotateX(-Math.PI / 2);
const posA = terrainGeo.attributes.position;
for(let i = 0; i < posA.count; i++){
  posA.setY(i, terrainHeight(posA.getX(i), posA.getZ(i)));
}
terrainGeo.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0.02 })
);
terrain.receiveShadow = true;
terrain.castShadow = true;
scene.add(terrain);

/* Montañas lejanas */
for(let i = 0; i < 24; i++){
  const ang = (i / 24) * Math.PI * 2;
  const dist = 260 + Math.random() * 80;
  const h = 40 + Math.random() * 60;
  const m = new THREE.Mesh(
    new THREE.ConeGeometry(45 + Math.random() * 35, h, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b7d8a, roughness: 1 })
  );
  m.position.set(Math.cos(ang) * dist, h / 2 - 8, Math.sin(ang) * dist);
  scene.add(m);
}

/* Río con orilla */
const riverPts = [];
for(let t = 0; t <= 1; t += 0.04){
  const z = -HALF + t * GRID * CELL;
  const x = Math.sin(t * Math.PI * 2) * 32 + Math.cos(t * Math.PI * 4) * 9;
  riverPts.push(new THREE.Vector3(x, terrainHeight(x, z) + 0.1, z));
}
const rCurve = new THREE.CatmullRomCurve3(riverPts);
scene.add(new THREE.Mesh(
  new THREE.TubeGeometry(rCurve, 110, 5.4, 10, false),
  new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 1 })
));
scene.add(new THREE.Mesh(
  new THREE.TubeGeometry(rCurve, 110, 4.5, 10, false),
  new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.9 })
));

/* Árboles */
function makeTree(scale){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, 1.3, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b2e16, roughness: 1 })
  );
  trunk.position.y = 0.65; trunk.castShadow = true; g.add(trunk);
  const fol = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.95, 1),
    new THREE.MeshStandardMaterial({ color: 0x1f5e2a + Math.floor(Math.random() * 0x002a10), roughness: 0.9 })
  );
  fol.position.y = 1.7; fol.castShadow = true; g.add(fol);
  g.scale.setScalar(scale || 1);
  return g;
}
const trees = new THREE.Group();
for(let i = 0; i < 220; i++){
  const x = (Math.random() - 0.5) * GRID * CELL * 0.94;
  const z = (Math.random() - 0.5) * GRID * CELL * 0.94;
  if(Math.sqrt(x * x + z * z) < 34) continue;
  const t = makeTree(0.8 + Math.random() * 1.1);
  t.position.set(x, terrainHeight(x, z), z);
  trees.add(t);
}
scene.add(trees);

/* Grupo del mundo y marcador hover */
const world = new THREE.Group();
scene.add(world);

const hoverMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(CELL * 0.94, CELL * 0.94),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
);
hoverMesh.rotation.x = -Math.PI / 2;
hoverMesh.visible = false;
scene.add(hoverMesh);
