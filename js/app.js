import * as THREE from 'https://unpkg.com/three@0.160.1/build/three.module.js';

'use strict';

const POINTS = window.HAUNTED_POINTS || [];
const ROUTES = window.ROUTES || [];
const RISK_ZONES = window.RISK_ZONES || [];
const FACILITIES = window.FACILITIES || [];
const WORLD = window.WORLD_SETTINGS || { spawn:{x:0,y:1,z:-170,rotation:0}, bounds:{minX:-190,maxX:200,minZ:-205,maxZ:190} };
const CAR_COLLISION_RADIUS = 4.35;
const AUDIO = window.AUDIO || {};

const PERF = {
  // Balanced: feel visual dibalikin lebih ramai, tapi render dicap supaya laptop tidak terlalu berat.
  buildingCount: 210,
  treeCount: 115,
  starCount: 120,
  targetFps: 45,
  minimapInterval: 0.18,
  missionUiInterval: 0.32,
  maxLowPixelRatio: 0.9,
  maxHighPixelRatio: 1.15
};
const AUTO_POPUP_RADIUS = 10; // popup otomatis hanya saat mobil sangat dekat dengan objek
const POINT_INTERACT_RADIUS = 20;
const SECRET_INTERACT_RADIUS = 16;
const FOG_DENSITY = { normal: 0.0022, kliwon: 0.0042 };
let lastFrameAt = 0;

const SECRET_NOTES = [
  {id:'radio-1', icon:'📻', title:'Radio Retak', x:-145, z:-180, audio:'radio', text:'Sinyal radio memanggil dari gang yang tidak ada di peta.', hint:'Petunjuk: relik pertama biasanya berada di pinggir koridor ramai, bukan di tengah bangunan.', effect:'Membuka clue lokasi relik dan menambah aura pengambilan relik.'},
  {id:'mirror-1', icon:'🪞', title:'Pantulan Tamansari', x:-116, z:126, audio:'water', text:'Di air gelap, mobilmu terlihat berhenti walau kamu masih berjalan.', hint:'Petunjuk: jangan cari relik di pusat model; lihat sisi jalan yang masih bisa dilewati mobil.', effect:'Meningkatkan sanity dan memperlemah efek trap.'},
  {id:'tree-1', icon:'🌳', title:'Bisikan Beringin', x:-36, z:168, audio:'whisper', text:'Beringin tidak bergerak, tapi bayangannya menyeberang jalan.', hint:'Petunjuk: relik di area terbuka lebih mudah diambil dari sisi luar lingkaran landmark.', effect:'Radius pickup relik bertambah sehingga relik lebih mudah dikoleksi.'},
  {id:'gate-1', icon:'🚪', title:'Gerbang Krapyak', x:42, z:260, audio:'forest', text:'Di ujung selatan, suara kota dipotong seperti radio mati.', hint:'Petunjuk: trap mata merah lebih berbahaya kalau secret note belum lengkap.', effect:'Mengurangi damage trap mata merah.'},
  {id:'grave-1', icon:'🪦', title:'Gang Kotagede', x:226, z:126, audio:'bell', text:'Setiap belokan terasa kembali ke pintu makam yang sama.', hint:'Petunjuk: kumpulkan semua note untuk membuka ending penuh WebGIS.', effect:'Menambah progress ending dan menstabilkan danger meter.'},
  {id:'zero-1', icon:'🕳️', title:'Nol Kilometer Kedua', x:72, z:2, audio:'hum', text:'Angka nol muncul lagi di tempat yang bukan pusat kota.', hint:'Petunjuk akhir: setelah semua note terbaca, mini game relik jadi jauh lebih aman.', effect:'Membuka buff akhir: pickup relik lebih luas dan trap lebih lemah.'}
];

const MISSION_PATH = ['tugu','malioboro','nolkm','keraton','tamansari','alkid','krapyak'];
const LAYER_DEFAULTS = {
  routes:true,
  risks:true,
  safe:true,
  legends:true,
  secrets:true,
  buildings:true,
  vegetation:true,
  webgisGrid:true
};

const WEBGIS_LAYER_META = {
  routes:{label:'Jalan & rute eksplorasi', icon:'🛣️'},
  risks:{label:'Zona rawan horor', icon:'🔴'},
  safe:{label:'Safe zone', icon:'🟢'},
  legends:{label:'Titik urban legend', icon:'🕯️'},
  secrets:{label:'Secret note', icon:'🟣'},
  buildings:{label:'Bangunan / obstacle', icon:'🏚️'},
  vegetation:{label:'Vegetasi & ambience', icon:'🌲'},
  webgisGrid:{label:'Grid koordinat WebGIS', icon:'▦'}
};

const state = {
  started:false,
  muted:false,
  quality:'high',
  cameraMode:'top',
  kliwon:false,
  ghostHunt:false,
  miniGame:false,
  mapVisible:true,
  layers:{...LAYER_DEFAULTS},
  missionIndex:0,
  endingShown:false,
  discovered:new Set(),
  foundSecrets:new Set(),
  collected:0,
  sanity:100,
  danger:0,
  speedKmh:0,
  nearest:null,
  activeTrack:null,
  activeTrackKey:null,
  lastScareAt:0,
  lastCollisionAt:0,
  scareCooldownMs:9000,
  scareVisible:false,
  idle:0,
  lastInteract:0,
  lastSecretHintAt:0,
  areaPopupSeen:new Set(),
  currentPopupPointId:null,
  uiFingerprint:'',
  minimapTimer:0,
  missionUiTimer:0
};

const input = {
  forward:false,
  back:false,
  left:false,
  right:false,
  boost:false,
  brake:false,
  jump:false
};

const vehicle = {
  group:null,
  speed:0,
  verticalSpeed:0,
  grounded:true,
  steering:0,
  spawn:new THREE.Vector3(WORLD.spawn.x, WORLD.spawn.y, WORLD.spawn.z)
};

const refs = {};
let UI = null;

function setupUIRefs(){
  refs.heroPanel = document.getElementById('heroPanel') || document.querySelector('.hero-panel');
  refs.legendPanel = document.getElementById('legendPanel') || document.querySelector('.legend-panel');
  refs.controlPanel = document.getElementById('controlPanel') || document.querySelector('.control-panel');
  refs.infoPanel = document.getElementById('infoPanel') || document.querySelector('.info-panel');
  refs.achievementPanel = document.getElementById('achievementPanel') || document.querySelector('.achievement-panel');
  refs.layerPanel = document.getElementById('layerPanel') || document.querySelector('.layer-panel');
  refs.driveHud = document.getElementById('driveHud') || document.querySelector('.drive-hud');

  refs.heroHeader = refs.heroPanel?.querySelector('.drag-handle');
  refs.legendHeader = refs.legendPanel?.querySelector('.drag-handle');
  refs.controlHeader = refs.controlPanel?.querySelector('.drag-handle');
  refs.infoHeader = refs.infoPanel?.querySelector('.drag-handle');

  UI = {
    hero: refs.heroPanel,
    hud: refs.driveHud,
    control: refs.controlPanel,
    legend: refs.legendPanel,
    info: refs.infoPanel,
    achievement: refs.achievementPanel,
    layer: refs.layerPanel,
    game: refs.gamePanel,
    intro: refs.introGate
  };
}

function show(el){
  if(!el) return;
  el.classList.remove('hidden');
  el.classList.add('ui-visible');
}

function hide(el){
  if(!el) return;
  el.classList.add('hidden');
  el.classList.remove('ui-visible');
}
function showDock(){
  const dock = document.getElementById('uiDock');
  if(!dock) return;

  dock.classList.remove('hidden');
}
function togglePanel(panel){
  if(!panel) return;

  const isClosed =
    panel.classList.contains('hidden') ||
    !panel.classList.contains('ui-visible');

  if(isClosed){
    show(panel);
  } else {
    hide(panel);
  }
}
function setupDockButtons(){
  const dock = document.getElementById('uiDock');
  if(!dock) return;

  document.getElementById('quickDock')?.remove();

  document.querySelectorAll('.ui-dock').forEach(item => {
    if(item.id !== 'uiDock') item.remove();
  });

  dock.innerHTML = `
    <button type="button" id="dockToggle" class="dock-toggle">☰ UI</button>

    <div class="dock-menu">
      <button type="button" data-panel="heroPanel">Hero</button>
      <button type="button" data-panel="controlPanel">Control</button>
      <button type="button" data-panel="legendPanel">Legend</button>
      <button type="button" data-panel="infoPanel">Info</button>
      <button type="button" data-panel="achievementPanel">Progress</button>
      <button type="button" data-panel="layerPanel">Layer</button>
      <button type="button" data-panel="driveHud">HUD</button>
    </div>
  `;

  const toggleBtn = dock.querySelector('#dockToggle');

  toggleBtn.addEventListener('click', e => {
    e.stopPropagation();
    dock.classList.toggle('dock-open');
  });

  dock.querySelectorAll('.dock-menu button').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();

      const panel = document.getElementById(btn.dataset.panel);
      togglePanel(panel);

      dock.classList.remove('dock-open');
    });
  });
}

const objects = {
  scene:null,
  camera:null,
  renderer:null,
  clock:null,
  car:null,
  headlights:null,
  ghostLight:null,
  labels:[],
  riskMeshes:[],
  safeMeshes:[],
  routeMeshes:[],
  webgisGridObjects:[],
  buildingMeshes:[],
  vegetationMeshes:[],
  missionObjects:[],
  relics:[],
  traps:[],
  secrets:[],
  landmarkGroups:[],
  colliders:[],
  animated:[]
};

const creatures = {
  kunti:{name:'KUNTILANAK', img:'assets/img/jumpscare_kunti_face.png', sequence:['terror','kuntiLaugh','scream']},
  pocong:{name:'POCONG', img:'assets/img/jumpscare_pocong_face.png', sequence:['terror','scream']},
  genderuwo:{name:'GENDERUWO', img:'assets/img/jumpscare_genderuwo_face.png', sequence:['terror','thunder']}
};

initDomRefs();
setupUIRefs();
initThree();
createWorld();
bindUI();
renderLegendList(POINTS.slice(0, 3));
makeDraggable();
updateUI();
animate();

globalThis.playLocationAudio = playLocationAudio;
globalThis.focusLocation = focusLocation;
globalThis.interactWithPoint = interactWithPoint;

function initDomRefs(){
  const ids = [
    'worldCanvas','introGate','enterBtn',
    'kliwonBtn','ghostHuntBtn','miniGameBtn',
    'qualityBtn','cameraBtn','mapBtn','respawnBtn','resetBtn',
    'muteBtn','panicBtn','toast','infoContent',
    'legendItems','searchInput','mSpeed','hudSpeed',
    'mLegend','mRelic','mSanity','dangerText',
    'dangerFill','nearHint','gamePanel','gameProgress',
    'gameStatus','scenarioTitle','scenarioText','miniMap',
    'achievementPanel','achievementsList','missionText','discoveryText',
    'layerPanel','layerStatus','activeWaypoint','activeWaypointDetail','missionHint',
    'jumpscareOverlay','jumpscareImage','jumpscareCaption',
    'flashLayer','bloodText',
    'storyPopup','storyPopupMeta','storyPopupTitle','storyPopupText','storyPopupQuote','storyPopupSpatial','storyPopupClose','storyPopupInfo','storyTriggerBtn'
  ];

  ids.forEach(id => {
    refs[id] = document.getElementById(id);
  });
}

function initThree(){
  objects.scene = new THREE.Scene();
  objects.scene.background = new THREE.Color(0x030308);
  objects.scene.fog = new THREE.FogExp2(0x06040a, FOG_DENSITY.normal);

  objects.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 900);
  objects.camera.position.set(0, 145, 0);
  objects.camera.up.set(0, 0, -1);

  objects.renderer = new THREE.WebGLRenderer({canvas:refs.worldCanvas, antialias:true, powerPreference:'high-performance'});
  objects.renderer.setSize(window.innerWidth, window.innerHeight);
  refs.worldCanvas.tabIndex = 0;
  refs.worldCanvas.style.outline = 'none';
  refs.worldCanvas.addEventListener('pointerdown', () => refs.worldCanvas.focus());
  objects.renderer.setPixelRatio(Math.min(devicePixelRatio, PERF.maxHighPixelRatio));
  objects.renderer.outputColorSpace = THREE.SRGBColorSpace;
  objects.renderer.shadowMap.enabled = false;
  // Shadow tetap dimatikan supaya ringan, tapi visual map dikembalikan lebih ramai.

  objects.clock = new THREE.Clock();

  const ambient = new THREE.AmbientLight(0x8b78c9, 0.9);
  objects.scene.add(ambient);

  const moon = new THREE.DirectionalLight(0xb7d5ff, 1.25);
  moon.position.set(-60, 120, -80);
  moon.castShadow = false;
  moon.shadow.mapSize.set(512, 512);
  moon.shadow.camera.left = -420;
  moon.shadow.camera.right = 420;
  moon.shadow.camera.top = 420;
  moon.shadow.camera.bottom = -420;
  objects.scene.add(moon);

  const redGlow = new THREE.PointLight(0xff0f68, state.quality === 'high' ? 1.05 : 0.36, 115, 1.7);
  redGlow.position.set(0, 24, 15);
  objects.scene.add(redGlow);

  objects.ghostLight = new THREE.SpotLight(0xff4fb8, 0, 65, Math.PI * 0.18, 0.45, 1.2);
  objects.ghostLight.position.set(0, 6, 0);
  objects.scene.add(objects.ghostLight);
  objects.scene.add(objects.ghostLight.target);

  window.addEventListener('resize', onResize);
}

function createWorld(){
  createGround();
  createCoordinateGrid();
  createBoundaryWalls();
  createRouteRoads();
  createRiskAndSafeZones();
  createFacilities();
  createLandmarks();
  createDecorativeCity();
  createRoadsideLights();
  createDistrictLabels();
  createHorrorSecrets();
  createMissionBeacon();
  createVehicle();
  createSkyObjects();
}

function createGround(){
  const b = WORLD.bounds;
  const worldWidth = (b.maxX - b.minX) + 70;
  const worldDepth = (b.maxZ - b.minZ) + 70;
  const centerX = (b.minX + b.maxX) / 2;
  const centerZ = (b.minZ + b.maxZ) / 2;

  const mat = new THREE.MeshStandardMaterial({color:0x0d0f18, roughness:0.94, metalness:0.03});
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(worldWidth, worldDepth, 18, 18), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(centerX, 0, centerZ);
  ground.receiveShadow = true;
  objects.scene.add(ground);

  const gridSize = Math.max(worldWidth, worldDepth) - 28;
  const grid = new THREE.GridHelper(gridSize, 40, 0x362040, 0x151321);
  grid.position.set(centerX, 0.012, centerZ);
  grid.material.transparent = true;
  grid.material.opacity = 0.42;
  objects.scene.add(grid);
  objects.webgisGridObjects.push(grid);

  const boundaryMat = new THREE.LineBasicMaterial({color:0xff4fb8, transparent:true, opacity:0.82});
  const boundaryPts = [
    new THREE.Vector3(b.minX, .05, b.minZ), new THREE.Vector3(b.maxX, .05, b.minZ),
    new THREE.Vector3(b.maxX, .05, b.maxZ), new THREE.Vector3(b.minX, .05, b.maxZ),
    new THREE.Vector3(b.minX, .05, b.minZ)
  ];
  objects.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(boundaryPts), boundaryMat));
}

function createRouteRoads(){
  const spawnAnchor = getSpawnAnchorPoint();
  if(spawnAnchor){
    createRoadSegment({x:WORLD.spawn.x, z:WORLD.spawn.z}, spawnAnchor, '#70d6ff', 'Spawn Gate');
    createRouteLine([{x:WORLD.spawn.x, z:WORLD.spawn.z}, spawnAnchor], '#70d6ff');
  }

  ROUTES.forEach(route => {
    const pts = route.ids.map(id => POINTS.find(p => p.id === id)).filter(Boolean);
    for(let i=0;i<pts.length-1;i++) createRoadSegment(pts[i], pts[i+1], route.color, i === 0 ? route.name : '');
    createRouteLine(pts, route.color);
  });
}

function createRoadSegment(a, b, color, label){
  const ax = a.x, az = a.z, bx = b.x, bz = b.z;
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);

  const road = new THREE.Mesh(
    new THREE.BoxGeometry(13, .08, len + 9),
    new THREE.MeshStandardMaterial({color:0x1b1b2a, roughness:.82, metalness:.04, emissive:0x050511, emissiveIntensity:.18})
  );
  road.position.set((ax+bx)/2, .055, (az+bz)/2);
  road.rotation.y = angle;
  road.receiveShadow = true;
  objects.scene.add(road);
  objects.routeMeshes.push(road);

  const edgeMat = new THREE.MeshBasicMaterial({color:new THREE.Color(color), transparent:true, opacity:.78});
  [-6.8, 6.8].forEach(offset => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.7, .1, len + 9), edgeMat);
    edge.position.set((ax+bx)/2 + Math.cos(angle) * offset, .09, (az+bz)/2 - Math.sin(angle) * offset);
    edge.rotation.y = angle;
    objects.scene.add(edge);
    objects.routeMeshes.push(edge);
  });

  const centerLine = new THREE.Mesh(
    new THREE.BoxGeometry(.38, .11, len + 7),
    new THREE.MeshBasicMaterial({color:0xffde72, transparent:true, opacity:.34})
  );
  centerLine.position.set((ax+bx)/2, .13, (az+bz)/2);
  centerLine.rotation.y = angle;
  objects.scene.add(centerLine);
  objects.routeMeshes.push(centerLine);

  if(label) {
    const spr = createTextSprite(label, {fontSize:24, color:'#70d6ff', background:'rgba(0,0,0,.16)'});
    spr.position.set((ax+bx)/2, 1.8, (az+bz)/2);
    spr.scale.set(10, 2.8, 1);
    objects.scene.add(spr);
  }
}

function createRouteLine(points, color){
  const verts = points.map(p => new THREE.Vector3(p.x, .25, p.z));
  const geo = new THREE.BufferGeometry().setFromPoints(verts);
  const mat = new THREE.LineBasicMaterial({color:new THREE.Color(color), transparent:true, opacity:.72});
  const line = new THREE.Line(geo, mat);
  objects.scene.add(line);
  objects.routeMeshes.push(line);
}

function createRiskAndSafeZones(){
  RISK_ZONES.forEach(zone => {
    const geo = new THREE.CylinderGeometry(zone.radius, zone.radius, .18, 32, 1, true);
    const mat = new THREE.MeshBasicMaterial({color:0xff174f, transparent:true, opacity:zone.level === 'high' ? .22 : .14, depthWrite:false, side:THREE.DoubleSide});
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(zone.x, .2, zone.z);
    mesh.userData = {type:'risk', zone};
    objects.scene.add(mesh);
    objects.riskMeshes.push(mesh);

    const ring = new THREE.Mesh(new THREE.RingGeometry(zone.radius-.5, zone.radius+.5, 40), new THREE.MeshBasicMaterial({color:0xff174f, transparent:true, opacity:.65, side:THREE.DoubleSide}));
    ring.rotation.x = -Math.PI/2;
    ring.position.set(zone.x, .32, zone.z);
    objects.scene.add(ring);
    objects.animated.push({mesh:ring, type:'ring', speed:.9});
  });

  FACILITIES.forEach(f => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(f.radius-.5, f.radius+.5, 36), new THREE.MeshBasicMaterial({color:0x33d17a, transparent:true, opacity:.72, side:THREE.DoubleSide}));
    ring.rotation.x = -Math.PI/2;
    ring.position.set(f.x, .34, f.z);
    ring.userData = {type:'safe', facility:f};
    objects.scene.add(ring);
    objects.safeMeshes.push(ring);

    const fill = new THREE.Mesh(new THREE.CircleGeometry(f.radius, 36), new THREE.MeshBasicMaterial({color:0x33d17a, transparent:true, opacity:.09, side:THREE.DoubleSide, depthWrite:false}));
    fill.rotation.x = -Math.PI/2;
    fill.position.set(f.x, .18, f.z);
    objects.scene.add(fill);
  });
}

function createFacilities(){
  FACILITIES.forEach(f => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.55,.75,6,12), new THREE.MeshStandardMaterial({color:0x0f5d38, emissive:0x052b1b, roughness:.7}));
    pole.position.set(f.x, 3, f.z);
    pole.castShadow = true;
    objects.scene.add(pole);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8), new THREE.MeshStandardMaterial({color:0x33d17a, emissive:0x33d17a, emissiveIntensity:1.4, roughness:.3}));
    beacon.position.set(f.x, 7, f.z);
    objects.scene.add(beacon);
    objects.animated.push({mesh:beacon, type:'hover', amplitude:.45, baseY:7, speed:1.8});

    if(state.quality === 'high'){
      const light = new THREE.PointLight(0x33d17a, .7, 24);
      light.position.set(f.x, 8, f.z);
      objects.scene.add(light);
    }

    const label = createTextSprite(f.name, {fontSize:28, color:'#8fffc1', background:'rgba(0,0,0,.22)'});
    label.position.set(f.x, 10, f.z);
    label.scale.set(13, 3.4, 1);
    objects.scene.add(label);
    addCircleCollider(f.x, f.z, 3.6, f.name, 'safe');
  });
}

function createLandmarks(){
  POINTS.forEach((p, index) => {
    const group = new THREE.Group();
    group.position.set(p.x, 0, p.z);
    group.userData = {type:'haunted-point', point:p};

    const baseMat = new THREE.MeshStandardMaterial({color:0x16111d, roughness:.86, metalness:.08});
    const accentMat = new THREE.MeshStandardMaterial({color:0x3a173e, emissive:0x240018, emissiveIntensity:.25, roughness:.76});
    const glowMat = new THREE.MeshStandardMaterial({color:0xff4fb8, emissive:0xff0f68, emissiveIntensity:1.45, roughness:.35});

    if(p.id === 'tugu'){
      addMesh(group, new THREE.CylinderGeometry(2.3,3.2,14,18), baseMat, 0, 7, 0);
      addMesh(group, new THREE.ConeGeometry(2.4,4.2,18), glowMat, 0, 16.1, 0);
    } else if(p.id === 'stasiun'){
      addMesh(group, new THREE.BoxGeometry(18,7,10), baseMat, 0, 3.5, 0);
      addMesh(group, new THREE.BoxGeometry(6,12,6), accentMat, -7, 6, -1);
      addMesh(group, new THREE.CylinderGeometry(1,1,2,16), glowMat, 7, 8.5, 0);
    } else if(p.id === 'malioboro'){
      for(let i=-2;i<=2;i++) addMesh(group, new THREE.BoxGeometry(5, 7 + Math.abs(i)*2, 4), i%2 ? accentMat : baseMat, i*6, 3.5 + Math.abs(i), 0);
      addMesh(group, new THREE.BoxGeometry(34,.45,2), glowMat, 0, 8, -4);
    } else if(p.id === 'vredeburg'){
      addMesh(group, new THREE.BoxGeometry(18,8,18), baseMat, 0, 4, 0);
      addMesh(group, new THREE.BoxGeometry(24,2,24), accentMat, 0, 9, 0);
      [[-10,-10],[10,-10],[-10,10],[10,10]].forEach(([x,z])=>addMesh(group,new THREE.CylinderGeometry(2,2,9,12),accentMat,x,4.5,z));
    } else if(p.id === 'keraton'){
      addMesh(group, new THREE.BoxGeometry(26,6,18), baseMat, 0, 3, 0);
      addMesh(group, new THREE.ConeGeometry(16,8,4), accentMat, 0, 10, 0, 0, Math.PI/4, 0);
      addMesh(group, new THREE.SphereGeometry(2.2,12,8), glowMat, 0, 15, 0);
    } else if(p.id === 'tamansari'){
      addMesh(group, new THREE.BoxGeometry(18,5,14), baseMat, 0, 2.5, 0);
      addMesh(group, new THREE.TorusGeometry(8, .7, 12, 64), glowMat, 0, 6, 0, Math.PI/2, 0, 0);
      addMesh(group, new THREE.CylinderGeometry(5,5,.35,32), new THREE.MeshBasicMaterial({color:0x235577, transparent:true, opacity:.45}), 0, .2, 0);
    } else if(p.id === 'alkid'){
      [-6,6].forEach(x => {
        addMesh(group, new THREE.CylinderGeometry(1.2,1.6,8,10), baseMat, x, 4, 0);
        addMesh(group, new THREE.SphereGeometry(5.2,18,12), new THREE.MeshStandardMaterial({color:0x103b22, emissive:0x071b10, roughness:.9}), x, 10, 0);
      });
      addMesh(group, new THREE.TorusGeometry(10, .7, 12, 80), glowMat, 0, 2.2, 0, Math.PI/2, 0, 0);
    } else if(p.id === 'krapyak'){
      addMesh(group, new THREE.BoxGeometry(14,13,14), baseMat, 0, 6.5, 0);
      addMesh(group, new THREE.BoxGeometry(9,4,9), accentMat, 0, 15, 0);
      addMesh(group, new THREE.ConeGeometry(8,6,4), glowMat, 0, 20, 0, 0, Math.PI/4, 0);
    } else if(p.id === 'kotagede'){
      addMesh(group, new THREE.BoxGeometry(18,6,16), baseMat, 0, 3, 0);
      for(let i=0;i<7;i++) addMesh(group, new THREE.BoxGeometry(2.3, 3+Math.random()*5, 2.3), accentMat, -12 + i*4, 2, 10 + Math.sin(i)*5);
      addMesh(group, new THREE.SphereGeometry(2.2,12,8), glowMat, 0, 10, 0);
    } else {
      addMesh(group, new THREE.BoxGeometry(14,7,14), baseMat, 0, 3.5, 0);
      addMesh(group, new THREE.CylinderGeometry(2,2,8,18), glowMat, 0, 8, 0);
    }

    const marker = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), glowMat);
    marker.position.set(0, 17 + (index % 3) * 1.4, 0);
    group.add(marker);
    objects.animated.push({mesh:marker, type:'hover', baseY:marker.position.y, amplitude:.8, speed:1.3 + index*.08});

    if(state.quality === 'high'){
      const light = new THREE.PointLight(0xff0f68, 0.55, 28);
      light.position.set(0, 15, 0);
      group.add(light);
    }

    const label = createTextSprite(`${p.icon} ${p.name}`, {fontSize:30, color:'#fff4b0', background:'rgba(0,0,0,.32)'});
    label.position.set(0, 20, 0);
    label.scale.set(14, 3.6, 1);
    group.add(label);
    objects.labels.push(label);

    objects.scene.add(group);
    objects.landmarkGroups.push(group);
    addCircleCollider(p.x, p.z, getLandmarkCollisionRadius(p.id), p.name, 'legends');
  });
}

function addMesh(group, geo, mat, x, y, z, rx=0, ry=0, rz=0){
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x,y,z);
  mesh.rotation.set(rx,ry,rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createDecorativeCity(){
  const rng = mulberry32(1337);
  const b = WORLD.bounds;
  const xSpan = b.maxX - b.minX;
  const zSpan = b.maxZ - b.minZ;
  const buildingMats = [
    new THREE.MeshStandardMaterial({color:0x11121b, roughness:.86}),
    new THREE.MeshStandardMaterial({color:0x171022, roughness:.82}),
    new THREE.MeshStandardMaterial({color:0x241229, roughness:.84})
  ];

  for(let i=0;i<PERF.buildingCount;i++){
    const x = b.minX + 14 + rng()*(xSpan - 28);
    const z = b.minZ + 14 + rng()*(zSpan - 28);
    if(
      distanceToAnyRoute(x,z) < 20 ||
      dist2(x,z,WORLD.spawn.x,WORLD.spawn.z) < 34 ||
      POINTS.some(p => dist2(x,z,p.x,p.z) < 34) ||
      SECRET_NOTES.some(note => dist2(x,z,note.x,note.z) < 24) ||
      FACILITIES.some(f => dist2(x,z,f.x,f.z) < f.radius + 14)
    ) continue;

    const w = 4 + rng()*8;
    const d = 4 + rng()*8;
    const h = 5 + Math.pow(rng(), 2) * 28;
    const candidateRadius = Math.hypot(w, d) / 2 + CAR_COLLISION_RADIUS + 3;
    if(objects.colliders.some(collider => dist2(x,z,collider.x,collider.z) < candidateRadius + getColliderApproxRadius(collider))) continue;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), buildingMats[Math.floor(rng()*buildingMats.length)]);
    mesh.position.set(x,h/2,z);
    mesh.rotation.y = rng()*Math.PI;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    objects.scene.add(mesh);
    objects.buildingMeshes.push(mesh);
    addBoxCollider(x, z, w + 1.7, d + 1.7, mesh.rotation.y, 'Bangunan kota', 'buildings');

    if(rng() > .84){
      const windowGlow = new THREE.Mesh(new THREE.PlaneGeometry(w*.45,h*.35), new THREE.MeshBasicMaterial({color:0xffd166, transparent:true, opacity:.18, side:THREE.DoubleSide}));
      const glowOffset = new THREE.Vector3(0, h*.12, d*.52).applyAxisAngle(new THREE.Vector3(0,1,0), mesh.rotation.y);
      windowGlow.position.set(x + glowOffset.x, h*.62, z + glowOffset.z);
      windowGlow.rotation.y = mesh.rotation.y;
      objects.scene.add(windowGlow);
      objects.buildingMeshes.push(windowGlow);
    }
  }

  const treeMat = new THREE.MeshStandardMaterial({color:0x123017, roughness:.9});
  const trunkMat = new THREE.MeshStandardMaterial({color:0x2a170e, roughness:.95});
  for(let i=0;i<PERF.treeCount;i++){
    const x = b.minX + 12 + rng()*(xSpan - 24);
    const z = b.minZ + 12 + rng()*(zSpan - 24);
    if(distanceToAnyRoute(x,z) > 25 && rng() > .28) continue;
    if(dist2(x,z,WORLD.spawn.x,WORLD.spawn.z) < 26 || POINTS.some(p => dist2(x,z,p.x,p.z) < 22) || SECRET_NOTES.some(note => dist2(x,z,note.x,note.z) < 18)) continue;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.35,.55,3.4,8), trunkMat);
    trunk.position.set(x,1.7,z);
    trunk.castShadow = true;
    objects.scene.add(trunk);
    objects.vegetationMeshes.push(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2+rng()*1.4,5+rng()*3,8), treeMat);
    crown.position.set(x,5,z);
    crown.castShadow = true;
    objects.scene.add(crown);
    objects.vegetationMeshes.push(crown);
  }
}

function createVehicle(){
  const car = new THREE.Group();
  car.position.copy(vehicle.spawn);
  car.rotation.y = WORLD.spawn.rotation || 0;

  const bodyMat = new THREE.MeshStandardMaterial({color:0xb9164f, roughness:.42, metalness:.32, emissive:0x4a0018, emissiveIntensity:.34});
  const roofMat = new THREE.MeshStandardMaterial({color:0x11101c, roughness:.5, metalness:.25});
  const wheelMat = new THREE.MeshStandardMaterial({color:0x08080a, roughness:.85});
  const glowMat = new THREE.MeshStandardMaterial({color:0xff174f, emissive:0xff174f, emissiveIntensity:.9});

  const body = new THREE.Mesh(new THREE.BoxGeometry(5.4,1.25,8.2), bodyMat);
  body.position.y = 1.1;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.3,1.7,3.8), roofMat);
  cabin.position.set(0,2.15,-.75);
  cabin.castShadow = true;
  car.add(cabin);

  const hoodGlow = new THREE.Mesh(new THREE.BoxGeometry(3.9,.16,1), glowMat);
  hoodGlow.position.set(0,1.8,-4.25);
  car.add(hoodGlow);

  const wheelGeo = new THREE.CylinderGeometry(.82,.82,.68,12);
  const wheelPositions = [[-2.95,.65,-2.8],[2.95,.65,-2.8],[-2.95,.65,2.8],[2.95,.65,2.8]];
  wheelPositions.forEach(([x,y,z]) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.position.set(x,y,z);
    wheel.rotation.z = Math.PI/2;
    wheel.castShadow = true;
    car.add(wheel);
    objects.animated.push({mesh:wheel, type:'wheel'});
  });

  const leftLight = new THREE.PointLight(0xfff4c0, .9, 20);
  leftLight.position.set(-1.4,1.6,-4.7);
  const rightLight = new THREE.PointLight(0xfff4c0, .9, 20);
  rightLight.position.set(1.4,1.6,-4.7);
  if(state.quality === 'high') car.add(leftLight, rightLight);

  const head = new THREE.SpotLight(0xfff2bd, 2.1, 60, Math.PI*.22, .45, 1.2);
  head.position.set(0, 2.7, -4.6);
  head.target.position.set(0, .5, -18);
  car.add(head);
  car.add(head.target);
  objects.headlights = head;

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(5.8, 7.4, 40),
    new THREE.MeshBasicMaterial({color:0xff4fb8, transparent:true, opacity:.78, side:THREE.DoubleSide})
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 4.7;
  car.add(halo);

  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 28),
    new THREE.MeshBasicMaterial({color:0xffde72, transparent:true, opacity:.92, side:THREE.DoubleSide})
  );
  dot.rotation.x = -Math.PI / 2;
  dot.position.y = 4.75;
  car.add(dot);

  const label = createTextSprite('🚗', {fontSize:28, color:'#ffde72', background:'rgba(0,0,0,.12)'});
  label.position.set(0,6.2,0);
  label.scale.set(5,2.4,1);
  car.add(label);

  objects.scene.add(car);
  vehicle.group = car;
  objects.car = car;
}

function createSkyObjects(){
  const moon = new THREE.Mesh(new THREE.SphereGeometry(11,16,8), new THREE.MeshBasicMaterial({color:0xc9d7ff}));
  moon.position.set(-78,84,-96);
  objects.scene.add(moon);

  const rng = mulberry32(771);
  const starGeo = new THREE.BufferGeometry();
  const positions = [];
  for(let i=0;i<PERF.starCount;i++){
    positions.push((rng()-.5)*820, 30 + rng()*150, (rng()-.5)*820);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color:0xffffff, size:.45, transparent:true, opacity:.65}));
  objects.scene.add(stars);
}


function createHorrorSecrets(){
  const baseMat = new THREE.MeshStandardMaterial({color:0x0b0b12, roughness:.9, metalness:.05});
  const glowMat = new THREE.MeshStandardMaterial({color:0x8b5cf6, emissive:0x8b5cf6, emissiveIntensity:1.25, roughness:.35});

  SECRET_NOTES.forEach((note, index) => {
    const group = new THREE.Group();
    group.position.set(note.x, 0, note.z);
    group.userData = {type:'secret-note', note};

    const post = new THREE.Mesh(new THREE.CylinderGeometry(.45,.65,5.5,10), baseMat);
    post.position.y = 2.75;
    post.castShadow = true;
    group.add(post);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.8, .35), glowMat);
    sign.position.y = 6.15;
    sign.rotation.y = (index % 2 ? .22 : -.18);
    sign.castShadow = true;
    group.add(sign);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), glowMat);
    orb.position.y = 8.8;
    group.add(orb);
    objects.animated.push({mesh:orb, type:'hover', baseY:8.8, amplitude:.55, speed:1.55 + index*.12});

    const label = createTextSprite(`${note.icon} Secret`, {fontSize:26, color:'#d9c6ff', background:'rgba(0,0,0,.28)'});
    label.position.set(0, 9.4, 0);
    label.scale.set(10, 2.8, 1);
    group.add(label);
    objects.labels.push(label);

    if(state.quality === 'high'){
      const light = new THREE.PointLight(0x8b5cf6, .55, 20);
      light.position.set(0, 8, 0);
      group.add(light);
    }

    objects.scene.add(group);
    objects.secrets.push(group);
    addCircleCollider(note.x, note.z, 3.2, note.title, 'secrets');
  });
}

function interactSecret(id){
  const note = SECRET_NOTES.find(item => item.id === id);
  if(!note || state.foundSecrets.has(id)) return;

  state.foundSecrets.add(id);
  state.lastInteract = Date.now();
  reduceDanger(6, 'Secret note ditemukan.');
  state.sanity = Math.min(100, state.sanity + 6);
  playLocationAudio(note.audio, {flash:false});

  const group = objects.secrets.find(item => item.userData?.note?.id === id);
  if(group){
    group.visible = false;
  }

  show(UI.info);
  const secretCount = state.foundSecrets.size;
  const relicBuff = getSecretRelicBonus();
  refs.infoContent.innerHTML = `
    <h2>${note.icon} ${note.title}</h2>
    <p><b>Secret note ditemukan.</b> Catatan ini bukan hanya koleksi; note berfungsi sebagai clue, buff, dan syarat ending penuh WebGIS.</p>
    <div class="quote">“${note.text}”</div>
    <p><b>Petunjuk:</b> ${note.hint || 'Ikuti tanda ungu untuk membuka arah cerita berikutnya.'}</p>
    <p><b>Efek aktif:</b> ${note.effect || 'Danger turun, sanity naik, dan progress secrets bertambah.'}</p>
    <p><b>Buff secret:</b> ${secretCount}/6 note ditemukan · radius pickup relik +${relicBuff.toFixed(1)}m · trap melemah ${Math.min(secretCount * 4, 20)}%.</p>
  `;

  refs.scenarioTitle.textContent = note.title;
  refs.scenarioText.textContent = `Secret note terbuka. Efek aktif: radius pickup relik bertambah dan trap makin lemah (${secretCount}/6).`;
  toast(`Secret note terbuka: ${note.title}. Buff relik aktif +${relicBuff.toFixed(1)}m.`);
  checkEndingUnlock();
  updateJourneyPanel();
  updateMissionUI();
}

function bindUI(){
  hide(UI.hero);
  hide(UI.hud);
  hide(UI.control);
  hide(UI.legend);
  hide(UI.info);
  hide(UI.achievement);
  hide(UI.layer);
  hide(UI.game);

  refs.enterBtn.addEventListener('click', () => {
    if(state.started) return;
    state.started = true;

    refs.introGate.style.opacity = '0';
    refs.introGate.style.pointerEvents = 'none';

    setTimeout(() => {
      refs.introGate.style.display = 'none';
    }, 500);

    playLoop('ambience');
    setupDockButtons();
    showDock();
    // Mode laptop: tampilkan panel penting saja; panel lain bisa dibuka dari tombol UI.
    setTimeout(() => show(UI.hud), 300);
    setTimeout(() => show(UI.control), 650);
    setTimeout(() => show(UI.achievement), 950);

    refs.worldCanvas?.focus();
    toast('Kamera miring aktif. W/Arrow Up = maju. Popup otomatis hanya saat dekat banget; tombol Cerita/ENTER bisa dipakai.');
  });

  refs.kliwonBtn?.addEventListener('click', toggleKliwonMode);
  refs.ghostHuntBtn?.addEventListener('click', toggleGhostHunt);
  refs.miniGameBtn?.addEventListener('click', startMiniGame);
  refs.qualityBtn?.addEventListener('click', toggleQuality);
  refs.cameraBtn?.addEventListener('click', toggleCameraMode);
  refs.mapBtn?.addEventListener('click', toggleMiniMap);
  refs.respawnBtn?.addEventListener('click', respawnVehicle);
  refs.resetBtn?.addEventListener('click', resetWorld);
  refs.muteBtn?.addEventListener('click', toggleMute);
  if(refs.cameraBtn) refs.cameraBtn.textContent = '🎥 Kamera: Miring';
  if(refs.qualityBtn) refs.qualityBtn.textContent = '⚙️ Quality: High / 45 FPS';
  refs.panicBtn?.addEventListener('click', panic);

  document.querySelectorAll('.test-scare').forEach(btn => {
    btn.addEventListener('click', () => triggerJumpscare(btn.dataset.creature || 'kunti', 'test efek'));
  });

  refs.searchInput?.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    renderLegendList(POINTS.filter(p => `${p.name} ${p.category} ${p.history || ''} ${p.story}`.toLowerCase().includes(q)));
  });

  setupLayerToggles();

  refs.jumpscareOverlay?.addEventListener('click', hideJumpscare);
  refs.storyPopupClose?.addEventListener('click', hideStoryPopup);
  refs.storyPopupInfo?.addEventListener('click', () => {
    const p = POINTS.find(item => item.id === state.currentPopupPointId);
    if(p) showInfoForPoint(p);
    hideStoryPopup();
  });
  refs.storyPopup?.addEventListener('click', e => { if(e.target === refs.storyPopup) hideStoryPopup(); });
  refs.storyTriggerBtn?.addEventListener('click', () => {
    if(state.nearest && state.nearest.kind === 'point'){
      interactWithPoint(state.nearest.id, {openStory:true});
    } else {
      toast('Dekati ikon urban legend dulu sampai tombol cerita aktif.');
    }
    refs.worldCanvas?.focus();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
}

function isTypingTarget(target){
  const tag = target?.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;
}

function getControlCode(e){
  const code = e.code || '';
  const key = (e.key || '').toLowerCase();

  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space','Enter'].includes(code)) return code;
  if(key === 'w') return 'KeyW';
  if(key === 'a') return 'KeyA';
  if(key === 's') return 'KeyS';
  if(key === 'd') return 'KeyD';
  if(key === 'arrowup') return 'ArrowUp';
  if(key === 'arrowdown') return 'ArrowDown';
  if(key === 'arrowleft') return 'ArrowLeft';
  if(key === 'arrowright') return 'ArrowRight';
  if(key === 'shift') return 'ShiftLeft';
  if(key === 'control') return 'ControlLeft';
  if(key === ' ') return 'Space';
  if(key === 'enter') return 'Enter';
  if(key === 'm') return 'KeyM';
  if(key === 'l') return 'KeyL';
  if(key === 'r') return 'KeyR';
  if(key === 'escape') return 'Escape';

  return code;
}

function preventGameKeyDefault(e, code){
  const gameKeys = new Set([
    'KeyW','KeyA','KeyS','KeyD',
    'ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
    'ShiftLeft','ShiftRight','ControlLeft','ControlRight',
    'Space','Enter','KeyM','KeyL','KeyR'
  ]);
  if(gameKeys.has(code)) e.preventDefault();
}

function setDriveInput(code, value){
  switch(code){
    case 'KeyW': case 'ArrowUp': input.forward = value; return true;
    case 'KeyS': case 'ArrowDown': input.back = value; return true;
    case 'KeyA': case 'ArrowLeft': input.left = value; return true;
    case 'KeyD': case 'ArrowRight': input.right = value; return true;
    case 'ShiftLeft': case 'ShiftRight': input.boost = value; return true;
    case 'ControlLeft': case 'ControlRight': input.brake = value; return true;
    case 'Space': input.jump = value; return true;
    default: return false;
  }
}


function isStoryPopupOpen(){
  return !!refs.storyPopup && !refs.storyPopup.classList.contains('hidden');
}

function onKeyDown(e){
  const code = getControlCode(e);

  if(isTypingTarget(e.target)){
    if(code === 'Escape') e.target.blur();
    return;
  }

  preventGameKeyDefault(e, code);

  if(isStoryPopupOpen()){
    if(code === 'Escape' || code === 'Space'){
      hideStoryPopup();
      return;
    }
    if(code === 'Enter'){
      refs.storyPopupInfo?.click();
      return;
    }
    if(setDriveInput(code, false)) return;
  }

  // ENTER bisa dipakai untuk mulai game dari intro,
  // lalu berubah fungsi menjadi interaksi lokasi setelah game berjalan.
  if(code === 'Enter'){
    if(!state.started){
      refs.enterBtn?.click();
      return;
    }
    interactNearest();
    return;
  }

  // Selain ENTER, input game dikunci sebelum tombol start ditekan.
  if(!state.started) return;

  if(setDriveInput(code, true)) return;

  switch(code){
    case 'KeyR': respawnVehicle(); break;
    case 'KeyM': toggleMiniMap(); break;
    case 'KeyL': toggleMute(); break;
  }
}

function onKeyUp(e){
  const code = getControlCode(e);
  preventGameKeyDefault(e, code);
  setDriveInput(code, false);
}

function animate(now = 0){
  requestAnimationFrame(animate);

  // FPS cap ringan: visual tetap seperti awal, tapi render tidak dipaksa 60 FPS terus.
  const minFrameMs = 1000 / (state.quality === 'low' ? 35 : PERF.targetFps);
  if(lastFrameAt && now - lastFrameAt < minFrameMs) return;
  lastFrameAt = now;

  const dt = Math.min(objects.clock.getDelta(), .05);
  updateVehicle(dt);
  updateCamera(dt);
  updateWorldState(dt);
  updateMissionBeacon();
  animateObjects(objects.clock.elapsedTime, dt);
  state.minimapTimer += dt;
  state.missionUiTimer += dt;
  if(state.minimapTimer >= PERF.minimapInterval){
    updateMinimap();
    state.minimapTimer = 0;
  }
  if(state.missionUiTimer >= PERF.missionUiInterval){
    updateMissionUI();
    state.missionUiTimer = 0;
  }
  objects.renderer.render(objects.scene, objects.camera);
}

function updateVehicle(dt){
  const car = vehicle.group;
  if(!car) return;

  const accel = input.boost ? 46 : 28;
  const reverse = 18;
  const maxSpeed = input.boost ? 42 : 28;
  const friction = input.brake ? 6.5 : 2.7;

  if(input.forward) vehicle.speed += accel * dt;
  if(input.back) vehicle.speed -= reverse * dt;
  if(!input.forward && !input.back) vehicle.speed -= Math.sign(vehicle.speed) * Math.min(Math.abs(vehicle.speed), friction * dt);
  if(input.brake) vehicle.speed *= Math.max(0, 1 - 5.5*dt);
  vehicle.speed = clamp(vehicle.speed, -13, maxSpeed);

  const previousPosition = car.position.clone();
  const steeringPower = clamp(Math.abs(vehicle.speed) / 18, .25, 1.0);
  const steeringTarget = (input.left ? 1 : 0) + (input.right ? -1 : 0);
  vehicle.steering = lerp(vehicle.steering, steeringTarget, 8*dt);
  car.rotation.y += vehicle.steering * steeringPower * dt * (vehicle.speed >= 0 ? 1 : -1) * 1.45;

  const forward = new THREE.Vector3(0,0,-1).applyQuaternion(car.quaternion);
  car.position.addScaledVector(forward, vehicle.speed * dt);

  if(input.jump && vehicle.grounded){
    vehicle.verticalSpeed = 13;
    vehicle.grounded = false;
    playOneShot('thunder', .12);
  }
  if(!vehicle.grounded){
    vehicle.verticalSpeed -= 29 * dt;
    car.position.y += vehicle.verticalSpeed * dt;
    if(car.position.y <= WORLD.spawn.y){
      car.position.y = WORLD.spawn.y;
      vehicle.verticalSpeed = 0;
      vehicle.grounded = true;
    }
  }

  resolveVehicleCollisions(previousPosition);

  const roll = -vehicle.steering * clamp(Math.abs(vehicle.speed)/30, 0, .18);
  car.rotation.z = lerp(car.rotation.z, roll, 6*dt);

  state.speedKmh = Math.round(Math.abs(vehicle.speed) * 4.2);
  if(Math.abs(vehicle.speed) > 1 || input.forward || input.back) state.idle = 0;
  else state.idle += dt;
}


function updateCamera(dt){
  const car = vehicle.group;
  if(!car) return;

  // Kamera dibuat sedikit miring dan lebih dekat: masih terasa WebGIS, tapi area nyetir tidak terlalu jauh.
  const carPos = car.position.clone();
  const height = state.quality === 'low' ? 112 : 126;
  const distanceBack = state.quality === 'low' ? 72 : 82;
  const desired = carPos.clone().add(new THREE.Vector3(0, height, distanceBack));

  objects.camera.up.set(0, 1, 0);
  objects.camera.position.lerp(desired, 6.8 * dt);
  objects.camera.lookAt(carPos.x, 1.8, carPos.z - 14);

  objects.labels.forEach(label => label.lookAt(objects.camera.position));
  objects.scene.traverse(obj => {
    if(obj.userData && obj.userData.billboard) obj.lookAt(objects.camera.position);
  });
}

function updateWorldState(dt){
  const car = vehicle.group;
  if(!car) return;
  const x = car.position.x;
  const z = car.position.z;

  let nearestPoint = null;
  let nearestPointDist = Infinity;
  POINTS.forEach(p => {
    if(state.layers.legends === false) return;
    const d = dist2(x,z,p.x,p.z);
    if(d < nearestPointDist){ nearestPointDist = d; nearestPoint = p; }
  });

  let nearestSecret = null;
  let nearestSecretDist = Infinity;
  SECRET_NOTES.forEach(note => {
    if(state.layers.secrets === false) return;
    if(state.foundSecrets.has(note.id)) return;
    const d = dist2(x,z,note.x,note.z);
    if(d < nearestSecretDist){ nearestSecretDist = d; nearestSecret = note; }
  });

  if(nearestSecret && nearestSecretDist < SECRET_INTERACT_RADIUS){
    state.nearest = {...nearestSecret, kind:'secret'};
  } else {
    state.nearest = nearestPointDist < POINT_INTERACT_RADIUS ? {...nearestPoint, kind:'point'} : null;
  }

  if(refs.storyTriggerBtn){
    const showStoryButton = state.nearest && state.nearest.kind === 'point';
    refs.storyTriggerBtn.classList.toggle('hidden', !showStoryButton);
    if(showStoryButton) refs.storyTriggerBtn.textContent = `📖 Buka cerita: ${state.nearest.name}`;
  }

  if(state.started && nearestPoint && nearestPointDist < AUTO_POPUP_RADIUS && state.layers.legends !== false){
    handleLegendAreaEnter(nearestPoint);
  }

  if(state.nearest){
    const label = state.nearest.kind === 'secret' ? state.nearest.title : state.nearest.name;
    refs.nearHint.textContent = state.nearest.kind === 'point' ? `Dekat objek: ${state.nearest.icon} ${label} · ENTER / tombol Cerita` : `Tekan ENTER: ${state.nearest.icon} ${label}`;
    refs.nearHint.classList.add('danger-pulse');
  } else {
    const hint = nearestSecret && nearestSecretDist < nearestPointDist
      ? `Secret note terdekat: ${nearestSecret.title} (${Math.round(nearestSecretDist)}m)`
      : (nearestPoint ? `Terdekat: ${nearestPoint.name} (${Math.round(nearestPointDist)}m)` : 'Cari titik urban legend');
    refs.nearHint.textContent = hint;
    refs.nearHint.classList.remove('danger-pulse');
  }

  let insideRisk = null;
  for(const zone of RISK_ZONES){
    if(dist2(x,z,zone.x,zone.z) < zone.radius){ insideRisk = zone; break; }
  }
  if(insideRisk){
    raiseDanger((insideRisk.level === 'high' ? 2.2 : 1.2) * dt, `Masuk zona rawan: ${insideRisk.name}`, insideRisk.creature, true);
    if(state.danger > 92 && state.miniGame && Date.now() - state.lastScareAt > state.scareCooldownMs) triggerJumpscare(insideRisk.creature, 'terlalu lama di zona rawan');
  }

  for(const safe of FACILITIES){
    if(dist2(x,z,safe.x,safe.z) < safe.radius){
      reduceDanger(8 * dt, '', true);
      state.sanity = Math.min(100, state.sanity + 4 * dt);
    }
  }

  if(state.miniGame){
    checkRelicCollisions(x,z);
    if(state.idle > 8 && state.danger > 72){
      triggerJumpscare('kunti', 'terlalu lama diam saat mini game');
      state.idle = 0;
    }
  }

  updateUI();
}

function animateObjects(t, dt){
  objects.animated.forEach(item => {
    if(item.type === 'hover'){
      item.mesh.position.y = item.baseY + Math.sin(t * item.speed) * item.amplitude;
      item.mesh.rotation.y += dt * .8;
    } else if(item.type === 'ring'){
      item.mesh.rotation.z += dt * item.speed;
      item.mesh.material.opacity = .45 + Math.sin(t*2.2) * .16;
    } else if(item.type === 'wheel'){
      item.mesh.rotation.x += vehicle.speed * dt * 1.2;
    } else if(item.type === 'relic'){
      item.mesh.rotation.y += dt * 1.8;
      item.mesh.position.y = item.baseY + Math.sin(t*2.1 + item.offset) * .55;
    } else if(item.type === 'trap'){
      item.mesh.rotation.y -= dt * 2.3;
      item.mesh.scale.setScalar(1 + Math.sin(t*5 + item.offset) * .12);
    } else if(item.type === 'missionRing'){
      item.mesh.rotation.z += dt * item.speed;
      item.mesh.material.opacity = .58 + Math.sin(t*3) * .16;
    } else if(item.type === 'missionBeam'){
      item.mesh.rotation.y += dt * .35;
      item.mesh.material.opacity = .10 + Math.sin(t*2.4) * .045;
    }
  });

  if(objects.ghostLight){
    const car = vehicle.group;
    const forward = new THREE.Vector3(0,0,-1).applyQuaternion(car.quaternion);
    objects.ghostLight.position.copy(car.position).add(new THREE.Vector3(0,7,0));
    objects.ghostLight.target.position.copy(car.position).addScaledVector(forward, 18);
  }
}


function handleLegendAreaEnter(point){
  if(!point || state.areaPopupSeen.has(point.id) || state.scareVisible) return;
  state.areaPopupSeen.add(point.id);
  const firstVisit = !state.discovered.has(point.id);
  state.discovered.add(point.id);
  state.lastInteract = Date.now();
  state.currentPopupPointId = point.id;
  playLocationAudio(point.audio, {flash:false});
  reduceDanger(3, '', true);
  showInfoForPoint(point);
  showStoryPopup(point, firstVisit);
  updateMissionProgress(point);
  renderLegendList(POINTS.slice(0, 3));
  updateJourneyPanel();
  checkEndingUnlock();
}

function showStoryPopup(point, firstVisit=false){
  if(!refs.storyPopup) return;
  const meta = getPointWebGISMeta(point);
  refs.storyPopupMeta.textContent = `${point.category} · Risiko ${point.level} · Haunted Index ${point.score}/100`;
  refs.storyPopupTitle.textContent = `${point.icon} ${point.name}`;
  refs.storyPopupText.textContent = `${point.history ? 'Historis singkat: ' + point.history + ' ' : ''}Urban legend: ${point.story}`;
  refs.storyPopupQuote.textContent = `“${point.quote}”`;
  refs.storyPopupSpatial.textContent = `Koordinat X ${Math.round(point.x)} · Z ${Math.round(point.z)}. ${meta.risk}`;
  refs.storyPopup.classList.remove('hidden');
  refs.storyPopup.setAttribute('aria-hidden', 'false');
  vehicle.speed = 0;
  input.forward = input.back = input.left = input.right = input.boost = false;
  refs.scenarioTitle.textContent = point.name;
  refs.scenarioText.textContent = firstVisit ? 'Popup cerita terbuka karena mobil sudah sangat dekat dengan objek urban legend.' : 'Area urban legend dimasuki ulang.';
  toast(firstVisit ? `Masuk area: ${point.name}` : `Area ${point.name} terbuka.`);
}

function hideStoryPopup(){
  if(!refs.storyPopup) return;
  refs.storyPopup.classList.add('hidden');
  refs.storyPopup.setAttribute('aria-hidden', 'true');
}

function interactNearest(){
  if(!state.nearest){
    if(state.started) toast('Belum cukup dekat dengan lokasi. Masuk ke area urban legend dulu.');
    return;
  }
  if(state.nearest.kind === 'secret') interactSecret(state.nearest.id);
  else interactWithPoint(state.nearest.id, {openStory:true});
}

function interactWithPoint(id, options={}){
  const point = POINTS.find(p => p.id === id);
  if(!point) return;
  state.lastInteract = Date.now();
  const firstVisit = !state.discovered.has(point.id);
  state.discovered.add(point.id);
  playLocationAudio(point.audio, {flash:false});
  reduceDanger(4, 'Lokasi valid ditemukan.');
  showInfoForPoint(point);
  refs.scenarioTitle.textContent = point.name;
  refs.scenarioText.textContent = `${point.category}. Haunted Index ${point.score}.`;
  if(options.openStory) showStoryPopup(point, firstVisit);
  updateMissionProgress(point);
  if(firstVisit){
    toast(`Discovery terbuka: ${point.name}`);
    renderLegendList(POINTS.slice(0, 3));
  }
  checkEndingUnlock();
  updateJourneyPanel();
}

function showInfoForPoint(p){
  show(UI.info);
  const meta = getPointWebGISMeta(p);
  const statusClass = state.discovered.has(p.id) ? 'status-ok' : 'status-locked';

  refs.infoContent.innerHTML = `
    <h2>${p.icon} ${p.name}</h2>
    <div class="info-grid">
      <div><span>Kategori</span><b>${p.category}</b></div>
      <div><span>Level risiko</span><b>${p.level}</b></div>
      <div><span>Haunted Index</span><b>${p.score}/100</b></div>
      <div><span>Koordinat WebGIS</span><b>X ${Math.round(p.x)} · Z ${Math.round(p.z)}</b></div>
      <div><span>Status</span><b class="${statusClass}">${state.discovered.has(p.id) ? 'Sudah dikunjungi' : 'Belum dikunjungi'}</b></div>
      <div><span>Rute terkait</span><b>${meta.routes}</b></div>
    </div>
    <p><b>Jenis sumber:</b> ${p.sourceType}</p>
    ${p.history ? `<p><b>Historis singkat:</b> ${p.history}</p>` : ''}
    <p><b>Urban legend:</b> ${p.story}</p>
    <div class="quote">“${p.quote}”</div>
    <p><b>Analisis spasial:</b> ${p.spatial}</p>
    <p><b>Analisis risiko WebGIS:</b> ${meta.risk}</p>
    <p><b>Safe zone terdekat:</b> ${meta.safe}</p>
    <p><b>Safety:</b> ${p.safety}</p>
    <div class="info-actions">
      <button class="mini-btn" onclick="focusLocation('${p.id}')">🎥 Fokus Kamera</button>
      <button class="mini-btn" onclick="playLocationAudio('${p.audio}', {flash:true})">🔊 Audio Lokasi</button>
    </div>
  `;
}

function focusLocation(id){
  const p = POINTS.find(item => item.id === id);
  if(!p) return;
  const safePos = findSafePositionAroundPoint(p);
  vehicle.group.position.set(safePos.x, WORLD.spawn.y, safePos.z);
  vehicle.group.rotation.y = safePos.rotation;
  vehicle.speed = 0;
  toast(`Mobil dipindahkan dekat ${p.name}. Tekan ENTER untuk interaksi.`);
}

function renderLegendList(list = POINTS){
  refs.legendItems.innerHTML = '';
  [...list].sort((a,b)=>b.score-a.score).forEach(p => {
    const card = document.createElement('div');
    card.className = `legend-card ${state.discovered.has(p.id) ? 'discovered' : ''}`;
    card.innerHTML = `<div class="icon">${p.icon}</div><div><b>${p.name}</b><small>${p.category} · ${p.level}</small></div><span class="score-pill">${state.discovered.has(p.id) ? '✓' : p.score}</span>`;
    card.addEventListener('click', () => {
      focusLocation(p.id);
      showInfoForPoint(p);
    });
    refs.legendItems.appendChild(card);
  });
}

function startMiniGame(){
  if(state.miniGame){
    toast('Mini game sudah aktif. Selesaikan dulu atau tekan Reset World.');
    return;
  }
  state.miniGame = true;
  state.collected = 0;
  state.danger = Math.max(state.danger, 15);
  state.sanity = 100;
  refs.gamePanel.classList.remove('hidden');
  show(UI.game);
  refs.scenarioTitle.textContent = 'Mini Game Relik Aktif';
  refs.scenarioText.textContent = 'Drive ke relik emas. Hindari mata merah. Danger tinggi dapat memicu jumpscare.';
  clearRelicsAndTraps();

  ['malioboro','vredeburg','keraton','tamansari','alkid'].forEach((id, i) => {
    const p = POINTS.find(item => item.id === id);
    if(p) createRelicAt(p, i);
  });
  ['krapyak','kotagede'].forEach((id, i) => {
    const p = POINTS.find(item => item.id === id);
    if(p) createTrapAt(p, i);
  });
  playLoop('heartbeat');
  toast('Mini game aktif. Kumpulkan 5 relik emas dengan menabraknya pakai mobil.');
}

const RELIC_SAFE_OFFSETS = {
  malioboro:[-28,-10],
  vredeburg:[28,-16],
  keraton:[-28,18],
  tamansari:[-30,-18],
  alkid:[28,22]
};

function getSecretRelicBonus(){
  return state.foundSecrets.size * 0.65;
}

function findCollectiblePositionAroundPoint(point, index, kind='relic'){
  const fixed = RELIC_SAFE_OFFSETS[point.id];
  const candidates = [];
  if(fixed) candidates.push([fixed[0], fixed[1]]);

  const baseDistance = kind === 'relic' ? 24 : 28;
  const angles = [
    -Math.PI/2, Math.PI/2, 0, Math.PI,
    -Math.PI/4, Math.PI/4, -3*Math.PI/4, 3*Math.PI/4,
    -0.15, 0.15, 2.9, -2.9
  ];
  angles.forEach((angle, i) => {
    const d = baseDistance + ((index + i) % 4) * 5;
    candidates.push([Math.cos(angle) * d, Math.sin(angle) * d]);
  });

  for(const [dx,dz] of candidates){
    const x = clamp(point.x + dx, WORLD.bounds.minX + 12, WORLD.bounds.maxX - 12);
    const z = clamp(point.z + dz, WORLD.bounds.minZ + 12, WORLD.bounds.maxZ - 12);
    if(isCollectibleSpotClear(x, z)) return {x, z};
  }

  const fallback = findSafePositionAroundPoint(point);
  return {x:fallback.x, z:fallback.z};
}

function isCollectibleSpotClear(x, z){
  const pickupSpace = CAR_COLLISION_RADIUS + 4.5;
  if(distanceToAnyRoute(x,z) > 42 && !POINTS.some(p => dist2(x,z,p.x,p.z) < 36)) return false;
  return !objects.colliders.some(collider => {
    if(state.layers[collider.layer] === false) return false;
    return getCollisionPush(x, z, pickupSpace, collider);
  });
}

function createRelicAt(point, index){
  const group = new THREE.Group();
  const safeSpot = findCollectiblePositionAroundPoint(point, index, 'relic');
  group.position.set(safeSpot.x, 3.2, safeSpot.z);
  const mat = new THREE.MeshStandardMaterial({color:0xffde72, emissive:0xffb000, emissiveIntensity:1.25, roughness:.36, metalness:.25});
  const relic = new THREE.Mesh(new THREE.TorusKnotGeometry(1.3,.35,32,8), mat);
  relic.castShadow = true;
  group.add(relic);
  const light = new THREE.PointLight(0xffde72, 1.5, 24);
  group.add(light);
  const label = createTextSprite('📿 RELIK', {fontSize:34, color:'#ffde72', background:'rgba(0,0,0,.25)'});
  label.position.set(0,3.4,0);
  label.scale.set(8,2.4,1);
  group.add(label);
  group.userData = {type:'relic', id:point.id, point, safeSpot};
  objects.scene.add(group);
  objects.relics.push(group);
  objects.animated.push({mesh:group, type:'relic', baseY:3.2, offset:index});
}

function createTrapAt(point, index){
  const group = new THREE.Group();
  const safeSpot = findCollectiblePositionAroundPoint(point, index + 3, 'trap');
  group.position.set(safeSpot.x, 2.7, safeSpot.z);
  const mat = new THREE.MeshStandardMaterial({color:0xff174f, emissive:0xff0037, emissiveIntensity:1.4, roughness:.45});
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1.65, 14, 8), mat);
  group.add(eye);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(.4,.1,3), new THREE.MeshBasicMaterial({color:0x000000}));
  slit.position.z = -1.4;
  group.add(slit);
  const light = new THREE.PointLight(0xff174f, 1.6, 24);
  group.add(light);
  group.userData = {type:'trap', point};
  objects.scene.add(group);
  objects.traps.push(group);
  objects.animated.push({mesh:group, type:'trap', offset:index});
}

function checkRelicCollisions(x,z){
  const pickupRadius = 8.8 + getSecretRelicBonus();
  for(let i=objects.relics.length-1;i>=0;i--){
    const r = objects.relics[i];
    if(dist2(x,z,r.position.x,r.position.z) < pickupRadius){
      state.collected++;
      reduceDanger(12, `Relik ${r.userData.point.name} ditemukan.`);
      playOneShot('whisper', .45);
      objects.scene.remove(r);
      objects.relics.splice(i,1);
      toast(`Relik diambil: ${r.userData.point.name} (${state.collected}/5).`);
      if(state.collected >= 5) winGame();
    }
  }
  for(let i=objects.traps.length-1;i>=0;i--){
    const t = objects.traps[i];
    if(dist2(x,z,t.position.x,t.position.z) < 6.8){
      const creature = t.userData.point.creature || 'kunti';
      const secretShield = Math.min(state.foundSecrets.size * 4, 20);
      const trapDamage = Math.max(14, 34 - secretShield);
      raiseDanger(trapDamage, `Trap aktif di ${t.userData.point.name}.`, creature);
      objects.scene.remove(t);
      objects.traps.splice(i,1);
      if(state.danger > 70 || state.collected >= 3) triggerJumpscare(creature, 'menabrak trap mata merah');
      else bloodTextOnce('ADA SESUATU BERGERAK');
    }
  }
}

function winGame(){
  state.miniGame = false;
  clearRelicsAndTraps();
  refs.gameStatus.textContent = 'Semua relik ditemukan. Portal ditutup.';
  refs.scenarioTitle.textContent = 'Mini Game Selesai';
  refs.scenarioText.textContent = 'Relik berhasil diamankan. Gunakan Reset World untuk mengulang.';
  reduceDanger(40, 'Semua relik ditemukan.');
  playLoop('ambience');
  toast('Mini game selesai. Portal gelap ditutup.');
}

function clearRelicsAndTraps(){
  [...objects.relics, ...objects.traps].forEach(obj => objects.scene.remove(obj));
  objects.relics = [];
  objects.traps = [];
  objects.animated = objects.animated.filter(item => item.type !== 'relic' && item.type !== 'trap');
}

function toggleKliwonMode(){
  state.kliwon = !state.kliwon;
  document.body.classList.toggle('kliwon', state.kliwon);
  refs.kliwonBtn.textContent = state.kliwon ? '☀️ Matikan Malam Jumat' : '🌑 Aktifkan Malam Jumat';
  objects.scene.fog.density = state.kliwon ? FOG_DENSITY.kliwon : FOG_DENSITY.normal;
  if(state.kliwon){
    playLoop('wind');
    playOneShot('thunder', .7);
    flash(.38);
    bloodTextOnce('MALAM JUMAT KLIWON');
    refs.scenarioTitle.textContent = 'Malam Jumat Kliwon Aktif';
    refs.scenarioText.textContent = 'Kabut lebih tebal, ambience berubah, dan danger naik lebih cepat di zona merah.';
  } else {
    playLoop('ambience');
    refs.scenarioTitle.textContent = state.miniGame ? 'Mini Game Relik Aktif' : 'Mode Drive Horor';
    refs.scenarioText.textContent = state.miniGame ? 'Drive ke relik emas. Hindari mata merah.' : 'Dekati objek urban legend. Popup otomatis hanya saat sangat dekat; tombol Cerita/ENTER untuk membuka cerita.';
  }
}

function toggleGhostHunt(){
  state.ghostHunt = !state.ghostHunt;
  objects.ghostLight.intensity = state.ghostHunt ? 2.6 : 0;
  objects.headlights.intensity = state.ghostHunt ? 3.8 : 2.1;
  refs.ghostHuntBtn.textContent = state.ghostHunt ? '🔦 Ghost Hunt: ON' : '🔦 Ghost Hunt Mode';
  playOneShot('whisper', .35);
  toast(state.ghostHunt ? 'Ghost Hunt aktif: lampu mobil lebih kuat.' : 'Ghost Hunt mati.');
}

function toggleQuality(){
  if(state.quality === 'high'){
    state.quality = 'low';
    objects.renderer.setPixelRatio(PERF.maxLowPixelRatio);
    objects.renderer.shadowMap.enabled = false;
      refs.qualityBtn.textContent = '⚙️ Quality: Low / 35 FPS';
  } else {
    state.quality = 'high';
    objects.renderer.setPixelRatio(Math.min(devicePixelRatio, PERF.maxHighPixelRatio));
    objects.renderer.shadowMap.enabled = false;
    document.body.classList.remove('low-quality');
    refs.qualityBtn.textContent = '⚙️ Quality: High / 45 FPS';
  }
}

function toggleCameraMode(){
  state.cameraMode = 'top';
  refs.cameraBtn.textContent = '🎥 Kamera: Miring';
  refs.worldCanvas?.focus();
  toast('Kamera dikunci miring-dekat supaya map tetap kebaca dan nyetir lebih nyaman.');
}

function respawnVehicle(){
  vehicle.group.position.copy(vehicle.spawn);
  vehicle.group.rotation.set(0, WORLD.spawn.rotation || 0, 0);
  vehicle.speed = 0;
  vehicle.verticalSpeed = 0;
  vehicle.grounded = true;
  reduceDanger(8, 'Respawn aman.');
}

function resetWorld(){
  clearRelicsAndTraps();
  state.miniGame = false;
  state.collected = 0;
  state.danger = 0;
  state.sanity = 100;
  state.missionIndex = 0;
  state.endingShown = false;
  state.areaPopupSeen.clear();
  state.currentPopupPointId = null;
  hideStoryPopup();
  hide(UI.game);
  refs.gamePanel.classList.add('hidden');
  refs.scenarioTitle.textContent = 'Mode Drive Horor';
  refs.scenarioText.textContent = 'Dekati objek urban legend. Popup otomatis hanya saat sangat dekat; tombol Cerita/ENTER untuk membuka cerita.';
  state.discovered.clear();
  state.foundSecrets.clear();
  objects.secrets.forEach(secret => { secret.visible = true; });
  applyAllLayerVisibility();
  renderLegendList(POINTS.slice(0, 3));
  respawnVehicle();
  playLoop('ambience');
  updateUI();
  toast('World dan progress eksplorasi direset.');
}

function panic(){
  hideJumpscare();
  document.body.classList.remove('kliwon','screen-shake');
  objects.scene.fog.density = FOG_DENSITY.normal;
  objects.ghostLight.intensity = 0;
  objects.headlights.intensity = 2.1;
  stopTrack();
  clearRelicsAndTraps();
  state.miniGame = false;
  state.kliwon = false;
  state.ghostHunt = false;
  state.danger = 0;
  state.sanity = 100;
  state.collected = 0;
  hide(UI.game);
  refs.gamePanel.classList.add('hidden');
  refs.kliwonBtn.textContent = '🌑 Aktifkan Malam Jumat';
  refs.ghostHuntBtn.textContent = '🔦 Ghost Hunt Mode';
  updateUI();
  toast('Semua efek dimatikan. Aman untuk presentasi.');
}

function raiseDanger(amount, reason='', creature='kunti', quiet=false){
  const before = state.danger;
  state.danger = clamp(state.danger + amount, 0, 100);
  state.sanity = clamp(state.sanity - amount*.22, 0, 100);
  if(!quiet && reason && Math.round(before) !== Math.round(state.danger)) toast(`${reason} Danger ${Math.round(state.danger)}%.`);
  if(state.danger >= 100){
    triggerJumpscare(creature, 'Danger Meter penuh');
    state.danger = 42;
  }
}

function reduceDanger(amount, reason='', quiet=false){
  state.danger = clamp(state.danger - amount, 0, 100);
  if(reason && !quiet) toast(`${reason} Danger ${Math.round(state.danger)}%.`);
}

function triggerJumpscare(creature='kunti', reason=''){
  const now = Date.now();
  if(state.scareVisible || (now - state.lastScareAt < state.scareCooldownMs && reason !== 'test efek')){
    bloodTextOnce('JANGAN MENENGOK');
    return;
  }
  const conf = creatures[creature] || creatures.kunti;
  state.lastScareAt = now;
  state.scareVisible = true;
  refs.jumpscareImage.src = conf.img;
  refs.jumpscareCaption.textContent = conf.name;
  refs.jumpscareOverlay.classList.remove('hidden');
  refs.jumpscareOverlay.setAttribute('aria-hidden','false');
  document.body.classList.add('screen-shake');
  flash(.95);
  conf.sequence.forEach((key, i) => setTimeout(() => playOneShot(key), i * 150));
  state.sanity = clamp(state.sanity - 10, 0, 100);
  toast(`JUMPSCARE: ${conf.name}${reason ? ' — ' + reason : ''}`);
  setTimeout(hideJumpscare, 1500);
}

function hideJumpscare(){
  refs.jumpscareOverlay.classList.add('hidden');
  refs.jumpscareOverlay.setAttribute('aria-hidden','true');
  document.body.classList.remove('screen-shake');
  state.scareVisible = false;
}

function playLocationAudio(key, options={}){
  const map = {wind:'wind', radio:'radio', heartbeat:'heartbeat', whisper:'whisper', water:'water', gong:'gong', hum:'hum', forest:'forest', bell:'bell'};
  const audioKey = map[key] || key || 'whisper';
  playOneShot(audioKey, audioKey === 'heartbeat' ? .25 : undefined);
  if(options.flash === true) flash(.16);
}

function playLoop(key){
  if(state.muted) return;
  const conf = AUDIO[key] || AUDIO.ambience;
  if(!conf) return;
  stopTrack();
  const audio = new Audio(conf.src);
  audio.loop = true;
  audio.volume = conf.volume ?? .35;
  audio.play().catch(() => {});
  state.activeTrack = audio;
  state.activeTrackKey = key;
}

function stopTrack(){
  if(state.activeTrack){
    state.activeTrack.pause();
    state.activeTrack.currentTime = 0;
  }
  state.activeTrack = null;
  state.activeTrackKey = null;
}

function playOneShot(key, volume){
  if(state.muted) return;
  const conf = AUDIO[key];
  if(!conf) return;
  const audio = new Audio(conf.src);
  audio.volume = clamp(volume ?? conf.volume ?? .4, 0, 1);
  audio.play().catch(() => {});
}

function toggleMute(){
  state.muted = !state.muted;
  if(state.activeTrack) state.activeTrack.volume = state.muted ? 0 : (AUDIO[state.activeTrackKey]?.volume || .35);
  refs.muteBtn.textContent = state.muted ? '🔇 Unmute' : '🔊 Mute / Unmute';
  toast(state.muted ? 'Audio dimute.' : 'Audio aktif lagi.');
}


function toggleMiniMap(){
  state.mapVisible = !state.mapVisible;
  if(refs.miniMap) refs.miniMap.classList.toggle('map-hidden', !state.mapVisible);
  const legend = document.querySelector('.map-legend');
  if(legend) legend.classList.toggle('map-hidden', !state.mapVisible);
  if(refs.mapBtn) refs.mapBtn.textContent = state.mapVisible ? '🗺️ Map: Mini' : '🗺️ Map: Hidden';
  toast(state.mapVisible ? 'Mini map ditampilkan.' : 'Mini map disembunyikan.');
}

function updateUI(){
  const spd = String(state.speedKmh);
  refs.mSpeed.textContent = spd;
  refs.hudSpeed.textContent = spd;
  refs.mLegend.textContent = `${state.discovered.size}/${POINTS.length}`;
  refs.mRelic.textContent = `${state.collected}/5`;
  refs.mSanity.textContent = Math.round(state.sanity);
  refs.dangerText.textContent = `${Math.round(state.danger)}%`;
  refs.dangerFill.style.width = `${state.danger}%`;
  if(refs.gameProgress) refs.gameProgress.style.width = `${(state.collected/5)*100}%`;
  if(refs.gameStatus) refs.gameStatus.textContent = `Relik: ${state.collected}/5`;
  const fp = `${state.started}|${state.discovered.size}|${state.foundSecrets.size}|${state.collected}|${state.missionIndex}|${state.endingShown}`;
  if(state.uiFingerprint !== fp){
    state.uiFingerprint = fp;
    updateJourneyPanel();
  }
}

function updateJourneyPanel(){
  if(refs.discoveryText){
    refs.discoveryText.textContent = `Lokasi ditemukan: ${state.discovered.size}/${POINTS.length} · Secret note: ${state.foundSecrets.size}/${SECRET_NOTES.length}`;
  }

  if(refs.missionText){
    const active = getActiveWaypoint();
    let mission = active ? `Ikuti waypoint utama ke ${active.name}. Popup otomatis hanya saat dekat banget; tombol Cerita juga tersedia.` : 'Rute utama selesai. Cari secret note ungu untuk ending penuh.';
    if(state.discovered.size >= Math.ceil(POINTS.length/2)) mission = active ? `Setengah kota terbuka. Target aktif: ${active.name}.` : 'Cari secret note ungu di pinggir rute.';
    if(state.foundSecrets.size >= SECRET_NOTES.length) mission = active ? `Secret note lengkap. Selesaikan waypoint: ${active.name}.` : 'Semua secret note terbuka. Selesaikan relik atau free-roam.';
    if(state.discovered.size === POINTS.length && state.foundSecrets.size === SECRET_NOTES.length) mission = 'Kota gelap selesai dijelajahi. Semua layer cerita sudah lengkap.';
    refs.missionText.textContent = mission;
  }

  if(refs.achievementsList){
    const rows = [
      {ok:state.started, text:'Masuk ke kota gelap'},
      {ok:state.discovered.size >= 1, text:'Discovery pertama'},
      {ok:state.discovered.size >= Math.ceil(POINTS.length/2), text:'Setengah kota terbuka'},
      {ok:state.discovered.size === POINTS.length, text:'Semua urban legend ditemukan'},
      {ok:state.foundSecrets.size >= 1, text:'Secret note pertama'},
      {ok:state.foundSecrets.size === SECRET_NOTES.length, text:'Semua secret note ditemukan'},
      {ok:state.collected >= 5, text:'Relik kutukan lengkap'}
    ];

    refs.achievementsList.innerHTML = rows.map(row => `
      <div class="achievement-item ${row.ok ? 'unlocked' : 'locked'}">
        <span>${row.ok ? '✅' : '🔒'}</span>
        <b>${row.text}</b>
      </div>
    `).join('');
  }
}

function updateMinimap(){
  const canvas = refs.miniMap;
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = 'rgba(6,6,12,.88)';
  ctx.fillRect(0,0,w,h);
  const b = WORLD.bounds;
  const sx = x => ((x - b.minX) / (b.maxX - b.minX)) * w;
  const sz = z => ((z - b.minZ) / (b.maxZ - b.minZ)) * h;

  if(state.layers.webgisGrid){
    ctx.globalAlpha = .16;
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 1;
    for(let x=Math.ceil(b.minX/100)*100; x<=b.maxX; x+=100){
      ctx.beginPath(); ctx.moveTo(sx(x),0); ctx.lineTo(sx(x),h); ctx.stroke();
    }
    for(let z=Math.ceil(b.minZ/100)*100; z<=b.maxZ; z+=100){
      ctx.beginPath(); ctx.moveTo(0,sz(z)); ctx.lineTo(w,sz(z)); ctx.stroke();
    }
  }

  if(state.layers.buildings){
    ctx.globalAlpha = .2;
    ctx.fillStyle = '#b5a7c8';
    objects.colliders.forEach(collider => {
      if(collider.layer !== 'buildings') return;
      ctx.beginPath();
      ctx.arc(sx(collider.x), sz(collider.z), Math.max(1, getColliderApproxRadius(collider)/(b.maxX-b.minX)*w*.55), 0, Math.PI*2);
      ctx.fill();
    });
  }

  if(state.layers.routes){
    ROUTES.forEach(route => {
      const pts = route.ids.map(id => POINTS.find(p => p.id === id)).filter(Boolean);
      ctx.strokeStyle = route.color;
      ctx.globalAlpha = .78;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      pts.forEach((p,i) => i ? ctx.lineTo(sx(p.x), sz(p.z)) : ctx.moveTo(sx(p.x), sz(p.z)));
      ctx.stroke();
    });

    const spawnAnchor = getSpawnAnchorPoint();
    if(spawnAnchor){
      ctx.strokeStyle = '#70d6ff';
      ctx.globalAlpha = .55;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx(WORLD.spawn.x), sz(WORLD.spawn.z));
      ctx.lineTo(sx(spawnAnchor.x), sz(spawnAnchor.z));
      ctx.stroke();
    }
  }

  if(state.layers.risks){
    RISK_ZONES.forEach(zone => {
      ctx.globalAlpha = .22;
      ctx.fillStyle = '#ff174f';
      ctx.beginPath();
      ctx.arc(sx(zone.x), sz(zone.z), zone.radius/(b.maxX-b.minX)*w, 0, Math.PI*2);
      ctx.fill();
    });
  }

  if(state.layers.safe){
    FACILITIES.forEach(f => {
      ctx.globalAlpha = .72;
      ctx.fillStyle = '#33d17a';
      ctx.beginPath(); ctx.arc(sx(f.x), sz(f.z), 4.2, 0, Math.PI*2); ctx.fill();
    });
  }

  if(state.layers.legends){
    POINTS.forEach(p => {
      ctx.globalAlpha = state.discovered.has(p.id) ? 1 : .95;
      ctx.fillStyle = state.discovered.has(p.id) ? '#33d17a' : '#ffde72';
      ctx.beginPath(); ctx.arc(sx(p.x), sz(p.z), 3.8, 0, Math.PI*2); ctx.fill();
    });

    const active = getActiveWaypoint();
    if(active){
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx(active.x), sz(active.z), 7.2, 0, Math.PI*2);
      ctx.stroke();
    }
  }

  if(state.layers.secrets){
    SECRET_NOTES.forEach(note => {
      if(state.foundSecrets.has(note.id)) return;
      ctx.globalAlpha = .95;
      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath(); ctx.arc(sx(note.x), sz(note.z), 2.9, 0, Math.PI*2); ctx.fill();
    });
  }

  if(vehicle.group){
    const car = vehicle.group;
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(sx(car.position.x), sz(car.position.z));
    ctx.rotate(-car.rotation.y);
    ctx.fillStyle = '#70d6ff';
    ctx.beginPath();
    ctx.moveTo(0,-7); ctx.lineTo(5,6); ctx.lineTo(-5,6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function setupLayerToggles(){
  const toggles = document.querySelectorAll('[data-layer-toggle]');
  toggles.forEach(input => {
    const layer = input.dataset.layerToggle;
    input.checked = state.layers[layer] !== false;
    input.addEventListener('change', () => setLayerVisibility(layer, input.checked));
  });
  applyAllLayerVisibility();
  updateLayerStatus();
}

function setLayerVisibility(layer, visible){
  state.layers[layer] = visible;
  applyAllLayerVisibility();
  updateLayerStatus();
  updateMinimap();
  const meta = WEBGIS_LAYER_META[layer];
  toast(`${meta?.label || layer}: ${visible ? 'aktif' : 'nonaktif'}.`);
}

function applyAllLayerVisibility(){
  setVisible(objects.routeMeshes, state.layers.routes);
  setVisible(objects.riskMeshes, state.layers.risks);
  setVisible(objects.safeMeshes, state.layers.safe);
  setVisible(objects.landmarkGroups, state.layers.legends);
  objects.secrets.forEach(group => {
    const id = group.userData?.note?.id;
    group.visible = state.layers.secrets !== false && !state.foundSecrets.has(id);
  });
  setVisible(objects.buildingMeshes, state.layers.buildings);
  setVisible(objects.vegetationMeshes, state.layers.vegetation);
  setVisible(objects.webgisGridObjects, state.layers.webgisGrid);
  // Mission beacon tetap muncul kalau layer titik urban legend aktif.
  setVisible(objects.missionObjects, state.layers.legends);
}

function setVisible(items, visible){
  items.forEach(item => { item.visible = !!visible; });
}

function updateLayerStatus(){
  if(!refs.layerStatus) return;
  const active = Object.values(state.layers).filter(Boolean).length;
  refs.layerStatus.textContent = `${active}/${Object.keys(LAYER_DEFAULTS).length} layer aktif`;
}

function updateMissionProgress(point){
  const activeId = MISSION_PATH[state.missionIndex];
  if(point.id !== activeId) return;

  state.missionIndex = Math.min(state.missionIndex + 1, MISSION_PATH.length);
  if(state.missionIndex >= MISSION_PATH.length){
    toast('Rute misi utama selesai. Cari secret note untuk membuka ending penuh.');
    bloodTextOnce('SUMBU GELAP TERBUKA');
  } else {
    const next = getActiveWaypoint();
    toast(`Waypoint selesai. Target berikutnya: ${next?.name || 'unknown'}.`);
  }
}

function getActiveWaypoint(){
  const id = MISSION_PATH[state.missionIndex];
  return POINTS.find(p => p.id === id) || null;
}

function updateMissionUI(){
  const active = getActiveWaypoint();
  if(refs.activeWaypoint){
    refs.activeWaypoint.textContent = active ? `${active.icon} ${active.name}` : 'Ending Route';
  }
  if(refs.activeWaypointDetail){
    if(active){
      const d = vehicle.group ? Math.round(dist2(vehicle.group.position.x, vehicle.group.position.z, active.x, active.z)) : '-';
      refs.activeWaypointDetail.textContent = `Dekati objek untuk popup/tombol cerita · jarak ${d}m · ${active.category}`;
    } else {
      refs.activeWaypointDetail.textContent = 'Semua waypoint utama selesai. Lengkapi secret note untuk ending penuh.';
    }
  }
  if(refs.missionHint){
    refs.missionHint.textContent = active ? `Waypoint: ${active.name}` : 'Waypoint selesai · free roam';
  }
}

function createMissionBeacon(){
  const ringMat = new THREE.MeshBasicMaterial({color:0xffde72, transparent:true, opacity:.76, side:THREE.DoubleSide});
  const ring = new THREE.Mesh(new THREE.RingGeometry(10, 11.4, 96), ringMat);
  ring.rotation.x = -Math.PI/2;
  ring.position.y = .55;
  objects.scene.add(ring);

  const beamMat = new THREE.MeshBasicMaterial({color:0xffde72, transparent:true, opacity:.14, depthWrite:false, side:THREE.DoubleSide});
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 6.5, 38, 32, 1, true), beamMat);
  beam.position.y = 19;
  objects.scene.add(beam);

  objects.missionObjects.push(ring, beam);
  objects.animated.push({mesh:ring, type:'missionRing', speed:1.2});
  objects.animated.push({mesh:beam, type:'missionBeam'});
}

function updateMissionBeacon(){
  const active = getActiveWaypoint();
  objects.missionObjects.forEach(obj => {
    obj.visible = !!active && state.layers.legends !== false;
    if(active) obj.position.x = active.x, obj.position.z = active.z;
  });
}

function checkEndingUnlock(){
  if(state.endingShown) return;
  if(state.discovered.size !== POINTS.length) return;
  if(state.foundSecrets.size !== SECRET_NOTES.length) return;
  state.endingShown = true;
  reduceDanger(40, 'Semua data WebGIS horor lengkap.');
  refs.scenarioTitle.textContent = 'Ending Terbuka';
  refs.scenarioText.textContent = 'Semua lokasi dan secret note berhasil dipetakan.';
  show(UI.info);
  refs.infoContent.innerHTML = `
    <h2>🗺️ Ending: Peta Gelap Lengkap</h2>
    <div class="ending-card">
      <b>WebGIS selesai dipetakan.</b>
      <p>Seluruh titik urban legend, secret note, rute, zona rawan, dan safe zone sudah ditemukan. Mode berikutnya dapat dikembangkan menjadi rute evakuasi, leaderboard waktu eksplorasi, atau narasi ending bercabang.</p>
    </div>
  `;
  flash(.35);
  bloodTextOnce('PETA SELESAI');
  toast('Ending terbuka: semua layer cerita berhasil dipetakan.');
}

function getPointWebGISMeta(p){
  const routes = ROUTES.filter(route => route.ids.includes(p.id)).map(route => route.name).join(', ') || 'Tidak masuk rute utama';
  let risk = 'Di luar zona rawan utama; risiko rendah saat bergerak.';
  const containing = RISK_ZONES.find(zone => dist2(p.x,p.z,zone.x,zone.z) <= zone.radius);
  if(containing){
    risk = `Masuk ${containing.name} (${containing.level}); danger naik ketika kendaraan berhenti/berputar terlalu lama.`;
  } else {
    const nearestRisk = nearestByDistance(RISK_ZONES, p.x, p.z);
    if(nearestRisk) risk = `Di luar zona merah, jarak ke ${nearestRisk.item.name} sekitar ${Math.round(nearestRisk.distance)}m.`;
  }

  const nearestSafe = nearestByDistance(FACILITIES, p.x, p.z);
  const safe = nearestSafe ? `${nearestSafe.item.name} sekitar ${Math.round(nearestSafe.distance)}m dari titik ini.` : 'Belum tersedia safe zone.';
  return {routes, risk, safe};
}

function nearestByDistance(list, x, z){
  let best = null;
  let bestDistance = Infinity;
  list.forEach(item => {
    const d = dist2(x,z,item.x,item.z);
    if(d < bestDistance){ bestDistance = d; best = item; }
  });
  return best ? {item:best, distance:bestDistance} : null;
}

function createCoordinateGrid(){
  const b = WORLD.bounds;
  const labelMat = {fontSize:30, color:'#9fd8ff', background:'rgba(0,0,0,.22)'};
  const step = 100;

  for(let x = Math.ceil(b.minX/step)*step; x <= b.maxX; x += step){
    const label = createTextSprite(`X ${x}`, labelMat);
    label.position.set(x, 1.2, b.minZ + 10);
    label.scale.set(10, 3, 1);
    objects.scene.add(label);
    objects.webgisGridObjects.push(label);
  }

  for(let z = Math.ceil(b.minZ/step)*step; z <= b.maxZ; z += step){
    const label = createTextSprite(`Z ${z}`, labelMat);
    label.position.set(b.minX + 12, 1.2, z);
    label.scale.set(10, 3, 1);
    objects.scene.add(label);
    objects.webgisGridObjects.push(label);
  }
}

function createBoundaryWalls(){
  const b = WORLD.bounds;
  const mat = new THREE.MeshStandardMaterial({color:0x16091f, emissive:0x210020, emissiveIntensity:.28, roughness:.9, transparent:true, opacity:.72});
  const width = b.maxX - b.minX;
  const depth = b.maxZ - b.minZ;
  const walls = [
    {x:(b.minX+b.maxX)/2, z:b.minZ-3, w:width+8, d:6},
    {x:(b.minX+b.maxX)/2, z:b.maxZ+3, w:width+8, d:6},
    {x:b.minX-3, z:(b.minZ+b.maxZ)/2, w:6, d:depth+8},
    {x:b.maxX+3, z:(b.minZ+b.maxZ)/2, w:6, d:depth+8}
  ];
  walls.forEach(wall => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wall.w, 5.8, wall.d), mat);
    mesh.position.set(wall.x, 2.9, wall.z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    objects.scene.add(mesh);
    objects.webgisGridObjects.push(mesh);
  });
}

function createRoadsideLights(){
  const created = new Set();
  const lightMat = new THREE.MeshStandardMaterial({color:0x1d1b2b, roughness:.72});
  const bulbMat = new THREE.MeshStandardMaterial({color:0xffde72, emissive:0xffb200, emissiveIntensity:1.15, roughness:.4});
  const addLight = (x,z,key) => {
    if(created.has(key)) return;
    created.add(key);
    const group = new THREE.Group();
    group.position.set(x,0,z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,7,8), lightMat);
    pole.position.y = 3.5;
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.75,16,10), bulbMat);
    bulb.position.y = 7.2;
    group.add(bulb);
    if(state.quality === 'high'){
      const glow = new THREE.PointLight(0xffd17a, .45, 26);
      glow.position.y = 7.4;
      group.add(glow);
    }
    objects.scene.add(group);
    objects.routeMeshes.push(group);
  };

  ROUTES.forEach(route => {
    const pts = route.ids.map(id => POINTS.find(p => p.id === id)).filter(Boolean);
    for(let i=0;i<pts.length-1;i++){
      const a = pts[i], b = pts[i+1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx,dz);
      const nx = dz / len, nz = -dx / len;
      for(let t=36; t<len; t+=105){
        const k = t / len;
        const side = (Math.floor(t/105)%2 ? 1 : -1) * 9;
        const x = a.x + dx*k + nx*side;
        const z = a.z + dz*k + nz*side;
        addLight(x,z,`${Math.round(x)}:${Math.round(z)}`);
      }
    }
  });
}

function createDistrictLabels(){
  const labels = [
    {text:'DISTRIK UTARA · TUGU', x:-72, z:-215},
    {text:'KORIDOR MALIOBORO', x:-86, z:-72},
    {text:'PUSAT SAKRAL KERATON', x:92, z:48},
    {text:'DISTRIK TIMUR · KOTAGEDE', x:230, z:86},
    {text:'SUMBU SELATAN · KRAPYAK', x:-86, z:242}
  ];
  labels.forEach(item => {
    const label = createTextSprite(item.text, {fontSize:24, color:'#70d6ff', background:'rgba(0,0,0,.18)'});
    label.position.set(item.x, 1.8, item.z);
    label.scale.set(13, 2.6, 1);
    objects.scene.add(label);
    objects.webgisGridObjects.push(label);
  });
}

function makeDraggable(){
  document.querySelectorAll('.draggable').forEach(panel => {
    const handle = panel.querySelector('.drag-handle');
    if(!handle) return;
    let startX=0,startY=0,startLeft=0,startTop=0,dragging=false;
    handle.addEventListener('pointerdown', e => {
      dragging = true;
      handle.setPointerCapture(e.pointerId);
      const rect = panel.getBoundingClientRect();
      startX = e.clientX; startY = e.clientY; startLeft = rect.left; startTop = rect.top;
      panel.style.right = 'auto'; panel.style.bottom = 'auto';
    });
    handle.addEventListener('pointermove', e => {
      if(!dragging) return;
      const left = clamp(startLeft + e.clientX - startX, 8, window.innerWidth - panel.offsetWidth - 8);
      const top = clamp(startTop + e.clientY - startY, 8, window.innerHeight - panel.offsetHeight - 8);
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    });
    handle.addEventListener('pointerup', () => dragging = false);
  });
}

function createTextSprite(text, opts={}){
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fontSize = opts.fontSize || 36;
  const pad = 18;
  ctx.font = `900 ${fontSize}px Arial`;
  const metrics = ctx.measureText(text);
  canvas.width = Math.ceil(metrics.width + pad*2);
  canvas.height = Math.ceil(fontSize + pad*2);
  ctx.font = `900 ${fontSize}px Arial`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.background || 'rgba(0,0,0,.35)';
  roundRect(ctx, 0, 0, canvas.width, canvas.height, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.stroke();
  ctx.fillStyle = opts.color || '#ffffff';
  ctx.shadowColor = '#ff0f68';
  ctx.shadowBlur = 12;
  ctx.fillText(text, pad, canvas.height/2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({map:texture, transparent:true, depthTest:false});
  const sprite = new THREE.Sprite(material);
  sprite.userData.billboard = true;
  return sprite;
}

function roundRect(ctx, x, y, width, height, radius){
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}


function addCircleCollider(x, z, radius, label='Obstacle', layer='obstacle'){
  objects.colliders.push({type:'circle', x, z, radius, label, layer});
}

function addBoxCollider(x, z, width, depth, rotation=0, label='Obstacle', layer='obstacle'){
  objects.colliders.push({type:'box', x, z, width, depth, rotation, label, layer});
}

function resolveVehicleCollisions(previousPosition){
  const car = vehicle.group;
  if(!car) return;

  let collided = false;
  const b = WORLD.bounds;
  const minX = b.minX + CAR_COLLISION_RADIUS;
  const maxX = b.maxX - CAR_COLLISION_RADIUS;
  const minZ = b.minZ + CAR_COLLISION_RADIUS;
  const maxZ = b.maxZ - CAR_COLLISION_RADIUS;

  const clampedX = clamp(car.position.x, minX, maxX);
  const clampedZ = clamp(car.position.z, minZ, maxZ);
  if(clampedX !== car.position.x || clampedZ !== car.position.z){
    car.position.x = clampedX;
    car.position.z = clampedZ;
    collided = true;
  }

  for(let pass=0; pass<4; pass++){
    let moved = false;
    for(const collider of objects.colliders){
      if(collider.layer && state.layers[collider.layer] === false) continue;
      const push = getCollisionPush(car.position.x, car.position.z, CAR_COLLISION_RADIUS, collider);
      if(!push) continue;
      car.position.x += push.x;
      car.position.z += push.z;
      moved = true;
      collided = true;
    }
    if(!moved) break;
  }

  if(collided){
    const impact = Math.abs(vehicle.speed);
    if(impact > 2.8){
      vehicle.speed *= -0.16;
      vehicle.steering *= .45;
    } else {
      vehicle.speed = 0;
    }

    car.position.x = clamp(car.position.x, minX, maxX);
    car.position.z = clamp(car.position.z, minZ, maxZ);

    const now = Date.now();
    if(state.started && now - state.lastCollisionAt > 900){
      state.lastCollisionAt = now;
      if(impact > 12) raiseDanger(.8, '', 'pocong', true);
      toast('Mentok bangunan/batas map. Cari jalan memutar.');
    }

    if(!Number.isFinite(car.position.x) || !Number.isFinite(car.position.z)){
      car.position.copy(previousPosition);
      vehicle.speed = 0;
    }
  }
}

function getCollisionPush(x, z, radius, collider){
  if(collider.type === 'circle') return circleColliderPush(x, z, radius, collider);
  if(collider.type === 'box') return boxColliderPush(x, z, radius, collider);
  return null;
}

function circleColliderPush(x, z, radius, collider){
  const dx = x - collider.x;
  const dz = z - collider.z;
  const minDist = radius + collider.radius;
  const dist = Math.hypot(dx, dz);
  if(dist >= minDist) return null;

  if(dist < 0.0001) return {x:minDist, z:0};
  const amount = minDist - dist;
  return {x:(dx/dist) * amount, z:(dz/dist) * amount};
}

function boxColliderPush(x, z, radius, collider){
  const dx = x - collider.x;
  const dz = z - collider.z;
  const cos = Math.cos(collider.rotation);
  const sin = Math.sin(collider.rotation);

  const localX = cos * dx - sin * dz;
  const localZ = sin * dx + cos * dz;
  const halfW = collider.width / 2;
  const halfD = collider.depth / 2;
  const closestX = clamp(localX, -halfW, halfW);
  const closestZ = clamp(localZ, -halfD, halfD);
  let deltaX = localX - closestX;
  let deltaZ = localZ - closestZ;
  let dist = Math.hypot(deltaX, deltaZ);

  if(dist > 0.0001){
    if(dist >= radius) return null;
    const amount = radius - dist;
    const pushLocalX = (deltaX / dist) * amount;
    const pushLocalZ = (deltaZ / dist) * amount;
    return localToWorldPush(pushLocalX, pushLocalZ, cos, sin);
  }

  const penX = halfW - Math.abs(localX);
  const penZ = halfD - Math.abs(localZ);
  if(penX < penZ){
    const pushLocalX = (localX >= 0 ? 1 : -1) * (penX + radius);
    return localToWorldPush(pushLocalX, 0, cos, sin);
  }

  const pushLocalZ = (localZ >= 0 ? 1 : -1) * (penZ + radius);
  return localToWorldPush(0, pushLocalZ, cos, sin);
}

function localToWorldPush(localX, localZ, cos, sin){
  return {
    x: cos * localX + sin * localZ,
    z: -sin * localX + cos * localZ
  };
}

function getColliderApproxRadius(collider){
  if(collider.type === 'circle') return collider.radius;
  if(collider.type === 'box') return Math.hypot(collider.width, collider.depth) / 2;
  return 0;
}

function getLandmarkCollisionRadius(id){
  const radii = {
    tugu:5.8,
    stasiun:9.2,
    malioboro:8.5,
    vredeburg:10.5,
    keraton:11.2,
    tamansari:8.8,
    alkid:8.4,
    krapyak:8.2,
    kotagede:8.4
  };
  return radii[id] || 8;
}

function findSafePositionAroundPoint(point){
  const candidates = [
    [18, 0, -Math.PI/2], [-18, 0, Math.PI/2], [0, 18, Math.PI], [0, -18, 0],
    [22, 16, -2.35], [-22, 16, 2.35], [22, -16, -.78], [-22, -16, .78]
  ];

  for(const [dx,dz,rotation] of candidates){
    const x = clamp(point.x + dx, WORLD.bounds.minX + CAR_COLLISION_RADIUS, WORLD.bounds.maxX - CAR_COLLISION_RADIUS);
    const z = clamp(point.z + dz, WORLD.bounds.minZ + CAR_COLLISION_RADIUS, WORLD.bounds.maxZ - CAR_COLLISION_RADIUS);
    const blocked = objects.colliders.some(collider => state.layers[collider.layer] !== false && getCollisionPush(x, z, CAR_COLLISION_RADIUS, collider));
    if(!blocked) return {x,z,rotation};
  }

  return {x:WORLD.spawn.x, z:WORLD.spawn.z, rotation:WORLD.spawn.rotation || 0};
}

function getSpawnAnchorPoint(){
  let best = null;
  let bestDist = Infinity;
  POINTS.forEach(p => {
    const d = dist2(WORLD.spawn.x, WORLD.spawn.z, p.x, p.z);
    if(d < bestDist){ bestDist = d; best = p; }
  });
  return best;
}

function distanceToAnyRoute(x,z){
  let best = Infinity;
  const spawnAnchor = getSpawnAnchorPoint();
  if(spawnAnchor) best = Math.min(best, pointSegmentDistance(x,z,WORLD.spawn.x,WORLD.spawn.z,spawnAnchor.x,spawnAnchor.z));

  ROUTES.forEach(route => {
    const pts = route.ids.map(id => POINTS.find(p => p.id === id)).filter(Boolean);
    for(let i=0;i<pts.length-1;i++) best = Math.min(best, pointSegmentDistance(x,z,pts[i].x,pts[i].z,pts[i+1].x,pts[i+1].z));
  });
  return best;
}

function pointSegmentDistance(px,pz,ax,az,bx,bz){
  const dx = bx-ax, dz = bz-az;
  const len2 = dx*dx + dz*dz;
  if(!len2) return dist2(px,pz,ax,az);
  const t = clamp(((px-ax)*dx + (pz-az)*dz)/len2, 0, 1);
  return dist2(px,pz,ax+t*dx,az+t*dz);
}

function mulberry32(seed){
  return function(){
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function dist2(ax,az,bx,bz){ return Math.hypot(ax-bx, az-bz); }
function clamp(v,min,max){ return Math.max(min, Math.min(max, v)); }
function lerp(a,b,t){ return a + (b-a) * clamp(t,0,1); }
function capitalize(s){ return s.charAt(0).toUpperCase() + s.slice(1); }

function flash(opacity=.7){
  refs.flashLayer.style.opacity = opacity;
  refs.flashLayer.classList.remove('flash');
  void refs.flashLayer.offsetWidth;
  refs.flashLayer.classList.add('flash');
  setTimeout(() => refs.flashLayer.style.opacity = 0, 500);
}

function bloodTextOnce(text){
  refs.bloodText.textContent = text;
  refs.bloodText.style.opacity = 1;
  refs.bloodText.style.transform = 'translateX(-50%) rotate(-2deg) scale(1.05)';
  setTimeout(() => {
    refs.bloodText.style.opacity = 0;
    refs.bloodText.style.transform = 'translateX(-50%) rotate(-2deg) scale(.96)';
  }, 1300);
}

let toastTimer = null;
function toast(message){
  refs.toast.textContent = message;
  refs.toast.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { refs.toast.style.display = ''; }, 4200);
}

function onResize(){
  objects.camera.aspect = window.innerWidth / window.innerHeight;
  objects.camera.updateProjectionMatrix();
  objects.renderer.setSize(window.innerWidth, window.innerHeight);
}
