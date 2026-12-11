/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

/**
 * Mesin AHP (Analytic Hierarchy Process) murni — tanpa dependensi DOM.
 * Menggunakan metode standar Excel (normalisasi kolom -> rata-rata baris)
 * dan tabel Random Index (RI) baku Saaty.
 */

export const RI_TABLE = Object.freeze({
  1: 0,
  2: 0,
  3: 0.58,
  4: 0.9,
  5: 1.12,
  6: 1.24,
  7: 1.32,
  8: 1.41,
  9: 1.45,
  10: 1.49,
});

export function enforceReciprocalMatrix(rawMatrix) {
  if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) {
    throw new Error("Matriks pairwise harus berupa array 2D non-kosong.");
  }

  const n = rawMatrix.length;
  const matrix = Array.from({ length: n }, () => Array(n).fill(1));

  for (let i = 0; i < n; i++) {
    if (!Array.isArray(rawMatrix[i]) || rawMatrix[i].length !== n) {
      throw new Error(`Matriks pairwise harus berbentuk persegi (${n}x${n}).`);
    }
    matrix[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      const val = Number(rawMatrix[i][j]);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error(`Nilai pairwise [${i}][${j}] harus bilangan positif.`);
      }
      matrix[i][j] = val;
      matrix[j][i] = 1 / val;
    }
  }

  return matrix;
}

/**
 * Membangun matriks pairwise n×n dari daftar/objek pasangan segitiga atas.
 * @param {number} n - Jumlah kriteria
 * @param {Record<string, number>} upperPairs - Key format "i-j" dengan i < j
 */
export function buildPairwiseMatrix(n, upperPairs = {}) {
  const matrix = Array.from({ length: n }, () => Array(n).fill(1));
  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      const key = `${i}-${j}`;
      const raw = upperPairs[key] !== undefined ? Number(upperPairs[key]) : 1;
      if (!Number.isFinite(raw) || raw <= 0) {
        throw new Error(`Nilai perbandingan pasangan ${key} harus positif.`);
      }
      matrix[i][j] = raw;
      matrix[j][i] = 1 / raw;
    }
  }
  return matrix;
}

export function calculateAHP(rawMatrix) {
  const matrix = enforceReciprocalMatrix(rawMatrix);
  const n = matrix.length;

  // 1. Jumlah tiap kolom
  const colSums = Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += matrix[i][j];
    }
    colSums[j] = sum;
  }

  // 2. Matriks normalisasi kolom
  const normalizedMatrix = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (colSums[j] === 0 ? 0 : matrix[i][j] / colSums[j]))
  );

  // 3. Vektor bobot prioritas (rata-rata baris)
  const weights = normalizedMatrix.map((row) => {
    const rowSum = row.reduce((acc, v) => acc + v, 0);
    return rowSum / n;
  });

  // 4. Weighted sum vector (A * w) & consistency vector ((A * w)_i / w_i)
  const weightedSumVector = Array(n).fill(0);
  const consistencyVector = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      sum += matrix[i][j] * weights[j];
    }
    weightedSumVector[i] = sum;
    consistencyVector[i] = weights[i] === 0 ? 0 : sum / weights[i];
  }

  // 5. Lambda Max, CI, RI, CR
  const lambdaMax =
    consistencyVector.reduce((acc, v) => acc + v, 0) / n;
  const ci = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
  const ri = RI_TABLE[n] !== undefined ? RI_TABLE[n] : 1.49;
  const cr = ri === 0 ? 0 : ci / ri;
  const isConsistent = cr < 0.1;

  return {
    n,
    matrix,
    colSums,
    normalizedMatrix,
    weights,
    weightedSumVector,
    consistencyVector,
    lambdaMax,
    ci,
    ri,
    cr,
    isConsistent,
  };
}

/**
 * Mengonversi nilai slider integer [-8 .. +8] ke skala Saaty:
 *   -8 -> 9 (kiri 9x lebih penting)
 *    0 -> 1 (sama penting)
 *   +8 -> 1/9 (kanan 9x lebih penting)
 */
export function sliderToSaaty(sliderValue) {
  const v = Math.max(-8, Math.min(8, Math.round(Number(sliderValue) || 0)));
  if (v === 0) return 1;
  if (v < 0) return Math.abs(v) + 1; // kiri lebih penting => a[i][j] > 1
  return 1 / (v + 1); // kanan lebih penting => a[i][j] < 1
}

export function saatyToSlider(saatyValue) {
  if (!Number.isFinite(saatyValue) || saatyValue <= 0) return 0;
  if (Math.abs(saatyValue - 1) < 1e-6) return 0;
  if (saatyValue > 1) {
    return -Math.min(8, Math.max(1, Math.round(saatyValue) - 1));
  }
  return Math.min(8, Math.max(1, Math.round(1 / saatyValue) - 1));
}
