import assert from "node:assert/strict";
import { buildShareCaption, wrapTextLines } from "../js/share-card.js";

console.log("=================================================================");
console.log("VALIDASI SHARE CARD & AUTO-CAPTION (js/share-card.js)");
console.log("=================================================================\n");

// 1. Caption 2 ide (menyebut runner-up spesifik + koma Indonesia + URL)
const cap2 = buildShareCaption({
  winnerName: "  Kopi Susu Gerobak  ",
  winnerScorePct: 78.42,
  totalIdeas: 2,
  runnerUpName: "Booth Es Teh Jumbo",
});

assert.ok(cap2.includes('"Kopi Susu Gerobak"'), "Nama pemenang harus dibersihkan & muncul");
assert.ok(cap2.includes("78,4%"), "Skor harus berformat koma Indonesia (78,4%)");
assert.ok(cap2.includes('unggul dari "Booth Es Teh Jumbo"'), "2 ide harus menyebut nama runner-up");
assert.ok(cap2.includes("Ini atau itu? Pilih aja yang terbaik!!"), "Kalimat ajakan harus persis");
assert.ok(cap2.includes("https://hnffporto1.github.io"), "URL harus muncul");
console.log("  ✓ buildShareCaption (2 ide, koma Indonesia, runner-up spesifik, URL)");

// 2. Caption > 2 ide & guard NaN
const cap4 = buildShareCaption({
  winnerName: "Jasa Desain Konten UMKM",
  winnerScorePct: NaN,
  totalIdeas: 4,
  runnerUpName: "Laundry Express",
});

assert.ok(!cap4.includes("NaN"), "Tidak boleh pernah keluar NaN%");
assert.ok(cap4.includes("0,0%"), "NaN score harus aman ke 0,0%");
assert.ok(cap4.includes("unggul dari 3 ide lainnya"), ">2 ide harus menyebut N ide lainnya");
console.log("  ✓ buildShareCaption (>2 ide & guard anti-NaN)");

// 3. wrapTextLines (teks panjang & kata super panjang tanpa spasi)
const fakeMeasure = (s) => s.length * 10;
const wrapped = wrapTextLines(
  fakeMeasure,
  "Usaha Katering Diet Harian Sehat Khusus Pekerja Kantoran Jakarta Selatan",
  220,
  2
);
assert.equal(wrapped.length, 2, "Harus dibatasi maxLines = 2");
assert.ok(wrapped[1].endsWith("…"), "Baris terakhir yang terpotong harus diakhiri elipsis");
assert.ok(wrapped.every((l) => fakeMeasure(l) <= 220), "Setiap baris harus <= maxWidth");

const superLongWord = wrapTextLines(fakeMeasure, "SUPERLONGWORDWITHOUTANYSPACESATALL1234567890", 120, 2);
assert.equal(superLongWord.length, 2);
assert.ok(superLongWord.every((l) => fakeMeasure(l) <= 120), "Kata tanpa spasi tidak boleh meluap");
console.log("  ✓ wrapTextLines (multi-baris, elipsis, & pemotongan kata super panjang)");

console.log("\n=================================================================");
console.log("SEMUA PENGUJIAN SHARE CARD LULUS (PASS 100%)");
console.log("=================================================================");
