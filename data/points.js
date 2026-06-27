'use strict';

window.HAUNTED_POINTS = [
  {
    id:'tugu', name:'Tugu Pal Putih', icon:'🕯️', category:'Sumbu Filosofis', sourceType:'Sejarah-budaya + urban legend fiktif',
    level:'Sedang', score:72, creature:'kunti', audio:'wind', x:0, z:-180,
    history:'Tugu Pal Putih dikenal sebagai penanda penting sumbu filosofis Yogyakarta yang menghubungkan kawasan utara, Keraton, hingga selatan kota.',
    story:'Pada malam tertentu, titik ini digambarkan sebagai gerbang awal kota gelap. Lampu di sekitar tugu seolah berkedip mengikuti arah angin, dan bayangan perempuan berambut panjang kadang terlihat berdiri tepat di garis sumbu.',
    quote:'Dari utara, kota mulai berbisik.',
    spatial:'Berada pada sumbu utama kota sehingga cocok menjadi titik orientasi dan respawn awal.',
    safety:'Area terbuka dan mudah dikenali; gunakan sebagai titik kembali jika tersesat.'
  },
  {
    id:'stasiun', name:'Stasiun Tugu', icon:'🚉', category:'Heritage transport', sourceType:'Sejarah transportasi + storytelling malam',
    level:'Sedang', score:69, creature:'genderuwo', audio:'radio', x:-90, z:-125,
    history:'Stasiun Tugu merupakan simpul transportasi bersejarah yang menghubungkan mobilitas kota Yogyakarta dengan jalur kereta antarkota.',
    story:'Dalam narasi horor, suara roda besi terdengar meski tidak ada kereta melintas. Pengeras suara malam memanggil nama penumpang yang tidak ada di jadwal, sementara sinyal radio mobil berubah menjadi desis panjang.',
    quote:'Kereta terakhir tidak berhenti untuk semua orang.',
    spatial:'Dekat koridor Malioboro dan menjadi node pergerakan pengguna dari barat laut.',
    safety:'Rute keluar menuju koridor utama lebih jelas dibanding gang kecil.'
  },
  {
    id:'malioboro', name:'Malioboro', icon:'🌃', category:'Koridor wisata malam', sourceType:'Sejarah kawasan niaga + budaya populer',
    level:'Sedang', score:76, creature:'pocong', audio:'heartbeat', x:-18, z:-72,
    history:'Malioboro dikenal sebagai koridor utama kota, pusat perdagangan, wisata, dan ruang publik yang terus hidup dari siang hingga malam.',
    story:'Ketika kota masuk mode gelap, deretan toko menjadi lorong panjang yang tidak selesai. Dari sela trotoar terdengar langkah kain kafan terseret, tetapi setiap kali dilihat, hanya tersisa pantulan neon di aspal.',
    quote:'Di tempat paling ramai, bayangan justru paling mudah bersembunyi.',
    spatial:'Rute utama utara–selatan. Dalam game menjadi jalur aman relatif, tetapi danger naik jika terlalu lama idle.',
    safety:'Tetap di jalan utama; hindari masuk gang gelap ketika danger tinggi.'
  },
  {
    id:'vredeburg', name:'Benteng Vredeburg', icon:'🏰', category:'Heritage kolonial', sourceType:'Sejarah kolonial + urban storytelling',
    level:'Sedang', score:74, creature:'kunti', audio:'whisper', x:40, z:-38,
    history:'Benteng Vredeburg merupakan bangunan peninggalan kolonial di kawasan pusat kota yang kini dikenal sebagai ruang museum dan heritage.',
    story:'Pada versi horor, dinding benteng menyimpan gema langkah penjaga malam. Jendela tua divisualkan seperti mata yang tetap terbuka, sementara bisikan samar terdengar dari halaman yang seharusnya kosong.',
    quote:'Jendela tua itu seperti masih mengawasi.',
    spatial:'Dekat Titik Nol dan Keraton, menjadi simpul antara rute heritage dan rute ekstrem.',
    safety:'Area terbuka; cocok sebagai titik berhenti sementara.'
  },
  {
    id:'nolkm', name:'Titik Nol Kilometer', icon:'📍', category:'Node kota', sourceType:'Sejarah pusat kota + storytelling spasial',
    level:'Sedang', score:70, creature:'genderuwo', audio:'hum', x:20, z:-8,
    history:'Titik Nol Kilometer berada di kawasan pusat kota dan sering dipakai sebagai titik orientasi ruang perkotaan Yogyakarta.',
    story:'Dalam dunia game, angka nol menjadi anomali. Kompas mobil berputar, rute kembali ke titik yang sama, dan suara rendah dari bawah jalan seolah menanyakan arah pulang.',
    quote:'Semua arah kembali ke nol.',
    spatial:'Hub persilangan rute easy, medium, dan extreme.',
    safety:'Gunakan sebagai titik orientasi sebelum menuju Keraton atau Tamansari.'
  },
  {
    id:'keraton', name:'Keraton Yogyakarta', icon:'👑', category:'Pusat budaya', sourceType:'Sejarah kerajaan + narasi sakral',
    level:'Tinggi', score:84, creature:'kunti', audio:'gong', x:0, z:45,
    history:'Keraton Yogyakarta merupakan pusat budaya dan simbol pemerintahan tradisional yang memiliki tata ruang, adat, dan nilai filosofis kuat.',
    story:'Narasi horor tidak mengklaim sejarah nyata, tetapi membangun suasana sakral. Gerbang keraton tampak berlapis, suara gamelan terdengar pelan, dan kendaraan terasa berat seolah ada batas tak terlihat.',
    quote:'Tidak semua gerbang boleh dilewati malam-malam.',
    spatial:'Titik tengah sumbu budaya. Dalam game menjadi zona merah karena kompleksitas akses dan kekuatan narasi.',
    safety:'Ikuti rute utama dan gunakan safe zone terdekat jika danger melewati 70%.'
  },
  {
    id:'tamansari', name:'Tamansari', icon:'💧', category:'Heritage air', sourceType:'Sejarah taman air + storytelling lorong',
    level:'Tinggi', score:88, creature:'kunti', audio:'water', x:-72, z:95,
    history:'Tamansari dikenal sebagai bekas taman air kerajaan dengan ruang, kolam, dan lorong yang menjadi bagian penting heritage Yogyakarta.',
    story:'Di mode malam, suara tetesan air datang dari arah yang salah. Pantulan di kolam tidak mengikuti gerakan mobil, dan sosok putih tampak berdiri di ujung lorong sebelum menghilang ke kabut.',
    quote:'Airnya tenang, tapi pantulannya bergerak sendiri.',
    spatial:'Area barat daya yang lebih tertutup, sehingga cocok menjadi zona risiko tinggi dan lokasi relik.',
    safety:'Jangan berhenti terlalu lama di zona merah; kembali ke jalur utama setelah mengambil relik.'
  },
  {
    id:'alkid', name:'Alun-Alun Kidul', icon:'🌳', category:'Tradisi Masangin', sourceType:'Tradisi lokal + mitos populer',
    level:'Tinggi', score:91, creature:'pocong', audio:'wind', x:12, z:150,
    history:'Alun-Alun Kidul dikenal dengan tradisi Masangin, yaitu berjalan di antara dua beringin dengan mata tertutup sebagai bagian dari mitos populer kota.',
    story:'Dalam versi horor, dua beringin menjadi gerbang kabut. Jalan yang terlihat lurus terasa membelok sendiri, dan dari sisi gelap terdengar napas pendek seperti ada yang mengikuti langkah ban mobil.',
    quote:'Lurus bukan berarti sampai.',
    spatial:'Ruang terbuka luas; cocok untuk safe zone sekaligus area misi karena mudah didemo.',
    safety:'Bagian tengah menjadi safe zone, tetapi sisi pinggir tetap rawan trap.'
  },
  {
    id:'krapyak', name:'Panggung Krapyak', icon:'🧱', category:'Sumbu selatan', sourceType:'Sejarah sumbu kota + portal naratif',
    level:'Tinggi', score:82, creature:'genderuwo', audio:'forest', x:0, z:235,
    history:'Panggung Krapyak merupakan bangunan bersejarah di sisi selatan yang berkaitan dengan susunan ruang dan sumbu filosofis Yogyakarta.',
    story:'Di ujung rute, suara kota mendadak padam. Menara tua tampak seperti portal, dan ketika mobil berhenti terlalu lama, siluet besar muncul di balik bangunan seolah menjaga batas selatan.',
    quote:'Di ujung sumbu, suara kota hilang.',
    spatial:'Titik selatan dan endpoint rute ekstrem.',
    safety:'Gunakan hanya setelah memahami rute; jaraknya jauh dari safe zone utama.'
  },
  {
    id:'kotagede', name:'Kotagede', icon:'🪦', category:'Heritage makam dan kota tua', sourceType:'Sejarah Mataram Islam + urban storytelling',
    level:'Tinggi', score:86, creature:'genderuwo', audio:'bell', x:175, z:92,
    history:'Kotagede dikenal sebagai kawasan kota tua dan heritage yang berkaitan dengan sejarah awal Mataram Islam, makam, serta permukiman tradisional.',
    story:'Gang tua divisualkan sebagai labirin. Lonceng kecil terdengar dari arah makam, tetapi peta menunjukkan jalan itu buntu. Semakin dalam masuk, semakin sulit membedakan rute pulang dan rute masa lalu.',
    quote:'Jalan kecil itu mengarah ke masa lalu.',
    spatial:'Ekstensi timur memperluas world agar pengalaman tidak hanya linear utara–selatan.',
    safety:'Rute kembali panjang; pantau sanity sebelum masuk distrik ini.'
  }
];

window.FACILITIES = [
  { id:'safe-alkid', name:'Safe Zone Alun-Alun Kidul', type:'safe-zone', icon:'🟢', x:42, z:135, radius:24 },
  { id:'safe-vredeburg', name:'Safe Zone Vredeburg', type:'safe-zone', icon:'🟢', x:66, z:-42, radius:19 },
  { id:'safe-malioboro', name:'Safe Zone Malioboro', type:'safe-zone', icon:'🟢', x:-44, z:-78, radius:18 }
];

window.AUDIO = {
  ambience: {src:'assets/audio/ambience_loop.wav', volume:.35, loop:true, label:'Ambience horor'},
  wind: {src:'assets/audio/user/graveyard_wind.wav', volume:.45, loop:true, label:'Angin kuburan'},
  radio: {src:'assets/audio/user/terror_radio.wav', volume:.35, loop:true, label:'Radio teror'},
  heartbeat: {src:'assets/audio/user/heartbeat_transition.wav', volume:.4, loop:true, label:'Detak jantung'},
  terror: {src:'assets/audio/user/terror_transition.wav', volume:.8, loop:false, label:'Terror'},
  scream: {src:'assets/audio/scream.wav', volume:.9, loop:false, label:'Scream'},
  kuntiLaugh: {src:'assets/audio/kunti_laugh.wav', volume:.85, loop:false, label:'Ketawa kuntilanak'},
  whisper: {src:'assets/audio/whisper.wav', volume:.45, loop:false, label:'Bisikan'},
  thunder: {src:'assets/audio/thunder.wav', volume:.75, loop:false, label:'Petir'},
  gong: {src:'assets/audio/thunder.wav', volume:.45, loop:false, label:'Gong'},
  water: {src:'assets/audio/user/graveyard_wind.wav', volume:.28, loop:false, label:'Air'},
  hum: {src:'assets/audio/user/broken_radio_signal.wav', volume:.28, loop:false, label:'Hum'},
  forest: {src:'assets/audio/user/forest_wolves.wav', volume:.55, loop:false, label:'Hutan'},
  bell: {src:'assets/audio/whisper.wav', volume:.38, loop:false, label:'Lonceng'}
};
