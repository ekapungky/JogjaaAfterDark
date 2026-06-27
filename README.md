# Jogja After Dark — WebGIS Horror Drive Experience

Versi ini menyempurnakan project menjadi WebGIS 3D interaktif bertema horor. Pengguna mengendarai mobil di world 3D, membaca informasi urban legend berbasis titik lokasi, menyalakan/mematikan layer WebGIS, mengikuti waypoint misi, menemukan secret note, serta melihat zona rawan, safe zone, rute, bangunan, vegetasi, dan grid koordinat.

## Cara menjalankan

1. Ekstrak ZIP.
2. Jalankan `RUN_LOCAL_SERVER.bat` di Windows, atau buka folder project lalu jalankan:

```bash
python -m http.server 8765
```

3. Buka browser ke `http://localhost:8765`.

> Jangan langsung buka `index.html` dari file explorer jika browser memblokir module JavaScript. Gunakan local server.

## Kontrol

- `WASD` / `Arrow`: menyetir
- `Shift`: boost
- `Ctrl`: brake
- `Space`: jump
- `Enter`: interact saat dekat titik urban legend atau secret note
- `M`: tampil/sembunyikan mini map
- `L`: mute/unmute audio
- `R`: respawn / unstuck

## Fitur WebGIS yang sudah disempurnakan

- **Layer WebGIS toggle**: jalan/rute, zona rawan, safe zone, titik urban legend, secret note, bangunan, vegetasi, dan grid koordinat.
- **Popup informasi lokasi lebih lengkap**: kategori, level risiko, Haunted Index, koordinat WebGIS, status kunjungan, rute terkait, analisis risiko, safe zone terdekat, analisis spasial, dan safety note.
- **Waypoint mission route**: pemain diarahkan mengikuti rute utama dari Tugu sampai Krapyak.
- **Mini map lebih informatif**: menampilkan rute, zona rawan, safe zone, urban legend, secret note, bangunan, grid, mobil, dan waypoint aktif.
- **Collision dinamis**: mobil tidak bisa menembus bangunan/landmark; jika layer bangunan dimatikan, obstacle bangunan juga ikut nonaktif.
- **Map lebih hidup**: batas dunia visual, lampu jalan, label distrik, bangunan, vegetasi, route glow, dan beacon waypoint.
- **Progress & ending**: discovery lokasi, secret note, relik, dan ending ketika semua data WebGIS horor sudah ditemukan.
- **Mode horor**: Malam Jumat Kliwon, Ghost Hunt Mode, ambience audio, danger meter, sanity, jumpscare, safe zone, dan mini game relik.

## Catatan pengembangan

Project ini tetap menggunakan struktur utama semula: `index.html`, `css/style.css`, `data/points.js`, `data/layers.js`, dan `js/app.js`. Penyempurnaan difokuskan pada isi WebGIS, experience, UI layer, metadata lokasi, mission logic, minimap, collision, dan visual world tanpa menghapus sistem kerja utama.

## Update Jumpscare Asset
- Jumpscare sekarang memakai 3 gambar PNG baru: `jumpscare_kunti_face.png`, `jumpscare_pocong_face.png`, dan `jumpscare_genderuwo_face.png`.
- Background gambar sudah dibuat transparan dan crop dibuat lebih dekat ke wajah agar efek jumpscare lebih kuat.
- Mapping creature ada di `js/app.js` pada konstanta `creatures`.


## Update Top-Down + WASD Fix

- Kamera dikunci dari atas agar pengalaman WebGIS lebih mudah dibaca.
- Kontrol WASD/Arrow dibuat lebih stabil dengan pencegahan scroll browser dan fallback `event.key`.
- Canvas otomatis fokus setelah masuk game; klik area game jika kontrol keyboard tidak aktif.
- Tombol kamera sekarang mempertahankan mode kamera atas.


## Update Performance + Popup Story
- Default quality sekarang Low agar lebih ringan di laptop.
- Jumlah bangunan, pohon, bintang, shadow, pixel ratio, dan update mini map dikurangi.
- Popup cerita urban legend muncul otomatis saat mobil memasuki radius area tertentu.
- ENTER tetap bisa dipakai untuk membuka detail WebGIS/lokasi.


## Update Kamera & Cerita
- Kamera dibuat miring-dekat agar map tidak terlalu jauh tetapi tetap terasa WebGIS.
- Popup otomatis hanya muncul saat mobil sangat dekat dengan objek urban legend.
- Tombol 📖 Cerita muncul saat mobil cukup dekat, sehingga popup tidak mengganggu ketika hanya lewat.
- Narasi tiap lokasi sekarang memuat historis singkat dan urban legend kreatif.
