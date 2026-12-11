# Ini atau Itu?™ — Pembanding Ide Usaha (AHP & TOPSIS)

**Live Demo:** https://hnffporto1.github.io

**Ini atau Itu?™** adalah aplikasi web *Decision Support System* (DSS) untuk membandingkan 2 hingga 5 ide usaha secara objektif, terstruktur, dan transparan menggunakan gabungan metode **AHP (Analytic Hierarchy Process)** dan **TOPSIS (Technique for Order Preference by Similarity to Ideal Solution)**.

---

## Arsitektur Dual-Mode Terisolasi (`Santai` ≠ `Presisi`)

Setiap mode memiliki *workspace* independen (data ide, prioritas, Kartu Bukti, dan hasil tidak saling menimpa):

- **Mode Santai (2–4 ide):** Dirancang untuk pengambilan keputusan cepat dalam bahasa sehari-hari. Dilengkapi chip pilihan cepat, slider *slow-camouflage* adaptif, 4 preset Gaya Main tervalidasi secara matematis (`CR < 0,02`), serta 9 skenario bisnis UMKM Indonesia dalam 3 batch dengan alur pemilihan 2 langkah.
- **Mode Presisi (2–5 ide):** Dirancang untuk analisis mendalam dan audit akademik/Excel. Mendukung input angka format Indonesia (titik ribuan, koma desimal), matriks *pairwise comparison* Saaty 15 pasangan dengan pemeriksaan konsistensi *live* (`CR < 0,10`), 3 studi kasus kurasi siap audit, Kartu Bukti terstruktur, dan Dapur Rumus 5 tahap.

---

## 6 Kriteria Paten (C1–C6) & Fondasi Matematis

| Kode | Kriteria | Arah | Satuan | Rentang Wajar |
|---|---|---|---|---|
| **C1** | Modal Awal | `COST` (makin kecil makin baik) | Rp | > 0 |
| **C2** | Margin Kotor | `BENEFIT` (makin besar makin baik) | % | 0 – 100 |
| **C3** | Permintaan Pasar | `BENEFIT` (makin besar makin baik) | Skor 1–10 | 1 – 10 |
| **C4** | Persaingan | `COST` (makin kecil makin baik) | Skor 1–10 | 1 – 10 |
| **C5** | Jam Kerja per Minggu | `COST` (makin kecil makin baik) | Jam | 1 – 168 |
| **C6** | Hambatan Masuk | `COST` (makin kecil makin baik) | Skor 1–10 | 1 – 10 |

- **AHP (Saaty & Standar Excel):** Memaksa sifat resiprokal otomatis (`a[j][i] = 1 / a[i][j]`, diagonal `1`), menghitung bobot prioritas melalui normalisasi kolom dan rata-rata baris, serta memvalidasi konsistensi dengan indeks acak baku `RI (n = 6) = 1,24` dan ambang batas `CR < 0,10`.
- **TOPSIS:** Menggunakan normalisasi vektor, pembobotan kriteria, penentuan solusi ideal positif (`A+`) dan negatif (`A-`) sesuai arah `BENEFIT`/`COST`, serta jarak Euclidean (`D+`, `D-`) dengan proteksi *division-by-zero* dan anti-`NaN` (termasuk penanganan alternatif identik sebagai skor seri `0,5000`).

---

## Hasil Validasi Otomatis & Studi Kasus Mode Presisi

Ketiga studi kasus kurasi pada Mode Presisi telah tervalidasi konsisten (`CR < 0,10`) dan lulus pengujian otomatis:

| Studi Kasus | CR AHP | Status Konsistensi | Juara #1 TOPSIS | Skor Kecocokan |
|---|---|---|---|---|
| **Kasus Uji Validasi Excel (Baku)** | `0,0234` | Konsisten (`< 0,10`) | Jasa Konten & Desain UMKM | `82,7%` |
| **Ekspansi F&B & Cloud Kitchen** | `0,0182` | Konsisten (`< 0,10`) | Cloud Kitchen Multi-Brand | `73,6%` |
| **Jasa B2B vs Micro-SaaS UMKM** | `0,0067` | Konsisten (`< 0,10`) | Micro-SaaS Kasir & Stok UMKM | `65,7%` |

### Perintah Verifikasi Unit Test (Node.js)

```bash
node tests/validate-math.mjs
node tests/validate-extraction.mjs
node tests/validate-share.mjs
```

---

## Tech Stack, Fitur Utama & Keamanan

- **Frontend:** Vanilla HTML5, CSS3, dan JavaScript ES Modules tanpa *framework overhead* maupun library UI/chart eksternal.
- **Backend Proxy:** Cloudflare Worker sebagai *serverless proxy* untuk integrasi riset pasar otomatis, dilengkapi penguncian `Origin` & CORS ketat, *security response headers*, validasi JSON aman, serta *server-side payload clamping*.
- **Fitur & Kualitas Rekayasa:**
  - *Anti-Hallucination Extraction Validator* (`1-based sourceIndex`, sanitasi URL, dan validasi rentang kriteria).
  - Generator **Share Card PNG 4:5 (`1080×1350`)** murni HTML5 Canvas 2D API lengkap dengan auto-caption dinamis.
  - Panel **Simulasi Sensitivitas What-If** dengan auto-normalisasi bobot ke 100% dan deteksi perubahan peringkat *real-time*.
  - Animasi *along-the-scroll* yang patuh pada `prefers-reduced-motion` serta *micro-SFX* sintesis murni Web Audio API.

### Struktur Berkas Utama

```text
.
├── index.html                   # Single-page app dual-mode (Santai & Presisi)
├── css/
│   └── style.css                # Sistem visual Aurora Glass, responsif mobile-first
├── js/
│   ├── ahp.js                   # Mesin AHP murni (zero DOM)
│   ├── topsis.js                # Mesin TOPSIS murni (zero DOM)
│   ├── criteria.js              # Definisi 6 kriteria paten & dataset validasi baku
│   ├── parser.js                # Parser & formatter angka format Indonesia
│   ├── presets.js               # 4 preset AHP, 9 contoh cepat, & 3 studi kasus Mode Presisi
│   ├── research.js              # Klien riset pasar otomatis + cache lokal aman
│   ├── research-validator.js    # Validator ekstraksi anti-halusinasi (zero DOM)
│   ├── share-card.js            # Generator kartu PNG 4:5 (1080×1350) & auto-caption
│   ├── sound-fx.js              # Mesin micro-SFX singleton Web Audio API
│   ├── config.js                # Konfigurasi endpoint proxy publik
│   └── app.js                   # Controller UI, isolasi workspace, What-If, & guard runtime
├── tests/
│   ├── validate-math.mjs        # Unit test AHP, TOPSIS, parser, preset, & 3 studi kasus
│   ├── validate-extraction.mjs  # Unit test validator ekstraksi & 1-based sourceIndex
│   └── validate-share.mjs       # Unit test caption dinamis & text wrapping
└── LICENSE                      # Lisensi perangkat lunak proprietary
```

---

## Hak Cipta & Lisensi

Copyright © 2026 **T. Hanif A.** — **Ini atau Itu?™**. All Rights Reserved.

Seluruh kode sumber, arsitektur, desain antarmuka, merek, dan aset terkait dilindungi oleh lisensi proprietary. Lihat detail ketentuan penggunaan resmi pada berkas [LICENSE](./LICENSE).
