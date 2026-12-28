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

function makeTreeSmall(scale){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b2e16 })
  );
  trunk.position.y = 0.6; g.add(trunk);
  const fol = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.9, 1),
    new THREE.MeshStandardMaterial({ color: 0x1f5e2a })
  );
  fol.position.y = 1.5; g.add(fol);
  g.scale.setScalar(scale || 1);
  return g;
}

function buildConstructionLot(g){
  addBox(g, CELL * 0.9, 0.12, CELL * 0.9, 0x8b7355, 0, 0.06, 0);
  addBox(g, CELL * 0.9, 0.3, 0.1, 0xd97706, 0, 0.22, CELL * 0.45);
  addBox(g, CELL * 0.9, 0.3, 0.1, 0xd97706, 0, 0.22, -CELL * 0.45);
  addBox(g, 0.1, 0.3, CELL * 0.9, 0xd97706, CELL * 0.45, 0.22, 0);
  addBox(g, 0.1, 0.3, CELL * 0.9, 0xd97706, -CELL * 0.45, 0.22, 0);
  addBox(g, 1.8, 0.3, 1.8, 0x9ca3af, 0, 0.16, 0);
  addBox(g, 0.22, 2.2, 0.22, 0xfacc15, 0.5, 1.4, 0.5);
  addBox(g, 1.6, 0.16, 0.16, 0xfacc15, 0.1, 2.5, 0.5);
}

function createCellMesh(x, z, type){
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  if(type === "road" || type === "avenue"){
    const wide = type === "avenue";
    addBox(g, CELL * 0.96, 0.14, CELL * 0.96, 0x3b3f46, 0, 0.07, 0);
    addBox(g, 0.42, 0.16, CELL * 0.96, 0xb8bdc4, -CELL * 0.44, 0.08, 0);
    addBox(g, 0.42, 0.16, CELL * 0.96, 0xb8bdc4, CELL * 0.44, 0.08, 0);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for(let k = -1; k <= 1; k += 2){
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, CELL * 0.35), dashMat);
      d.position.set(0, 0.16, k * CELL * 0.25);
      g.add(d);
    }
    if(wide){
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, CELL * 0.35), dashMat);
      d.position.set(0, 0.16, 0);
      g.add(d);
    }
    addBox(g, 0.08, 2.0, 0.08, 0x4b5563, -CELL * 0.44, 1.0, 0);
    addBox(g, 0.08, 2.0, 0.08, 0x4b5563, CELL * 0.44, 1.0, 0);
    const lm = new THREE.MeshBasicMaterial({ color: 0xfff9c4 });
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lm);
    l1.position.set(-CELL * 0.44, 2.05, 0); g.add(l1);
    const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lm);
    l2.position.set(CELL * 0.44, 2.05, 0); g.add(l2);
  }
  else if(type === "sidewalk"){
    addBox(g, CELL * 0.94, 0.14, CELL * 0.94, 0xb8bdc4, 0, 0.07, 0);
  }
  else if(type === "res" || type === "com" || type === "ind"){
    buildConstructionLot(g);
  }
  else if(type === "park"){
    addBox(g, CELL * 0.9, 0.1, CELL * 0.9, 0x4d7c3a, 0, 0.05, 0);
    for(let i = 0; i < 3; i++){
      const t = makeTreeSmall(0.6 + Math.random() * 0.4);
      t.position.set((Math.random() - 0.5) * CELL * 0.5, 0.1, (Math.random() - 0.5) * CELL * 0.5);
      g.add(t);
    }
    addBox(g, 1.2, 0.18, 0.35, 0x8b5a2b, 0, 0.3, 0.8);
  }
  else if(type === "water"){
    addBox(g, CELL * 0.92, 0.1, CELL * 0.92, 0x38bdf8, 0, 0.05, 0, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.8 });
    addBox(g, 0.3, 1.5, 0.3, 0x9ca3af, -1, 0.75, -1);
  }
  else if(type === "power"){
    addBox(g, CELL * 0.7, 0.2, CELL * 0.7, 0x475569, 0, 0.1, 0);
    addBox(g, 0.28, 4.0, 0.28, 0xe2e8f0, 0, 2.0, 0);
    for(let b = 0; b < 3; b++){
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.12, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      blade.position.set(0, 4.05, 0);
      blade.rotation.z = (b / 3) * Math.PI;
      g.add(blade);
    }
  }
  else if(type === "service"){
    addBox(g, CELL * 0.85, 2.4, CELL * 0.85, 0xe2e8f0, 0, 1.2, 0);
    addBox(g, CELL * 0.88, 0.18, CELL * 0.88, 0xef4444, 0, 2.45, 0);
    addBox(g, 0.6, 0.2, 0.2, 0xef4444, 0, 1.9, 0.46);
    addBox(g, 0.2, 0.6, 0.2, 0xef4444, 0, 1.9, 0.46);
  }
  else if(type === "house"){
    addBox(g, CELL * 0.65, 1.7, CELL * 0.65, 0xf5e6c8, 0, 0.85, 0);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(CELL * 0.48, 1.0, 4),
      new THREE.MeshStandardMaterial({ color: 0x9a3412 })
    );
    roof.position.y = 2.2;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    addBox(g, 0.45, 0.45, 0.08, 0x1e293b, 0, 0.5, CELL * 0.33);
  }
  else if(type === "skyscraper"){
    const h = 7 + Math.random() * 5;
    addBox(g, CELL * 0.65, h, CELL * 0.65, 0x64748b, 0, h / 2, 0);
    for(let w = 1; w < Math.floor(h / 1.1); w++){
      const winMat = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xfef08a : 0x38bdf8 });
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.55, 0.15, 0.05), winMat);
      w1.position.set(0, w * 1.1, CELL * 0.33); g.add(w1);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, CELL * 0.55), winMat);
      w2.position.set(CELL * 0.33, w * 1.1, 0); g.add(w2);
    }
    addBox(g, CELL * 0.42, 1.0, CELL * 0.42, 0x334155, 0, h + 0.5, 0);
    addBox(g, 0.1, 1.8, 0.1, 0x94a3b8, 0, h + 1.9, 0);
  }
  else {
    const zc = { res: 0x4ade80, com: 0x38bdf8, ind: 0xfbbf24 }[type] || 0x64748b;
    addBox(g, CELL * 0.9, 0.08, CELL * 0.9, zc, 0, 0.04, 0, { transparent: true, opacity: 0.45 });
  }

  world.add(g);
  cellMeshes[x + "," + z] = g;
}

function removeCellMesh(x, z){
  const key = x + "," + z;
  if(cellMeshes[key]){
    world.remove(cellMeshes[key]);
    delete cellMeshes[key];
  }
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
      const cx = -HALF + x * CELL + CELL / 2;
      const cz = -HALF + z * CELL + CELL / 2;
      const cy = terrainHeight(cx, cz);
      let g = cellMeshes[key];
      if(!g){
        g = new THREE.Group();
        g.position.set(cx, cy, cz);
        world.add(g);
        cellMeshes[key] = g;
      }
      while(g.children.length > 0) g.remove(g.children[0]);

      if(cell.type === "res"){
        const h = 2.5 + Math.random() * 4;
        addBox(g, CELL * 0.7, h, CELL * 0.7, 0xe5dcc5, 0, h / 2, 0);
        addBox(g, CELL * 0.72, 0.16, CELL * 0.72, 0x7c2d12, 0, h + 0.08, 0);
      } else if(cell.type === "com"){
        const h = 3.5 + Math.random() * 5;
        addBox(g, CELL * 0.74, h, CELL * 0.74, 0x3b6e9e, 0, h / 2, 0);
        addBox(g, CELL * 0.78, 0.18, CELL * 0.78, 0x1e3a5f, 0, h + 0.09, 0);
      } else {
        const h = 2.2 + Math.random() * 3;
        addBox(g, CELL * 0.75, h, CELL * 0.75, 0x8a6f4b, 0, h / 2, 0);
        addBox(g, CELL * 0.78, 0.14, CELL * 0.78, 0x57534e, 0, h + 0.07, 0);
      }
      updateStats();
      renderStats();
    }
  });
}
