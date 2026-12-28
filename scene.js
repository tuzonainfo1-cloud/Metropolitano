"use strict";

const scene = new THREE.Scene();

/* --- Cielo con nubes y horizonte --- */
(function buildSky(){
  const cv = document.createElement("canvas");
  cv.width = 1024; cv.height = 512;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#1b3a6b");
  g.addColorStop(0.45, "#6ea6d8");
  g.addColorStop(0.75, "#c7dff0");
  g.addColorStop(1, "#eef4f8");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
  for(let i = 0; i < 70; i++){
    const x = Math.random() * 1024, y = 30 + Math.random() * 210;
    const r = 30 + Math.random() * 80;
    const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, "rgba(255,255,255,.7)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  scene.background = new THREE.CanvasTexture(cv);
  scene.fog = new THREE.Fog(0xbdd6ea, 140, 420);
})();

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 1500);
camera.position.set(85, 55, 85);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById("app").appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdce9ff, 0x3b4a2f, 0.9));
const sun = new THREE.DirectionalLight(0xfff4da, 2.1);
sun.position.set(110, 160, 80);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.left = -150;
sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150;
sun.shadow.camera.bottom = -150;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x99c2ff, 0.45);
rim.position.set(-90, 60, -90);
scene.add(rim);

/* --- Textura de césped realista --- */
const grassCv = document.createElement("canvas");
grassCv.width = 1024; grassCv.height = 1024;
const gctx = grassCv.getContext("2d");
gctx.fillStyle = "#3c5427";
gctx.fillRect(0, 0, 1024, 1024);
for(let i = 0; i < 24000; i++){
  const x = Math.random() * 1024, y = Math.random() * 1024;
  const c = 34 + Math.random() * 55;
  gctx.fillStyle = "rgb(" + (28 + Math.random()*22) + "," + (c + 22) + "," + (20 + Math.random()*16) + ")";
  gctx.fillRect(x, y, 1.6 + Math.random() * 2, 1.6 + Math.random() * 2);
}
const grassTex = new THREE.CanvasTexture(grassCv);
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
grassTex.repeat.set(16, 16);
grassTex.anisotropy = 4;

const terrainGeo = new THREE.PlaneGeometry(GRID * CELL, GRID * CELL, 110, 110);
terrainGeo.rotateX(-Math.PI / 2);
const posA = terrainGeo.attributes.position;
const cols = [];
for(let i = 0; i < posA.count; i++){
  const x = posA.getX(i), z = posA.getZ(i);
  const h = terrainHeight(x, z);
  posA.setY(i, h);
  const k = 0.55 + h * 0.012;
  cols.push(k, k + 0.09, k * 0.6);
}
terrainGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
terrainGeo.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({ map: grassTex, vertexColors: true, roughness: 0.95, metalness: 0.02 })
);
terrain.receiveShadow = true;
terrain.castShadow = true;
scene.add(terrain);
/* Río con orillas y juncos */
const riverPts = [];
for(let t = 0; t <= 1; t += 0.04){
  const z = -HALF + t * GRID * CELL;
  const x = Math.sin(t * Math.PI * 2) * 36 + Math.cos(t * Math.PI * 4) * 9;
  riverPts.push(new THREE.Vector3(x, terrainHeight(x, z) - 0.25, z));
}
const riverCurve = new THREE.CatmullRomCurve3(riverPts);

const bankGeo = new THREE.TubeGeometry(riverCurve, 120, 9.5, 10, false);
scene.add(new THREE.Mesh(
  bankGeo,
  new THREE.MeshStandardMaterial({ color: 0x8a7650, roughness: 1 })
));

const waterCanvas = document.createElement("canvas");
waterCanvas.width = 256; waterCanvas.height = 256;
const wctx = waterCanvas.getContext("2d");
wctx.fillStyle = "#2563a8"; wctx.fillRect(0, 0, 256, 256);
for(let i = 0; i < 600; i++){
  wctx.fillStyle = "rgba(255,255,255," + (0.05 + Math.random() * 0.12) + ")";
  wctx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 16, 1.5);
}
const waterTex = new THREE.CanvasTexture(waterCanvas);
waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
waterTex.repeat.set(6, 24);

const riverMesh = new THREE.Mesh(
  new THREE.TubeGeometry(riverCurve, 120, 7.5, 10, false),
  new THREE.MeshStandardMaterial({
    map: waterTex, roughness: 0.12, metalness: 0.5,
    transparent: true, opacity: 0.92, color: 0xffffff
  })
);
scene.add(riverMesh);

/* --- Montañas con nieve --- */
for(let i = 0; i < 28; i++){
  const ang = (i / 28) * Math.PI * 2;
  const dist = 300 + Math.random() * 110;
  const h = 90 + Math.random() * 130;
  const base = 55 + Math.random() * 45;
  const geo = new THREE.ConeGeometry(base, h, 7, 4);
  const p = geo.attributes.position;
  const cs = [];
  for(let j = 0; j < p.count; j++){
    const y = p.getY(j);
    const t = (y + h / 2) / h;
    if(t > 0.72){ cs.push(0.95, 0.97, 1.0); }
    else if(t > 0.4){ cs.push(0.45, 0.5, 0.55); }
    else { cs.push(0.28, 0.35, 0.42); }
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cs, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.position.set(Math.cos(ang) * dist, h / 2 - 14, Math.sin(ang) * dist);
  scene.add(m);
}

/* --- Río natural con orilla de tierra y juncos --- */
const riverPts = [];
for(let t = 0; t <= 1; t += 0.03){
  const z = -HALF + t * GRID * CELL;
  const x = Math.sin(t * Math.PI * 2) * 36 + Math.cos(t * Math.PI * 4) * 10;
  riverPts.push(new THREE.Vector3(x, terrainHeight(x, z) - 0.4, z));
}
const rCurve = new THREE.CatmullRomCurve3(riverPts);

const bankGeo = new THREE.TubeGeometry(rCurve, 140, 10, 12, false);
scene.add(new THREE.Mesh(
  bankGeo,
  new THREE.MeshStandardMaterial({ color: 0x8b7a55, roughness: 1 })
));

const waterCv = document.createElement("canvas");
waterCv.width = 256; waterCv.height = 256;
const wctx = waterCv.getContext("2d");
wctx.fillStyle = "#2563a8"; wctx.fillRect(0, 0, 256, 256);
for(let i = 0; i < 600; i++){
  wctx.fillStyle = "rgba(255,255,255," + (0.04 + Math.random()*0.12) + ")";
  wctx.fillRect(Math.random()*256, Math.random()*256, 6+Math.random()*14, 1);
}
const waterTex = new THREE.CanvasTexture(waterCv);
waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
waterTex.repeat.set(6, 20);

scene.add(new THREE.Mesh(
  new THREE.TubeGeometry(rCurve, 140, 8, 12, false),
  new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.92 })
));

/* --- Árboles realistas variados --- */
function makeTree(scale){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 0.9, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b2e16, roughness: 1 })
  );
  trunk.position.y = 0.45; trunk.castShadow = true; g.add(trunk);
  const hue = 0x1a4d1f + Math.floor(Math.random() * 0x002510);
  const fol = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.75, 1),
    new THREE.MeshStandardMaterial({ color: hue, roughness: 0.95 })
  );
  fol.position.y = 1.35; fol.castShadow = true; g.add(fol);
  g.scale.setScalar(scale || 1);
  return g;
}
const trees = new THREE.Group();
for(let i = 0; i < 300; i++){
  const x = (Math.random() - 0.5) * GRID * CELL * 0.95;
  const z = (Math.random() - 0.5) * GRID * CELL * 0.95;
  if(Math.sqrt(x * x + z * z) < 36) continue;
  const t = makeTree(0.65 + Math.random() * 1.05);
  t.position.set(x, terrainHeight(x, z), z);
  trees.add(t);
}
scene.add(trees);

const world = new THREE.Group();
scene.add(world);

const hoverMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(CELL * 0.94, CELL * 0.94),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
);
hoverMesh.rotation.x = -Math.PI / 2;
hoverMesh.visible = false;
scene.add(hoverMesh);
