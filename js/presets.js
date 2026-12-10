/**
 * Modul pure data tanpa dependensi DOM.
 * Menyimpan 4 matriks preset Gaya Main AHP (terverifikasi CR < 0.02),
 * helper konversi segitiga atas, dan 3 contoh cepat skenario UMKM.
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
    label: "Dimsum Mentai Rumahan vs Rice Bowl Ayam",
    presetId: "kejar-cuan",
    alternatives: [
      {
        name: "Dimsum Mentai Rumahan",
        values: { C1: "4.000.000", C2: "54", C3: "8", C4: "6", C5: "24", C6: "3" },
        evidence: {
          C1: "Kukusan besar, torch, kemasan mika/box, stok awal",
          C2: "Harga jual premium dengan topping saus mentai",
          C3: "Favorit camilan sore & pesanan arisan/kantor",
          C4: "Cukup banyak penjual online tapi rasa jadi pembeda",
          C5: "Sistem pre-order sehingga jam kerja terukur",
          C6: "Resep mudah diuji di dapur rumah sendiri",
        },
      },
      {
        name: "Rice Bowl Ayam Krispi",
        values: { C1: "6.000.000", C2: "46", C3: "9", C4: "7", C5: "38", C6: "3" },
        evidence: {
          C1: "Penggorengan, rice cooker kapasitas besar, kemasan bowl",
          C2: "Margin stabil dengan variasi saus (teriyaki/sambal matah)",
          C3: "Makan siang praktis dicari pekerja & mahasiswa",
          C4: "Persaingan ketat di aplikasi pesan antar",
          C5: "Harus siap masak segar tiap jam makan siang & malam",
          C6: "Perlu menjaga kerenyahan ayam saat pengiriman",
        },
      },
    ],
  },
  {
    id: "thrifting-vs-totebag",
    label: "Thrifting Online vs Custom Totebag",
    presetId: "anti-boncos",
    alternatives: [
      {
        name: "Curated Thrifting Online",
        values: { C1: "4.500.000", C2: "58", C3: "7", C4: "7", C5: "22", C6: "4" },
        evidence: {
          C1: "Beli stok kurasi awal, steamer, pencahayaan foto",
          C2: "Barang pilihan bermerek punya selisih jual menarik",
          C3: "Diminati Gen-Z yang mencari gaya unik & hemat",
          C4: "Banyak toko thrift live di media sosial",
          C5: "Waktu habis di sortir, cuci, foto, dan live singkat",
          C6: "Perlu kejelian memilih supplier & kurasi barang layak",
        },
      },
      {
        name: "Custom Totebag Print-on-Demand",
        values: { C1: "2.500.000", C2: "45", C3: "6", C4: "5", C5: "15", C6: "2" },
        evidence: {
          C1: "Sampel produk & biaya promosi tanpa mesin cetak sendiri",
          C2: "Margin menengah karena produksi lewat vendor cetak",
          C3: "Cocok untuk komunitas, seminar kampus, dan hadiah",
          C4: "Persaingan desain niche masih terbuka",
          C5: "Sangat fleksibel sebagai usaha sampingan",
          C6: "Hambatan masuk rendah, tinggal fokus ke desain & pemasaran",
        },
      },
    ],
  },
  {
    id: "warmindo-vs-angkringan",
    label: "Warmindo Modern vs Angkringan Kekinian",
    presetId: "seimbang",
    alternatives: [
      {
        name: "Warmindo Modern 24 Jam",
        values: { C1: "28.000.000", C2: "44", C3: "9", C4: "7", C5: "60", C6: "4" },
        evidence: {
          C1: "Sewa ruko kecil, meja kursi, kompor, stok bahan kering",
          C2: "Volume penjualan tinggi dengan margin stabil",
          C3: "Tempat nongkrong favorit mahasiswa hampir setiap malam",
          C4: "Banyak warung serupa di area kampus",
          C5: "Jam operasional panjang hingga larut malam",
          C6: "Perlu manajemen shift & kontrol stok harian",
        },
      },
      {
        name: "Angkringan Kekinian",
        values: { C1: "13.000.000", C2: "52", C3: "8", C4: "6", C5: "44", C6: "3" },
        evidence: {
          C1: "Gerobak kayu estetik, lampu hangat, kursi lipat, bakaran",
          C2: "Sate-satean & minuman hangat punya margin tinggi",
          C3: "Ramai saat sore hingga malam di akhir pekan",
          C4: "Persaingan menengah tergantung lokasi parkir",
          C5: "Buka sore–malam plus persiapan belanja pagi",
          C6: "Mudah mulai tapi bergantung pada cuaca & izin lapak",
        },
      },
    ],
  },
  {
    id: "barber-vs-grooming",
    label: "Barbershop Rumahan vs Grooming Kucing",
    presetId: "anti-burnout",
    alternatives: [
      {
        name: "Barbershop Rumahan",
        values: { C1: "16.000.000", C2: "70", C3: "8", C4: "6", C5: "42", C6: "5" },
        evidence: {
          C1: "Kursi barber, clipper profesional, cermin, renovasi ruang",
          C2: "Biaya habis pakai per pelanggan sangat kecil",
          C3: "Kebutuhan rutin potong rambut tiap 3–4 minggu",
          C4: "Banyak barbershop tapi lokasi dekat perumahan unggul",
          C5: "Ramai sore & akhir pekan, bisa sistem booking",
          C6: "Wajib punya skill cukur rapi atau rekrut kapster",
        },
      },
      {
        name: "Grooming Kucing Home Service",
        values: { C1: "5.000.000", C2: "66", C3: "7", C4: "4", C5: "26", C6: "4" },
        evidence: {
          C1: "Blower hewan, sampo khusus, gunting kuku, tas perlengkapan",
          C2: "Tarif panggilan rumah lebih tinggi dengan overhead nol",
          C3: "Pemilik anabul di kota besar makin rutin grooming",
          C4: "Belum terlalu padat untuk layanan panggilan langsung",
          C5: "Jadwal bisa diatur per janji temu harian",
          C6: "Perlu sabar & teknik handling kucing agar aman",
        },
      },
    ],
  },
  {
    id: "skincare-vs-aksesoris",
    label: "Reseller Skincare vs Aksesoris HP",
    presetId: "anti-boncos",
    alternatives: [
      {
        name: "Reseller Skincare BPOM",
        values: { C1: "7.000.000", C2: "34", C3: "9", C4: "8", C5: "20", C6: "3" },
        evidence: {
          C1: "Paket stok awal dari distributor resmi terdaftar BPOM",
          C2: "Margin reseller standar 25%–35%",
          C3: "Repeat order tinggi karena produk habis pakai bulanan",
          C4: "Perang harga di marketplace cukup ketat",
          C5: "Fokus konten review & packing pesanan harian",
          C6: "Mudah mulai selama memilih brand resmi & aman",
        },
      },
      {
        name: "Toko Aksesoris HP Online",
        values: { C1: "5.000.000", C2: "50", C3: "8", C4: "7", C5: "18", C6: "2" },
        evidence: {
          C1: "Stok casing unik, kabel fast-charging, tempered glass",
          C2: "Markup aksesoris bisa 45%–60% dari harga grosir",
          C3: "Hampir semua pengguna HP ganti casing/kabel berkala",
          C4: "Kompetisi marketplace padat, perlu kurasi model tren",
          C5: "Pengelolaan ringan & barang tidak mudah kedaluwarsa",
          C6: "Sangat mudah mulai tanpa risiko basi/rusak cepat",
        },
      },
    ],
  },
  {
    id: "katering-vs-dessert",
    label: "Katering Diet Harian vs Dessert Box",
    presetId: "kejar-cuan",
    alternatives: [
      {
        name: "Katering Diet Harian",
        values: { C1: "9.000.000", C2: "42", C3: "8", C4: "5", C5: "45", C6: "5" },
        evidence: {
          C1: "Peralatan masak sehat, timbangan kalori, wadah meal-prep",
          C2: "Sistem langganan mingguan bikin cashflow terprediksi",
          C3: "Diminati pekerja kantoran yang ingin makan sehat praktis",
          C4: "Persaingan menengah di segmen menu terukur kalori",
          C5: "Masak pagi buta & koordinasi pengiriman rutin",
          C6: "Perlu pengetahuan gizi dasar & variasi menu mingguan",
        },
      },
      {
        name: "Dessert Box Pre-Order",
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
]);

export function getRandomScenario(excludeId = null) {
  const pool = QUICK_EXAMPLES.filter((item) => item.id !== excludeId);
  if (pool.length === 0) return QUICK_EXAMPLES[0];
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}
