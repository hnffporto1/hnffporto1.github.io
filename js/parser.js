/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

/**
 * Parser & Formatter Angka Format Indonesia (titik ribuan, koma desimal).
 * Menolak karakter non-numerik dan nilai negatif secara ketat.
 */

export function parseIndonesianNumber(raw) {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { ok: false, value: null, error: "Angka tidak valid." };
    }
    if (raw < 0) {
      return { ok: false, value: null, error: "Nilai negatif tidak diizinkan." };
    }
    return { ok: true, value: raw, error: null };
  }

  if (typeof raw !== "string") {
    return { ok: false, value: null, error: "Input harus berupa angka." };
  }

  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: false, value: null, error: "Nilai tidak boleh kosong." };
  }

  if (trimmed.startsWith("-") || trimmed.includes("-")) {
    return { ok: false, value: null, error: "Nilai negatif tidak diizinkan." };
  }

  if (!/^[0-9.,]+$/.test(trimmed)) {
    return {
      ok: false,
      value: null,
      error: "Hanya boleh berisi angka, titik (.), atau koma (,).",
    };
  }

  const commaCount = (trimmed.match(/,/g) || []).length;
  if (commaCount > 1) {
    return { ok: false, value: null, error: "Format tanda koma (,) tidak valid." };
  }

  const dotCount = (trimmed.match(/\./g) || []).length;
  let normalized = trimmed;

  if (commaCount === 1 && dotCount > 0) {
    const [intPart, decPart] = trimmed.split(",");
    if (!/^\d{1,3}(\.\d{3})+$/.test(intPart) || !/^\d+$/.test(decPart)) {
      return {
        ok: false,
        value: null,
        error: "Format ribuan/desimal Indonesia tidak valid (contoh benar: 15.000.000,5).",
      };
    }
    normalized = `${intPart.replace(/\./g, "")}.${decPart}`;
  } else if (commaCount === 1) {
    const [intPart, decPart] = trimmed.split(",");
    if (!/^\d+$/.test(intPart) || !/^\d+$/.test(decPart)) {
      return {
        ok: false,
        value: null,
        error: "Format desimal tidak valid (contoh benar: 42,5).",
      };
    }
    normalized = `${intPart}.${decPart}`;
  } else if (dotCount > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(trimmed)) {
      return {
        ok: false,
        value: null,
        error: "Format pemisah ribuan tidak valid (contoh benar: 15.000.000).",
      };
    }
    normalized = trimmed.replace(/\./g, "");
  } else if (dotCount === 1) {
    const [left, right] = trimmed.split(".");
    if (!/^\d+$/.test(left) || !/^\d+$/.test(right)) {
      return { ok: false, value: null, error: "Format angka tidak valid." };
    }
    // Di format Indonesia, 15.000 / 1.500 (bukan diawali 0) adalah pemisah ribuan.
    // Sedangkan 0.5, 0.125, 42.5 diperlakukan sebagai angka desimal polos.
    if (left !== "0" && left.length <= 3 && right.length === 3) {
      normalized = `${left}${right}`;
    } else {
      normalized = trimmed;
    }
  } else {
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, value: null, error: "Format angka tidak valid." };
    }
    normalized = trimmed;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { ok: false, value: null, error: "Angka di luar batas komputasi." };
  }

  return { ok: true, value: parsed, error: null };
}

export function formatIndonesianNumber(value, maxDecimals = 2, minDecimals = 0) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatRupiah(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  const hasDecimals = Math.abs(value - Math.round(value)) > 1e-9;
  return `Rp ${formatIndonesianNumber(value, hasDecimals ? 2 : 0, 0)}`;
}

export function formatCriterionValue(criterion, value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (criterion.unit === "Rp") return formatRupiah(value);
  if (criterion.unit === "%") return `${formatIndonesianNumber(value, 2)}%`;
  if (criterion.unit === "Jam") return `${formatIndonesianNumber(value, 1)} jam`;
  return `${formatIndonesianNumber(value, 1)} / 10`;
}
