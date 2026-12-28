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

function buildConstructionLot(g){
  addBox(g, CELL * 0.88, 0.08, CELL * 0.88, 0x8b7355, 0, 0.04, 0);
  addBox(g, CELL * 0.88, 0.22, 0.06, 0xd97706, 0, 0.16, CELL * 0.44);
  addBox(g, CELL * 0.88, 0.22, 0.06, 0xd97706, 0, 0.16, -CELL * 0.44);
  addBox(g, 0.06, 0.22, CELL * 0.88, 0xd97706, CELL * 0.44, 0.16, 0);
  addBox(g, 0.06, 0.22, CELL * 0.88, 0xd97706, -CELL * 0.44, 0.16, 0);
  addBox(g, 1.4, 0.22, 1.4, 0x9ca3af, 0, 0.11, 0);
  addBox(g, 0.14, 1.8, 0.14, 0xfacc15, 0.4, 1.1, 0.4);
  addBox(g, 1.2, 0.12, 0.12, 0xfacc15, 0.05, 2.0, 0.4);
}

function createCellMesh(x, z, type){
  const cx = -HALF + x * CELL + CELL / 2;
  const cz = -HALF + z * CELL + CELL / 2;
  const cy = terrainHeight(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy, cz);

  if(type === "road" || type === "avenue"){
    const wide = type === "avenue";
    addBox(g, CELL * 0.96, 0.10, CELL * 0.96, 0x383c42, 0, 0.05, 0);
    addBox(g, 0.55, 0.12, CELL * 0.96, 0xb9bec5, -CELL * 0.42, 0.06, 0);
    addBox(g, 0.55, 0.12, CELL * 0.96, 0xb9bec5, CELL * 0.42, 0.06, 0);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for(let k = -1; k <= 1; k += 2){
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, CELL * 0.32), dashMat);
      d.position.set(0, 0.11, k * CELL * 0.25);
      g.add(d);
    }
    if(wide){
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, CELL * 0.32), dashMat);
      d.position.set(0, 0.11, 0); g.add(d);
    }
    // farolas de 3.5 unidades (~7 m reales)
    addBox(g, 0.06, 3.4, 0.06, 0x475569, -CELL * 0.42, 1.75, 0);
    addBox(g, 0.06, 3.4, 0.06, 0x475569, CELL * 0.42, 1.75, 0);
    const lm = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), lm);
    l1.position.set(-CELL * 0.42, 3.5, 0); g.add(l1);
    const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), lm);
    l2.position.set(CELL * 0.42, 3.5, 0); g.add(l2);
  }
  else if(type === "sidewalk"){
    addBox(g, CELL * 0.94, 0.10, CELL * 0.94, 0xb9bec5, 0, 0.05, 0);
  }
  else if(type === "res" || type === "com" || type === "ind"){
    buildConstructionLot(g);
  }
  else if(type === "park"){
    addBox(g, CELL * 0.9, 0.08, CELL * 0.9, 0x4d7c3a, 0, 0.04, 0);
    for(let i = 0; i < 3; i++){
      const t = makeTree(0.5 + Math.random() * 0.35);
      t.position.set((Math.random() - 0.5) * CELL * 0.5, 0.06, (Math.random() - 0.5) * CELL * 0.5);
      g.add(t);
    }
    addBox(g, 1.1, 0.14, 0.3, 0x8b5a2b, 0, 0.22, 0.8);
  }
  else if(type === "water"){
    addBox(g, CELL * 0.92, 0.06, CELL * 0.92, 0x38bdf8, 0, 0.03, 0, { roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.82 });
    addBox(g, 0.2, 1.2, 0.2, 0x9ca3af, -1.1, 0.6, -1.1);
  }
  else if(type === "power"){
    addBox(g, CELL * 0.65, 0.14, CELL * 0.65, 0x475569, 0, 0.07, 0);
    addBox(g, 0.22, 5.2, 0.22, 0xe2e8f0, 0, 2.6, 0);
    for(let b = 0; b < 3; b++){
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.10, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      blade.position.set(0, 5.25, 0);
      blade.rotation.z = (b / 3) * Math.PI;
      g.add(blade);
    }
  }
  else if(type === "service"){
    addBox(g, CELL * 0.82, 3.2, CELL * 0.82, 0xe2e8f0, 0, 1.6, 0);
    addBox(g, CELL * 0.86, 0.16, CELL * 0.86, 0xef4444, 0, 3.28, 0);
    addBox(g, 0.5, 0.16, 0.16, 0xef4444, 0, 2.4, 0.44);
    addBox(g, 0.16, 0.5, 0.16, 0xef4444, 0, 2.4, 0.44);
  }
  else if(type === "house"){
    addBox(g, CELL * 0.6, 1.8, CELL * 0.6, 0xf5e6c8, 0, 0.9, 0);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(CELL * 0.44, 0.95, 4),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9 })
    );
    roof.position.y = 2.28;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true; g.add(roof);
    addBox(g, 0.4, 0.4, 0.06, 0x1e293b, 0, 0.5, CELL * 0.31);
  }
  else if(type === "skyscraper"){
    const h = 9 + Math.random() * 8;
    addBox(g, CELL * 0.6, h, CELL * 0.6, 0x64748b, 0, h / 2, 0);
    for(let w = 1; w < Math.floor(h / 1.0); w++){
      const winMat = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xfef08a : 0x38bdf8 });
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.5, 0.12, 0.04), winMat);
      w1.position.set(0, w * 1.0, CELL * 0.31); g.add(w1);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, CELL * 0.5), winMat);
      w2.position.set(CELL * 0.31, w * 1.0, 0); g.add(w2);
    }
    addBox(g, CELL * 0.38, 0.9, CELL * 0.38, 0x334155, 0, h + 0.45, 0);
    addBox(g, 0.08, 1.6, 0.08, 0x94a3b8, 0, h + 1.7, 0);
  }
  else {
    const zc = { res: 0x4ade80, com: 0x38bdf8, ind: 0xfbbf24 }[type] || 0x64748b;
    addBox(g, CELL * 0.9, 0.06, CELL * 0.9, zc, 0, 0.03, 0, { transparent: true, opacity: 0.42 });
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
        const h = 2.0 + Math.random() * 3.5;
        addBox(g, CELL * 0.66, h, CELL * 0.66, 0xe5dcc5, 0, h / 2, 0);
        addBox(g, CELL * 0.68, 0.12, CELL * 0.68, 0x7c2d12, 0, h + 0.06, 0);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(CELL * 0.46, 0.8, 4),
          new THREE.MeshStandardMaterial({ color: 0x92400e })
        );
        roof.position.y = h + 0.45; roof.rotation.y = Math.PI / 4; g.add(roof);
      } else if(cell.type === "com"){
        const h = 3.0 + Math.random() * 4.5;
        addBox(g, CELL * 0.7, h, CELL * 0.7, 0x3b6e9e, 0, h / 2, 0);
        addBox(g, CELL * 0.74, 0.14, CELL * 0.74, 0x1e3a5f, 0, h + 0.07, 0);
      } else {
        const h = 2.0 + Math.random() * 2.5;
        addBox(g, CELL * 0.7, h, CELL * 0.7, 0x8a6f4b, 0, h / 2, 0);
        addBox(g, CELL * 0.74, 0.12, CELL * 0.74, 0x57534e, 0, h + 0.06, 0);
        addBox(g, 0.14, 2.2, 0.14, 0x78716c, CELL * 0.22, h + 1.1, 0);
      }
      updateStats();
      renderStats();
    }
  });
}
