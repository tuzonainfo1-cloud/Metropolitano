"use strict";

let currentTool = "road";

function updateStats(){
  let h = 0, s = 0, f = 0, r = 0;
  Object.values(state.cells).forEach(c => {
    if(c.type === "road" || c.type === "avenue" || c.type === "sidewalk") r++;
    if((c.type === "res" || c.type === "house") && c.built) h++;
    if(c.type === "com" && c.built) s++;
    if(c.type === "ind" && c.built) f++;
  });
  state.stats = { houses: h, shops: s, factories: f, roads: r };
}

function renderStats(){
  const mEl = document.getElementById("ui-money");
  if(mEl) mEl.textContent = Math.floor(state.money).toLocaleString("es-ES");
  const pEl = document.getElementById("ui-pop");
  if(pEl) pEl.textContent = Math.floor(state.stats.houses * 8);
  const hEl = document.getElementById("ui-happy");
  if(hEl) hEl.textContent = state.happy + "%";
  const dEl = document.getElementById("ui-day");
  if(dEl) dEl.textContent = state.day;
  const hh = document.getElementById("ui-houses"); if(hh) hh.textContent = state.stats.houses;
  const sh = document.getElementById("ui-shops"); if(sh) sh.textContent = state.stats.shops;
  const fa = document.getElementById("ui-factories"); if(fa) fa.textContent = state.stats.factories;
  const ro = document.getElementById("ui-roads"); if(ro) ro.textContent = state.stats.roads;
  const ca = document.getElementById("ui-cars"); if(ca) ca.textContent = cars.length;

  const rr = document.getElementById("rci-res"); if(rr) rr.style.height = state.demand.res + "%";
  const rc = document.getElementById("rci-com"); if(rc) rc.style.height = state.demand.com + "%";
  const ri = document.getElementById("rci-ind"); if(ri) ri.style.height = state.demand.ind + "%";
}

function simulateDay(){
  const income = state.stats.houses * 18 + state.stats.shops * 32 + state.stats.factories * 45;
  const expenses = state.stats.roads * 8 + state.stats.houses * 4;
  state.money += income - expenses;
  state.demand.res = Math.max(10, Math.min(100, state.demand.res + (Math.random() * 8 - 3)));
  state.demand.com = Math.max(10, Math.min(100, state.demand.com + (Math.random() * 8 - 3)));
  state.demand.ind = Math.max(10, Math.min(100, state.demand.ind + (Math.random() * 8 - 3)));
  state.day++;
  growBuildings();
  renderStats();
  drawMinimap();
}

function toast(msg){
  const t = document.getElementById("toast");
  if(!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove("show"), 2000);
}

function drawMinimap(){
  const c = document.getElementById("minimap-canvas");
  if(!c) return;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1c3a24";
  ctx.fillRect(0, 0, c.width, c.height);
  const s = c.width / GRID;
  Object.keys(state.cells).forEach(key => {
    const p = key.split(",");
    const x = Number(p[0]), z = Number(p[1]);
    const t = state.cells[key].type;
    ctx.fillStyle = t === "road" || t === "avenue" || t === "sidewalk" ? "#94a3b8" :
                    t === "res" || t === "house" ? "#4ade80" :
                    t === "skyscraper" ? "#a78bfa" :
                    t === "com" ? "#38bdf8" :
                    t === "ind" ? "#fbbf24" :
                    t === "water" ? "#60a5fa" : "#f472b6";
    ctx.fillRect(x * s, z * s, Math.ceil(s), Math.ceil(s));
  });
}

/* UI: categorías y selección de herramienta */
function initUI(){
  document.querySelectorAll(".dock-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if(btn.dataset.tool){
        document.querySelectorAll(".dock-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentTool = btn.dataset.tool;
        updateHoverColor();
        return;
      }
      const cat = btn.dataset.cat;
      document.querySelectorAll(".dock-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".tool-category").forEach(c => c.classList.remove("active"));
      const catEl = document.getElementById("cat-" + cat);
      if(catEl) catEl.classList.add("active");
    });
  });

  document.querySelectorAll(".tool-item").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tool-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentTool = btn.dataset.tool;
      updateHoverColor();
    });
  });

  document.querySelectorAll(".sp-btn").forEach(b => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".sp-btn").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      state.speed = parseFloat(b.dataset.speed);
    });
  });

  document.getElementById("btn-save").addEventListener("click", () => {
    try{
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      toast("💾 Partida guardada");
    }catch(e){ toast("❌ Error al guardar"); }
  });

  document.getElementById("btn-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "metropolis_partida.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    if(confirm("¿Reiniciar la ciudad?")){
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    }
  });

  // Abrir categoría inicial
  const firstCat = document.getElementById("cat-road");
  if(firstCat) firstCat.classList.add("active");
}
  const toolInfo = {
    road:["🛣️ Carretera","1.500 € · Calle de dos carriles con acera"],
    avenue:["🛤️ Avenida","3.200 € · Avenida ancha con doble carril y farolas"],
    sidewalk:["🚶 Acera","600 € · Zona peatonal"],
    res:["🏠 Residencial","1.500 € · Solar para viviendas"],
    house:["🏡 Chalé","1.200 € · Vivienda unifamiliar con tejado"],
    skyscraper:["🏢 Rascacielos","9.000 € · Edificio alto con ventanas luminosas"],
    com:["🏬 Comercio","2.000 € · Zona comercial"],
    ind:["🏭 Industria","2.500 € · Zona industrial"],
    park:["🌳 Parque","800 € · Zona verde con árboles y banco"],
    water:["💧 Agua","1.200 € · Torre de agua y depósito"],
    power:["⚡ Energía","3.200 € · Aerogenerador"],
    service:["🏥 Hospital","4.200 € · Centro de servicios"],
    bulldoze:["🚜 Demoler","Recupera el 40 % del coste"]
  };

  document.querySelectorAll("[data-tool]").forEach(b => {
    b.addEventListener("click", () => {
      const info = toolInfo[b.dataset.tool];
      if(info){
        const ht = document.getElementById("hint-title");
        const hd = document.getElementById("hint-desc");
        if(ht) ht.textContent = info[0];
        if(hd) hd.textContent = info[1];
      }
    });
  });
