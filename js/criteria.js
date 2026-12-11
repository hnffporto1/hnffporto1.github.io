/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

export const CRITERIA = Object.freeze([
  {
    id: "C1",
    name: "Modal Awal",
    shortName: "Modal",
    type: "COST",
    unit: "Rp",
    min: 0,
    minExclusive: true,
    max: null,
    rangeLabel: "> 0",
    placeholder: "mis. 15.000.000",
    description: "Total modal awal yang dibutuhkan untuk mulai beroperasi (lebih kecil lebih baik).",
  },
  {
    id: "C2",
    name: "Margin Kotor",
    shortName: "Margin",
    type: "BENEFIT",
    unit: "%",
    min: 0,
    minExclusive: false,
    max: 100,
    rangeLabel: "0 – 100%",
    placeholder: "mis. 42,5",
    description: "Persentase laba kotor terhadap omzet (lebih besar lebih baik).",
  },
  {
    id: "C3",
    name: "Permintaan Pasar",
    shortName: "Permintaan",
    type: "BENEFIT",
    unit: "Skor 1–10",
    min: 1,
    minExclusive: false,
    max: 10,
    rangeLabel: "1 – 10",
    placeholder: "1 – 10",
    description: "Tingkat kebutuhan dan minat beli pasar target (lebih besar lebih baik).",
  },
  {
    id: "C4",
    name: "Persaingan",
    shortName: "Persaingan",
    type: "COST",
    unit: "Skor 1–10",
    min: 1,
    minExclusive: false,
    max: 10,
    rangeLabel: "1 – 10",
    placeholder: "1 – 10",
    description: "Tingkat kepadatan dan agresivitas kompetitor (lebih kecil lebih baik).",
  },
  {
    id: "C5",
    name: "Jam Kerja per Minggu",
    shortName: "Jam Kerja",
    type: "COST",
    unit: "Jam",
    min: 1,
    minExclusive: false,
    max: 168,
    rangeLabel: "1 – 168 jam",
    placeholder: "1 – 168",
    description: "Estimasi jam operasional/pengelolaan per minggu (lebih kecil lebih baik).",
  },
  {
    id: "C6",
    name: "Hambatan Masuk",
    shortName: "Hambatan",
    type: "COST",
    unit: "Skor 1–10",
    min: 1,
    minExclusive: false,
    max: 10,
    rangeLabel: "1 – 10",
    placeholder: "1 – 10",
    description: "Tingkat kesulitan izin, keahlian teknis, dan rantai pasok (lebih kecil lebih baik).",
  },
]);

export function validateCriterionValue(criterion, value) {
  if (value === null || typeof value !== "number" || !Number.isFinite(value)) {
    return {
      ok: false,
      reason: `${criterion.id} (${criterion.name}) harus berupa angka yang valid.`,
    };
  }

  if (value < 0) {
    return {
      ok: false,
      reason: `${criterion.id} (${criterion.name}) tidak boleh bernilai negatif.`,
    };
  }

  if (criterion.min !== null) {
    if (criterion.minExclusive && value <= criterion.min) {
      return {
        ok: false,
        reason: `${criterion.id} (${criterion.name}) di luar rentang wajar (${criterion.rangeLabel}).`,
      };
    }
    if (!criterion.minExclusive && value < criterion.min) {
      return {
        ok: false,
        reason: `${criterion.id} (${criterion.name}) di luar rentang wajar (${criterion.rangeLabel}).`,
      };
    }
  }

  if (criterion.max !== null && value > criterion.max) {
    return {
      ok: false,
      reason: `${criterion.id} (${criterion.name}) di luar rentang wajar (${criterion.rangeLabel}).`,
    };
  }

  return { ok: true, reason: null };
}

/**
 * Dataset Uji Validasi Manual (khusus untuk pencocokan rumus Excel & pengujian cepat).
 * Bukan data riset pasar aktual — setiap angka memiliki catatan sumber uji yang jelas.
 */
export const MANUAL_VALIDATION_DATASET = Object.freeze({
  label: "Kasus Uji Validasi Manual (Dataset Uji)",
  alternatives: [
    {
      name: "Kedai Kopi Susu Keliling",
      values: {
        C1: "12.000.000",
        C2: "55",
        C3: "8",
        C4: "7",
        C5: "42",
        C6: "3",
      },
      evidence: {
        C1: "Dataset uji: estimasi gerobak + mesin espresso portable",
        C2: "Dataset uji: HPP Rp7.200 vs harga jual Rp16.000",
        C3: "Dataset uji: survei lokasi area kampus & perkantoran",
        C4: "Dataset uji: 6 kompetitor minuman dalam radius 1 km",
        C5: "Dataset uji: operasional 6 hari × 7 jam/hari",
        C6: "Dataset uji: izin NIB mikro, resep standar mudah dipelajari",
      },
    },
    {
      name: "Laundry Kiloan Express",
      values: {
        C1: "35.000.000",
        C2: "48,5",
        C3: "9",
        C4: "6",
        C5: "56",
        C6: "5",
      },
      evidence: {
        C1: "Dataset uji: 2 washer-dryer komersial + sewa kios awal",
        C2: "Dataset uji: estimasi margin setelah deterjen, listrik, gas",
        C3: "Dataset uji: kebutuhan rutin area kos padat penduduk",
        C4: "Dataset uji: 3 laundry eksisting dengan layanan reguler",
        C5: "Dataset uji: operasional 7 hari × 8 jam/hari",
        C6: "Dataset uji: butuh instalasi air, drainase, dan teknisi mesin",
      },
    },
    {
      name: "Jasa Konten & Desain UMKM",
      values: {
        C1: "4.500.000",
        C2: "72",
        C3: "7",
        C4: "5",
        C5: "30",
        C6: "4",
      },
      evidence: {
        C1: "Dataset uji: upgrade perangkat + langganan software desain",
        C2: "Dataset uji: berbasis jasa, biaya variabel rendah",
        C3: "Dataset uji: permintaan konten media sosial UMKM lokal",
        C4: "Dataset uji: persaingan freelancer menengah",
        C5: "Dataset uji: 5 hari × 6 jam/hari kerja fleksibel",
        C6: "Dataset uji: butuh portofolio awal & kemampuan desain",
      },
    },
  ],
  // 15 pasangan matriks atas untuk C1..C6 (CR konsisten < 0.1)
  // Urutan prioritas uji: C2 (Margin) > C3 (Permintaan) > C1 (Modal) > C4 (Persaingan) > C5 (Jam Kerja) > C6 (Hambatan)
  pairwiseUpper: {
    "0-1": 1 / 2,
    "0-2": 1 / 2,
    "0-3": 2,
    "0-4": 2,
    "0-5": 3,
    "1-2": 2,
    "1-3": 3,
    "1-4": 3,
    "1-5": 4,
    "2-3": 2,
    "2-4": 3,
    "2-5": 3,
    "3-4": 2,
    "3-5": 2,
    "4-5": 2,
  },
});
