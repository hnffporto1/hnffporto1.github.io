/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

/**
 * Pure ESM validator untuk hasil ekstraksi AI + sumber Tavily.
 * Zero DOM dependencies agar dapat diuji langsung di Node.js maupun browser.
 */

import { CRITERIA, validateCriterionValue } from "./criteria.js";
import { parseIndonesianNumber } from "./parser.js";

const SCALE_10_KEYS = new Set(["C3", "C4", "C6"]);
const VALID_CONFIDENCES = new Set(["high", "medium", "low"]);

export function extractJsonSafely(rawText) {
  if (typeof rawText !== "string") return null;
  let cleaned = rawText.trim();
  if (!cleaned) return null;

  // Bersihkan markdown code fence (```json ... ``` atau ``` ... ```)
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    const direct = JSON.parse(cleaned);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      return direct;
    }
  } catch {
    // Lanjut ekstraksi kurung kurawal terluar
  }

  const start = cleaned.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  let end = -1;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end === -1) return null;

  try {
    const sliced = JSON.parse(cleaned.slice(start, end + 1));
    return sliced && typeof sliced === "object" && !Array.isArray(sliced) ? sliced : null;
  } catch {
    return null;
  }
}

export function sanitizeUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function extractDomain(url) {
  const safe = sanitizeUrl(url);
  if (!safe) return null;
  try {
    return new URL(safe).hostname.replace(/^www\./i, "");
  } catch {
    return null;
  }
}

export function normalizeNumericValue(rawVal, criterionKey) {
  if (rawVal === null || rawVal === undefined) return null;

  if (typeof rawVal === "number") {
    return Number.isFinite(rawVal) && rawVal >= 0 ? rawVal : null;
  }

  if (typeof rawVal !== "string") return null;

  let str = rawVal.trim();
  if (!str) return null;

  if (criterionKey === "C1") {
    str = str.replace(/^(?:rp\.?|idr)\s*/i, "");
  }

  if (criterionKey === "C2" || str.endsWith("%")) {
    str = str.replace(/\s*%$/, "");
  }

  if (SCALE_10_KEYS.has(criterionKey)) {
    str = str.replace(/\s*(?:\/|dari)\s*10$/i, "");
  }

  if (criterionKey === "C5") {
    str = str.replace(/\s*(?:jam\/minggu|jam\s*per\s*minggu|jam|j)$/i, "");
  }

  str = str.trim();
  if (!str) return null;

  const parsed = parseIndonesianNumber(str);
  return parsed.ok ? parsed.value : null;
}

export function validateExtractionResult(rawParsed, tavilySources = []) {
  const safeSources = Array.isArray(tavilySources) ? tavilySources : [];
  const sourceContainer =
    rawParsed && typeof rawParsed === "object"
      ? rawParsed.criteria && typeof rawParsed.criteria === "object"
        ? rawParsed.criteria
        : rawParsed
      : {};

  const criteriaResult = {};
  const warnings = [];
  let validCount = 0;
  let verifiedSourceCount = 0;

  for (const criterion of CRITERIA) {
    const rawEntry =
      sourceContainer[criterion.id] && typeof sourceContainer[criterion.id] === "object"
        ? sourceContainer[criterion.id]
        : {};

    const value = normalizeNumericValue(rawEntry.value, criterion.id);
    const missing = value === null;

    let outOfRange = false;
    let rangeReason = null;
    if (!missing) {
      validCount++;
      const rangeCheck = validateCriterionValue(criterion, value);
      if (!rangeCheck.ok) {
        outOfRange = true;
        rangeReason = rangeCheck.reason;
        warnings.push(rangeCheck.reason);
      }
    } else {
      warnings.push(`${criterion.id} (${criterion.name}) tidak ditemukan nilainya — perlu dicek manual.`);
    }

    const suspiciousScale =
      criterion.id === "C1" && value !== null && value > 0 && value < 10000;
    if (suspiciousScale) {
      warnings.push(
        `C1 (Modal Awal) bernilai ${value} — kemungkinan masih dalam satuan juta, periksa apakah seharusnya Rupiah penuh.`
      );
    }

    const rawConfidence =
      typeof rawEntry.confidence === "string" ? rawEntry.confidence.toLowerCase().trim() : "low";
    let confidence = VALID_CONFIDENCES.has(rawConfidence) ? rawConfidence : "low";

    const rawIndex = rawEntry.sourceIndex;
    const isValid1Based =
      Number.isInteger(rawIndex) && rawIndex >= 1 && rawIndex <= safeSources.length;

    let evidenceType = "ai_estimate";
    let evidenceLabel =
      safeSources.length === 0
        ? "Estimasi AI (Data Web Tidak Ditemukan)"
        : "Estimasi AI (Belum Ada Sumber Spesifik)";
    let sourceIndex = null;
    let sourceUrl = null;
    let sourceTitle = null;
    let sourceDomain = null;

    if (isValid1Based) {
      const matchedSource = safeSources[rawIndex - 1];
      const safeUrl = sanitizeUrl(matchedSource?.url);
      if (safeUrl) {
        evidenceType = "verified_source";
        evidenceLabel = "Sumber Web";
        sourceIndex = rawIndex;
        sourceUrl = safeUrl;
        sourceDomain = extractDomain(safeUrl);
        sourceTitle =
          typeof matchedSource?.title === "string" && matchedSource.title.trim()
            ? matchedSource.title.trim()
            : sourceDomain || "Sumber Web";
        verifiedSourceCount++;
      } else {
        confidence = "low";
      }
    } else {
      confidence = "low";
    }

    const reason =
      typeof rawEntry.reason === "string" && rawEntry.reason.trim()
        ? rawEntry.reason.trim()
        : missing
          ? "Data spesifik tidak ditemukan di sumber pencarian."
          : "Estimasi berdasarkan konteks umum usaha di Indonesia.";

    criteriaResult[criterion.id] = {
      id: criterion.id,
      name: criterion.name,
      value,
      missing,
      outOfRange,
      rangeReason,
      suspiciousScale,
      confidence,
      reason,
      evidenceType,
      evidenceLabel,
      sourceIndex,
      sourceUrl,
      sourceTitle,
      sourceDomain,
    };
  }

  return {
    criteria: criteriaResult,
    validCount,
    verifiedSourceCount,
    hasWarnings: warnings.length > 0,
    warnings,
  };
}
