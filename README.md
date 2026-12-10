# DoReMiBall 🎵⚽

**Browser-Based Interactive Music Game**

DoReMiBall merupakan permainan interaktif berbasis browser yang memungkinkan pengguna mengendalikan pergerakan bola menggunakan suara melalui mikrofon. Pengguna harus menyanyikan nada yang sesuai agar bola dapat melewati setiap ring yang tersedia pada lintasan permainan.

Permainan ini menggabungkan pemrosesan audio, visualisasi 3D, dan teknologi deteksi wajah untuk menciptakan pengalaman bermain yang interaktif.

---

## 📌 Project Overview

DoReMiBall dibuat sebagai proyek Tugas Besar mata kuliah Sistem Teknologi Multimedia (STM) IF25-40305.

Dalam permainan ini, pengguna harus melewati delapan target nada, yaitu:

1. Do
2. Re
3. Mi
4. Fa
5. Sol
6. La
7. Si
8. Do (tinggi)

Setiap target memiliki frekuensi nada tertentu. Bola akan bergerak mengikuti lintasan dan hanya dapat melewati ring apabila pengguna menyanyikan nada yang sesuai dengan target.

Sistem juga menerapkan toleransi frekuensi agar sedikit perubahan nada saat bernyanyi tetap dapat diterima.

## 🎮 Gameplay

Mekanisme utama permainan:

1. Pengguna mengaktifkan kamera dan mikrofon melalui browser.
2. Pengguna menekan tombol **Start Game** untuk memulai permainan.
3. Mikrofon mendeteksi suara pengguna.
4. Sistem menganalisis frekuensi suara untuk menentukan nada yang dinyanyikan.
5. Bola bergerak mengikuti lintasan menuju ring.
6. Ketika mencapai ring, pengguna harus menyanyikan nada yang sesuai.
7. Jika nada belum sesuai, bola akan tertahan.
8. Jika nada sesuai dalam rentang toleransi, bola melewati ring dan skor bertambah.
9. Permainan berlanjut hingga seluruh target nada berhasil dilewati.

## ✨ Planned Features

Fitur yang dikembangkan dalam DoReMiBall meliputi:

- **Voice Detection:** Mendeteksi suara pengguna melalui mikrofon.
- **Pitch Detection:** Mengidentifikasi frekuensi dasar suara untuk menentukan nada.
- **Pitch Tolerance:** Memberikan toleransi terhadap perubahan frekuensi saat pengguna bernyanyi.
- **3D Game Visualization:** Menampilkan bola, lintasan, dan ring menggunakan Three.js.
- **Eyebrow Detection:** Mendeteksi gerakan alis untuk mengubah warna bola.
- **AR Crown Effect:** Menampilkan mahkota di atas kepala pengguna ketika permainan berhasil diselesaikan.
- **Score System:** Menghitung skor berdasarkan keberhasilan melewati ring.
- **Game Recording:** Merekam permainan beserta audio pengguna.

*Catatan: Tidak semua fitur di atas sudah selesai diimplementasikan. Beberapa masih dalam tahap pengembangan.*

## 🛠️ Technologies

Teknologi yang digunakan atau direncanakan dalam proyek ini:

- HTML5
- CSS3
- JavaScript (ES Modules)
- Three.js
- Web Audio API
- MediaDevices API (Camera and Microphone)
- MediaPipe Face Landmarker (untuk deteksi landmark wajah)

## 📂 Project Structure

```text
doremiball-interactive-game/
│
├── assets/
│   ├── images/
│   └── sounds/
│
├── js/
│   ├── audio.js
│   ├── face-detection.js
│   ├── game.js
│   ├── main.js
│   ├── pitch-detection.js
│   ├── recording.js
│   └── visual-effects.js
│
├── index.html
├── style.css
└── README.md
```

### JavaScript Modules

| File | Description |
|---|---|
| `audio.js` | Mengelola akses dan pemrosesan input mikrofon. |
| `pitch-detection.js` | Menganalisis frekuensi suara untuk menentukan nada. |
| `game.js` | Mengatur mekanisme permainan, pergerakan bola, level, dan skor. |
| `main.js` | Menginisialisasi scene Three.js dan menghubungkan komponen permainan. |
| `face-detection.js` | Menangani proses deteksi wajah dan landmark. |
| `visual-effects.js` | Mengelola efek visual permainan. |
| `recording.js` | Menangani proses perekaman permainan. |

## 🚀 How to Run

### Requirements

- Laptop atau komputer dengan browser modern.
- Webcam.
- Mikrofon.
- Koneksi internet untuk memuat library dan dependensi eksternal.

### Installation

1. Clone repository:

```bash
git clone https://github.com/USERNAME/doremiball-interactive-game.git
```

2. Masuk ke direktori proyek:

```bash
cd doremiball-interactive-game
```

3. Buka folder proyek menggunakan Visual Studio Code.

4. Jalankan proyek menggunakan ekstensi **Live Server** atau server pengembangan lokal lainnya.

5. Buka alamat lokal yang diberikan oleh server.

6. Izinkan akses kamera dan mikrofon pada browser.

7. Tekan tombol **START GAME** untuk memulai.

**Penting:** Akses kamera dan mikrofon memerlukan secure context, seperti `localhost` atau situs yang menggunakan HTTPS.

## 👥 Team Members

| No. | Name | NIM | Responsibility |
|---|---|---|---|
| 1 | Juliani Leony Putri Melati Manalu |123140029| Audio Processing & Game Logic |
| 2 | Memory Simanjuntak |123140095 | Visual Interface & Camera Processing |

## 📈 Development Progress

Proyek dikembangkan secara bertahap melalui beberapa bagian:

- [x] Inisialisasi struktur proyek.
- [x] Implementasi akses kamera dan mikrofon.
- [x] Pengembangan sistem deteksi nada.
- [x] Pengembangan mekanisme permainan.
- [x] Implementasi visualisasi permainan 3D.
- [x] Penyempurnaan lintasan dan animasi bola.
- [x] Implementasi deteksi gerakan alis.
- [x] Implementasi efek mahkota AR.
- [x] Implementasi tombol bermain ulang.
- [ ] Implementasi perekaman gameplay dan audio.
- [ ] Pengujian performa dan responsivitas.
- [ ] Deployment aplikasi ke platform hosting.

*Status pada daftar ini merupakan catatan progres sementara dan akan diperbarui sesuai hasil pengembangan.*

## 🎯 Project Goal

Tujuan pengembangan DoReMiBall adalah menghasilkan permainan interaktif berbasis browser yang menggabungkan pengenalan nada suara dengan visualisasi 3D dan efek berbasis landmark wajah.

Melalui permainan ini, pengguna dapat berinteraksi dengan objek visual menggunakan suara dan ekspresi wajah secara real-time.

---

**DoReMiBall — Sing Your Note, Move Your Ball!**
