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
    id: "fnb-mahasiswa",
    label: "Kopi Keliling vs Rice Bowl",
    presetId: "kejar-cuan",
    alternatives: [
      {
        name: "Kopi Susu Keliling",
        values: { C1: "12.000.000", C2: "55", C3: "8", C4: "7", C5: "40", C6: "3" },
        evidence: {
          C1: "Gerobak lipat + mesin espresso portable",
          C2: "HPP Rp7.000, harga jual Rp16.000",
          C3: "Area kampus & jam pulang kantor",
        },
      },
      {
        name: "Rice Bowl Pre-Order",
        values: { C1: "3.000.000", C2: "42", C3: "7", C4: "5", C5: "25", C6: "2" },
        evidence: {
          C1: "Dapur rumah + kemasan paper bowl awal",
          C2: "Margin bersih bahan baku sekitar 42%",
          C3: "Pre-order harian lewat grup kos & WhatsApp",
        },
      },
    ],
  },
  {
    id: "jasa-sampingan",
    label: "Desain Konten vs Cuci Sepatu",
    presetId: "anti-burnout",
    alternatives: [
      {
        name: "Jasa Desain Konten UMKM",
        values: { C1: "3.000.000", C2: "75", C3: "8", C4: "5", C5: "18", C6: "4" },
        evidence: {
          C1: "Langganan tools desain + upgrade RAM laptop",
          C2: "Berbasis jasa tanpa stok fisik",
        },
      },
      {
        name: "Cuci Sepatu Drop-Off",
        values: { C1: "6.500.000", C2: "62", C3: "7", C4: "4", C5: "28", C6: "3" },
        evidence: {
          C1: "Cleaner kit, sikat khusus, rak pengering",
          C3: "Repeat order mahasiswa & pekerja tiap 2–4 minggu",
        },
      },
    ],
  },
  {
    id: "modal-sedang",
    label: "Laundry Express vs Fotokopi Kampus",
    presetId: "anti-boncos",
    alternatives: [
      {
        name: "Laundry Kiloan Express",
        values: { C1: "35.000.000", C2: "48", C3: "9", C4: "6", C5: "56", C6: "5" },
        evidence: {
          C1: "2 washer-dryer + sewa kios awal",
          C3: "Kebutuhan rutin area kos padat",
        },
      },
      {
        name: "Print & Fotokopi Dekat Kampus",
        values: { C1: "18.000.000", C2: "52", C3: "8", C4: "7", C5: "48", C6: "4" },
        evidence: {
          C1: "Mesin fotokopi rekondisi + printer warna",
          C4: "Beberapa pesaing eksisting di jalan utama",
        },
      },
    ],
  },
]);
