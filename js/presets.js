/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

import { MANUAL_VALIDATION_DATASET } from "./criteria.js";

/**
 * Modul pure data tanpa dependensi DOM.
 * Menyimpan 4 matriks preset Gaya Main AHP (terverifikasi CR < 0.02),
 * helper konversi segitiga atas, 9 contoh cepat Mode Santai (3 batch),
 * dan 3 studi kasus teknis kurasi Mode Presisi (PRECISION_CASE_STUDIES).
 */

export const PAIR_KEYS_6X6 = Object.freeze([
  "0-1", "0-2", "0-3", "0-4", "0-5",
  "1-2", "1-3", "1-4", "1-5",
  "2-3", "2-4", "2-5",
  "3-4", "3-5",
  "4-5",
]);

export function upperArrayToPairMap(values) {
  if (!Array.isArray(values) || values.length !== PAIR_KEYS_6X6.length) {
    throw new Error("Array segitiga atas AHP 6×6 harus berisi tepat 15 angka.");
  }
  const map = {};
  for (let i = 0; i < PAIR_KEYS_6X6.length; i++) {
    map[PAIR_KEYS_6X6[i]] = values[i];
  }
  return map;
}

export const PRIORITY_PRESETS = Object.freeze([
  {
    id: "anti-boncos",
    title: "Anti-Boncos",
    badge: "Main Aman",
    desc: "Utamakan modal awal ringan & hambatan masuk rendah biar minim risiko saat mulai.",
    focus: "Prioritas: Modal Awal & Hambatan Masuk",
    upperArray: [3, 3, 5, 5, 2, 1, 2, 2, 1 / 2, 2, 2, 1 / 2, 1, 1 / 3, 1 / 3],
    pairwiseUpper: upperArrayToPairMap([
      3, 3, 5, 5, 2, 1, 2, 2, 1 / 2, 2, 2, 1 / 2, 1, 1 / 3, 1 / 3,
    ]),
  },
  {
    id: "kejar-cuan",
    title: "Kejar Cuan",
    badge: "Fokus Profit",
    desc: "Fokus pada margin kotor tebal dan permintaan pasar tinggi untuk potensi omzet maksimal.",
    focus: "Prioritas: Margin Kotor & Permintaan Pasar",
    upperArray: [1 / 3, 1 / 2, 2, 3, 3, 2, 4, 5, 5, 3, 4, 4, 2, 2, 1],
    pairwiseUpper: upperArrayToPairMap([
      1 / 3, 1 / 2, 2, 3, 3, 2, 4, 5, 5, 3, 4, 4, 2, 2, 1,
    ]),
  },
  {
    id: "anti-burnout",
    title: "Anti-Burnout",
    badge: "Santai",
    desc: "Cocok buat usaha sampingan yang mengutamakan jam kerja ringan & persaingan tenang.",
    focus: "Prioritas: Jam Kerja & Persaingan Rendah",
    upperArray: [2, 2, 1 / 2, 1 / 3, 1, 1, 1 / 3, 1 / 5, 1 / 2, 1 / 3, 1 / 5, 1 / 2, 1 / 2, 2, 3],
    pairwiseUpper: upperArrayToPairMap([
      2, 2, 1 / 2, 1 / 3, 1, 1, 1 / 3, 1 / 5, 1 / 2, 1 / 3, 1 / 5, 1 / 2, 1 / 2, 2, 3,
    ]),
  },
  {
    id: "seimbang",
    title: "Seimbang",
    badge: "Netral",
    desc: "Semua 6 kriteria diberi bobot setara tanpa berat sebelah ke satu aspek pun.",
    focus: "Prioritas: Merata di seluruh kriteria",
    upperArray: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    pairwiseUpper: upperArrayToPairMap([
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
    ]),
  },
]);

export const SANTAI_CHIPS = Object.freeze({
  C1: [
    { label: "Hemat (3 jt)", value: "3.000.000" },
    { label: "Menengah (15 jt)", value: "15.000.000" },
    { label: "Besar (35 jt)", value: "35.000.000" },
  ],
  C3: [
    { label: "Sepi", value: "2" },
    { label: "Lumayan", value: "5" },
    { label: "Ramai", value: "8" },
    { label: "Viral", value: "10" },
  ],
  C4: [
    { label: "Sepi", value: "2" },
    { label: "Santai", value: "4" },
    { label: "Ketat", value: "7" },
    { label: "Brutal", value: "9" },
  ],
  C5: [
    { label: "Sampingan (15j)", value: "15" },
    { label: "Normal (40j)", value: "40" },
    { label: "Full Hustle (60j)", value: "60" },
  ],
  C6: [
    { label: "Gampang", value: "2" },
    { label: "Sedang", value: "5" },
    { label: "Susah", value: "7" },
    { label: "Ekstrem", value: "9" },
  ],
});

export const QUICK_EXAMPLES = Object.freeze([
  {
    id: "es-teh-vs-kopi",
    label: "Es Teh Jumbo vs Kopi Susu Gerobak",
    presetId: "kejar-cuan",
    alternatives: [
      {
        name: "Booth Es Teh Jumbo",
        values: { C1: "5.500.000", C2: "62", C3: "9", C4: "8", C5: "42", C6: "2" },
        evidence: {
          C1: "Booth portable, termos es, cup sealer, bahan awal",
          C2: "HPP Rp2.200 vs harga jual Rp5.000–Rp6.000",
          C3: "Minuman harian populer di area panas & pinggir jalan",
          C4: "Banyak kompetitor franchise minuman sejenis",
          C5: "Operasional 6 hari × 7 jam/hari",
          C6: "Sangat mudah dimulai, resep & alat standar",
        },
      },
      {
        name: "Kopi Susu Gerobak",
        values: { C1: "14.000.000", C2: "56", C3: "8", C4: "7", C5: "40", C6: "4" },
        evidence: {
          C1: "Gerobak lipat, mesin espresso portable, grinder",
          C2: "HPP Rp7.000 vs harga jual Rp16.000",
          C3: "Permintaan tinggi area kampus & jam berangkat kerja",
          C4: "Persaingan cukup ketat di titik keramaian",
          C5: "Operasional 5–6 hari, jam pagi hingga sore",
          C6: "Perlu kalibrasi rasa kopi & konsistensi bahan",
        },
      },
    ],
  },
  {
    id: "laundry-vs-sepatu",
    label: "Laundry Kiloan vs Cuci Sepatu Premium",
    presetId: "anti-boncos",
    alternatives: [
      {
        name: "Laundry Kiloan Express",
        values: { C1: "32.000.000", C2: "48", C3: "9", C4: "6", C5: "54", C6: "5" },
        evidence: {
          C1: "2 mesin cuci-pengering komersial + sewa kios awal",
          C2: "Margin bersih setelah listrik, gas, deterjen",
          C3: "Kebutuhan rutin mahasiswa & pekerja area kos",
          C4: "Kompetitor reguler ada tapi layanan express masih dicari",
          C5: "Buka 6–7 hari dengan jam operasional panjang",
          C6: "Butuh instalasi air, drainase, & perawatan mesin",
        },
      },
      {
        name: "Cuci Sepatu Premium",
        values: { C1: "6.500.000", C2: "68", C3: "7", C4: "4", C5: "28", C6: "3" },
        evidence: {
          C1: "Cleaner kit khusus, sikat halus, rak pengering, parfum",
          C2: "Biaya bahan per pasang sangat rendah dibanding tarif jasa",
          C3: "Repeat order pekerja & pecinta sneakers tiap bulan",
          C4: "Persaingan lokal masih relatif longgar",
          C5: "Sistem drop-off, waktu pengerjaan fleksibel",
          C6: "Perlu belajar teknik bahan suede/canvas agar tidak rusak",
        },
      },
    ],
  },
  {
    id: "desain-vs-video",
    label: "Jasa Desain Konten vs Edit Video Reels",
    presetId: "anti-burnout",
    alternatives: [
      {
        name: "Jasa Desain Konten UMKM",
        values: { C1: "3.000.000", C2: "78", C3: "8", C4: "6", C5: "20", C6: "3" },
        evidence: {
          C1: "Langganan tools desain & peningkatan perangkat",
          C2: "Berbasis jasa kreatif tanpa stok barang fisik",
          C3: "Banyak UMKM butuh feed promosi rutin bulanan",
          C4: "Banyak freelancer tapi klien tetap menghargai konsistensi",
          C5: "Bisa dikerjakan sampingan 3–4 jam per hari",
          C6: "Hambatan utama membangun portofolio awal",
        },
      },
      {
        name: "Jasa Edit Video Reels/TikTok",
        values: { C1: "8.500.000", C2: "72", C3: "9", C4: "5", C5: "32", C6: "5" },
        evidence: {
          C1: "Laptop/PC render lancar + storage SSD + software",
          C2: "Tarif per paket video pendek cukup tinggi",
          C3: "Lonjakan kebutuhan konten short-form dari brand lokal",
          C4: "Editor yang paham pacing & hook masih dicari",
          C5: "Revisi & rendering butuh alokasi waktu khusus",
          C6: "Butuh skill editing, motion dasar, dan storytelling",
        },
      },
    ],
  },
  {
    id: "dimsum-vs-ricebowl",
    label: "Dimsum Rumahan Frozen vs Rice Bowl Ayam Sambal",
    presetId: "kejar-cuan",
    alternatives: [
      {
        name: "Dimsum Rumahan Frozen",
        values: { C1: "4.000.000", C2: "54", C3: "8", C4: "6", C5: "24", C6: "3" },
        evidence: {
          C1: "Freezer kecil, kukusan, kemasan vakum, bahan awal",
          C2: "Margin solid untuk paket isi 10–15 pcs plus saus mentai",
          C3: "Favorit stok lauk praktis keluarga & camilan sore",
          C4: "Cukup banyak penjual online tapi rasa daging jadi pembeda",
          C5: "Sistem produksi batch & pre-order sehingga jam kerja terukur",
          C6: "Resep mudah diuji dan dikembangkan dari dapur rumah",
        },
      },
      {
        name: "Rice Bowl Ayam Sambal",
        values: { C1: "6.000.000", C2: "46", C3: "9", C4: "7", C5: "38", C6: "3" },
        evidence: {
          C1: "Penggorengan, rice cooker besar, kemasan bowl & stiker",
          C2: "Margin stabil dengan variasi sambal matah, geprek, & bawang",
          C3: "Menu makan siang cepat dicari mahasiswa & pekerja",
          C4: "Persaingan ketat di aplikasi pesan antar makanan",
          C5: "Harus masak segar saat jam makan siang hingga malam",
          C6: "Perlu menjaga kerenyahan ayam & konsistensi sambal",
        },
      },
    ],
  },
  {
    id: "jastip-vs-thrift",
    label: "Jastip Barang Viral vs Thrift Shop Kurasi",
    presetId: "anti-boncos",
    alternatives: [
      {
        name: "Jastip Barang Viral",
        values: { C1: "2.500.000", C2: "36", C3: "8", C4: "6", C5: "18", C6: "2" },
        evidence: {
          C1: "Modal talangan awal minim karena sistem DP dari pembeli",
          C2: "Fee jastip 15%–35% per item tanpa risiko stok menumpuk",
          C3: "Banyak pembeli luar kota ingin produk tren cepat",
          C4: "Cukup banyak jastiper tapi kecepatan respon jadi kunci",
          C5: "Fleksibel dijalankan akhir pekan atau jadwal event",
          C6: "Hambatan masuk rendah, modal utama kepercayaan & konten live",
        },
      },
      {
        name: "Thrift Shop Kurasi",
        values: { C1: "4.500.000", C2: "58", C3: "7", C4: "7", C5: "24", C6: "4" },
        evidence: {
          C1: "Stok pilihan awal, steamer uap, pencahayaan foto katalog",
          C2: "Barang pilihan bermerek punya selisih jual sangat menarik",
          C3: "Diminati anak muda yang mencari outfit unik & hemat",
          C4: "Banyak toko thrift live di media sosial",
          C5: "Waktu banyak dipakai untuk sortir, cuci, foto, dan live",
          C6: "Perlu kejelian kurasi supplier agar kualitas barang terjaga",
        },
      },
    ],
  },
  {
    id: "admin-sosmed-vs-foto-produk",
    label: "Jasa Admin Sosmed UMKM vs Jasa Foto Produk Katalog",
    presetId: "anti-burnout",
    alternatives: [
      {
        name: "Jasa Admin Sosmed UMKM",
        values: { C1: "2.000.000", C2: "80", C3: "8", C4: "6", C5: "22", C6: "3" },
        evidence: {
          C1: "Langganan tools penjadwalan, paket internet, & perangkat",
          C2: "Model retainer bulanan dengan biaya operasional amat rendah",
          C3: "Banyak pemilik UMKM sibuk operasional dan butuh admin aktif",
          C4: "Persaingan freelancer menengah, hasil engagement jadi penentu",
          C5: "Bisa dikerjakan remote 3–4 jam/hari sesuai kalender konten",
          C6: "Perlu kemampuan copywriting dasar & komunikasi klien rapi",
        },
      },
      {
        name: "Jasa Foto Produk Katalog",
        values: { C1: "11.000.000", C2: "74", C3: "8", C4: "5", C5: "26", C6: "5" },
        evidence: {
          C1: "Kamera mirrorless, lampu studio LED, backdrop, properti foto",
          C2: "Tarif per sesi/SKU tinggi setelah alat dimiliki",
          C3: "Brand lokal & toko marketplace butuh foto katalog tajam",
          C4: "Fotografer produk rapi dengan harga UMKM masih relatif jarang",
          C5: "Pengerjaan berbasis proyek mingguan yang bisa dijadwalkan",
          C6: "Butuh skill lighting, komposisi, & retouching warna",
        },
      },
    ],
  },
  {
    id: "mie-pedas-vs-dessert-box",
    label: "Warung Mie Pedas Kekinian vs Dessert Box Rumahan",
    presetId: "kejar-cuan",
    alternatives: [
      {
        name: "Warung Mie Pedas Kekinian",
        values: { C1: "18.000.000", C2: "52", C3: "9", C4: "8", C5: "52", C6: "4" },
        evidence: {
          C1: "Sewa lapak awal, kompor high-pressure, meja kursi, stok bahan",
          C2: "Margin mie & topping pangsit sangat kuat pada volume tinggi",
          C3: "Selalu ramai diminati pelajar & mahasiswa setiap hari",
          C4: "Persaingan ketat dengan brand mie pedas besar & lokal",
          C5: "Operasional 6–7 hari dari siang sampai malam",
          C6: "Perlu konsistensi level pedas, kecepatan saji, & lokasi ramai",
        },
      },
      {
        name: "Dessert Box Rumahan",
        values: { C1: "4.500.000", C2: "58", C3: "7", C4: "6", C5: "24", C6: "3" },
        evidence: {
          C1: "Mixer, chiller/kulkas, loyang, bahan cokelat & krim",
          C2: "Margin cukup tebal untuk produk manis kekinian",
          C3: "Cocok untuk hadiah ulang tahun, hampers, & akhir pekan",
          C4: "Banyak penjual rumahan, perlu rasa & tampilan rapi",
          C5: "Produksi sesuai kuota pre-order 2–3 kali seminggu",
          C6: "Hambatan masuk rendah jika sudah menguasai resep dasar",
        },
      },
    ],
  },
  {
    id: "rental-ps-vs-photobox",
    label: "Rental PlayStation Mini vs Photobox Self-Studio Mini",
    presetId: "seimbang",
    alternatives: [
      {
        name: "Rental PlayStation Mini",
        values: { C1: "24.000.000", C2: "64", C3: "8", C4: "5", C5: "48", C6: "4" },
        evidence: {
          C1: "3–4 unit konsol PS, TV 43 inci, sofa nyaman, & game digital",
          C2: "Biaya variabel utama hanya listrik & perawatan stik berkala",
          C3: "Ramai saat pulang kuliah, malam minggu, dan musim liburan",
          C4: "Persaingan rental ber-AC & nyaman di sekitar kampus masih sehat",
          C5: "Buka sore hingga larut malam, bisa dibantu penjaga paruh waktu",
          C6: "Perlu ruang nyaman & perawatan stik/konsol rutin",
        },
      },
      {
        name: "Photobox Self-Studio Mini",
        values: { C1: "28.000.000", C2: "72", C3: "8", C4: "5", C5: "36", C6: "5" },
        evidence: {
          C1: "Kamera, printer thermal foto, backdrop, properti & partisi booth",
          C2: "HPP kertas cetak sangat rendah dibanding tarif sesi 15 menit",
          C3: "Tren nongkrong & abadikan momen Gen-Z sangat tinggi",
          C4: "Persaingan menengah jika memilih titik strategis dekat kafe",
          C5: "Self-service ringan, pengawasan mudah saat jam ramai",
          C6: "Butuh setup software trigger foto & desain frame menarik",
        },
      },
    ],
  },
  {
    id: "kursus-inggris-vs-landing-page",
    label: "Kursus Privat Bahasa Inggris vs Jasa Pembuatan Landing Page",
    presetId: "anti-burnout",
    alternatives: [
      {
        name: "Kursus Privat Bahasa Inggris",
        values: { C1: "1.500.000", C2: "86", C3: "8", C4: "6", C5: "16", C6: "4" },
        evidence: {
          C1: "Modul ajar digital, langganan meeting online, promosi awal",
          C2: "Nyaris tanpa biaya pokok, murni monetisasi keahlian mengajar",
          C3: "Permintaan stabil dari pelajar, mahasiswa, & persiapan kerja",
          C4: "Banyak tutor, namun metode speaking praktis tetap dicari",
          C5: "Sangat fleksibel, cukup 2–3 sesi sore/malam per hari",
          C6: "Wajib punya penguasaan bahasa kuat & silabus terstruktur",
        },
      },
      {
        name: "Jasa Pembuatan Landing Page",
        values: { C1: "3.500.000", C2: "82", C3: "8", C4: "5", C5: "24", C6: "5" },
        evidence: {
          C1: "Domain portofolio, tools desain/hosting uji coba, promosi",
          C2: "Nilai proyek per halaman tinggi tanpa stok fisik",
          C3: "UMKM, klinik, & kursus makin butuh halaman promosi cepat",
          C4: "Persaingan sehat bagi yang menawarkan desain rapi & mobile-first",
          C5: "Pengerjaan berbasis proyek 3–5 hari per klien",
          C6: "Memerlukan keahlian layout web, copywriting, & optimasi cepat",
        },
      },
    ],
  },
]);

export function getRandomScenario(excludeId = null) {
  const pool = QUICK_EXAMPLES.filter((item) => item.id !== excludeId);
  if (pool.length === 0) return QUICK_EXAMPLES[0];
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}

export const PRECISION_CASE_STUDIES = Object.freeze([
  {
    id: "validasi-excel",
    title: "Kasus Uji Validasi Excel (Baku)",
    badge: "AUDIT EXCEL",
    metaSummary: "3 Alternatif · CR = 0,0234 · Data acuan silang-cek rumus Excel",
    isValidationSample: true,
    alternatives: MANUAL_VALIDATION_DATASET.alternatives,
    pairwiseUpper: MANUAL_VALIDATION_DATASET.pairwiseUpper,
  },
  {
    id: "ekspansi-fnb",
    title: "Ekspansi F&B & Cloud Kitchen",
    badge: "CAPEX MENENGAH",
    metaSummary: "3 Alternatif · CapEx Rp 95–185 Jt · AHP Fokus Modal & Margin (CR = 0,0182)",
    isValidationSample: false,
    alternatives: [
      {
        name: "Cloud Kitchen Multi-Brand",
        values: {
          C1: "95.000.000",
          C2: "52,5",
          C3: "8,2",
          C4: "7,5",
          C5: "48",
          C6: "5,5",
        },
        evidence: {
          C1: "Sewa dapur produksi 1 tahun + peralatan kitchen komersial + integrasi 3 brand delivery",
          C2: "COGS bahan & kemasan 47,5% sehingga margin kotor rata-rata 52,5%",
          C3: "Permintaan pesan-antar makan siang & malam stabil di area urban",
          C4: "Persaingan aplikasi pesan-antar tinggi dan butuh promo berkala",
          C5: "Operasional dapur 6 hari × 8 jam/hari dengan sistem shift ringkas",
          C6: "Hambatan menengah: standar SOP dapur, izin PIRT/Halal, dan optimasi aplikasi",
        },
      },
      {
        name: "Coffee Roastery & Suplai B2B",
        values: {
          C1: "185.000.000",
          C2: "58",
          C3: "7,8",
          C4: "5",
          C5: "42",
          C6: "7,5",
        },
        evidence: {
          C1: "Mesin roasting kapasitas 5 kg + stok green bean awal + sertifikasi PIRT/Halal",
          C2: "Margin grosir B2B tebal 58% dengan retensi kafe/kantor yang tinggi",
          C3: "Permintaan biji kopi sangrai konsisten dari kedai kopi lokal & kantor",
          C4: "Persaingan B2B relatif lebih tenang dibanding ritel minuman langsung",
          C5: "Jadwal roasting batch & pengiriman terukur 5–6 hari kerja",
          C6: "Hambatan tinggi pada modal mesin, kalibrasi profil roast, & QC konsisten",
        },
      },
      {
        name: "Kemitraan Minuman Teh Premium",
        values: {
          C1: "130.000.000",
          C2: "41",
          C3: "8,5",
          C4: "8,5",
          C5: "36",
          C6: "4",
        },
        evidence: {
          C1: "Paket lisensi kemitraan + booth standar + bahan baku & pelatihan awal",
          C2: "Royalti & pasokan bahan pusat menekan margin kotor ke kisaran 41%",
          C3: "Permintaan minuman teh kekinian tinggi di titik ramai & pusat belanja",
          C4: "Kompetisi outlet minuman sejenis sangat padat di area komersial",
          C5: "SOP baku & bantuan manajemen pusat menjaga jam kerja founder lebih ringan",
          C6: "Hambatan masuk rendah karena sistem operasional & merek sudah siap pakai",
        },
      },
    ],
    pairwiseUpper: {
      "0-1": 1 / 2,
      "0-2": 2,
      "0-3": 2,
      "0-4": 3,
      "0-5": 3,
      "1-2": 2,
      "1-3": 3,
      "1-4": 4,
      "1-5": 3,
      "2-3": 2,
      "2-4": 2,
      "2-5": 2,
      "3-4": 2,
      "3-5": 1,
      "4-5": 1 / 2,
    },
  },
  {
    id: "b2b-saas-vs-agency",
    title: "Jasa B2B vs Micro-SaaS UMKM",
    badge: "TRADE-OFF KETAT",
    metaSummary: "3 Alternatif · CapEx Rp 22–110 Jt · AHP Fokus Margin & Permintaan (CR = 0,0067)",
    isValidationSample: false,
    alternatives: [
      {
        name: "Micro-SaaS Kasir & Stok UMKM",
        values: {
          C1: "65.000.000",
          C2: "78",
          C3: "8,4",
          C4: "6,5",
          C5: "32",
          C6: "7,8",
        },
        evidence: {
          C1: "Pengembangan MVP aplikasi + infrastruktur cloud + materi onboarding awal",
          C2: "Margin perangkat lunak berulang tinggi 78% dan mudah diskalakan",
          C3: "Banyak UMKM ritel & F&B butuh pencatatan stok serta kasir sederhana",
          C4: "Persaingan aplikasi POS menengah-ketat, butuh diferensiasi niche",
          C5: "Setelah rilis, fokus pada pemeliharaan sistem & dukungan pelanggan",
          C6: "Hambatan teknis pengembangan produk, keamanan data, & retensi (churn) tinggi",
        },
      },
      {
        name: "Agensi Performance Ads B2B",
        values: {
          C1: "22.000.000",
          C2: "62,5",
          C3: "8",
          C4: "8",
          C5: "44",
          C6: "4,5",
        },
        evidence: {
          C1: "CapEx ringan untuk perangkat kerja, software analitik iklan, & legalitas awal",
          C2: "Margin jasa retainer & komisi sehat 62,5% dengan arus kas cepat",
          C3: "Permintaan akuisisi pelanggan digital dari brand lokal tetap tinggi",
          C4: "Persaingan agensi digital & freelancer iklan sangat ketat",
          C5: "Padat jam founder untuk optimasi kampanye & pelaporan rutin klien",
          C6: "Hambatan masuk menengah-rendah selama memiliki portofolio ROAS terukur",
        },
      },
      {
        name: "Studio Foto & Video Produk B2B",
        values: {
          C1: "110.000.000",
          C2: "54",
          C3: "7,2",
          C4: "6",
          C5: "40",
          C6: "5,8",
        },
        evidence: {
          C1: "Kamera cinema, pencahayaan studio komersial, lensa, & sewa ruang studio",
          C2: "Margin bersih 54% setelah sewa ruang, kru lepas, dan properti set",
          C3: "Permintaan stabil dari brand e-commerce & katalog produk berkala",
          C4: "Kompetisi studio kreatif lokal berada di tingkat menengah",
          C5: "Kapasitas produksi terikat jadwal syuting fisik & proses penyuntingan",
          C6: "Hambatan menengah pada investasi peralatan dan konsistensi arahan visual",
        },
      },
    ],
    pairwiseUpper: {
      "0-1": 1 / 3,
      "0-2": 1 / 2,
      "0-3": 2,
      "0-4": 1,
      "0-5": 2,
      "1-2": 2,
      "1-3": 4,
      "1-4": 3,
      "1-5": 4,
      "2-3": 3,
      "2-4": 2,
      "2-5": 3,
      "3-4": 1 / 2,
      "3-5": 1,
      "4-5": 2,
    },
  },
]);
