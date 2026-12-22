# Panduan & Brief Video Promosi — HarianTani

Dokumen ini merangkum gambaran lengkap aplikasi **HarianTani** (versi `1.0.0`, desain *Clean Daylight & Natural Forest V2.0*) beserta materi siap pakai untuk memproduksi **video promosi, demo produk, atau presentasi proyek**.

---

## 1. Gambaran Umum Aplikasi

* **Nama Aplikasi:** HarianTani (`HarianTani-App`)
* **Tagline:** *"Tanam, Rawat, Panen — Semua Terukur dalam Satu Genggaman."*
* **Platform:** Android & iOS (dibangun dengan React Native, Expo SDK 58, Expo Router, TypeScript, dan backend Supabase)
* **Target Pengguna:** Petani modern, pemilik lahan pangan/hortikultura, kelompok tani, dan pengelola usaha tani.

### Masalah yang Diselesaikan
Banyak petani masih mencatat kegiatan tanam, jadwal pemupukan, biaya operasional, dan hasil panen secara terpisah di buku catatan atau ingatan. Akibatnya:
* Jadwal perawatan tanaman sering terlewat atau terlambat.
* Sulit mengetahui total biaya modal per musim secara akurat.
* Sulit menghitung apakah hasil panen benar-benar untung (*surplus*) atau rugi (*defisit*).
* Riwayat lahan rawan hilang ketika buku catatan rusak atau tertinggal di sawah.

### Solusi dari HarianTani
HarianTani menyatukan **manajemen lahan, pengingat perawatan, pencatatan biaya lapangan, hingga laporan laba bersih panen** ke dalam satu aplikasi mobile yang tenang, cepat, dan terhubung ke cloud—bahkan tetap bisa mencatat saat sinyal di sawah melemah.

---

## 2. Identitas Visual & Branding (Panduan Warna/Font Video)

Gunakan panduan visual berikut agar *motion graphic*, teks overlay, *lower-third*, dan *outro* video selaras dengan tampilan aplikasi:

| Elemen | Nilai | Penggunaan di Video |
| :--- | :--- | :--- |
| **Primary Forest Green** | `#1B6B43` | Tombol utama, judul aksen, logo, transisi, *progress bar* |
| **Deep Forest (Hero Gradient)** | `#143324` → `#1B6B43` → `#238253` | Latar kartu *highlight* / *intro* / *outro* |
| **Soft Sage** | `#EEF5F0` | Latar badge, *pill*, dan elemen pendukung |
| **Daylight Canvas** | `#F7F8F6` | Latar bersih untuk *mockup* HP |
| **Surface White** | `#FFFFFF` | Kartu konten, header, dan *floating tab bar* |
| **Text Primary** | `#111827` | Judul utama |
| **Text Secondary** | `#6B7280` | Subjudul dan keterangan |
| **Warning / Tertunda** | `#D97706` (latar `#FEF3C7`) | Badge pengingat / tugas tertunda |
| **Loss / Pengeluaran** | `#DC2626` (latar `#FEE2E2`) | Nominal biaya keluar / defisit |
| **Font Display** | `Plus Jakarta Sans` (SemiBold / Bold) | Judul besar & angka metrik |
| **Font Body** | `Inter` (Regular / Medium / SemiBold) | Teks pendukung, label, dan deskripsi |

**Karakter Visual & Mood Video:** Bersih, cerah, alami, tenang, modern, dan membumi (*clean daylight agritech*). Hindari efek transisi yang terlalu ramai atau gelap.

---

## 3. Fitur Utama & Nilai Jual (USP) untuk Ditonjolkan

1. **Dashboard Ringkas Beranda dengan Hero Kas Bersih**
   * Menampilkan estimasi **Kas Bersih** (Surplus/Defisit) dengan kartu gradasi hijau hutan, sapaan waktu & cuaca ringkas (`28°C Cerah`), pencarian & filter komoditas (`Semua`, `Padi`, `Jagung`, `Palawija`), sorotan **Lahan Utama** dengan *progress bar* Hari Setelah Tanam (HST), serta **Agenda Hari Ini**.
2. **Pemetaan Lahan Berbasis GPS, Peta & Geofencing**
   * Saat menambah lahan baru, aplikasi mengambil titik koordinat GPS otomatis dan menerjemahkannya menjadi **alamat lengkap** (*reverse geocoding*).
   * Halaman **Detail Lahan** menampilkan peta statis dengan *Overlapping Detail Sheet*, status *Geofence*, siklus tanam, serta tab internal **Jadwal Perawatan** dan **Jurnal Biaya** khusus lahan tersebut.
3. **Jadwal Perawatan & Notifikasi Otomatis 06:00 WIB**
   * Strip kalender 7 hari dinamis dengan penanda titik tanggal yang memiliki jadwal, filter status (`Semua`, `Hari Ini`, `Tertunda`, `Selesai`), dan filter per petak lahan.
   * Setiap jadwal baru otomatis menjadwalkan **notifikasi pengingat lokal pukul 06:00 WIB** di hari pelaksanaan lengkap dengan getar, suara, dan *deep linking* (mengetuk notifikasi langsung membuka tab Jadwal).
4. **Jurnal Biaya Lapangan & Smart Check-In (Geofencing 200 m)**
   * Saat membuka tab Jurnal, aplikasi mendeteksi apakah pengguna berada dalam radius **200 meter** dari lahan yang terdaftar dan otomatis memilih lahan tersebut (*Smart Check-In*).
   * Menampilkan ringkasan **Total Biaya Musim Ini**, pembagian otomatis kategori **Pupuk & Pestisida** vs **Tenaga & Benih**, filter periode & lahan, serta *pagination* ringan.
5. **Laporan Panen, Estimasi Laba Bersih & Ekspor PDF**
   * Menghitung **Pendapatan**, **Biaya Jurnal**, **Estimasi Laba Bersih**, dan **Margin (%)** secara otomatis berdasarkan periode (`Semua`, `Bulan Ini`, `Musim Ini`).
   * Formulir **Catat Hasil Panen** menampilkan kalkulasi total harga secara *real-time* sebelum disimpan, dan tersedia tombol **Unduh PDF** untuk mengekspor laporan siap bagikan (WhatsApp/cetak).
6. **Tahan Gangguan Sinyal (Cloud-First + Offline Mutation Queue)**
   * Data utama tersimpan di **Supabase Cloud (PostgreSQL)**. Jika koneksi terputus saat di lapangan, perubahan masuk ke antrean sinkronisasi lokal dan otomatis dikirim kembali ke server saat internet aktif.
7. **Sensor Pintar (*Shake-to-Refresh*)**
   * Mendeteksi guncangan perangkat (`> 1.78g`) di latar belakang untuk menyegarkan data lahan & cuaca secara instan tanpa memenuhi layar dengan angka sensor mentah.
8. **Keamanan & Personalisasi Persisten**
   * Autentikasi akun dengan token JWT yang disimpan terenkripsi menggunakan **hardware SecureStore** (Android Keystore / iOS Keychain).
   * Halaman **Profil & Pengaturan** menyimpan preferensi (*Nama Tampilan*, *Satuan Panen Default: Kg/Ton/Kuintal*, *Mode Ringkas*) secara persisten, serta dilengkapi tombol verifikasi izin & **Uji Notifikasi**.
9. **Navigasi Modern Floating Pill Bottom Tab Bar**
   * Navigasi 5 tab (`Beranda`, `Lahan`, `Jadwal`, `Jurnal`, `Panen`) berbentuk kapsul melayang modern yang nyaman dijangkau satu tangan.

---

## 4. Bedah Layar demi Layar (Untuk Bahan Rekaman Demo)

| Layar | File / Rute | Apa yang Terlihat & Wajib Direkam |
| :--- | :--- | :--- |
| **Onboarding** | `/onboarding` | Alur visual **Tanam → Rawat → Panen**, 3 kartu keunggulan, tombol *Mulai* / *Lewati*. |
| **Login & Register** | `/(auth)/login`, `/(auth)/register` | Form login bersih dengan ikon mata kata sandi & penyimpanan sesi aman. |
| **Beranda** | `/(tabs)` | Avatar inisial + sapaan cuaca, filter komoditas, **Hero Card Kas Bersih**, kartu **Lahan Utama** (progress HST), dan **Agenda Hari Ini**. |
| **Daftar Lahan** | `/(tabs)/lahan` | Pill `GPS Aktif`, pencarian, daftar kartu lahan (badge HST, luas, alamat GPS, progress bar), dan FAB `+` + Bottom Sheet tambah lahan dengan tombol **"Ambil Lokasi Saat Ini"**. |
| **Detail Lahan** | `/lahan/[id]` | Peta satelit/jalan statis di atas dengan *overlapping sheet* putih, badge HST, status *Geofence*, progress siklus tanam, dan tab **Jadwal Perawatan** / **Jurnal Biaya**. |
| **Jadwal** | `/(tabs)/jadwal` | Strip 7 hari berjalan, banner cuaca, chip filter status, checklist tugas, dan Bottom Sheet tambah jadwal (pemicu notifikasi 06:00 WIB). |
| **Jurnal Biaya** | `/(tabs)/jurnal` | Ringkasan total biaya musim ini + split 2 kolom, banner *Smart Check-In* lokasi (bila dalam radius 200 m), daftar pengeluaran merah (`-Rp ...`), tombol ekspor PDF, & Bottom Sheet catat biaya. |
| **Panen & Laba** | `/(tabs)/panen` | Segmented control periode, **Executive Profit Hero Card**, tombol **Catat Hasil Panen** & **Unduh PDF**, kalkulasi total *live* di modal, serta toggle status `Draft` ↔ `Selesai Dipanen`. |
| **Profil** | `/profil` | Kartu identitas + 3 statistik (`Lahan Aktif`, `Total Luas`, `Jurnal Bulan Ini`), edit nama, satuan default (`Kg/Ton/Kuintal`), toggle *Mode Ringkas*, serta status izin & tombol **Uji Notifikasi**. |

---

## 5. Konsep & Storyboard Video Promosi Utama (60–75 Detik)

* **Format:** Horizontal `16:9` (YouTube / Presentasi) atau Vertikal `9:16` (Reels / TikTok / Shorts).
* **Musik Latar:** Akustik hangat / *corporate uplifting* ringan (tempo 95–110 BPM), volume turun saat *voiceover* masuk.
* **Gaya Perekaman:** Kombinasi *screen recording* aplikasi di dalam bingkai *smartphone* di atas latar `#F7F8F6` atau *b-roll* sawah/petani di pagi hari.

| Scene | Durasi | Visual di Layar | Teks Overlay | Narasi / Voiceover (Siap Baca) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Hook (Masalah)** | 0:00 – 0:08 | *B-roll* sawah pagi atau ilustrasi catatan kertas yang berantakan, lalu *cut* ke teks masalah. | *"Lahan Makin Luas, Catatan Masih Berantakan?"* | *"Bertani itu butuh perhitungan yang tepat. Tapi kalau jadwal pupuk, biaya harian, dan hasil panen masih dicatat terpisah, untung rugi jadi sulit dipantau."* |
| **2. Reveal Brand** | 0:08 – 0:15 | Logo HarianTani di atas gradasi `#143324 → #1B6B43`, masuk *mockup* HP layar **Onboarding → Beranda**. | **HarianTani** — *Tanam. Rawat. Panen.* | *"Kenalkan **HarianTani**—aplikasi pencatatan dan manajemen usaha tani modern dalam satu genggaman."* |
| **3. Beranda & Kas** | 0:15 – 0:24 | *Scroll* halus di tab **Beranda**, sorot **Hero Card Kas Bersih**, filter komoditas, dan *progress bar* **Lahan Utama**. | *"Pantau Kas & Umur Tanaman Sekilas"* | *"Begitu aplikasi dibuka, Anda langsung melihat estimasi kas bersih, umur tanaman dalam hari setelah tanam, hingga agenda perawatan hari ini."* |
| **4. Lahan GPS & Peta** | 0:24 – 0:34 | Buka tab **Lahan** → klik **Ambil Lokasi Saat Ini** → buka **Detail Lahan** (tampilkan peta & *overlapping sheet*). | *"Pemetaan GPS & Geofencing Otomatis"* | *"Tambahkan petak lahan cukup sekali tekan dengan GPS otomatis—lengkap dengan alamat, peta lokasi, dan ringkasan siklus tanam."* |
| **5. Jadwal & Notifikasi** | 0:34 – 0:44 | Tab **Jadwal** → tap tanggal & centang tugas → tampilkan *banner* notifikasi lokal muncul di bagian atas layar. | *"Pengingat Perawatan 06:00 WIB"* | *"Atur jadwal penyiraman atau pemupukan dengan rapi. HarianTani otomatis mengingatkan setiap pagi pukul enam agar perawatan tak pernah terlewat."* |
| **6. Jurnal Biaya** | 0:44 – 0:54 | Tab **Jurnal** → tunjukkan split biaya `Pupuk & Pestisida` vs `Tenaga & Benih`, buka modal tambah biaya & simpan. | *"Catat Biaya & Smart Check-In Lahan"* | *"Catat setiap rupiah modal di lapangan. Sistem bahkan bisa mendeteksi lahan tempat Anda berada dan merekap pengeluaran per musim secara otomatis."* |
| **7. Panen & PDF** | 0:54 – 1:05 | Tab **Panen** → tunjukkan **Executive Profit Hero Card** → catat panen (sorot hitungan *live*) → klik **Unduh PDF**. | *"Laba Bersih Otomatis + Ekspor PDF"* | *"Saat panen tiba, masukkan jumlah dan harga jual. Laba bersih serta margin keuntungan langsung terhitung otomatis—siap diunduh menjadi laporan PDF profesional."* |
| **8. Outro & CTA** | 1:05 – 1:15 | Kolase 3 layar (*Beranda, Detail Lahan, Panen*) → tutup dengan logo HarianTani & informasi proyek/repo. | **HarianTani** · *Bertani Lebih Terukur, Panen Lebih Pasti.* | *"Online maupun saat sinyal melemah di sawah, data tetap aman dan tersinkronisasi. **HarianTani**—bertani lebih terukur, panen lebih pasti."* |

---

## 6. Variasi Script Singkat (30 Detik — Reels / TikTok / Shorts)

> **[0:00–0:05]** *"Masih nyatet biaya pupuk sama hasil panen di buku terpisah? Cobain aplikasi ini!"*
> **[0:05–0:11]** *"Ini **HarianTani**—satu aplikasi buat pantau semua petak lahan, umur tanaman, sampai estimasi kas bersih."*
> **[0:11–0:18]** *"Lokasi lahan otomatis kebaca GPS, jadwal perawatan ada pengingat jam 6 pagi, dan biaya operasional langsung terekap rapi."*
> **[0:18–0:25]** *"Pas panen, tinggal masukin jumlah dan harga jual—laba bersih langsung keitung otomatis, plus bisa ekspor ke PDF!"*
> **[0:25–0:30]** *"Simpel, bersih, dan siap nemenin kerja di sawah. **HarianTani**—tanam, rawat, panen!"*

---

## 7. Ringkasan Teknologi (Untuk Slide / Kredit Akhir Video)

* **Frontend Mobile:** React Native `0.88.1`, Expo SDK `58`, Expo Router, TypeScript
* **Desain & UI:** Plus Jakarta Sans, Inter, Linear Gradient, Floating Pill Navigation
* **Backend & Database:** Supabase (PostgreSQL, PostgREST API, Row Level Security, Auth JWT)
* **Hardware & Layanan Perangkat:**
  * `expo-location` & `react-native-maps` (GPS, Reverse Geocoding, Peta, Geofencing)
  * `expo-notifications` (Notifikasi lokal terjadwal 06:00 WIB & Deep Linking)
  * `expo-sensors` (Accelerometer *Shake-to-Refresh*)
  * `expo-secure-store` (Enkripsi token autentikasi di level *hardware*)
  * `@react-native-async-storage/async-storage` (Persistensi preferensi & *Offline Mutation Queue*)
  * `expo-print` & `expo-sharing` (Generator & berbagi laporan PDF)

---

## 8. Copywriting Siap Pakai (Caption & Deskripsi Video)

**Caption Singkat:**
> Kelola lahan dari tanam sampai panen kini jauh lebih terukur bersama **HarianTani**. Pantau umur tanaman (HST), pemetaan GPS, pengingat perawatan 06:00 WIB, jurnal biaya, hingga laporan laba bersih & ekspor PDF dalam satu aplikasi.
>
> #HarianTani #AgriTech #PertanianModern #MobileApp #ReactNative #Expo #Supabase #PemrogramanMobile

**Judul Alternatif Video:**
1. *HarianTani — Aplikasi Manajemen Lahan, Jadwal & Laba Panen untuk Petani Modern*
2. *Dari Tanam sampai Panen dalam Satu Genggaman | Demo Aplikasi HarianTani*
3. *Solusi Digital Pencatatan Pertanian: Kenalan dengan HarianTani App*

---

## 9. Checklist Sebelum Rekaman Layar (Screen Recording)

* [ ] Aktifkan mode **Jangan Ganggu (Do Not Disturb)** agar tidak ada notifikasi WhatsApp/pesan pribadi masuk (kecuali notifikasi uji dari **HarianTani**).
* [ ] Pastikan baterai HP di atas 80% dan kecerahan layar nyaman.
* [ ] Siapkan minimal **2 data lahan** yang sudah memiliki koordinat GPS & alamat lengkap agar tampilan Peta dan Detail Lahan terlihat hidup.
* [ ] Siapkan beberapa data **Jadwal Perawatan** (campuran status *Hari Ini*, *Tertunda*, dan *Selesai*).
* [ ] Siapkan **Jurnal Biaya** dari beberapa kategori (*Pupuk/Obat*, *Bibit*, *Upah Tenaga*) supaya split 2 kolom di ringkasan Jurnal terlihat seimbang.
* [ ] Siapkan minimal **1–2 Catatan Panen** agar **Executive Profit Hero Card** menampilkan angka Surplus dan Margin (%) yang meyakinkan.
* [ ] Rekam setiap alur fitur secara terpisah (klip 5–10 detik per aksi) agar mudah dipotong mengikuti tempo musik.
