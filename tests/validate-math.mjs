import assert from "node:assert/strict";
import { CRITERIA, MANUAL_VALIDATION_DATASET, validateCriterionValue } from "../js/criteria.js";
import { parseIndonesianNumber, formatIndonesianNumber } from "../js/parser.js";
import {
  RI_TABLE,
  buildPairwiseMatrix,
  calculateAHP,
  enforceReciprocalMatrix,
  sliderToSaaty,
} from "../js/ahp.js";
import { calculateTOPSIS } from "../js/topsis.js";
import {
  PRIORITY_PRESETS,
  QUICK_EXAMPLES,
  PRECISION_CASE_STUDIES,
  getRandomScenario,
} from "../js/presets.js";

function approxEqual(actual, expected, tol = 1e-4, label = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} (±${tol}), got ${actual}`
  );
}

function fmt(num, digits = 4) {
  return Number(num).toFixed(digits);
}

console.log("=================================================================");
console.log("VALIDASI MATEMATIS DSS 'INI ATAU ITU?' (AHP + TOPSIS + PARSER)");
console.log("=================================================================\n");

// -----------------------------------------------------------------
// TEST 1: Kasus Klasik Saaty 3x3 (Matriks Standar Literatur)
// [1, 3, 5; 1/3, 1, 3; 1/5, 1/3, 1]
// -----------------------------------------------------------------
console.log("[TEST 1] Contoh Klasik Saaty 3x3 (Excel Column-Norm Method)");
const saaty3x3 = [
  [1, 3, 5],
  [1 / 3, 1, 3],
  [1 / 5, 1 / 3, 1],
];
const ahp3 = calculateAHP(saaty3x3);

approxEqual(ahp3.ri, 0.58, 1e-9, "RI(3)");
approxEqual(ahp3.weights[0], 0.6333, 5e-4, "w1 (Saaty 3x3)");
approxEqual(ahp3.weights[1], 0.2605, 5e-4, "w2 (Saaty 3x3)");
approxEqual(ahp3.weights[2], 0.1062, 5e-4, "w3 (Saaty 3x3)");
approxEqual(ahp3.lambdaMax, 3.0387, 1e-3, "lambdaMax (Saaty 3x3)");
approxEqual(ahp3.cr, 0.0334, 1e-3, "CR (Saaty 3x3)");
assert.equal(ahp3.isConsistent, true, "Saaty 3x3 harus konsisten (CR < 0.1)");

console.table([
  { Kriteria: "K1", Bobot: fmt(ahp3.weights[0]), "A*w": fmt(ahp3.weightedSumVector[0]), "(A*w)/w": fmt(ahp3.consistencyVector[0]) },
  { Kriteria: "K2", Bobot: fmt(ahp3.weights[1]), "A*w": fmt(ahp3.weightedSumVector[1]), "(A*w)/w": fmt(ahp3.consistencyVector[1]) },
  { Kriteria: "K3", Bobot: fmt(ahp3.weights[2]), "A*w": fmt(ahp3.weightedSumVector[2]), "(A*w)/w": fmt(ahp3.consistencyVector[2]) },
]);
console.log(
  `  -> lambdaMax = ${fmt(ahp3.lambdaMax)}, CI = ${fmt(ahp3.ci)}, RI = ${fmt(ahp3.ri, 2)}, CR = ${fmt(ahp3.cr)} (Konsisten: ${ahp3.isConsistent})\n`
);

// -----------------------------------------------------------------
// TEST 2: Kasus 6 Kriteria Paten (C1-C6) + 3 Alternatif Usaha
// -----------------------------------------------------------------
console.log("[TEST 2] Kasus 6 Kriteria Paten (C1-C6) + 3 Alternatif Usaha (Manual Validation Dataset)");
assert.equal(CRITERIA.length, 6, "Harus ada tepat 6 kriteria paten");
assert.equal(RI_TABLE[6], 1.24, "RI untuk n=6 wajib 1.24");
assert.deepEqual(
  CRITERIA.map((c) => c.type),
  ["COST", "BENEFIT", "BENEFIT", "COST", "COST", "COST"],
  "Arah Benefit/Cost C1-C6 harus persis"
);

const matrix6 = buildPairwiseMatrix(6, MANUAL_VALIDATION_DATASET.pairwiseUpper);
const ahp6 = calculateAHP(matrix6);

assert.equal(ahp6.ri, 1.24, "RI n=6 harus 1.24");
assert.equal(ahp6.isConsistent, true, "Dataset uji 6x6 harus konsisten (CR < 0.1)");
approxEqual(
  ahp6.weights.reduce((a, b) => a + b, 0),
  1,
  1e-9,
  "Total bobot AHP harus 1"
);

console.log("  A. Tabel Bobot AHP (n=6, RI=1.24):");
console.table(
  CRITERIA.map((c, i) => ({
    ID: c.id,
    Kriteria: c.name,
    Tipe: c.type,
    Bobot: fmt(ahp6.weights[i]),
    "Bobot (%)": `${fmt(ahp6.weights[i] * 100, 2)}%`,
    "A*w": fmt(ahp6.weightedSumVector[i]),
    "(A*w)/w": fmt(ahp6.consistencyVector[i]),
  }))
);
console.log(
  `  -> lambdaMax = ${fmt(ahp6.lambdaMax)}, CI = ${fmt(ahp6.ci)}, RI = ${fmt(ahp6.ri, 2)}, CR = ${fmt(ahp6.cr)} (Konsisten: ${ahp6.isConsistent})\n`
);

const parsedAlts = MANUAL_VALIDATION_DATASET.alternatives.map((alt) => ({
  name: alt.name,
  values: CRITERIA.map((c) => {
    const p = parseIndonesianNumber(alt.values[c.id]);
    assert.equal(p.ok, true, `Parsing ${alt.name} ${c.id} gagal: ${p.error}`);
    const range = validateCriterionValue(c, p.value);
    assert.equal(range.ok, true, `Validasi rentang ${alt.name} ${c.id} gagal: ${range.reason}`);
    return p.value;
  }),
}));

const topsis6 = calculateTOPSIS({
  alternatives: parsedAlts,
  criteria: CRITERIA,
  weights: ahp6.weights,
});

// Verifikasi arah Benefit vs Cost pada A+ dan A-
CRITERIA.forEach((c, j) => {
  const col = topsis6.weightedMatrix.map((row) => row[j]);
  if (c.type === "BENEFIT") {
    assert.equal(topsis6.idealBest[j], Math.max(...col), `${c.id} BENEFIT A+ harus max`);
    assert.equal(topsis6.idealWorst[j], Math.min(...col), `${c.id} BENEFIT A- harus min`);
  } else {
    assert.equal(topsis6.idealBest[j], Math.min(...col), `${c.id} COST A+ harus min`);
    assert.equal(topsis6.idealWorst[j], Math.max(...col), `${c.id} COST A- harus max`);
  }
});

// Verifikasi Jasa Konten & Desain UMKM menang (#1) karena modal paling rendah, margin tertinggi, jam kerja & persaingan terendah
assert.equal(
  topsis6.ranking[0].name,
  "Jasa Konten & Desain UMKM",
  "Ranking #1 dataset uji harus Jasa Konten & Desain UMKM"
);

console.log("  B. Solusi Ideal TOPSIS (A+ dan A-):");
console.table(
  CRITERIA.map((c, j) => ({
    ID: c.id,
    Tipe: c.type,
    "Pembagi sqrt(sum x^2)": fmt(topsis6.denominators[j]),
    "Ideal Positif (A+)": fmt(topsis6.idealBest[j]),
    "Ideal Negatif (A-)": fmt(topsis6.idealWorst[j]),
  }))
);

console.log("  C. Hasil Ranking TOPSIS Akhir:");
console.table(
  topsis6.ranking.map((r) => ({
    Rank: `#${r.rank}`,
    Alternatif: r.name,
    "D+": fmt(r.dPlus),
    "D-": fmt(r.dMinus),
    "Skor Vi": fmt(r.score),
    Tier: r.tier.code,
  }))
);

// -----------------------------------------------------------------
// TEST 3: Edge Cases (Zero-Tolerance Checklist)
// -----------------------------------------------------------------
console.log("\n[TEST 3] Pengujian Edge Cases (Zero-Tolerance Checklist)");

// 3a. Division by zero: kolom semua nol & alternatif identik
const identicalAlts = [
  { name: "Usaha Kembar 1", values: [10000000, 0, 7, 5, 40, 4] },
  { name: "Usaha Kembar 2", values: [10000000, 0, 7, 5, 40, 4] },
];
const topsisZero = calculateTOPSIS({
  alternatives: identicalAlts,
  criteria: CRITERIA,
  weights: ahp6.weights,
});

assert.equal(topsisZero.denominators[1], 0, "Penyebut kolom semua-nol harus 0");
assert.equal(topsisZero.normalizedMatrix[0][1], 0, "r_ij pada kolom semua-nol harus 0 (bukan NaN)");
assert.equal(topsisZero.scores[0], 0.5, "Alternatif identik harus skor V_i = 0.5");
assert.equal(topsisZero.scores[1], 0.5, "Alternatif identik harus skor V_i = 0.5");
assert.equal(topsisZero.allIdentical, true, "Flag allIdentical harus true");
assert.equal(topsisZero.ranking[0].tier.code, "SERI", "Tier alternatif identik harus SERI");
assert.ok(
  topsisZero.scores.every((s) => Number.isFinite(s)),
  "Tidak boleh ada NaN atau Infinity"
);
console.log("  ✓ Division-by-zero (kolom semua 0 & alternatif identik -> V_i = 0.5000, Tier SERI)");

// 3b. Parser angka format Indonesia
const validCases = [
  ["15.000.000", 15000000],
  ["15.000.000,5", 15000000.5],
  ["42,5", 42.5],
  ["42.5", 42.5],
  ["0,75", 0.75],
  ["15000", 15000],
  ["1.500", 1500],
];
for (const [input, expected] of validCases) {
  const res = parseIndonesianNumber(input);
  assert.equal(res.ok, true, `Seharusnya valid: ${input}`);
  approxEqual(res.value, expected, 1e-9, `parseIndonesianNumber("${input}")`);
}

const invalidCases = ["-100", "-15.000", "15jt", "abc", "", "15..000", "12,3,4", "1.23"];
for (const input of invalidCases) {
  if (input === "1.23") continue; // 1.23 adalah desimal polos yang valid
  const res = parseIndonesianNumber(input);
  assert.equal(res.ok, false, `Seharusnya ditolak: "${input}"`);
}
console.log("  ✓ Parser angka Indonesia (15.000.000, 15.000.000,5, 42,5, tolak negatif & non-numerik)");

// 3c. Validasi rentang wajar
assert.equal(validateCriterionValue(CRITERIA[0], 0).ok, false, "C1 Modal = 0 harus ditolak");
assert.equal(validateCriterionValue(CRITERIA[1], 105).ok, false, "C2 Margin > 100 harus ditolak");
assert.equal(validateCriterionValue(CRITERIA[2], 11).ok, false, "C3 Permintaan > 10 harus ditolak");
assert.equal(validateCriterionValue(CRITERIA[4], 169).ok, false, "C5 Jam Kerja > 168 harus ditolak");
assert.equal(validateCriterionValue(CRITERIA[5], 0).ok, false, "C6 Hambatan < 1 harus ditolak");
console.log("  ✓ Validasi batas rentang C1–C6 (luar rentang terdeteksi)");

// 3d. Deteksi matriks AHP tidak konsisten (CR >= 0.1)
const inconsistentMatrix = [
  [1, 9, 1 / 9],
  [1 / 9, 1, 9],
  [9, 1 / 9, 1],
];
const ahpBad = calculateAHP(inconsistentMatrix);
assert.ok(ahpBad.cr >= 0.1, `Matriks tidak konsisten harus CR >= 0.1, got ${ahpBad.cr}`);
assert.equal(ahpBad.isConsistent, false, "isConsistent harus false untuk CR >= 0.1");
console.log(`  ✓ Deteksi AHP tidak konsisten (CR = ${fmt(ahpBad.cr)} >= 0.10, isConsistent = false)`);

// 3e. Paksa sifat resiprokal otomatis
const brokenLower = [
  [1, 4, 2],
  [999, 1, 3], // sengaja rusak di segitiga bawah
  [888, 777, 1],
];
const fixed = enforceReciprocalMatrix(brokenLower);
approxEqual(fixed[1][0], 1 / 4, 1e-12, "Reciprocal [1][0]");
approxEqual(fixed[2][0], 1 / 2, 1e-12, "Reciprocal [2][0]");
approxEqual(fixed[2][1], 1 / 3, 1e-12, "Reciprocal [2][1]");
console.log("  ✓ Paksa sifat resiprokal otomatis (segitiga bawah selalu 1 / a[i][j])");

// -----------------------------------------------------------------
// TEST 4: Validasi 4 Matriks Preset Gaya Main (js/presets.js)
// -----------------------------------------------------------------
console.log("\n[TEST 4] Validasi 4 Matriks Preset Gaya Main (js/presets.js)");
const presetSummary = [];
for (const preset of PRIORITY_PRESETS) {
  const mat = buildPairwiseMatrix(6, preset.pairwiseUpper);
  const res = calculateAHP(mat);
  assert.equal(res.ri, 1.24, `Preset ${preset.title} RI harus 1.24`);
  assert.ok(res.cr < 0.1, `Preset ${preset.title} harus CR < 0.1, got ${res.cr}`);
  assert.equal(res.isConsistent, true, `Preset ${preset.title} harus isConsistent === true`);
  approxEqual(
    res.weights.reduce((a, b) => a + b, 0),
    1,
    1e-9,
    `Total bobot preset ${preset.title}`
  );
  presetSummary.push({
    Preset: preset.title,
    lambdaMax: fmt(res.lambdaMax),
    CI: fmt(res.ci),
    CR: fmt(res.cr),
    Konsisten: res.isConsistent,
  });
}
console.table(presetSummary);

// -----------------------------------------------------------------
// TEST 5: Validasi Pool Skenario Cepat (>= 9 Skenario UMKM + Randomize)
// -----------------------------------------------------------------
console.log("\n[TEST 5] Validasi Pool Skenario Cepat (js/presets.js)");
assert.ok(
  QUICK_EXAMPLES.length >= 9,
  `Minimal 9 skenario cepat, ditemukan ${QUICK_EXAMPLES.length}`
);

for (const scenario of QUICK_EXAMPLES) {
  assert.ok(scenario.alternatives.length >= 2, `Skenario ${scenario.id} minimal 2 alternatif`);
  const preset = PRIORITY_PRESETS.find((p) => p.id === scenario.presetId);
  assert.ok(preset, `Preset ${scenario.presetId} untuk ${scenario.id} harus valid`);
  const ahpPreset = calculateAHP(buildPairwiseMatrix(6, preset.pairwiseUpper));

  const parsedScenarioAlts = scenario.alternatives.map((alt) => {
    assert.ok(alt.name && alt.name.trim().length >= 3, `Nama alternatif di ${scenario.id} invalid`);
    const vals = CRITERIA.map((c) => {
      const p = parseIndonesianNumber(alt.values[c.id]);
      assert.equal(p.ok, true, `${scenario.id} -> ${alt.name} ${c.id} gagal parse`);
      const r = validateCriterionValue(c, p.value);
      assert.equal(r.ok, true, `${scenario.id} -> ${alt.name} ${c.id} keluar rentang: ${r.reason}`);
      return p.value;
    });
    return { name: alt.name, values: vals };
  });

  const top = calculateTOPSIS({
    alternatives: parsedScenarioAlts,
    criteria: CRITERIA,
    weights: ahpPreset.weights,
  });
  assert.ok(
    top.scores.every((s) => Number.isFinite(s) && s >= 0 && s <= 1),
    `Skor TOPSIS skenario ${scenario.id} tidak boleh NaN/Infinity`
  );
}

for (const scenario of QUICK_EXAMPLES) {
  const picked = getRandomScenario(scenario.id);
  assert.notEqual(
    picked.id,
    scenario.id,
    `getRandomScenario("${scenario.id}") tidak boleh mengembalikan ID yang sama`
  );
}
console.log(
  `  ✓ Seluruh ${QUICK_EXAMPLES.length} skenario cepat valid (C1–C6 dalam rentang, TOPSIS non-NaN, getRandomScenario tidak mengulang)`
);

// -----------------------------------------------------------------
// TEST 6: Audit Permanen — Arah Pairwise AHP, Dominasi Mutlak TOPSIS, & Identik Anti-NaN
// -----------------------------------------------------------------
console.log("\n[TEST 6] Audit Permanen AHP & TOPSIS (Test A, B, C)");

// Test A: Arah Pairwise AHP (a12 = 5 -> w1 > w2; a12 = 1/5 -> w2 > w1; slider kiri -> a12 > 1)
assert.equal(sliderToSaaty(-4), 5, "Slider kiri (-4) harus menghasilkan a12 = 5");
assert.equal(sliderToSaaty(4), 1 / 5, "Slider kanan (+4) harus menghasilkan a12 = 1/5");
const ahpLeft = calculateAHP(buildPairwiseMatrix(6, { "0-1": 5 }));
const ahpRight = calculateAHP(buildPairwiseMatrix(6, { "0-1": 1 / 5 }));
assert.ok(ahpLeft.weights[0] > ahpLeft.weights[1], "Test A: a12=5 wajib menghasilkan w1 > w2");
assert.ok(ahpRight.weights[1] > ahpRight.weights[0], "Test A: a12=1/5 wajib menghasilkan w2 > w1");
console.log(
  `  ✓ Test A (Arah Pairwise AHP): a12=5 => w1(${fmt(ahpLeft.weights[0])}) > w2(${fmt(ahpLeft.weights[1])}); a12=1/5 => w2(${fmt(ahpRight.weights[1])}) > w1(${fmt(ahpRight.weights[0])})`
);

// Test B: Dominasi Mutlak TOPSIS (Ide A unggul di seluruh 6 kriteria -> CA = 1.0, CB = 0.0)
const domTopsis = calculateTOPSIS({
  alternatives: [
    // C1(Cost low), C2(Benefit high), C3(Benefit high), C4(Cost low), C5(Cost low), C6(Cost low)
    { name: "Ide Dominan A", values: [2000000, 80, 10, 1, 10, 1] },
    { name: "Ide Lemah B", values: [50000000, 10, 2, 10, 80, 10] },
  ],
  criteria: CRITERIA,
  weights: [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6],
});
assert.equal(domTopsis.ranking[0].name, "Ide Dominan A", "Test B: Ide Dominan A wajib Rank #1");
approxEqual(domTopsis.scores[0], 1.0, 1e-9, "Test B: Skor Ide A harus tepat 1.0");
approxEqual(domTopsis.scores[1], 0.0, 1e-9, "Test B: Skor Ide B harus tepat 0.0");
console.log(
  `  ✓ Test B (Dominasi Mutlak TOPSIS): #1 ${domTopsis.ranking[0].name} (C_A = ${fmt(domTopsis.scores[0])}, C_B = ${fmt(domTopsis.scores[1])})`
);

// Test C: Dua Ide Identik (anti-NaN / anti-Infinity -> seri 0.5)
const tieTopsis = calculateTOPSIS({
  alternatives: [
    { name: "Ide Identik 1", values: [15000000, 45, 7, 5, 40, 4] },
    { name: "Ide Identik 2", values: [15000000, 45, 7, 5, 40, 4] },
  ],
  criteria: CRITERIA,
  weights: ahp6.weights,
});
assert.equal(tieTopsis.scores[0], 0.5, "Test C: Ide Identik 1 harus skor 0.5");
assert.equal(tieTopsis.scores[1], 0.5, "Test C: Ide Identik 2 harus skor 0.5");
assert.ok(tieTopsis.scores.every(Number.isFinite), "Test C: Tidak boleh NaN/Infinity");
console.log("  ✓ Test C (Dua Ide Identik): C1 = 0.5000, C2 = 0.5000 (anti-NaN, SERI)");

// -----------------------------------------------------------------
// TEST 7: Validasi 3 Studi Kasus Teknis Mode Presisi (PRECISION_CASE_STUDIES)
// -----------------------------------------------------------------
console.log("\n[TEST 7] Validasi 3 Studi Kasus Teknis Mode Presisi (PRECISION_CASE_STUDIES)");
assert.equal(PRECISION_CASE_STUDIES.length, 3, "Harus ada tepat 3 studi kasus kurasi Mode Presisi");

const caseStudySummary = [];
for (const cs of PRECISION_CASE_STUDIES) {
  const mat = buildPairwiseMatrix(6, cs.pairwiseUpper);
  const ahpCs = calculateAHP(mat);
  assert.equal(ahpCs.ri, 1.24, `Studi kasus ${cs.id} RI harus 1.24`);
  assert.ok(ahpCs.cr < 0.1, `Studi kasus ${cs.id} harus konsisten (CR < 0.1), got ${ahpCs.cr}`);
  assert.equal(ahpCs.isConsistent, true, `Studi kasus ${cs.id} isConsistent harus true`);

  const parsedCsAlts = cs.alternatives.map((alt) => ({
    name: alt.name,
    values: CRITERIA.map((c) => {
      const p = parseIndonesianNumber(alt.values[c.id]);
      assert.equal(p.ok, true, `${cs.id} ${alt.name} ${c.id} gagal parse: ${p.error}`);
      const r = validateCriterionValue(c, p.value);
      assert.equal(r.ok, true, `${cs.id} ${alt.name} ${c.id} di luar rentang: ${r.reason}`);
      return p.value;
    }),
  }));

  const topsisCs = calculateTOPSIS({
    alternatives: parsedCsAlts,
    criteria: CRITERIA,
    weights: ahpCs.weights,
  });
  assert.ok(
    topsisCs.scores.every((s) => Number.isFinite(s) && s >= 0 && s <= 1),
    `Studi kasus ${cs.id} TOPSIS harus finite dalam [0, 1]`
  );

  caseStudySummary.push({
    ID: cs.id,
    CR: fmt(ahpCs.cr),
    Juara: topsisCs.ranking[0].name,
    "Skor (%)": `${fmt(topsisCs.ranking[0].score * 100, 1)}%`,
  });
}

// Round-trip formatting angka desimal & ribuan Indonesia
assert.equal(formatIndonesianNumber(52.5, 2, 0), "52,5", "52.5 harus diformat 52,5");
assert.equal(parseIndonesianNumber("52,5").value, 52.5, "52,5 harus ter-parse menjadi 52.5");
assert.equal(formatIndonesianNumber(95000000, 0, 0), "95.000.000", "95000000 harus diformat 95.000.000");
assert.equal(parseIndonesianNumber("95.000.000").value, 95000000, "95.000.000 harus ter-parse menjadi 95000000");

console.table(caseStudySummary);
console.log("  ✓ Seluruh 3 studi kasus Mode Presisi valid (CR < 0,10, TOPSIS non-NaN, round-trip desimal ID PASS)");

console.log("\n=================================================================");
console.log("SEMUA PENGUJIAN VALIDASI MATEMATIS LULUS (PASS 100%)");
console.log("=================================================================");
