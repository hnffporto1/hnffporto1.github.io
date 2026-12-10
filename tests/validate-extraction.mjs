import assert from "node:assert/strict";
import {
  extractJsonSafely,
  sanitizeUrl,
  normalizeNumericValue,
  validateExtractionResult,
} from "../js/research-validator.js";

console.log("=================================================================");
console.log("VALIDASI EKSTRAKSI AI + TAVILY (js/research-validator.js)");
console.log("=================================================================\n");

// 1. Parsing JSON bersih & berbungkus markdown fence
const cleanJson = '{"C1":{"value":15000000,"confidence":"high","reason":"Modal gerobak","sourceIndex":1}}';
const fencedJson = 'Berikut hasilnya:\n```json\n{"C1":{"value":"15.000.000","confidence":"medium","reason":"Estimasi","sourceIndex":1}}\n```\nSemoga membantu.';
const parsedClean = extractJsonSafely(cleanJson);
const parsedFenced = extractJsonSafely(fencedJson);

assert.equal(parsedClean?.C1?.value, 15000000, "JSON bersih harus ter-parse");
assert.equal(parsedFenced?.C1?.value, "15.000.000", "JSON dalam markdown fence harus ter-parse");
assert.equal(extractJsonSafely("tidak ada json di sini"), null, "Teks tanpa JSON harus null");
console.log("  ✓ extractJsonSafely (JSON bersih, markdown fence, teks invalid -> null)");

// 2. Normalisasi angka string
assert.equal(normalizeNumericValue("15.000.000", "C1"), 15000000);
assert.equal(normalizeNumericValue("Rp 12.500.000", "C1"), 12500000);
assert.equal(normalizeNumericValue("35%", "C2"), 35);
assert.equal(normalizeNumericValue("42,5%", "C2"), 42.5);
assert.equal(normalizeNumericValue("8/10", "C3"), 8);
assert.equal(normalizeNumericValue("7 / 10", "C4"), 7);
assert.equal(normalizeNumericValue("45 jam", "C5"), 45);
assert.equal(normalizeNumericValue(6, "C6"), 6);
assert.equal(normalizeNumericValue("bukan angka", "C1"), null);
assert.equal(normalizeNumericValue(-50, "C2"), null);
console.log('  ✓ normalizeNumericValue ("15.000.000", "35%", "8/10", "Rp 12.500.000", tolak invalid/negatif)');

// 3. Sanitasi URL
assert.equal(sanitizeUrl("https://bisnis.com/kopi-susu"), "https://bisnis.com/kopi-susu");
assert.equal(sanitizeUrl("http://example.org/umkm"), "http://example.org/umkm");
assert.equal(sanitizeUrl("javascript:alert(1)"), null);
assert.equal(sanitizeUrl("data:text/html,<script>alert(1)</script>"), null);
assert.equal(sanitizeUrl("not-a-url"), null);
console.log("  ✓ sanitizeUrl (https/http diterima, javascript:/data: ditolak)");

// 4. Verifikasi ketat 1-based sourceIndex + outOfRange + suspiciousScale + missing
const mockSources = [
  {
    title: "Analisa Modal Usaha Kopi Susu",
    url: "https://kontan.co.id/kopi-susu",
    snippet: "Modal awal sekitar Rp 15 juta dengan margin 55%.",
  },
  {
    title: "Laporan Persaingan F&B 2026",
    url: "https://kompas.com/fnb-2026",
    snippet: "Persaingan minuman kekinian cukup ketat.",
  },
];

const mockRaw = {
  C1: { value: 15, confidence: "high", reason: "Modal 15 (salah skala juta)", sourceIndex: 1 },
  C2: { value: "150%", confidence: "high", reason: "Margin keluar rentang", sourceIndex: 0 }, // 0 tidak valid (1-based)
  C3: { value: "8/10", confidence: "high", reason: "Permintaan tinggi", sourceIndex: 1 },
  C4: { value: "7/10", confidence: "medium", reason: "Kompetitor ramai", sourceIndex: 99 }, // halusinasi index > length
  C5: { value: 42, confidence: "medium", reason: "6 hari x 7 jam", sourceIndex: 2 },
  C6: { value: null, confidence: "high", reason: "Tidak ada data", sourceIndex: null },
};

const res = validateExtractionResult(mockRaw, mockSources);

// C1: sourceIndex 1 -> mockSources[0] + suspiciousScale true
assert.equal(res.criteria.C1.evidenceType, "verified_source");
assert.equal(res.criteria.C1.sourceUrl, "https://kontan.co.id/kopi-susu");
assert.equal(res.criteria.C1.suspiciousScale, true, "C1=15 harus terdeteksi suspiciousScale");

// C2: sourceIndex 0 -> ditolak ke ai_estimate + confidence low + outOfRange true
assert.equal(res.criteria.C2.evidenceType, "ai_estimate");
assert.equal(res.criteria.C2.sourceUrl, null);
assert.equal(res.criteria.C2.confidence, "low");
assert.equal(res.criteria.C2.outOfRange, true, "C2=150 harus terdeteksi outOfRange");

// C3: sourceIndex 1 -> mockSources[0]
assert.equal(res.criteria.C3.value, 8);
assert.equal(res.criteria.C3.evidenceType, "verified_source");
assert.equal(res.criteria.C3.sourceTitle, "Analisa Modal Usaha Kopi Susu");

// C4: sourceIndex 99 -> halusinasi ditolak ke ai_estimate + confidence low
assert.equal(res.criteria.C4.evidenceType, "ai_estimate");
assert.equal(res.criteria.C4.sourceUrl, null);
assert.equal(res.criteria.C4.confidence, "low");

// C5: sourceIndex 2 -> mockSources[1]
assert.equal(res.criteria.C5.evidenceType, "verified_source");
assert.equal(res.criteria.C5.sourceUrl, "https://kompas.com/fnb-2026");

// C6: value null -> tetap null (missing: true), tidak ditebak
assert.equal(res.criteria.C6.value, null);
assert.equal(res.criteria.C6.missing, true);
assert.equal(res.criteria.C6.evidenceType, "ai_estimate");
assert.equal(res.criteria.C6.confidence, "low");

assert.equal(res.validCount, 5);
assert.equal(res.verifiedSourceCount, 3);
assert.equal(res.hasWarnings, true);

console.log("  ✓ 1-based sourceIndex (1->sources[0], 2->sources[1], 0 & 99 ditolak ke ai_estimate + low)");
console.log("  ✓ Deteksi suspiciousScale pada C1, outOfRange pada C2, & missing jujur pada C6");

console.log("\n=================================================================");
console.log("SEMUA PENGUJIAN VALIDASI EKSTRAKSI LULUS (PASS 100%)");
console.log("=================================================================");
