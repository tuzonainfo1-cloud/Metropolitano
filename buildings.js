  else if(type === "power"){
    addBox(g, CELL * 0.7, 0.2, CELL * 0.7, 0x475569, 0, 0.1, 0);
    addBox(g, 0.3, 4.2, 0.3, 0xe2e8f0, 0, 2.1, 0);
    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    hub.position.set(0, 4.3, 0);
    g.add(hub);
    for(let b = 0; b < 3; b++){
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.14, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      blade.position.set(0, 4.3, 0);
      blade.rotation.z = (b / 3) * Math.PI;
      g.add(blade);
    }
  }
  else if(type === "service"){
    addBox(g, CELL * 0.85, 2.6, CELL * 0.85, 0xe2e8f0, 0, 1.3, 0);
    addBox(g, CELL * 0.88, 0.18, CELL * 0.88, 0xef4444, 0, 2.65, 0);
    addBox(g, 0.7, 0.22, 0.22, 0xef4444, 0, 2.0, 0.48);
    addBox(g, 0.22, 0.7, 0.22, 0xef4444, 0, 2.0, 0.48);
  }
  else if(type === "house"){
    addBox(g, CELL * 0.65, 1.8, CELL * 0.65, 0xf5e6c8, 0, 0.9, 0);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(CELL * 0.5, 1.1, 4),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9 })
    );
    roof.position.y = 2.35;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    addBox(g, 0.5, 0.5, 0.08, 0x1e293b, 0, 0.55, CELL * 0.33);
  }
  else if(type === "skyscraper"){
    const h = 8 + Math.random() * 6;
    addBox(g, CELL * 0.65, h, CELL * 0.65, 0x64748b, 0, h / 2, 0);
    // franjas de ventanas iluminadas
    for(let w = 1; w < Math.floor(h / 1.1); w++){
      const winMat = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xfef08a : 0x38bdf8 });
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.55, 0.16, 0.05), winMat);
      w1.position.set(0, w * 1.1, CELL * 0.33);
      g.add(w1);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, CELL * 0.55), winMat);
      w2.position.set(CELL * 0.33, w * 1.1, 0);
      g.add(w2);
    }
    addBox(g, CELL * 0.42, 1.2, CELL * 0.42, 0x334155, 0, h + 0.6, 0);
    addBox(g, 0.12, 2.2, 0.12, 0x94a3b8, 0, h + 2.2, 0);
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

/* Crecimiento automático de edificios en solares */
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
      const g = cellMeshes[key] || new THREE.Group();
      if(!cellMeshes[key]){
        g.position.set(cx, cy, cz);
        world.add(g);
        cellMeshes[key] = g;
      }
      // quitar lote de obra anterior (hijos)
      while(g.children.length > 0) g.remove(g.children[0]);

      if(cell.type === "res"){
        const h = 2.5 + Math.random() * 4.5;
        addBox(g, CELL * 0.7, h, CELL * 0.7, 0xe5dcc5, 0, h / 2, 0);
        addBox(g, CELL * 0.72, 0.18, CELL * 0.72, 0x7c2d12, 0, h + 0.1, 0);
        for(let w = 1; w < Math.floor(h / 1.1); w++){
          addBox(g, CELL * 0.5, 0.18, 0.05, 0xfef08a, 0, w * 1.1, CELL * 0.36);
        }
      } else if(cell.type === "com"){
        const h = 3.5 + Math.random() * 6;
        addBox(g, CELL * 0.74, h, CELL * 0.74, 0x3b6e9e, 0, h / 2, 0);
        addBox(g, CELL * 0.78, 0.2, CELL * 0.78, 0x1e3a5f, 0, h + 0.1, 0);
        addBox(g, CELL * 0.5, 0.5, 0.08, 0x38bdf8, 0, 1.8, CELL * 0.38, { roughness: 0.2 });
      } else {
        const h = 2.2 + Math.random() * 3;
        addBox(g, CELL * 0.75, h, CELL * 0.75, 0x8a6f4b, 0, h / 2, 0);
        addBox(g, CELL * 0.78, 0.16, CELL * 0.78, 0x57534e, 0, h + 0.08, 0);
        addBox(g, 0.25, 2.6, 0.25, 0x78716c, CELL * 0.25, h + 1.3, 0);
      }
      updateStats();
      renderStats();
    }
  });
}
