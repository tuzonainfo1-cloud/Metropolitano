"use strict";
(() => {
  const THREE = window.THREE;
  const $ = id => document.getElementById(id);
  const GRID = 64, CELL = 4, HALF = GRID * CELL / 2;
  const SAVE_KEY = "metropolitano_city_v3";
  const COST = {road:180, avenue:420, res:260, com:340, ind:380, park:650, power:5200, water:3900, school:6800, clinic:9200, fire:7600, police:8200, bus:1800, bulldoze:0};
  const LABEL = {road:"Carretera",avenue:"Avenida",res:"Residencial",com:"Comercial",ind:"Industrial",park:"Parque",power:"Central eléctrica",water:"Depósito de agua",school:"Escuela",clinic:"Centro médico",fire:"Parque de bomberos",police:"Comisaría",bus:"Parada de autobús",bulldoze:"Demoler"};
  const state = {money:85000,day:1,pop:0,jobs:0,happy:72,balance:0,tax:9,speed:1,tool:"road",cells:{},demand:{res:70,com:45,ind:55},paused:false};
  const app = $("app");
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9bc7df); scene.fog = new THREE.Fog(0x9bc7df,180,520);
  const camera = new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,1200);
  let target = new THREE.Vector3(0,0,0), radius=115, theta=Math.PI/4, phi=1.02;
  function cameraUpdate(){camera.position.set(target.x+radius*Math.sin(phi)*Math.cos(theta),target.y+radius*Math.cos(phi),target.z+radius*Math.sin(phi)*Math.sin(theta));camera.lookAt(target);}
  cameraUpdate();
  const renderer = new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
  renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;app.prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xe5f3ff,0x40513a,1.15));
  const sun=new THREE.DirectionalLight(0xffedcf,2.1);sun.position.set(100,150,80);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-170;sun.shadow.camera.right=170;sun.shadow.camera.top=170;sun.shadow.camera.bottom=-170;scene.add(sun);
  function hash(x,z){let n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);}
  function heightAt(x,z){const h=(hash(Math.floor(x/18),Math.floor(z/18))-.5)*5+(hash(Math.floor(x/7),Math.floor(z/7))-.5)*1.4;return h*(Math.min(1,Math.hypot(x,z)/65));}
  const groundGeo=new THREE.PlaneGeometry(GRID*CELL,GRID*CELL,120,120);groundGeo.rotateX(-Math.PI/2);
  const gp=groundGeo.attributes.position, colors=[];
  for(let i=0;i<gp.count;i++){const x=gp.getX(i),z=gp.getZ(i),h=heightAt(x,z);gp.setY(i,h);const k=.56+h*.008;colors.push(k,k+.12,k*.62);}
  groundGeo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));groundGeo.computeVertexNormals();
  const ground=new THREE.Mesh(groundGeo,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1}));ground.receiveShadow=true;scene.add(ground);
  const world=new THREE.Group();scene.add(world);
  const gridHelper=new THREE.GridHelper(GRID*CELL,GRID,0x6d875a,0x82936f);gridHelper.position.y=-.12;gridHelper.material.transparent=true;gridHelper.material.opacity=.13;scene.add(gridHelper);
  const hover=new THREE.Mesh(new THREE.PlaneGeometry(CELL*.96,CELL*.96),new THREE.MeshBasicMaterial({color:0x42e68a,transparent:true,opacity:.48,side:THREE.DoubleSide}));hover.rotation.x=-Math.PI/2;hover.visible=false;scene.add(hover);
  const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();let hoverCell=null,drag=false,dragMoved=false,lastX=0,lastY=0;
  const meshes={}; const cars=[]; const pedestrians=[];
  const mat=(color,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  function box(g,w,h,d,c,x,y,z,opts={}){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c,opts.roughness??.82,opts.metalness??0));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
  function tree(g,x,z,s=1){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13*s,.18*s,.9*s,7),mat(0x765034));trunk.position.set(x,.45*s,z);g.add(trunk);const crown=new THREE.Mesh(new THREE.SphereGeometry(.82*s,9,7),mat(0x397844));crown.position.set(x,1.35*s,z);crown.castShadow=true;g.add(crown);}
  function building(g,type){
    if(type==="res"){const h=2.8+hash(g.position.x,g.position.z)*2.1;box(g,2.65,h,2.65,0xd7c8aa,0,h/2+.1,0);box(g,2.8,.22,2.8,0x8c4e35,0,h+.2,0);for(let y=.8;y<h;y+=.85)for(let x of [-.7,.7])box(g,.32,.38,.04,0x8bc4d8,x,y,1.34);}
    if(type==="com"){const h=3.5+hash(g.position.x,2)*2;box(g,2.9,h,2.9,0x668ba4,0,h/2+.1,0);box(g,3,.18,3,0x273b4d,0,h+.2,0);for(let y=.7;y<h;y+=.9)box(g,2.45,.38,.05,0x9bd5e7,0,y,1.48);}
    if(type==="ind"){box(g,3,2.2,3,0x8d887b,0,1.2,0);box(g,3.2,.18,3.2,0x56534d,0,2.4,0);box(g,.48,2,.48,0x68635c,.9,3.2,-.8);box(g,.38,.18,.38,0xc3b9a5,.9,4.2,-.8);}
    if(type==="house"){box(g,2.6,1.7,2.6,0xe9dfc8,0,.9,0);const r=new THREE.Mesh(new THREE.ConeGeometry(1.95,.95,4),mat(0x9c4938));r.position.y=2.25;r.rotation.y=Math.PI/4;g.add(r);box(g,.42,.55,.06,0x5b4637,0,.48,1.32);}
    if(type==="skyscraper"){const h=11+hash(g.position.x,g.position.z)*8;box(g,2.7,h,2.7,0x71899a,0,h/2,0);for(let y=1;y<h;y+=1)box(g,2.35,.13,.04,0x8ed4e8,0,y,1.38);box(g,1.2,.65,1.2,0x405365,0,h+.32,0);}
    if(type==="park"){box(g,3.7,.12,3.7,0x4e8b4d,0,.05,0);for(let i=0;i<4;i++)tree(g,(hash(i,g.position.x)-.5)*2.5,(hash(g.position.z,i)-.5)*2.5,.65);}
    if(type==="school"||type==="clinic"||type==="fire"||type==="police"){const c={school:0xe9c76a,clinic:0xf0f1ec,fire:0xd85b48,police:0x5b83b6}[type];box(g,3.3,2.6,3.3,c,0,1.35,0);box(g,3.5,.2,3.5,0x475569,0,2.7,0);box(g,.9,.65,.08,type==="clinic"?0xd94444:0x24415c,0,1.7,1.68);}
    if(type==="power"){box(g,2.8,.2,2.8,0x65727c,0,.12,0);box(g,.3,5,.3,0xd7dce0,0,2.7,0);for(let i=0;i<3;i++){const b=box(g,2.7,.12,.12,0xd7dce0,0,4.4,0);b.rotation.y=i*Math.PI/3;}}
    if(type==="water"){box(g,2.7,1.1,2.7,0x738a99,0,.6,0);const tank=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1.6,12),mat(0x9bc5d6));tank.position.y=2;g.add(tank);}
    if(type==="bus"){box(g,1.4,1.4,.16,0x1d4ed8,0,.8,0);box(g,1.5,.12,.8,0x64748b,0,1.55,0);}
  }
  function coords(x,z){return {x:-HALF+x*CELL+CELL/2,z:-HALF+z*CELL+CELL/2};}
  function createMesh(x,z,type){const p=coords(x,z),g=new THREE.Group();g.position.set(p.x,heightAt(p.x,p.z),p.z);
    if(type==="road"||type==="avenue"){const wide=type==="avenue";box(g,3.9,.13,3.9,0x33383e,0,.08,0);box(g,.36,.15,3.9,0xc5c8c8,-1.68,.09,0);box(g,.36,.15,3.9,0xc5c8c8,1.68,.09,0);for(let a=-1;a<=1;a+=2)box(g,.08,.02,.72,0xf5e8a4,0,.16,a*1.1);if(wide)box(g,.09,.02,3.4,0xf2e5ad,0,.16,0);}
    else if(type==="bus"){building(g,type);}
    else if(["res","com","ind"].includes(type)){box(g,3.7,.08,3.7,{res:0x65a765,com:0x559ac0,ind:0xc39b52}[type],0,.04,0);if(state.cells[x+","+z].built)building(g,type);}
    else building(g,type);
    world.add(g);meshes[x+","+z]=g;
  }
  function removeMesh(x,z){const k=x+","+z;if(meshes[k]){world.remove(meshes[k]);delete meshes[k];}}
  function connectedRoad(x,z){return [[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{const c=state.cells[(x+a)+","+(z+b)];return c&&(c.type==="road"||c.type==="avenue");});}
  function notify(s){const t=$("toast");t.textContent=s;t.classList.add("show");clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.classList.remove("show"),1900);}
  function build(x,z){const k=x+","+z,t=state.tool;if(x<0||x>=GRID||z<0||z>=GRID)return;if(t==="bulldoze"){if(!state.cells[k])return;state.money+=Math.round((COST[state.cells[k].type]||200)*.3);removeMesh(x,z);delete state.cells[k];updateAll();notify("Parcela demolida");return;}if(state.cells[k]){notify("La parcela está ocupada");return;}if(t!=="road"&&t!=="avenue"&&!connectedRoad(x,z)&&!["park","power","water"].includes(t)){notify("Conecta la parcela a una carretera");return;}const cost=COST[t]||0;if(state.money<cost){notify("Fondos insuficientes");return;}state.money-=cost;state.cells[k]={type:t,built:!["res","com","ind"].includes(t),age:0};createMesh(x,z,t);updateAll();}
  function hoverAt(e){const r=renderer.domElement.getBoundingClientRect();mouse.x=((e.clientX-r.left)/r.width)*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(mouse,camera);const hit=ray.intersectObject(ground);if(!hit.length){hover.visible=false;hoverCell=null;return;}const p=hit[0].point,x=Math.floor((p.x+HALF)/CELL),z=Math.floor((p.z+HALF)/CELL);if(x<0||x>=GRID||z<0||z>=GRID){hover.visible=false;hoverCell=null;return;}hoverCell={x,z};const q=coords(x,z);hover.position.set(q.x,heightAt(q.x,q.z)+.18,q.z);hover.visible=true;hover.material.color.setHex(state.tool==="bulldoze"?0xef4444:state.cells[x+","+z]?0xf59e0b:0x42e68a);}
  renderer.domElement.addEventListener("pointerdown",e=>{if(e.button===0){dragMoved=false;}if(e.button===2||e.button===1){drag=true;dragMoved=false;lastX=e.clientX;lastY=e.clientY;}});
  window.addEventListener("pointermove",e=>{if(drag){const dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)+Math.abs(dy)>2)dragMoved=true;const pan=radius*.0015;target.x-=dx*pan;target.z+=dy*pan;lastX=e.clientX;lastY=e.clientY;cameraUpdate();}hoverAt(e);});
  window.addEventListener("pointerup",e=>{if(drag&&e.button!==0)drag=false;});
  renderer.domElement.addEventListener("click",e=>{if(!dragMoved&&hoverCell)build(hoverCell.x,hoverCell.z);drag=false;});
  renderer.domElement.addEventListener("contextmenu",e=>e.preventDefault());
  renderer.domElement.addEventListener("wheel",e=>{e.preventDefault();radius=Math.max(32,Math.min(230,radius+e.deltaY*.075));cameraUpdate();},{passive:false});
  function roads(){return Object.keys(state.cells).filter(k=>["road","avenue"].includes(state.cells[k].type));}
  function spawnCar(){const rs=roads();if(!rs.length||cars.length>55)return;const k=rs[Math.floor(Math.random()*rs.length)],p=k.split(",").map(Number),q=coords(p[0],p[1]),g=new THREE.Group();box(g,1,.42,1.9,[0xc74e43,0x3978b9,0xe5bd4b,0xeeeeea,0x3e4650][Math.floor(Math.random()*5)],0,.3,0);box(g,.78,.38,.8,0x9bc7d7,0,.66,-.1);g.position.set(q.x,heightAt(q.x,q.z)+.18,q.z);g.userData={x:p[0],z:p[1],dir:Math.floor(Math.random()*4),wait:0};world.add(g);cars.push(g);}
  function trafficUpdate(){for(const c of cars){const dirs=[[1,0],[-1,0],[0,1],[0,-1]],d=dirs[c.userData.dir],nx=c.userData.x+d[0],nz=c.userData.z+d[1],next=state.cells[nx+","+nz];if(!next||!["road","avenue"].includes(next.type)){const opts=dirs.map((v,i)=>({i,c:state.cells[(c.userData.x+v[0])+","+(c.userData.z+v[1])]})).filter(o=>o.c&&["road","avenue"].includes(o.c.type));if(opts.length)c.userData.dir=opts[Math.floor(Math.random()*opts.length)].i;else continue;}const nd=dirs[c.userData.dir],p=coords(c.userData.x,c.userData.z);c.position.x+=(nd[0]*.025);c.position.z+=(nd[1]*.025);if(Math.hypot(c.position.x-p.x,c.position.z-p.z)>CELL*.48){c.userData.x+=nd[0];c.userData.z+=nd[1];}c.position.y=heightAt(c.position.x,c.position.z)+.18;c.rotation.y=Math.atan2(nd[0],nd[1]);}}
  function spawnPeople(){const homes=Object.keys(state.cells).filter(k=>state.cells[k].type==="res"&&state.cells[k].built);while(pedestrians.length<Math.min(35,state.pop/18)&&homes.length){const p=homes[Math.floor(Math.random()*homes.length)].split(",").map(Number),q=coords(p[0],p[1]),g=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(.11,.15,.65,6),mat([0x4d83b6,0x8a5d9c,0xb36d4f,0x47835e][Math.floor(Math.random()*4)]));body.position.y=.42;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.12,7,6),mat(0xe3bd98));head.position.y=.85;g.add(head);g.position.set(q.x,heightAt(q.x,q.z)+.12,q.z);g.userData={dx:Math.random()-.5,dz:Math.random()-.5};world.add(g);pedestrians.push(g);}}
  function services(){const list=Object.values(state.cells);const power=list.some(c=>c.type==="power"),water=list.some(c=>c.type==="water");return {power,water,school:list.some(c=>c.type==="school"),clinic:list.some(c=>c.type==="clinic"),fire:list.some(c=>c.type==="fire"),police:list.some(c=>c.type==="police")};}
  function simulate(){let res=0,com=0,ind=0,homes=0,jobs=0,roadN=0;const svc=services();for(const [k,c] of Object.entries(state.cells)){if(["road","avenue"].includes(c.type))roadN++;if(c.type==="res"&&c.built){homes++;res+=12;}if(c.type==="com"&&c.built){com++;jobs+=9;}if(c.type==="ind"&&c.built){ind++;jobs+=16;}}
    const access=Math.min(1,roadN/Math.max(1,(homes+com+ind)*1.3));const serviceFactor=(svc.power?1:.55)*(svc.water?1:.65);const targetPop=homes*18*access*serviceFactor;state.pop=Math.max(0,Math.round(state.pop+(targetPop-state.pop)*.24));state.jobs=jobs;const taxIncome=Math.round(state.pop*state.tax*.18+jobs*3.2);const upkeep=Math.round(roadN*13+homes*9+com*14+ind*19+Object.values(state.cells).filter(c=>["power","water","school","clinic","fire","police","park","bus"].includes(c.type)).length*42);state.balance=taxIncome-upkeep;state.money+=state.balance;const serviceScore=(svc.school?5:0)+(svc.clinic?8:0)+(svc.fire?4:0)+(svc.police?4:0)+(svc.power?4:0)+(svc.water?4:0);state.happy=Math.max(8,Math.min(98,Math.round(48+serviceScore+Math.min(15,roadN/4)-Math.max(0,ind*2-homes)*1.5)));for(const c of Object.values(state.cells)){if(["res","com","ind"].includes(c.type)&&!c.built){const need=c.type==="res"?state.demand.res:c.type==="com"?state.demand.com:state.demand.ind;if(Math.random()<.2+need/450){c.built=true;}}}
    for(const [k,c] of Object.entries(state.cells)){if(c.built&&["res","com","ind"].includes(c.type)){const p=k.split(",").map(Number),m=meshes[k];if(m&&m.children.length<4)building(m,c.type);}}
    state.demand.res=Math.max(5,Math.min(100,Math.round(65-state.pop/30+state.happy/8)));state.demand.com=Math.max(5,Math.min(100,Math.round(45+state.pop/45-jobs/12)));state.demand.ind=Math.max(5,Math.min(100,Math.round(55+state.pop/55-jobs/10)));state.day++;for(let i=0;i<Math.min(3,Math.floor(state.pop/80));i++)spawnCar();spawnPeople();updateAll();}
  function updateAll(){const fmt=n=>Math.round(n).toLocaleString("es-ES");$("money").textContent=fmt(state.money);$("balance").textContent=(state.balance>=0?"+":"")+fmt(state.balance)+" €";$("population").textContent=fmt(state.pop);$("jobs").textContent=fmt(state.jobs);$("happy").textContent=state.happy+"%";$("day").textContent=state.day;$("d-res").style.width=state.demand.res+"%";$("d-com").style.width=state.demand.com+"%";$("d-ind").style.width=state.demand.ind+"%";$("road-count").textContent=roads().length;$("car-count").textContent=cars.length;$("tool-cost").textContent=(COST[state.tool]||0).toLocaleString("es-ES")+" €";$("tool-name").textContent=LABEL[state.tool];const svc=services();$("svc").textContent=["Electricidad "+(svc.power?"✓":"✕"),"Agua "+(svc.water?"✓":"✕"),"Educación "+(svc.school?"✓":"✕"),"Sanidad "+(svc.clinic?"✓":"✕")].join(" · ");drawMini();}
  function drawMini(){const c=$("mini"),ctx=c.getContext("2d"),s=c.width/GRID;ctx.fillStyle="#42613d";ctx.fillRect(0,0,c.width,c.height);for(const [k,v] of Object.entries(state.cells)){const [x,z]=k.split(",").map(Number),col={road:"#b9b9b9",avenue:"#f5f5f5",res:"#65ad70",com:"#53a9ce",ind:"#d7a64e",park:"#2e8546",power:"#f6d85b",water:"#438ed4",school:"#e7c86d",clinic:"#e5e7eb",fire:"#e45a45",police:"#4f83be",bus:"#2563eb"}[v.type]||"#fff";ctx.fillStyle=col;ctx.fillRect(x*s,z*s,Math.ceil(s),Math.ceil(s));}}
  function setTool(t){state.tool=t;document.querySelectorAll("[data-tool]").forEach(b=>b.classList.toggle("active",b.dataset.tool===t));hover.material.color.setHex(t==="bulldoze"?0xef4444:0x42e68a);updateAll();}
  document.querySelectorAll("[data-tool]").forEach(b=>b.addEventListener("click",()=>setTool(b.dataset.tool)));
  document.querySelectorAll("[data-speed]").forEach(b=>b.addEventListener("click",()=>{state.speed=Number(b.dataset.speed);document.querySelectorAll("[data-speed]").forEach(x=>x.classList.toggle("active",x===b));}));
  $("rotate").addEventListener("click",()=>{theta+=Math.PI/4;cameraUpdate();});
  $("save").addEventListener("click",()=>{localStorage.setItem(SAVE_KEY,JSON.stringify(state));notify("Partida guardada en este navegador");});
  $("load").addEventListener("click",()=>{const raw=localStorage.getItem(SAVE_KEY);if(!raw){notify("No hay partida guardada");return;}const data=JSON.parse(raw);Object.assign(state,data);world.clear();Object.keys(meshes).forEach(k=>delete meshes[k]);cars.splice(0).forEach(c=>{});pedestrians.splice(0).forEach(c=>{});for(const [k,c] of Object.entries(state.cells)){const p=k.split(",").map(Number);createMesh(p[0],p[1],c.type);}updateAll();notify("Partida cargada");});
  $("new").addEventListener("click",()=>{if(!confirm("¿Crear una ciudad nueva? Se perderá la ciudad actual si no la has guardado."))return;state.money=85000;state.day=1;state.pop=0;state.jobs=0;state.happy=72;state.balance=0;state.cells={};world.clear();Object.keys(meshes).forEach(k=>delete meshes[k]);cars.length=0;pedestrians.length=0;updateAll();notify("Nueva ciudad lista");});
  $("tax").addEventListener("input",e=>{state.tax=Number(e.target.value);$("tax-val").textContent=state.tax+"%";});
  $("pause").addEventListener("click",()=>{state.paused=!state.paused;$("pause").textContent=state.paused?"▶ Continuar":"Ⅱ Pausar";});
  let last=performance.now(),acc=0;
  function animate(now){requestAnimationFrame(animate);const dt=Math.min(60,now-last);last=now;if(!state.paused){acc+=dt*state.speed;while(acc>4200){acc-=4200;simulate();}trafficUpdate();}renderer.render(scene,camera);}
  window.addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
  updateAll();animate(performance.now());
})();