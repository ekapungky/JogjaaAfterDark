'use strict';

window.ROUTES = [
  { id:'main-axis', name:'Sumbu Utama Tugu–Krapyak', color:'#70d6ff', ids:['tugu','malioboro','nolkm','keraton','alkid','krapyak'] },
  { id:'heritage-loop', name:'Loop Heritage Gelap', color:'#ffd166', ids:['malioboro','stasiun','vredeburg','nolkm','keraton','tamansari','alkid'] },
  { id:'east-extension', name:'Ekstensi Kotagede', color:'#ff4fb8', ids:['nolkm','keraton','kotagede'] }
];

window.RISK_ZONES = [
  { id:'risk-malioboro', name:'Koridor Bayangan Malioboro', x:-18, z:-72, radius:38, level:'medium', creature:'pocong' },
  { id:'risk-keraton', name:'Zona Sakral Keraton', x:0, z:45, radius:42, level:'high', creature:'kunti' },
  { id:'risk-tamansari', name:'Lorong Air Tamansari', x:-72, z:95, radius:39, level:'high', creature:'kunti' },
  { id:'risk-alkid', name:'Beringin Kembar Alkid', x:12, z:150, radius:45, level:'high', creature:'pocong' },
  { id:'risk-kotagede', name:'Gang Tua Kotagede', x:175, z:92, radius:42, level:'high', creature:'genderuwo' }
];

window.WORLD_SETTINGS = {
  spawn: { x: 0, z: -270, y: 1.2, rotation: Math.PI },
  bounds: { minX: -320, maxX: 340, minZ: -315, maxZ: 300 },
  colors: {
    road: '#101019',
    roadEdge: '#321447',
    ground: '#08090e',
    route: '#70d6ff',
    risk: '#ff174f',
    safe: '#33d17a'
  }
};
