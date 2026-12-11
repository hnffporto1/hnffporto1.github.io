/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 */

/**
 * Worker Client untuk Fase 4: Pipeline Riset AI (Tavily -> Gemini -> Fallback Groq)
 * dengan Cache Lokal Anti-Poisoning & dukungan AbortSignal.
 * Zero API Key di frontend — seluruh request melewati WORKER_BASE_URL.
 */

import { WORKER_BASE_URL } from "./config.js";
import {
  extractJsonSafely,
  sanitizeUrl,
  extractDomain,
  validateExtractionResult,
} from "./research-validator.js";

const CACHE_PREFIX = "ini_atau_itu_research_v1:";
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari
const CACHE_MAX_ENTRIES = 30;
const TAVILY_TIMEOUT_MS = 15000;
const LLM_TIMEOUT_MS = 25000;

function normalizeIdeaKey(ideaName) {
  return String(ideaName || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getCacheKey(ideaName) {
  return `${CACHE_PREFIX}${normalizeIdeaKey(ideaName)}`;
}

export function getCachedResearch(ideaName) {
  try {
    const key = getCacheKey(ideaName);
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.savedAt || !parsed.data) {
      return null;
    }
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return {
      ...parsed.data,
      fromCache: true,
      tavilyCreditsUsed: 0,
    };
  } catch {
    return null;
  }
}

function setCachedResearch(ideaName, data) {
  // Anti Cache Poisoning: wajib >= 1 sumber Tavily DAN minimal 4 dari 6 kriteria terisi
  if (
    !data ||
    !Array.isArray(data.tavilySources) ||
    data.tavilySources.length < 1 ||
    !data.extraction ||
    data.extraction.validCount < 4
  ) {
    return;
  }

  try {
    const entries = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        try {
          const item = JSON.parse(window.localStorage.getItem(k) || "{}");
          entries.push({ key: k, savedAt: Number(item.savedAt) || 0 });
        } catch {
          entries.push({ key: k, savedAt: 0 });
        }
      }
    }

    const targetKey = getCacheKey(ideaName);
    const others = entries.filter((e) => e.key !== targetKey);
    if (others.length >= CACHE_MAX_ENTRIES) {
      others.sort((a, b) => a.savedAt - b.savedAt);
      const toRemove = others.slice(0, others.length - CACHE_MAX_ENTRIES + 1);
      toRemove.forEach((e) => window.localStorage.removeItem(e.key));
    }

    window.localStorage.setItem(
      targetKey,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch {
    // Abaikan diam-diam di mode Incognito / quota penuh
  }
}

async function fetchJsonWithTimeout(url, body, timeoutMs, externalSignal) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      const abortErr = new Error("Dibatalkan oleh pengguna.");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const err = new Error(
        json?.error?.message ||
          json?.error ||
          `Permintaan gagal (HTTP ${res.status}).`
      );
      err.status = res.status;
      err.code = res.status === 429 ? "RATE_LIMIT" : "HTTP_ERROR";
      throw err;
    }

    return json;
  } catch (err) {
    if (externalSignal?.aborted) {
      const abortErr = new Error("Dibatalkan oleh pengguna.");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    if (timedOut) {
      const timeoutErr = new Error("Waktu tunggu server habis (timeout). Coba lagi sebentar.");
      timeoutErr.code = "TIMEOUT";
      throw timeoutErr;
    }
    if (err?.name === "TypeError") {
      const netErr = new Error(
        "Tidak dapat terhubung ke server Worker (cek koneksi internet atau izin CORS origin)."
      );
      netErr.code = "NETWORK_OR_CORS";
      throw netErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

function buildExtractionPrompt(ideaName, tavilySources) {
  const sourcesText =
    tavilySources.length > 0
      ? tavilySources
          .map(
            (s, idx) =>
              `[${idx + 1}] ${s.title} | ${s.url}\nCuplikan: ${s.snippet}`
          )
          .join("\n\n")
      : "(Tidak ada sumber web yang ditemukan dari pencarian.)";

  return `Kamu adalah analis bisnis UMKM Indonesia yang objektif dan anti-halusinasi.
Tugasmu: ekstrak estimasi 6 kriteria untuk ide usaha "${ideaName}" di Indonesia berdasarkan sumber web berikut.

DAFTAR SUMBER WEB (penomoran 1-based):
${sourcesText}

ATURAN WAJIB:
1. Kembalikan HANYA objek JSON valid tanpa teks tambahan atau markdown.
2. Gunakan kunci persis: "C1", "C2", "C3", "C4", "C5", "C6".
3. Format setiap kriteria:
   { "value": <number|null>, "confidence": "high"|"medium"|"low", "reason": "<1 kalimat singkat bahasa Indonesia>", "sourceIndex": <integer 1..${tavilySources.length} atau null> }
4. Skala nilai wajib:
   - C1 (Modal Awal): Rupiah PENUH angka murni (contoh: 15000000, BUKAN 15 atau "15jt"). Harus > 0.
   - C2 (Margin Kotor): Persentase angka murni 0 sampai 100 (contoh: 45).
   - C3 (Permintaan Pasar): Skor 1 sampai 10 (10 = sangat tinggi).
   - C4 (Persaingan): Skor 1 sampai 10 (10 = sangat ketat/brutal).
   - C5 (Jam Kerja per Minggu): Angka jam 1 sampai 168 (contoh: 42).
   - C6 (Hambatan Masuk): Skor 1 sampai 10 (10 = sangat sulit).
5. ATURAN SUMBER (ANTI-HALUSINASI):
   - Isi "sourceIndex" dengan nomor integer 1 sampai ${tavilySources.length} HANYA jika angkanya benar-benar didukung oleh sumber bernomor tersebut.
   - Jika tidak ada di sumber web, isi "sourceIndex": null dan "confidence": "low".
   - Jika benar-benar tidak bisa diestimasi secara masuk akal, isi "value": null.`;
}

const GEMINI_PRIMARY_MODEL = "gemini-3.8-flash";
const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const GROQ_PRIMARY_MODEL = "openai/gpt-oss-120b";

export function isPlaceholderIdeaName(rawName) {
  const clean = String(rawName || "").trim();
  if (clean.length < 3) return true;
  if (/^ide(\s+usaha)?\s*#?\s*([a-e]|[1-5])$/i.test(clean)) return true;
  return false;
}

async function callGemini(prompt, signal, model = GEMINI_PRIMARY_MODEL) {
  const data = await fetchJsonWithTimeout(
    `${WORKER_BASE_URL}/api/gemini`,
    {
      model,
      payload: {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      },
    },
    LLM_TIMEOUT_MS,
    signal
  );

  const rawText = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p?.text || "")
    .join("\n");
  const parsed = extractJsonSafely(rawText);
  if (!parsed) {
    throw new Error(`Respons Gemini (${model}) tidak berupa JSON yang valid.`);
  }
  return parsed;
}

async function callGroq(prompt, signal, model = GROQ_PRIMARY_MODEL) {
  const data = await fetchJsonWithTimeout(
    `${WORKER_BASE_URL}/api/groq`,
    {
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Kamu adalah analis bisnis UMKM Indonesia yang hanya mengembalikan JSON murni sesuai skema.",
        },
        { role: "user", content: prompt },
      ],
    },
    LLM_TIMEOUT_MS,
    signal
  );

  const rawText = data?.choices?.[0]?.message?.content;
  const parsed = extractJsonSafely(rawText);
  if (!parsed) {
    throw new Error(`Respons Groq (${model}) tidak berupa JSON yang valid.`);
  }
  return parsed;
}

export async function researchBusinessIdea(
  ideaName,
  { forceRefresh = false, signal, onStage } = {}
) {
  const cleanName = String(ideaName || "").trim();
  if (isPlaceholderIdeaName(cleanName)) {
    const err = new Error(
      "Tulis nama ide usaha yang nyata dulu (minimal 3 huruf, bukan placeholder seperti 'Ide Usaha A')."
    );
    err.code = "INVALID_NAME";
    throw err;
  }

  if (!forceRefresh) {
    const cached = getCachedResearch(cleanName);
    if (cached) {
      onStage?.("cache_hit");
      return cached;
    }
  }

  // Tahap 1: Tavily Search (tepat 1 kredit — search_depth: "basic", max_results: 5)
  onStage?.("tavily");
  const tavilyJson = await fetchJsonWithTimeout(
    `${WORKER_BASE_URL}/api/tavily`,
    {
      query: `modal awal margin keuntungan peluang persaingan usaha ${cleanName} Indonesia`,
      search_depth: "basic",
      max_results: 5,
    },
    TAVILY_TIMEOUT_MS,
    signal
  );

  const rawResults = Array.isArray(tavilyJson?.results) ? tavilyJson.results : [];
  const tavilySources = rawResults
    .map((item) => {
      const safeUrl = sanitizeUrl(item?.url);
      if (!safeUrl) return null;
      return {
        title:
          typeof item?.title === "string" && item.title.trim()
            ? item.title.trim()
            : extractDomain(safeUrl) || "Sumber Web",
        url: safeUrl,
        domain: extractDomain(safeUrl),
        snippet:
          typeof item?.content === "string"
            ? item.content.replace(/\s+/g, " ").trim().slice(0, 320)
            : "",
      };
    })
    .filter(Boolean)
    .slice(0, 5);

  // Tahap 2: Ekstraksi LLM
  onStage?.("llm");
  const prompt = buildExtractionPrompt(cleanName, tavilySources);

  let rawParsed = null;
  let providerUsed = "primary";

  try {
    rawParsed = await callGemini(prompt, signal, GEMINI_PRIMARY_MODEL);
  } catch (geminiPrimaryErr) {
    if (geminiPrimaryErr?.name === "AbortError") throw geminiPrimaryErr;
    try {
      onStage?.("llm");
      providerUsed = "primary-fallback";
      rawParsed = await callGemini(prompt, signal, GEMINI_FALLBACK_MODEL);
    } catch (geminiLiteErr) {
      if (geminiLiteErr?.name === "AbortError") throw geminiLiteErr;
      try {
        onStage?.("llm_fallback");
        providerUsed = "secondary-fallback";
        rawParsed = await callGroq(prompt, signal, GROQ_PRIMARY_MODEL);
      } catch (groqErr) {
        if (groqErr?.name === "AbortError") throw groqErr;
        console.warn("[research] All extraction providers failed:", {
          primary: geminiPrimaryErr?.message,
          lite: geminiLiteErr?.message,
          fallback: groqErr?.message,
        });
        const combined = new Error(
          "Layanan riset otomatis sedang sibuk atau tidak merespons. Silakan coba lagi sebentar atau isi angka secara manual."
        );
        combined.code =
          groqErr?.code === "RATE_LIMIT" || geminiPrimaryErr?.code === "RATE_LIMIT"
            ? "RATE_LIMIT"
            : groqErr?.code || geminiPrimaryErr?.code || "ALL_PROVIDERS_FAILED";
        throw combined;
      }
    }
  }

  const extraction = validateExtractionResult(rawParsed, tavilySources);

  const result = {
    ideaName: cleanName,
    providerUsed,
    fromCache: false,
    tavilyCreditsUsed: 1,
    fetchedAt: new Date().toISOString(),
    tavilySources,
    extraction,
  };

  setCachedResearch(cleanName, result);
  return result;
}
