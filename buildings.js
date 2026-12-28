"use strict";

const cellMeshes = {};

function addBox(parent, w, h, d, color, x, y, z, opts){
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, opts || {}))
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/* Lote de obra realista: tierra, valla, grúa */
function buildConstructionLot(g){
  addBox(g, CELL * 0.9, 0.12, CELL * 0.9, 0x8b7355, 0, 0.06, 0);
  addBox(g, CELL * 0.9, 0.35, 0.12, 0xd97706, 0, 0.25, CELL * 0.45);
  addBox(g, CELL * 0.9, 0.35, 0.12, 0xd97706, 0, 0.25, -CELL * 0.45);
  addBox(g, 0.12, 0.35, CELL * 0.9, 0xd97706, CELL * 0.45, 0.25, 0);
  addBox(g, 0.12, 0.35, CELL * 0.9, 0xd97706, -CELL * 0.45, 0.25, 0);
  addBox(g, 2.4, 0.35, 2.4, 0x9ca3af, 0, 0.18, 0);
  addBox(g, 0.25, 2.6, 0.25, 0xfacc15, 0.6, 1.6, 0.6);
  addBox(g, 1.8, 0.18, 0.18, 0xfacc15, 0.2, 2.8, 0.6);
}

function createCellMesh(x, z, type){
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  if(type === "road" || type === "avenue"){
    const wide = type === "avenue";
    // asfalto
    addBox(g, CELL * 0.96, 0.14, CELL * 0.96, 0x3b3f46, 0, 0.07, 0);
    // aceras a los lados
    const sw = wide ? 0.55 : 0.4;
    addBox(g, sw, 0.16, CELL * 0.96, 0xb8bdc4, -CELL * 0.45, 0.08, 0);
    addBox(g, sw, 0.16, CELL * 0.96, 0xb8bdc4, CELL * 0.45, 0.08, 0);
    // línea central discontinua
    const dashGeo = new THREE.BoxGeometry(wide ? 0.16 : 0.1, 0.02, CELL * 0.35);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for(let k = -1; k <= 1; k += 2){
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.position.set(0, 0.16, k * CELL * 0.25);
      g.add(d);
    }
    if(wide){
      const d2 = new THREE.Mesh(dashGeo, dashMat);
      d2.position.set(0, 0.16, 0);
      g.add(d2);
    }
    // farolas
    addBox(g, 0.08, 2.2, 0.08, 0x4b5563, -CELL * 0.45, 1.1, 0);
    addBox(g, 0.08, 2.2, 0.08, 0x4b5563, CELL * 0.45, 1.1, 0);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff9c4 });
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lightMat);
    l1.position.set(-CELL * 0.45, 2.25, 0); g.add(l1);
    const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lightMat);
    l2.position.set(CELL * 0.45, 2.25, 0); g.add(l2);
  }
  else if(type === "sidewalk"){
    addBox(g, CELL * 0.94, 0.14, CELL * 0.94, 0xb8bdc4, 0, 0.07, 0);
  }
  else if(type === "res" || type === "com" || type === "ind"){
    // solar en obras
    buildConstructionLot(g);
  }
  else if(type === "park"){
    addBox(g, CELL * 0.9, 0.1, CELL * 0.9, 0x4d7c3a, 0, 0.05, 0);
    for(let i = 0; i < 3; i++){
      const t = makeTree(0.6 + Math.random() * 0.4);
      t.position.set((Math.random() - 0.5) * CELL * 0.5, 0.1, (Math.random() - 0.5) * CELL * 0.5);
      g.add(t);
    }
    addBox(g, 1.2, 0.18, 0.35, 0x8b5a2b, 0, 0.3, 0.8);
  }
  else if(type === "water"){
    addBox(g, CELL * 0.92, 0.1, CELL * 0.92, 0x38bdf8, 0, 0.05, 0, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.8 });
    addBox(g, 0.3, 1.6, 0.3, 0x9ca3af, -1, 0.8, -1);
  }
  else if(type === "power"){
    addBox(g, CELL * 0.7, 0.2, CELL * 0.7, 0x475569, 0, 0.1, 0);
    addBox(g, 0.3, 4.2, 0.3, 0xe2e8f0, 0, 2.1, 0);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    hub.position.set(0, 4.3, 0); g.add(hub);
    for(let b = 0; b < 3; b++){
      const blade =
