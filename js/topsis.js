/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

/**
 * Mesin TOPSIS (Technique for Order of Preference by Similarity to Ideal Solution)
 * Murni tanpa dependensi DOM, dengan perlindungan penuh terhadap division by zero.
 */

export function normalizeWeights(weights) {
  const sum = weights.reduce((acc, w) => acc + (Number.isFinite(w) && w > 0 ? w : 0), 0);
  if (sum <= 0) {
    return weights.map(() => 1 / weights.length);
  }
  return weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0) / sum);
}

export function getGachaTier(score, rank, isTie) {
  if (isTie) {
    return { code: "SERI", label: "SERI", tone: "tie" };
  }
  if (rank === 1 && score >= 0.65) {
    return { code: "SSR", label: "SSR • Pilihan Utama", tone: "ssr" };
  }
  if (rank === 1 || score >= 0.5) {
    return { code: "SR", label: "SR • Layak Kuat", tone: "sr" };
  }
  return { code: "R", label: "R • Alternatif Cadangan", tone: "r" };
}

/**
 * @param {Object} params
 * @param {Array<{id?: string, name: string, values: number[]}>} params.alternatives
 * @param {Array<{id: string, name: string, type: "BENEFIT"|"COST"}>} params.criteria
 * @param {number[]} params.weights
 */
export function calculateTOPSIS({ alternatives, criteria, weights }) {
  if (!Array.isArray(alternatives) || alternatives.length < 2) {
    throw new Error("TOPSIS memerlukan minimal 2 alternatif usaha.");
  }
  if (!Array.isArray(criteria) || criteria.length === 0) {
    throw new Error("Kriteria tidak boleh kosong.");
  }
  if (!Array.isArray(weights) || weights.length !== criteria.length) {
    throw new Error("Jumlah bobot harus sama dengan jumlah kriteria.");
  }

  const m = alternatives.length;
  const n = criteria.length;
  const normalizedWeights = normalizeWeights(weights);

  // 1. Matriks keputusan X (m x n)
  const decisionMatrix = alternatives.map((alt, i) => {
    if (!Array.isArray(alt.values) || alt.values.length !== n) {
      throw new Error(`Alternatif #${i + 1} (${alt.name}) harus memiliki ${n} nilai kriteria.`);
    }
    return alt.values.map((v, j) => {
      const num = Number(v);
      if (!Number.isFinite(num)) {
        throw new Error(`Nilai tidak valid pada ${alt.name}, kriteria ${criteria[j].id}.`);
      }
      return num;
    });
  });

  // 2. Penyebut normalisasi vektor: sqrt(sum(x_kj^2))
  const denominators = Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    let sumSq = 0;
    for (let i = 0; i < m; i++) {
      sumSq += decisionMatrix[i][j] ** 2;
    }
    denominators[j] = Math.sqrt(sumSq);
  }

  // 3. Matriks normalisasi R (division-by-zero safe)
  const normalizedMatrix = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      denominators[j] === 0 ? 0 : decisionMatrix[i][j] / denominators[j]
    )
  );

  // 4. Matriks normalisasi terbobot Y
  const weightedMatrix = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => normalizedWeights[j] * normalizedMatrix[i][j])
  );

  // 5. Solusi Ideal Positif (A+) & Negatif (A-)
  const idealBest = Array(n).fill(0);
  const idealWorst = Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    const col = weightedMatrix.map((row) => row[j]);
    const colMax = Math.max(...col);
    const colMin = Math.min(...col);
    if (criteria[j].type === "BENEFIT") {
      idealBest[j] = colMax;
      idealWorst[j] = colMin;
    } else if (criteria[j].type === "COST") {
      idealBest[j] = colMin;
      idealWorst[j] = colMax;
    } else {
      throw new Error(`Tipe kriteria tidak dikenali: ${criteria[j].type}`);
    }
  }

  // 6. Jarak Euclidean D+ & D-
  const dPlus = Array(m).fill(0);
  const dMinus = Array(m).fill(0);
  for (let i = 0; i < m; i++) {
    let sumBest = 0;
    let sumWorst = 0;
    for (let j = 0; j < n; j++) {
      sumBest += (weightedMatrix[i][j] - idealBest[j]) ** 2;
      sumWorst += (weightedMatrix[i][j] - idealWorst[j]) ** 2;
    }
    dPlus[i] = Math.sqrt(sumBest);
    dMinus[i] = Math.sqrt(sumWorst);
  }

  // 7. Skor Preferensi V_i (division-by-zero safe)
  const scores = Array(m).fill(0);
  const tieFlags = Array(m).fill(false);
  for (let i = 0; i < m; i++) {
    const totalDist = dPlus[i] + dMinus[i];
    if (totalDist === 0) {
      scores[i] = 0.5;
      tieFlags[i] = true;
    } else {
      scores[i] = dMinus[i] / totalDist;
      tieFlags[i] = false;
    }
  }

  const allIdentical = tieFlags.every(Boolean);

  // 8. Ranking
  const indexed = alternatives.map((alt, index) => ({
    index,
    id: alt.id ?? `alt-${index + 1}`,
    name: alt.name,
    dPlus: dPlus[index],
    dMinus: dMinus[index],
    score: scores[index],
    isZeroDistanceTie: tieFlags[index],
  }));

  indexed.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-12) {
      return b.score - a.score;
    }
    return a.index - b.index;
  });

  const ranking = indexed.map((item, pos) => {
    const prev = pos > 0 ? indexed[pos - 1] : null;
    const tiedWithPrev = prev !== null && Math.abs(item.score - prev.score) <= 1e-12;
    const rank = tiedWithPrev ? null : pos + 1;
    return { ...item, rank, tiedWithPrev };
  });

  // Resolve shared ranks for exact ties
  let currentRank = 1;
  for (let i = 0; i < ranking.length; i++) {
    if (i === 0) {
      ranking[i].rank = 1;
      currentRank = 1;
    } else if (ranking[i].tiedWithPrev) {
      ranking[i].rank = currentRank;
    } else {
      ranking[i].rank = i + 1;
      currentRank = i + 1;
    }
    const isTiedGroup =
      allIdentical ||
      ranking[i].isZeroDistanceTie ||
      ranking.filter((r) => Math.abs(r.score - ranking[i].score) <= 1e-12).length > 1;
    ranking[i].isTie = isTiedGroup;
    ranking[i].tier = getGachaTier(ranking[i].score, ranking[i].rank, allIdentical);
  }

  return {
    normalizedWeights,
    denominators,
    decisionMatrix,
    normalizedMatrix,
    weightedMatrix,
    idealBest,
    idealWorst,
    dPlus,
    dMinus,
    scores,
    ranking,
    allIdentical,
  };
}
