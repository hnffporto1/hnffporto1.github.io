/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 * Unauthorized copying, mirroring, framing, or redistribution is strictly prohibited.
 */

import { WORKER_BASE_URL } from "./config.js";
import { CRITERIA, MANUAL_VALIDATION_DATASET, validateCriterionValue } from "./criteria.js";
import {
  parseIndonesianNumber,
  formatIndonesianNumber,
  formatCriterionValue,
} from "./parser.js";
import {
  buildPairwiseMatrix,
  calculateAHP,
  sliderToSaaty,
  saatyToSlider,
} from "./ahp.js";
import { calculateTOPSIS, normalizeWeights } from "./topsis.js";
import {
  PRIORITY_PRESETS,
  SANTAI_CHIPS,
  QUICK_EXAMPLES,
  PRECISION_CASE_STUDIES,
} from "./presets.js";
import { researchBusinessIdea, isPlaceholderIdeaName } from "./research.js";
import { sanitizeUrl } from "./research-validator.js";
import { renderShareCardCanvas } from "./share-card.js";
import { playTap, playStep, playReveal } from "./sound-fx.js";

const MIN_ALTERNATIVES = 2;
const MAX_ALTERNATIVES = 5;
const BALANCED_PRESET =
  PRIORITY_PRESETS.find((p) => p.id === "seimbang") || PRIORITY_PRESETS[3];

const SANTAI_MICRO_HINTS = Object.freeze({
  C1: "Perkiraan duit awal sampai usaha siap jalan.",
  C2: "Persentase untung sebelum biaya operasional.",
  C3: "Seberapa banyak orang yang butuh/nyari produk ini?",
  C4: "Seberapa padat pesaing di sekitarmu?",
  C5: "Total jam yang perlu kamu luangkan per minggu.",
  C6: "Seberapa ribet izin, alat, atau skill awalnya?",
});

let altSeq = 1;
let activeRunId = 0;
let scrollRevealObserver = null;
let researchAbortController = null;
let countUpRafId = null;
let parallaxRafId = null;
let exampleSpinDeg = 0;
const QUICK_EXAMPLE_BATCH_SIZE = 3;

function createEmptyEvidence() {
  const ev = {};
  for (const c of CRITERIA) ev[c.id] = "";
  return ev;
}

function createEmptyEvidenceMeta() {
  const meta = {};
  for (const c of CRITERIA) meta[c.id] = null;
  return meta;
}

function createBlankIdea() {
  return {
    id: `alt-${altSeq++}`,
    name: "",
    values: { C1: "", C2: "0", C3: "0", C4: "0", C5: "0", C6: "0" },
    evidence: createEmptyEvidence(),
    evidenceMeta: createEmptyEvidenceMeta(),
    showEvidence: false,
  };
}

function createEmptyWorkspace(mode) {
  return {
    mode,
    step: 1,
    prioritySource: "seimbang",
    alternatives: [createBlankIdea(), createBlankIdea()],
    pairwiseUpper: { ...BALANCED_PRESET.pairwiseUpper },
    isSampleLoaded: false,
    hasResult: false,
    lastAHP: null,
    lastTOPSIS: null,
    lastWhatIfTOPSIS: null,
    lastParsedAlternatives: null,
    whatIfRawWeights: null,
    focusedAltIndex: 0,
    activeScenarioId: null,
    currentBatchIndex: 0,
    pendingExampleId: null,
    pendingPrecisionCaseId: null,
  };
}

const state = {
  mode: "santai",
  workspaces: {
    santai: createEmptyWorkspace("santai"),
    teliti: createEmptyWorkspace("teliti"),
  },
  researchLoadingAltId: null,
  pendingResearch: null, // { originMode, originIdeaId, result }
  shareAssets: null,
};

function getActiveWorkspace() {
  return state.workspaces[state.mode];
}

const els = {
  siteHeader: document.getElementById("site-header"),
  btnModeSantai: document.getElementById("btn-mode-santai"),
  btnModeTeliti: document.getElementById("btn-mode-teliti"),
  heroSantai: document.getElementById("hero-santai"),
  heroTeliti: document.getElementById("hero-teliti"),
  quickExamplesContainer: document.getElementById("quick-examples-container"),
  btnRandomExample: document.getElementById("btn-random-example"),
  iconRefreshExample: document.getElementById("icon-refresh-example"),
  exampleBatchIndicator: document.getElementById("example-batch-indicator"),
  exampleApplyStatus: document.getElementById("example-apply-status"),
  btnApplyExample: document.getElementById("btn-apply-example"),
  precisionCasesGrid: document.getElementById("precision-cases-grid"),
  precisionCaseMeta: document.getElementById("precision-case-meta"),
  btnApplyPrecisionCase: document.getElementById("btn-apply-precision-case"),
  stepper: document.querySelector(".stepper"),
  stepNavItems: Array.from(document.querySelectorAll("[data-step-nav]")),
  globalAlert: document.getElementById("global-alert-banner"),
  panel1: document.getElementById("panel-step-1"),
  panel2: document.getElementById("panel-step-2"),
  panel3: document.getElementById("panel-step-3"),
  step1Desc: document.getElementById("step1-desc"),
  step2Heading: document.getElementById("step2-heading"),
  step2Desc: document.getElementById("step2-desc"),
  sampleNotice: document.getElementById("sample-notice"),
  altContainer: document.getElementById("alternatives-container"),
  altCountLabel: document.getElementById("alt-count-label"),
  btnAddAlt: document.getElementById("btn-add-alt"),
  btnResetAll: document.getElementById("btn-reset-all"),
  btnNextStep2: document.getElementById("btn-next-step-2"),
  btnBackStep1: document.getElementById("btn-back-step-1"),
  btnRestartStep2: document.getElementById("btn-restart-step-2"),
  btnResetAhp: document.getElementById("btn-reset-ahp"),
  btnRunDuel: document.getElementById("btn-run-duel"),
  viewSantaiPriorities: document.getElementById("view-santai-priorities"),
  customPriorityBanner: document.getElementById("custom-priority-banner"),
  presetCardsContainer: document.getElementById("preset-cards-container"),
  santaiCrProof: document.getElementById("santai-cr-proof"),
  viewTelitiAhp: document.getElementById("view-teliti-ahp"),
  ahpMetricsBar: document.getElementById("ahp-metrics-bar"),
  ahpCrBanner: document.getElementById("ahp-cr-banner"),
  ahpPairsContainer: document.getElementById("ahp-pairs-container"),
  ahpWeightsBars: document.getElementById("ahp-weights-bars"),
  processExpanded: document.getElementById("process-expanded"),
  processCollapsed: document.getElementById("process-collapsed"),
  processTimerLabel: document.getElementById("process-timer-label"),
  btnToggleProcLog: document.getElementById("btn-toggle-proc-log"),
  btnBackStep2: document.getElementById("btn-back-step-2"),
  btnEditInput: document.getElementById("btn-edit-input"),
  btnRestartStep3: document.getElementById("btn-restart-step-3"),
  btnRerunDuel: document.getElementById("btn-rerun-duel"),
  resultsWrapper: document.getElementById("results-wrapper"),
  resultCrNotice: document.getElementById("result-cr-notice"),
  winnerCardSlot: document.getElementById("winner-card-slot"),
  runnersGrid: document.getElementById("runners-grid"),
  svgChartContainer: document.getElementById("svg-chart-container"),
  chartInfoStrip: document.getElementById("chart-info-strip"),
  whatIfStatusPill: document.getElementById("whatif-status-pill"),
  whatIfSliders: document.getElementById("whatif-sliders"),
  whatIfRanking: document.getElementById("whatif-ranking"),
  btnResetWhatIf: document.getElementById("btn-reset-whatif"),
  formulaAccordions: document.getElementById("formula-accordions"),
  evidencePanelList: document.getElementById("evidence-panel-list"),
  btnCopySummary: document.getElementById("btn-copy-summary"),
  subnavLinks: Array.from(document.querySelectorAll("[data-spy-link]")),
  btnBackToTop: document.getElementById("btn-back-to-top"),
  toastContainer: document.getElementById("toast-container"),
  researchModal: document.getElementById("research-modal"),
  researchModalTitle: document.getElementById("research-modal-title"),
  researchModalBody: document.getElementById("research-modal-body"),
  btnCloseResearchModal: document.getElementById("btn-close-research-modal"),
  btnCancelResearch: document.getElementById("btn-cancel-research"),
  btnApplyResearch: document.getElementById("btn-apply-research"),
  btnOpenShareModal: document.getElementById("btn-open-share-modal"),
  btnShareNewIdea: document.getElementById("btn-share-new-idea"),
  shareModal: document.getElementById("share-modal"),
  btnCloseShareModal: document.getElementById("btn-close-share-modal"),
  shareLoading: document.getElementById("share-loading"),
  sharePreviewContent: document.getElementById("share-preview-content"),
  shareCardImg: document.getElementById("share-card-img"),
  shareCaptionPreview: document.getElementById("share-caption-preview"),
  btnShareNative: document.getElementById("btn-share-native"),
  btnShareDownload: document.getElementById("btn-share-download"),
  btnShareCopyCaption: document.getElementById("btn-share-copy-caption"),
};

/* ============================================================
   SLOW-CAMOUFLAGE SLIDERS & 2-WAY CHIP SYNC
   ============================================================ */
const SLIDER_BASE_COLOR = "var(--slider-base, rgba(148, 163, 184, 0.24))";

const SLIDER_PALETTES = Object.freeze({
  pairwise: [
    { pos: 0, rgb: [217, 56, 30] },
    { pos: 0.25, rgb: [219, 39, 119] },
    { pos: 0.5, rgb: [79, 70, 229] },
    { pos: 0.75, rgb: [37, 99, 235] },
    { pos: 1, rgb: [15, 118, 110] },
  ],
  benefit: [
    { pos: 0, rgb: [217, 56, 30] },
    { pos: 0.5, rgb: [217, 119, 6] },
    { pos: 1, rgb: [4, 120, 87] },
  ],
  cost: [
    { pos: 0, rgb: [4, 120, 87] },
    { pos: 0.5, rgb: [37, 99, 235] },
    { pos: 1, rgb: [225, 29, 72] },
  ],
  weight: [
    { pos: 0, rgb: [2, 132, 199] },
    { pos: 0.5, rgb: [124, 58, 237] },
    { pos: 1, rgb: [217, 56, 30] },
  ],
});

function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

function interpolatePaletteColor(stops, t) {
  const clamped = Math.min(1, Math.max(0, t));
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (clamped >= a.pos && clamped <= b.pos) {
      const localT = b.pos === a.pos ? 0 : (clamped - a.pos) / (b.pos - a.pos);
      const rgb = [
        a.rgb[0] + (b.rgb[0] - a.rgb[0]) * localT,
        a.rgb[1] + (b.rgb[1] - a.rgb[1]) * localT,
        a.rgb[2] + (b.rgb[2] - a.rgb[2]) * localT,
      ];
      return {
        hex: rgbToHex(rgb),
        glow: `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, 0.22)`,
      };
    }
  }
  const last = stops[stops.length - 1];
  return {
    hex: rgbToHex(last.rgb),
    glow: `rgba(${last.rgb[0]}, ${last.rgb[1]}, ${last.rgb[2]}, 0.22)`,
  };
}

function updateSliderVisual(inputEl) {
  if (!inputEl) return;
  const kind = inputEl.dataset.sliderKind || "weight";
  const min = Number(inputEl.min ?? 0);
  const max = Number(inputEl.max ?? 100);
  const val = Number(inputEl.value ?? min);

  // Neutral grey state saat nilai 0 untuk slider C2 (benefit) & C5 (cost)
  if ((kind === "benefit" || kind === "cost") && val <= 0) {
    inputEl.style.setProperty("--thumb-color", "#94a3b8");
    inputEl.style.setProperty("--thumb-glow", "rgba(148, 163, 184, 0.20)");
    inputEl.style.setProperty("--track-bg", SLIDER_BASE_COLOR);
    return;
  }

  const stops = SLIDER_PALETTES[kind] || SLIDER_PALETTES.weight;
  const t = max === min ? 0.5 : Math.min(1, Math.max(0, (val - min) / (max - min)));
  const pct = t * 100;
  const { hex: thumbColor, glow: thumbGlow } = interpolatePaletteColor(stops, t);

  let trackBg = "";
  if (kind === "pairwise") {
    if (Math.abs(pct - 50) < 0.01) {
      trackBg = `linear-gradient(90deg, ${SLIDER_BASE_COLOR} 0%, ${SLIDER_BASE_COLOR} 49.2%, #4f46e5 49.2%, #4f46e5 50.8%, ${SLIDER_BASE_COLOR} 50.8%, ${SLIDER_BASE_COLOR} 100%)`;
    } else if (pct < 50) {
      const midStop = pct < 25 ? `, #db2777 25%` : "";
      trackBg = `linear-gradient(90deg, ${SLIDER_BASE_COLOR} 0%, ${SLIDER_BASE_COLOR} ${pct.toFixed(2)}%, ${thumbColor} ${pct.toFixed(2)}%${midStop}, #4f46e5 50%, ${SLIDER_BASE_COLOR} 50%, ${SLIDER_BASE_COLOR} 100%)`;
    } else {
      const midStop = pct > 75 ? `, #2563eb 75%` : "";
      trackBg = `linear-gradient(90deg, ${SLIDER_BASE_COLOR} 0%, ${SLIDER_BASE_COLOR} 50%, #4f46e5 50%${midStop}, ${thumbColor} ${pct.toFixed(2)}%, ${SLIDER_BASE_COLOR} ${pct.toFixed(2)}%, ${SLIDER_BASE_COLOR} 100%)`;
    }
    const pairCard = inputEl.closest(".pair-card");
    if (pairCard) pairCard.style.setProperty("--thumb-color", thumbColor);
  } else {
    const c0 = rgbToHex(stops[0].rgb);
    const cMid = rgbToHex(stops[1].rgb);
    if (t <= 0.5) {
      trackBg = `linear-gradient(90deg, ${c0} 0%, ${thumbColor} ${pct.toFixed(2)}%, ${SLIDER_BASE_COLOR} ${pct.toFixed(2)}%, ${SLIDER_BASE_COLOR} 100%)`;
    } else {
      trackBg = `linear-gradient(90deg, ${c0} 0%, ${cMid} 50%, ${thumbColor} ${pct.toFixed(2)}%, ${SLIDER_BASE_COLOR} ${pct.toFixed(2)}%, ${SLIDER_BASE_COLOR} 100%)`;
    }
  }

  inputEl.style.setProperty("--thumb-color", thumbColor);
  inputEl.style.setProperty("--thumb-glow", thumbGlow);
  inputEl.style.setProperty("--track-bg", trackBg);
}

function syncAllSliderVisuals(scopeEl = document) {
  scopeEl.querySelectorAll('input[type="range"].smooth-slider').forEach(updateSliderVisual);
}

/**
 * Sinkronisasi 2 arah in-place untuk seluruh chip auto-fill (C1, C3, C4, C5, C6)
 * dan kartu Gaya Main Step 2 tanpa me-re-render DOM (anti-hilang fokus input!).
 */
function syncAllQuickChips(scopeEl = document) {
  const ws = getActiveWorkspace();
  const cards =
    scopeEl && typeof scopeEl.matches === "function" && scopeEl.matches("[data-alt-card]")
      ? [scopeEl]
      : Array.from(scopeEl.querySelectorAll("[data-alt-card]"));

  cards.forEach((card) => {
    const altId = card.dataset.altCard;
    const alt = ws.alternatives.find((a) => a.id === altId);
    if (!alt) return;

    const critIds = ["C1", "C3", "C4", "C5", "C6"];
    for (const critId of critIds) {
      const chips = card.querySelectorAll(`[data-chip-alt="${altId}"][data-chip-crit="${critId}"]`);
      if (chips.length === 0) continue;

      const parsed = parseIndonesianNumber(alt.values[critId]);
      const numericVal = parsed.ok && parsed.value > 0 ? parsed.value : null;

      chips.forEach((chip) => {
        const chipParsed = parseIndonesianNumber(chip.dataset.chipVal);
        const isMatch =
          numericVal !== null &&
          chipParsed.ok &&
          Math.abs(numericVal - chipParsed.value) < 1e-6;
        chip.classList.toggle("is-active", isMatch);
        chip.setAttribute("aria-pressed", String(isMatch));
      });
    }
  });

  // Sinkronisasi kartu Gaya Main Step 2 pada Mode Santai
  if (state.mode === "santai") {
    scopeEl.querySelectorAll("[data-preset-id]").forEach((card) => {
      const active = ws.prioritySource === card.dataset.presetId;
      card.classList.toggle("is-selected", active);
      card.setAttribute("aria-pressed", String(active));
    });
  }
}

/* ============================================================
   UTILITIES: MOTION, PARALLAX, MODALS, HEADER, TOAST, SCROLL-SPY
   ============================================================ */
function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function cancelScoreCountUp() {
  if (countUpRafId !== null) {
    cancelAnimationFrame(countUpRafId);
    countUpRafId = null;
  }
}

function animateScoreCountUp(el, targetPct) {
  cancelScoreCountUp();
  if (!el) return;
  const safeTarget = Number.isFinite(targetPct) ? Math.max(0, Math.min(100, targetPct)) : 0;
  if (prefersReducedMotion()) {
    el.textContent = `${formatIndonesianNumber(safeTarget, 1, 1)}%`;
    return;
  }

  const durationMs = 620;
  const startTime = performance.now();
  el.textContent = "0,0%";

  const tick = (now) => {
    const p = Math.min(1, (now - startTime) / durationMs);
    const eased = 1 - Math.pow(1 - p, 3);
    const current = safeTarget * eased;
    el.textContent = `${formatIndonesianNumber(current, 1, 1)}%`;
    if (p < 1) {
      countUpRafId = requestAnimationFrame(tick);
    } else {
      el.textContent = `${formatIndonesianNumber(safeTarget, 1, 1)}%`;
      countUpRafId = null;
    }
  };
  countUpRafId = requestAnimationFrame(tick);
}

function triggerStaggerIn(container, selector) {
  if (!container || prefersReducedMotion()) return;
  const items = Array.from(container.querySelectorAll(selector));
  if (items.length === 0) return;
  items.forEach((item, idx) => {
    item.style.setProperty("--stagger-i", String(Math.min(idx, 8)));
    item.classList.remove("stagger-in");
  });
  void container.offsetWidth;
  items.forEach((item) => item.classList.add("stagger-in"));
}

function updateAuroraParallax() {
  parallaxRafId = null;
  const docEl = document.documentElement;
  const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
  const progress = Math.min(1, Math.max(0, (window.scrollY || window.pageYOffset || 0) / maxScroll));
  docEl.style.setProperty("--scroll-progress", progress.toFixed(4));

  if (prefersReducedMotion()) {
    docEl.style.setProperty("--parallax-shift", "0px");
    return;
  }
  const shift = ((progress * 2 - 1) * 24).toFixed(2);
  docEl.style.setProperty("--parallax-shift", `${shift}px`);
}

function scheduleParallaxUpdate() {
  if (parallaxRafId !== null) return;
  parallaxRafId = requestAnimationFrame(updateAuroraParallax);
}

function snapScrollMotionToCurrent() {
  if (parallaxRafId !== null) {
    cancelAnimationFrame(parallaxRafId);
    parallaxRafId = null;
  }
  updateAuroraParallax();
  updateScrollSpyAndBackToTop();
}

function scrollToStepperPinpoint(behavior = "instant") {
  const stepperEl = els.stepper;
  if (!stepperEl) return;
  const headerH = els.siteHeader ? els.siteHeader.getBoundingClientRect().height : 64;
  const stepperTop = stepperEl.getBoundingClientRect().top + window.scrollY;
  const targetY = Math.max(0, Math.round(stepperTop - headerH - 14));
  window.scrollTo({ top: targetY, behavior });
}

function openModalEl(modalEl) {
  if (!modalEl) return;
  modalEl.removeAttribute("inert");
  modalEl.setAttribute("aria-hidden", "false");
  modalEl.classList.add("is-open");
}

function closeModalEl(modalEl) {
  if (!modalEl) return;
  modalEl.classList.remove("is-open");
  modalEl.setAttribute("aria-hidden", "true");
  modalEl.setAttribute("inert", "");
}

function syncHeaderHeight() {
  if (!els.siteHeader) return;
  const h = Math.ceil(els.siteHeader.getBoundingClientRect().height);
  document.documentElement.style.setProperty("--header-h", `${h}px`);
}

function showToast(message) {
  const item = document.createElement("div");
  item.className = "toast-item";
  item.textContent = message;
  els.toastContainer.appendChild(item);
  window.setTimeout(() => {
    item.style.opacity = "0";
    item.style.transition = "opacity 220ms ease";
    window.setTimeout(() => item.remove(), 240);
  }, 2800);
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatRatio(val) {
  if (Math.abs(val - 1) < 1e-6) return "1";
  if (val > 1) return `${Math.round(val)}`;
  return `1/${Math.round(1 / val)}`;
}

function describeSaatyComparison(left, right, val) {
  if (Math.abs(val - 1) < 1e-6) return "Sama penting (1 : 1)";
  if (val > 1) return `${left.shortName} ${Math.round(val)}× lebih penting`;
  return `${right.shortName} ${Math.round(1 / val)}× lebih penting`;
}

function getMarginLabel(pct) {
  if (pct <= 0) return "";
  if (pct < 25) return "Tipis";
  if (pct < 55) return "Sehat";
  return "Tebal";
}

function formatSantaiReadout(crit, rawValue) {
  const parsed = parseIndonesianNumber(rawValue);
  if (!parsed.ok || parsed.value <= 0) {
    if (crit.id === "C1") return "Rp 0";
    if (crit.id === "C2") return "0%";
    if (crit.id === "C5") return "0 jam";
    return "0 / 10";
  }
  if (crit.id === "C2") {
    const label = getMarginLabel(parsed.value);
    return `${formatIndonesianNumber(parsed.value, 1)}%${label ? ` • ${label}` : ""}`;
  }
  return formatCriterionValue(crit, parsed.value);
}

function revealVisibleBottomItems() {
  const scrollBottom = window.innerHeight + (window.scrollY || window.pageYOffset || 0);
  const docHeight = document.documentElement.scrollHeight;
  if (scrollBottom < docHeight - 40) return;

  document
    .querySelectorAll(".reveal-item:not(.is-revealed), .scroll-reveal:not(.is-revealed)")
    .forEach((el) => {
      if (el.offsetParent === null) return;
      el.classList.add("is-revealed");
      scrollRevealObserver?.unobserve(el);
    });
}

function refreshScrollReveal() {
  const targets = Array.from(document.querySelectorAll(".reveal-item, .scroll-reveal"));
  if (targets.length === 0) return;

  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
    targets.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  if (scrollRevealObserver) scrollRevealObserver.disconnect();

  scrollRevealObserver = new IntersectionObserver(
    (entries) => {
      let visibleIdx = 0;
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const delayMs = Math.min(visibleIdx * 65, 260);
          entry.target.style.setProperty("--reveal-delay", `${delayMs}ms`);
          entry.target.classList.add("is-revealed");
          scrollRevealObserver.unobserve(entry.target);
          visibleIdx++;
        }
      });
    },
    { threshold: 0.01, rootMargin: "0px 0px -6% 0px" }
  );

  let immediateIdx = 0;
  targets.forEach((el) => {
    if (el.classList.contains("is-revealed")) return;
    if (el.offsetParent === null) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      const delayMs = Math.min(immediateIdx * 55, 220);
      el.style.setProperty("--reveal-delay", `${delayMs}ms`);
      el.classList.add("is-revealed");
      immediateIdx++;
    } else {
      scrollRevealObserver.observe(el);
    }
  });

  revealVisibleBottomItems();
}

function updateScrollSpyAndBackToTop() {
  const y = window.scrollY || window.pageYOffset;
  els.btnBackToTop.classList.toggle("is-visible", y > 260);
  revealVisibleBottomItems();

  const ws = getActiveWorkspace();
  if (ws.step !== 3 || els.resultsWrapper.classList.contains("hidden")) return;

  const headerH = parseInt(
    getComputedStyle(document.documentElement).getPropertyValue("--header-h") || "64",
    10
  );
  const offset = headerH + 84;
  const sections = ["sec-ringkasan", "sec-visual", "sec-whatif", "sec-rumus", "sec-bukti"];
  let currentId = sections[0];

  for (const id of sections) {
    const sec = document.getElementById(id);
    if (!sec) continue;
    if (sec.getBoundingClientRect().top <= offset) {
      currentId = id;
    }
  }

  els.subnavLinks.forEach((link) => {
    link.classList.toggle("is-active", link.dataset.spyLink === currentId);
  });
}

/* ============================================================
   VALIDATION & AHP COMPUTATION (WORKSPACE-SCOPED)
   ============================================================ */
function computeWorkspaceAHP(ws = getActiveWorkspace()) {
  const matrix = buildPairwiseMatrix(CRITERIA.length, ws.pairwiseUpper);
  const ahp = calculateAHP(matrix);
  ws.lastAHP = ahp;
  return ahp;
}

function validateWorkspaceAlternatives(ws = getActiveWorkspace()) {
  const hardErrors = [];
  const rangeWarnings = [];
  const fieldErrors = {};
  const incompleteIds = new Set();
  const parsedAlternatives = [];

  if (ws.alternatives.length < MIN_ALTERNATIVES) {
    hardErrors.push("Minimal harus ada 2 ide usaha untuk dibandingkan.");
  }

  ws.alternatives.forEach((alt, idx) => {
    const cleanName = alt.name.trim();
    const label = cleanName || `Ide Usaha #${idx + 1}`;
    const numericValues = [];
    fieldErrors[alt.id] = {};

    if (cleanName.length < 2) {
      hardErrors.push(`Ide #${idx + 1}: isi nama ide usaha minimal 2 huruf.`);
      incompleteIds.add(alt.id);
    }

    CRITERIA.forEach((c) => {
      const raw = alt.values[c.id];
      const parsed = parseIndonesianNumber(raw);

      if (!parsed.ok) {
        fieldErrors[alt.id][c.id] = parsed.error;
        hardErrors.push(`${label} — ${c.id} (${c.name}): ${parsed.error}`);
        incompleteIds.add(alt.id);
        numericValues.push(NaN);
        return;
      }

      // Semua kriteria wajib > 0 untuk dapat diadu secara valid
      if (parsed.value <= 0) {
        const msg = `${c.id} (${c.name}) belum diisi (harus > 0).`;
        fieldErrors[alt.id][c.id] = msg;
        hardErrors.push(`${label} — ${msg}`);
        incompleteIds.add(alt.id);
        numericValues.push(parsed.value);
        return;
      }

      const range = validateCriterionValue(c, parsed.value);
      if (!range.ok) {
        fieldErrors[alt.id][c.id] = range.reason;
        rangeWarnings.push(`${label} — ${range.reason}`);
      }

      numericValues.push(parsed.value);
    });

    parsedAlternatives.push({
      id: alt.id,
      name: label,
      values: numericValues,
      evidence: { ...alt.evidence },
      evidenceMeta: { ...(alt.evidenceMeta || {}) },
    });
  });

  return { hardErrors, rangeWarnings, fieldErrors, incompleteIds, parsedAlternatives };
}

function renderGlobalAlert(hardErrors = [], rangeWarnings = [], ahp = null) {
  const items = [];
  hardErrors.forEach((e) => items.push(`Wajib diperbaiki: ${e}`));
  rangeWarnings.forEach((w) => items.push(`Luar Rentang Wajar: ${w}`));
  if (ahp && !ahp.isConsistent) {
    items.push(
      `⚠️ Tidak Konsisten (CR = ${formatIndonesianNumber(ahp.cr, 4, 4)} ≥ 0,10) — Disarankan perbaiki perbandingan AHP di Langkah 2.`
    );
  }

  if (items.length === 0) {
    els.globalAlert.classList.add("hidden");
    els.globalAlert.innerHTML = "";
    return;
  }

  els.globalAlert.classList.remove("hidden");
  els.globalAlert.innerHTML = `
    <strong>${hardErrors.length > 0 ? "Lengkapi Input Sebelum Lanjut" : "Banner Peringatan Luar Rentang / Konsistensi"} (${items.length})</strong>
    <ul>${items.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>
  `;
}

/* ============================================================
   ISOLATED MODE SWITCHING & STEP NAVIGATION
   ============================================================ */
function updateStepperVisual(stepNum) {
  els.stepNavItems.forEach((item) => {
    const n = Number(item.dataset.stepNav);
    const active = n === stepNum;
    item.classList.toggle("is-active", active);
    item.classList.toggle("is-done", n < stepNum);
    if (active) {
      item.setAttribute("aria-current", "step");
    } else {
      item.removeAttribute("aria-current");
    }
  });
}

function setActivePanel(stepNum, { scrollMode = "stepper", stagger = false } = {}) {
  cancelScoreCountUp();
  const ws = getActiveWorkspace();
  ws.step = stepNum;
  [els.panel1, els.panel2, els.panel3].forEach((panel, idx) => {
    const active = idx + 1 === stepNum;
    panel.classList.toggle("hidden", !active);
    panel.classList.toggle("is-visible", active);
  });

  updateStepperVisual(stepNum);

  if (stepNum === 1) {
    renderAlternatives(new Set(), { immediateReveal: true });
    if (stagger) triggerStaggerIn(els.altContainer, ".duel-card");
  } else if (stepNum === 2) {
    renderStep2();
    if (stagger) {
      if (state.mode === "santai") {
        triggerStaggerIn(els.presetCardsContainer, ".preset-card");
      } else {
        triggerStaggerIn(els.ahpPairsContainer, ".pair-card");
      }
    }
  } else if (stepNum === 3 && ws.hasResult && ws.lastAHP && ws.lastTOPSIS && ws.lastParsedAlternatives) {
    els.processExpanded.classList.add("hidden");
    els.processCollapsed.classList.remove("hidden");
    els.resultsWrapper.classList.remove("hidden");
    renderFullResults(ws.lastAHP, ws.lastTOPSIS, ws.lastParsedAlternatives, { animateReveal: false });
    if (stagger) triggerStaggerIn(els.runnersGrid, ".runner-card");
  }

  syncAllQuickChips();
  syncAllSliderVisuals();

  if (scrollMode === "stepper") {
    scrollToStepperPinpoint("instant");
    snapScrollMotionToCurrent();
  } else if (scrollMode === "top") {
    window.scrollTo({ top: 0, behavior: "instant" });
    snapScrollMotionToCurrent();
  } else {
    scheduleParallaxUpdate();
  }

  refreshScrollReveal();
}

function setMode(nextMode) {
  if (state.mode === nextMode) return;
  cancelScoreCountUp();
  activeRunId++;
  playTap();
  state.mode = nextMode;

  document.documentElement.dataset.mode = nextMode;
  const isSantai = nextMode === "santai";

  els.btnModeSantai.classList.toggle("is-active", isSantai);
  els.btnModeSantai.setAttribute("aria-selected", String(isSantai));
  els.btnModeTeliti.classList.toggle("is-active", !isSantai);
  els.btnModeTeliti.setAttribute("aria-selected", String(!isSantai));

  els.heroSantai.classList.toggle("hidden", !isSantai);
  els.heroTeliti.classList.toggle("hidden", isSantai);
  els.btnResetAhp.classList.toggle("hidden", isSantai);
  els.viewSantaiPriorities.classList.toggle("hidden", !isSantai);
  els.viewTelitiAhp.classList.toggle("hidden", isSantai);

  els.step1Desc.textContent = isSantai
    ? "Bandingkan 2–4 ide usaha sekaligus. Geser angka sesuai perkiraanmu—tidak harus persis 100%."
    : "Isi angka presisi format Indonesia (mis. 15.000.000,5) untuk C1–C6 atau klik Minta AI Carikan Data.";

  els.step2Heading.textContent = isSantai
    ? "2. Pilih Gaya Mainmu"
    : "2. Pembobotan AHP Mode Presisi (15 Pasangan)";

  els.step2Desc.innerHTML = isSantai
    ? "Pilih gaya yang paling cocok dengan kondisimu sekarang—bobot di balik layar otomatis terhitung pakai rumus AHP valid."
    : "Atur 15 pasangan kriteria (skala Saaty 9–1–9). Sisi bawah matriks otomatis resiprokal (<code>1/a</code>) dengan live <code>CR</code>.";

  const ws = getActiveWorkspace();
  renderGlobalAlert([], [], ws.step >= 2 ? computeWorkspaceAHP(ws) : null);
  renderQuickExamples();
  renderPrecisionCases();
  renderAlternatives();
  renderStep2();
  syncHeaderHeight();
  setActivePanel(ws.step, {
    scrollMode: ws.step >= 2 ? "stepper" : "top",
    stagger: true,
  });
  syncAllQuickChips();
  syncAllSliderVisuals();
  showToast(
    isSantai
      ? "Mode Santai aktif (workspace terpisah)"
      : "Mode Presisi aktif (Focus Mode terpisah)"
  );
}

function goToStep(targetStep) {
  const ws = getActiveWorkspace();

  if (targetStep === 1) {
    activeRunId++;
    playTap();
    renderGlobalAlert([], [], null);
    setActivePanel(1, { scrollMode: "stepper", stagger: true });
    return;
  }

  if (targetStep === 2 && ws.step === 3) {
    activeRunId++;
    playTap();
    const ahp = computeWorkspaceAHP(ws);
    renderGlobalAlert([], [], ahp);
    setActivePanel(2, { scrollMode: "stepper", stagger: true });
    return;
  }

  const { hardErrors, rangeWarnings, incompleteIds } = validateWorkspaceAlternatives(ws);
  const ahp = computeWorkspaceAHP(ws);

  if (hardErrors.length > 0) {
    renderAlternatives(incompleteIds);
    renderGlobalAlert(hardErrors, rangeWarnings, null);
    showToast(
      "Lengkapi nama ide dan semua kriteria (C1–C6) dulu, atau klik Minta AI Carikan Data / Coba Contoh Cepat."
    );
    els.globalAlert.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  renderGlobalAlert([], rangeWarnings, targetStep >= 2 ? ahp : null);

  if (targetStep === 2) {
    activeRunId++;
    playStep();
    setActivePanel(2, { scrollMode: "stepper", stagger: true });
    return;
  }

  if (targetStep === 3) {
    startChoreographedCalculation();
  }
}

function resetActiveWorkspace() {
  cancelScoreCountUp();
  activeRunId++;
  playTap();
  const mode = state.mode;
  state.workspaces[mode] = createEmptyWorkspace(mode);
  renderGlobalAlert([], [], null);
  renderQuickExamples();
  renderPrecisionCases();
  renderAlternatives();
  renderStep2();
  setActivePanel(1, { scrollMode: "top", stagger: true });
  showToast(
    mode === "santai"
      ? "Workspace Mode Santai direset ke awal (kosong)"
      : "Workspace Mode Presisi direset ke awal (kosong)"
  );
}

/* ============================================================
   STEP 1 RENDERING (SANTAI & TELITI — BLANK INITIAL STATE)
   ============================================================ */
function getTotalExampleBatches() {
  return Math.max(1, Math.ceil(QUICK_EXAMPLES.length / QUICK_EXAMPLE_BATCH_SIZE));
}

function syncExampleApplyBar() {
  const ws = state.workspaces.santai;
  const selected = QUICK_EXAMPLES.find((e) => e.id === ws.pendingExampleId) || null;
  if (els.exampleApplyStatus) {
    if (selected) {
      els.exampleApplyStatus.innerHTML = `Terpilih: <strong>${escapeHtml(selected.label)}</strong>`;
    } else {
      els.exampleApplyStatus.textContent =
        "Pilih salah satu contoh di atas dulu, lalu masukkan ke form.";
    }
  }
  if (els.btnApplyExample) {
    els.btnApplyExample.disabled = !selected;
  }
}

function renderQuickExamples({ animateBatch = false } = {}) {
  const ws = state.workspaces.santai;
  const totalBatches = getTotalExampleBatches();
  const safeBatch = ((ws.currentBatchIndex % totalBatches) + totalBatches) % totalBatches;
  ws.currentBatchIndex = safeBatch;

  const start = safeBatch * QUICK_EXAMPLE_BATCH_SIZE;
  const batchItems = QUICK_EXAMPLES.slice(start, start + QUICK_EXAMPLE_BATCH_SIZE);

  if (els.exampleBatchIndicator) {
    els.exampleBatchIndicator.textContent = `${safeBatch + 1} / ${totalBatches}`;
  }

  els.quickExamplesContainer.innerHTML = batchItems
    .map((ex, idx) => {
      const isSelected = ws.pendingExampleId === ex.id;
      return `
        <button
          type="button"
          class="quick-example-chip ${isSelected ? "is-selected" : ""}"
          aria-pressed="${isSelected}"
          data-quick-ex="${ex.id}"
          data-chip-tone="${idx}"
        >
          ${escapeHtml(ex.label)}
        </button>
      `;
    })
    .join("");

  if (animateBatch && !prefersReducedMotion()) {
    els.quickExamplesContainer.classList.remove("is-batch-switching");
    void els.quickExamplesContainer.offsetWidth;
    els.quickExamplesContainer.classList.add("is-batch-switching");
  }

  syncExampleApplyBar();
}

function renderDirectionPill(crit) {
  if (crit.type === "BENEFIT") {
    return `<span class="dir-pill is-benefit">↑ Makin tinggi makin bagus</span>`;
  }
  return `<span class="dir-pill is-cost">↓ Makin kecil makin bagus</span>`;
}

function renderSantaiCardBody(alt, errMap) {
  const renderChipBlock = (critId, label, chips, extraControl = null) => {
    const crit = CRITERIA.find((c) => c.id === critId);
    const parsed = parseIndonesianNumber(alt.values[critId]);
    const numericVal = parsed.ok && parsed.value > 0 ? parsed.value : null;
    const displayText = formatSantaiReadout(crit, alt.values[critId]);
    const err = errMap[critId];

    const chipsHtml = chips
      .map((ch) => {
        const chParsed = parseIndonesianNumber(ch.value);
        const exactMatch =
          numericVal !== null &&
          chParsed.ok &&
          Math.abs(numericVal - chParsed.value) < 1e-6;
        return `
          <button
            type="button"
            class="chip-btn ${exactMatch ? "is-active" : ""}"
            aria-pressed="${exactMatch}"
            data-chip-alt="${alt.id}"
            data-chip-crit="${critId}"
            data-chip-val="${escapeHtml(ch.value)}"
          >
            ${escapeHtml(ch.label)}
          </button>
        `;
      })
      .join("");

    return `
      <div class="santai-block">
        <div class="santai-block-top">
          <div class="santai-title-wrap">
            <span>${escapeHtml(label)}</span>
            ${renderDirectionPill(crit)}
          </div>
          <span class="val-badge" data-readout="${alt.id}-${critId}">${escapeHtml(displayText)}</span>
        </div>
        <p class="micro-hint">${escapeHtml(SANTAI_MICRO_HINTS[critId] || "")}</p>
        <div class="chip-row">${chipsHtml}</div>
        ${extraControl || ""}
        ${err ? `<span class="field-err">${escapeHtml(err)}</span>` : ""}
      </div>
    `;
  };

  // C1: Modal Awal (kosong default, placeholder="0")
  const c1Input = `
    <input
      type="text"
      inputmode="decimal"
      class="num-input ${errMap.C1 ? "is-invalid" : ""}"
      data-alt-id="${alt.id}"
      data-crit-id="C1"
      value="${escapeHtml(alt.values.C1 ?? "")}"
      placeholder="0"
      autocomplete="off"
    />
  `;

  // C2: Margin Kotor (slider min="0" max="90", 0 = netral)
  const c2Crit = CRITERIA.find((c) => c.id === "C2");
  const c2Parsed = parseIndonesianNumber(alt.values.C2);
  const c2SliderVal = c2Parsed.ok ? Math.min(90, Math.max(0, Math.round(c2Parsed.value))) : 0;
  const c2Badge = formatSantaiReadout(c2Crit, alt.values.C2);
  const c2Block = `
    <div class="santai-block">
      <div class="santai-block-top">
        <div class="santai-title-wrap">
          <span>Margin Kotor</span>
          ${renderDirectionPill(c2Crit)}
        </div>
        <span class="val-badge" data-readout="${alt.id}-C2">${escapeHtml(c2Badge)}</span>
      </div>
      <p class="micro-hint">${escapeHtml(SANTAI_MICRO_HINTS.C2)}</p>
      <input
        type="range"
        class="smooth-slider"
        data-slider-kind="benefit"
        min="0"
        max="90"
        step="1"
        value="${c2SliderVal}"
        data-slider-alt="${alt.id}"
        data-slider-crit="C2"
        aria-label="Slider Margin Kotor ${escapeHtml(alt.name || "Ide")}"
      />
      ${errMap.C2 ? `<span class="field-err">${escapeHtml(errMap.C2)}</span>` : ""}
    </div>
  `;

  // C5: Jam Kerja/Minggu (slider min="0" max="100", 0 = netral)
  const c5Parsed = parseIndonesianNumber(alt.values.C5);
  const c5SliderVal = c5Parsed.ok ? Math.min(100, Math.max(0, Math.round(c5Parsed.value))) : 0;
  const c5Slider = `
    <input
      type="range"
      class="smooth-slider"
      data-slider-kind="cost"
      min="0"
      max="100"
      step="1"
      value="${c5SliderVal}"
      data-slider-alt="${alt.id}"
      data-slider-crit="C5"
      aria-label="Slider Jam Kerja ${escapeHtml(alt.name || "Ide")}"
    />
  `;

  return `
    <div class="santai-controls">
      ${renderChipBlock("C1", "Modal Awal", SANTAI_CHIPS.C1, c1Input)}
      ${c2Block}
      ${renderChipBlock("C3", "Permintaan Pasar", SANTAI_CHIPS.C3)}
      ${renderChipBlock("C4", "Persaingan", SANTAI_CHIPS.C4)}
      ${renderChipBlock("C5", "Jam Kerja per Minggu", SANTAI_CHIPS.C5, c5Slider)}
      ${renderChipBlock("C6", "Hambatan Masuk", SANTAI_CHIPS.C6)}
    </div>
  `;
}

function renderTelitiCardBody(alt, errMap) {
  return `
    <div class="teliti-fields-grid">
      ${CRITERIA.map((c) => {
        const raw = alt.values[c.id] ?? "";
        const displayInputVal = raw === "0" ? "" : raw;
        const err = errMap[c.id] || "";
        const showErr = displayInputVal !== "" && err;
        return `
          <div class="field-group">
            <label class="field-top" for="${alt.id}-${c.id}">
              <span>${c.id} • ${escapeHtml(c.shortName)}</span>
              <span class="type-badge ${c.type.toLowerCase()}">${c.type}</span>
            </label>
            <input
              id="${alt.id}-${c.id}"
              type="text"
              inputmode="decimal"
              class="num-input ${showErr ? "is-invalid" : ""}"
              data-alt-id="${alt.id}"
              data-crit-id="${c.id}"
              value="${escapeHtml(displayInputVal)}"
              placeholder="0"
              autocomplete="off"
            />
            <span class="field-hint">${escapeHtml(c.unit)} (${escapeHtml(c.rangeLabel)})</span>
            ${showErr ? `<span class="field-err">${escapeHtml(err)}</span>` : ""}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderEvidenceBadge(meta, hasText) {
  if (meta?.type === "verified_source") {
    return `<span class="ev-badge is-web">Sumber Referensi Pasar</span>`;
  }
  if (meta?.type === "ai_estimate") {
    return `<span class="ev-badge is-ai">Estimasi AI</span>`;
  }
  if (hasText) {
    return `<span class="ev-badge is-manual">Catatan Manual</span>`;
  }
  return "";
}

function renderCardEvidence(alt) {
  const filled = CRITERIA.filter(
    (c) => (alt.evidence[c.id] || "").trim().length > 0 || alt.evidenceMeta?.[c.id]
  ).length;
  const open = state.mode === "teliti" || alt.showEvidence;

  const inputsHtml = CRITERIA.map((c) => {
    const val = alt.evidence[c.id] || "";
    const meta = alt.evidenceMeta?.[c.id] || null;
    const badge = renderEvidenceBadge(meta, val.trim().length > 0);
    const safeLink = meta?.sourceUrl ? sanitizeUrl(meta.sourceUrl) : null;
    const sourceLine = safeLink
      ? `<div class="research-crit-source"><a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(meta.sourceTitle || meta.sourceDomain || safeLink)}</a></div>`
      : "";
    return `
      <div class="evidence-row">
        <span class="ev-code">${c.id}</span>
        <div style="display:flex;flex-direction:column;gap:4px;min-width:0">
          ${badge ? `<div>${badge}</div>` : ""}
          <input
            type="text"
            class="evidence-input"
            data-ev-alt="${alt.id}"
            data-ev-crit="${c.id}"
            value="${escapeHtml(val)}"
            placeholder="Sumber/link/catatan ${escapeHtml(c.name)} (opsional)"
          />
          ${sourceLine}
        </div>
      </div>
    `;
  }).join("");

  if (state.mode === "santai") {
    return `
      <button type="button" class="evidence-toggle" data-toggle-ev="${alt.id}">
        ${open ? "− Sembunyikan Bukti" : `+ Tambah Bukti (Opsional)${filled > 0 ? ` · ${filled} terisi` : ""}`}
      </button>
      ${open ? `<div class="evidence-inputs">${inputsHtml}</div>` : ""}
    `;
  }

  return `
    <div class="evidence-inputs">
      <div class="muted-meta" style="font-size:0.78rem">Kartu Bukti &amp; Sumber Data (${filled}/6 terisi)</div>
      ${inputsHtml}
    </div>
  `;
}

function renderAlternatives(incompleteIds = new Set(), { immediateReveal = true } = {}) {
  const ws = getActiveWorkspace();
  const maxAlts = state.mode === "santai" ? 4 : MAX_ALTERNATIVES;
  els.btnAddAlt.disabled = ws.alternatives.length >= maxAlts;
  els.altCountLabel.textContent = `${ws.alternatives.length} ide usaha aktif (min. 2, maks. ${maxAlts})`;

  if (ws.isSampleLoaded) {
    els.sampleNotice.classList.remove("hidden");
    els.sampleNotice.innerHTML = `
      <strong>Kasus Uji Validasi Manual:</strong> Dataset uji standar untuk pencocokan Excel
      (bukan riset pasar aktual). Bebas diubah kapan saja.
    `;
  } else {
    els.sampleNotice.classList.add("hidden");
  }

  const { fieldErrors } = validateWorkspaceAlternatives(ws);

  els.altContainer.innerHTML = ws.alternatives
    .map((alt, idx) => {
      const slotName = idx === 0 ? "INI" : idx === 1 ? "ITU" : `IDE #${idx + 1}`;
      const showFieldErrors = incompleteIds.has(alt.id) ? fieldErrors[alt.id] || {} : {};
      const bodyHtml =
        state.mode === "santai"
          ? renderSantaiCardBody(alt, showFieldErrors)
          : renderTelitiCardBody(alt, showFieldErrors);
      const isResearching = state.researchLoadingAltId === alt.id;
      const aiIconSvg = `<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
      const aiStripHtml = `
        <div class="ai-research-strip">
          <button
            type="button"
            class="btn-ai-research"
            data-research-alt="${alt.id}"
            ${isResearching ? "disabled" : ""}
          >
            ${aiIconSvg}
            <span>${isResearching ? "Sedang Mencari..." : "Minta AI Carikan Data"}</span>
          </button>
          <span class="ai-research-hint">Estimasi otomatis dari data pasar</span>
        </div>
      `;

      return `
        <article
          class="duel-card reveal-item ${immediateReveal ? "is-revealed" : ""} ${incompleteIds.has(alt.id) ? "is-incomplete" : ""}"
          data-alt-card="${alt.id}"
          data-card-index="${idx % 4}"
        >
          <div class="duel-card-head">
            <span class="slot-tag slot-${idx % 5}">${slotName}</span>
            <input
              type="text"
              class="alt-name-input"
              data-alt-name="${alt.id}"
              value="${escapeHtml(alt.name)}"
              placeholder="Isi ide bisnis apapun..."
              aria-label="Nama ide usaha ${idx + 1}"
            />
            <button
              type="button"
              class="btn-icon-remove"
              data-remove-alt="${alt.id}"
              ${ws.alternatives.length <= MIN_ALTERNATIVES ? "disabled" : ""}
            >
              Hapus
            </button>
          </div>
          ${aiStripHtml}
          ${bodyHtml}
          ${renderCardEvidence(alt)}
        </article>
      `;
    })
    .join("");

  syncAllQuickChips(els.altContainer);
  syncAllSliderVisuals(els.altContainer);
}

/* ============================================================
   STEP 2 RENDERING (PRESETS & 15 PAIRWISE AHP)
   ============================================================ */
function renderStep2() {
  const ws = getActiveWorkspace();
  const ahp = computeWorkspaceAHP(ws);

  if (state.mode === "santai") {
    els.customPriorityBanner.classList.add("hidden");

    els.presetCardsContainer.innerHTML = PRIORITY_PRESETS.map((p) => {
      const selected = ws.prioritySource === p.id;
      return `
        <button
          type="button"
          class="preset-card reveal-item is-revealed ${selected ? "is-selected" : ""}"
          aria-pressed="${selected}"
          data-preset-id="${p.id}"
        >
          <div class="preset-top">
            <span class="preset-name">${escapeHtml(p.title)}</span>
            <span class="preset-badge">${selected ? "Aktif" : escapeHtml(p.badge)}</span>
          </div>
          <p class="preset-desc">${escapeHtml(p.desc)}</p>
          <span class="preset-focus">${escapeHtml(p.focus)}</span>
        </button>
      `;
    }).join("");

    const top2 = CRITERIA.map((c, idx) => ({ name: c.shortName, w: ahp.weights[idx] }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 2)
      .map((x) => `${x.name} (${formatIndonesianNumber(x.w * 100, 1)}%)`)
      .join(" & ");

    els.santaiCrProof.innerHTML = `
      <span><strong>Bobot Teratas:</strong> ${escapeHtml(top2)}</span>
      <span class="cr-valid-pill ${ahp.isConsistent ? "" : "is-invalid"}">
        ${ahp.isConsistent ? `✓ Bobot AHP Valid (CR = ${formatIndonesianNumber(ahp.cr, 4, 4)})` : `⚠️ CR = ${formatIndonesianNumber(ahp.cr, 4, 4)} (≥ 0,10)`}
      </span>
    `;
    return;
  }

  // Mode Teliti
  els.ahpMetricsBar.innerHTML = `
    <div class="metric-card ${ahp.isConsistent ? "is-ok" : "is-bad"}">
      <div class="metric-label">Consistency Ratio (CR)</div>
      <div class="metric-val">${formatIndonesianNumber(ahp.cr, 4, 4)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Status</div>
      <div class="metric-val">${ahp.isConsistent ? "Konsisten (< 0,10)" : "Tidak Konsisten"}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Lambda Max (λmax)</div>
      <div class="metric-val">${formatIndonesianNumber(ahp.lambdaMax, 4, 4)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">CI / RI (n=6 → 1,24)</div>
      <div class="metric-val">${formatIndonesianNumber(ahp.ci, 4, 4)} / 1,24</div>
    </div>
  `;

  if (!ahp.isConsistent) {
    els.ahpCrBanner.classList.remove("hidden");
    els.ahpCrBanner.innerHTML = `
      <strong>⚠️ Tidak Konsisten (CR = ${formatIndonesianNumber(ahp.cr, 4, 4)} ≥ 0,10) — Disarankan perbaiki perbandingan AHP</strong>
      Anda tetap dapat melanjutkan untuk melihat peringatan dan Dapur Rumus, tetapi bobot akan jauh
      lebih valid secara akademik jika <code>CR &lt; 0,10</code>.
    `;
  } else {
    els.ahpCrBanner.classList.add("hidden");
  }

  if (els.ahpPairsContainer.children.length === 0) {
    renderAHPPairsDOM(ws);
  } else {
    syncAHPPairsDOM(ws);
  }

  els.ahpWeightsBars.innerHTML = CRITERIA.map((c, idx) => {
    const pct = ahp.weights[idx] * 100;
    return `
      <div class="weight-item">
        <div class="weight-item-top">
          <span>${c.id} • ${escapeHtml(c.shortName)}</span>
          <span class="tabular">${formatIndonesianNumber(pct, 2, 2)}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${Math.min(100, pct).toFixed(2)}%"></div>
        </div>
      </div>
    `;
  }).join("");

  syncAllSliderVisuals(els.ahpPairsContainer);
}

function renderAHPPairsDOM(ws) {
  const parts = [];
  for (let i = 0; i < CRITERIA.length; i++) {
    for (let j = i + 1; j < CRITERIA.length; j++) {
      const key = `${i}-${j}`;
      const left = CRITERIA[i];
      const right = CRITERIA[j];
      const val = ws.pairwiseUpper[key] ?? 1;
      parts.push(`
        <div class="pair-card" data-pair-card="${key}">
          <div class="pair-sides">
            <span>${left.id} • ${escapeHtml(left.shortName)}</span>
            <span>${right.id} • ${escapeHtml(right.shortName)}</span>
          </div>
          <input
            type="range"
            class="smooth-slider"
            data-slider-kind="pairwise"
            min="-8"
            max="8"
            step="1"
            value="${saatyToSlider(val)}"
            data-pair-key="${key}"
            aria-label="Perbandingan ${left.name} vs ${right.name}"
          />
          <div class="pair-foot">
            <span class="pair-desc">${escapeHtml(describeSaatyComparison(left, right, val))}</span>
            <span class="mono-chip">a[${i + 1},${j + 1}] = ${formatRatio(val)}</span>
          </div>
        </div>
      `);
    }
  }
  els.ahpPairsContainer.innerHTML = parts.join("");
}

function syncAHPPairsDOM(ws) {
  for (let i = 0; i < CRITERIA.length; i++) {
    for (let j = i + 1; j < CRITERIA.length; j++) {
      const key = `${i}-${j}`;
      const val = ws.pairwiseUpper[key] ?? 1;
      const card = els.ahpPairsContainer.querySelector(`[data-pair-card="${key}"]`);
      if (!card) continue;
      card.querySelector("[data-pair-key]").value = String(saatyToSlider(val));
      card.querySelector(".pair-desc").textContent = describeSaatyComparison(
        CRITERIA[i],
        CRITERIA[j],
        val
      );
      card.querySelector(".mono-chip").textContent = `a[${i + 1},${j + 1}] = ${formatRatio(val)}`;
    }
  }
}

/* ============================================================
   CHOREOGRAPHED 3-STAGE CALCULATION (WITH CANCELLATION TOKEN)
   ============================================================ */
function setProcessStepStatus(stepNum, status, label) {
  const row = document.querySelector(`[data-proc-step="${stepNum}"]`);
  const badge = document.querySelector(`[data-proc-status="${stepNum}"]`);
  if (!row || !badge) return;
  row.classList.remove("is-running", "is-done");
  if (status === "running") row.classList.add("is-running");
  if (status === "done") row.classList.add("is-done");
  badge.textContent = label;
}

function startChoreographedCalculation() {
  const ws = getActiveWorkspace();
  const { hardErrors, rangeWarnings, incompleteIds, parsedAlternatives } =
    validateWorkspaceAlternatives(ws);
  const ahp = computeWorkspaceAHP(ws);
  renderGlobalAlert(hardErrors, rangeWarnings, ahp);

  if (hardErrors.length > 0) {
    setActivePanel(1);
    renderAlternatives(incompleteIds);
    showToast(
      "Lengkapi nama ide dan semua kriteria (C1–C6) dulu, atau klik Minta AI Carikan Data / Coba Contoh Cepat."
    );
    els.globalAlert.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const topsis = calculateTOPSIS({
    alternatives: parsedAlternatives,
    criteria: CRITERIA,
    weights: ahp.weights,
  });

  ws.lastAHP = ahp;
  ws.lastTOPSIS = topsis;
  ws.lastWhatIfTOPSIS = null;
  ws.lastParsedAlternatives = parsedAlternatives;
  ws.hasResult = true;
  ws.focusedAltIndex = topsis.ranking[0].index;

  const runId = ++activeRunId;
  ws.step = 3;
  [els.panel1, els.panel2, els.panel3].forEach((panel, idx) => {
    const active = idx === 2;
    panel.classList.toggle("hidden", !active);
    panel.classList.toggle("is-visible", active);
  });
  updateStepperVisual(3);
  scrollToStepperPinpoint("instant");
  snapScrollMotionToCurrent();

  els.resultsWrapper.classList.add("hidden");
  els.processExpanded.classList.remove("hidden");
  els.processCollapsed.classList.add("hidden");
  els.processTimerLabel.textContent = "Memproses...";

  setProcessStepStatus(1, "running", "MEMPROSES");
  setProcessStepStatus(2, "idle", "SIAP");
  setProcessStepStatus(3, "idle", "SIAP");

  window.setTimeout(() => {
    if (runId !== activeRunId) return;
    setProcessStepStatus(1, "done", "SELESAI");
    setProcessStepStatus(2, "running", "MEMPROSES");
  }, 260);

  window.setTimeout(() => {
    if (runId !== activeRunId) return;
    setProcessStepStatus(2, "done", "SELESAI");
    setProcessStepStatus(3, "running", "MEMPROSES");
  }, 540);

  window.setTimeout(() => {
    if (runId !== activeRunId) return;
    setProcessStepStatus(3, "done", "SELESAI");
    els.processTimerLabel.textContent = "Selesai (~0,85 dtk)";
    els.processExpanded.classList.add("hidden");
    els.processCollapsed.classList.remove("hidden");
    els.btnToggleProcLog.textContent = "✓ 3 Tahap Hitung Selesai · Lihat Log ▾";

    renderFullResults(ahp, topsis, parsedAlternatives, { animateReveal: true });
    els.resultsWrapper.classList.remove("hidden");
    triggerStaggerIn(els.runnersGrid, ".runner-card");
    playReveal();
    syncHeaderHeight();
    syncAllSliderVisuals();
    scrollToStepperPinpoint("instant");
    snapScrollMotionToCurrent();
    refreshScrollReveal();
  }, 840);
}

/* ============================================================
   STEP 3 RENDERING: WINNER, PURE SVG CHART, WHAT-IF, RUMUS, BUKTI
   ============================================================ */
function buildWhyWinnerNarrative(topsis, parsedAlternatives) {
  if (topsis.allIdentical) {
    return "Semua ide usaha memiliki angka yang identik sehingga hasilnya seri (50%). Bedakan minimal satu kriteria untuk melihat keunggulan masing-masing.";
  }

  const winner = topsis.ranking[0];
  const alt = parsedAlternatives[winner.index];
  const breakdown = CRITERIA.map((c, j) => {
    const span = Math.abs(topsis.idealBest[j] - topsis.idealWorst[j]);
    const closeness =
      span > 1e-12
        ? 1 - Math.abs(topsis.weightedMatrix[winner.index][j] - topsis.idealBest[j]) / span
        : 0.5;
    return {
      criterion: c,
      raw: formatCriterionValue(c, alt.values[j]),
      closeness,
      strength: closeness * topsis.normalizedWeights[j],
      weakness: (1 - closeness) * topsis.normalizedWeights[j],
    };
  });

  const best2 = [...breakdown].sort((a, b) => b.strength - a.strength).slice(0, 2);
  const weak1 = [...breakdown]
    .filter((x) => x.closeness < 0.85)
    .sort((a, b) => b.weakness - a.weakness)[0];

  const strengthsStr = `<strong>${escapeHtml(best2[0].criterion.name)}</strong> (${escapeHtml(best2[0].raw)}) dan <strong>${escapeHtml(best2[1].criterion.name)}</strong> (${escapeHtml(best2[1].raw)})`;
  const weakStr = weak1
    ? ` Titik yang perlu diwaspadai: <strong>${escapeHtml(weak1.criterion.name)}</strong> (${escapeHtml(weak1.raw)}) masih menjadi kompromi terbesarnya.`
    : " Kinerjanya juga unggul merata di hampir seluruh kriteria.";

  return `<strong>${escapeHtml(winner.name)}</strong> menempati posisi #1 karena paling menonjol pada ${strengthsStr} sesuai bobot prioritas Anda.${weakStr}`;
}

function renderFullResults(ahp, topsis, parsedAlternatives, { animateReveal = false } = {}) {
  cancelScoreCountUp();
  if (!ahp.isConsistent) {
    els.resultCrNotice.classList.remove("hidden");
    els.resultCrNotice.innerHTML = `
      <strong>⚠️ Tidak Konsisten (CR = ${formatIndonesianNumber(ahp.cr, 4, 4)} ≥ 0,10) — Disarankan perbaiki perbandingan AHP</strong>
      Peringkat di bawah tetap ditampilkan untuk keperluan audit Dapur Rumus, namun bobot AHP belum
      memenuhi ambang konsistensi Saaty (<code>CR &lt; 0,10</code>).
    `;
  } else {
    els.resultCrNotice.classList.add("hidden");
  }

  const winner = topsis.ranking[0];
  const winnerAlt = parsedAlternatives[winner.index];
  const runners = topsis.ranking.slice(1);
  const shouldAnimate = animateReveal && !prefersReducedMotion();
  const initialWinnerScale = shouldAnimate ? 0 : Math.min(1, Math.max(0, winner.score));

  els.winnerCardSlot.innerHTML = `
    <article class="winner-card tier-${winner.tier.tone} winner-gacha-enter">
      <div class="winner-top-row">
        <span class="tier-pill ${winner.tier.tone}">
          #${winner.rank}${winner.isTie ? " SERI" : " PEMENANG"} • ${escapeHtml(winner.tier.label)}
        </span>
        <span class="mono-chip">CR AHP = ${formatIndonesianNumber(ahp.cr, 4, 4)}</span>
      </div>
      <div class="winner-hero-row">
        <h3 class="winner-title">${escapeHtml(winner.name)}</h3>
        <div class="winner-score">
          <div class="winner-pct" id="winner-score-pct">${formatIndonesianNumber(winner.score * 100, 1, 1)}%</div>
          <div class="winner-vi">Skor Vᵢ = ${formatIndonesianNumber(winner.score, 4, 4)}</div>
        </div>
      </div>
      <div class="bar-track">
        <div class="bar-fill coral bar-fill-scale" data-target-scale="${Math.min(1, Math.max(0, winner.score)).toFixed(4)}" style="--bar-scale: ${initialWinnerScale.toFixed(4)}"></div>
      </div>
      <p class="micro-hint" style="margin-top:-6px">
        Skor mendekati 100% berarti paling dekat dengan kondisi usaha ideal sesuai prioritasmu.
      </p>
      <div class="why-box">
        <div class="why-label">Kenapa Dia Menang?</div>
        <p class="why-text">${buildWhyWinnerNarrative(topsis, parsedAlternatives)}</p>
      </div>
      <div class="mini-stats-grid">
        ${CRITERIA.map(
          (c, j) => `
            <div class="mini-stat">
              <span>${escapeHtml(c.shortName)}</span>
              <strong class="tabular">${escapeHtml(formatCriterionValue(c, winnerAlt.values[j]))}</strong>
            </div>
          `
        ).join("")}
      </div>
    </article>
  `;

  els.runnersGrid.innerHTML = runners
    .map((r) => {
      const alt = parsedAlternatives[r.index];
      const targetScale = Math.min(1, Math.max(0, r.score));
      const initScale = shouldAnimate ? 0 : targetScale;
      return `
        <article class="runner-card reveal-item">
          <div class="runner-top">
            <span class="tier-pill ${r.tier.tone}">#${r.rank} • ${escapeHtml(r.tier.code)}</span>
            <strong class="tabular">${formatIndonesianNumber(r.score * 100, 1, 1)}% (Vᵢ ${formatIndonesianNumber(r.score, 4, 4)})</strong>
          </div>
          <h4 class="runner-name">${escapeHtml(r.name)}</h4>
          <div class="bar-track">
            <div class="bar-fill bar-fill-scale" data-target-scale="${targetScale.toFixed(4)}" style="--bar-scale: ${initScale.toFixed(4)}"></div>
          </div>
          <div class="mini-stats-grid">
            ${CRITERIA.slice(0, 4)
              .map(
                (c, j) => `
                  <div class="mini-stat">
                    <span>${escapeHtml(c.shortName)}</span>
                    <strong class="tabular">${escapeHtml(formatCriterionValue(c, alt.values[j]))}</strong>
                  </div>
                `
              )
              .join("")}
          </div>
        </article>
      `;
    })
    .join("");

  if (shouldAnimate) {
    const scorePctEl = document.getElementById("winner-score-pct");
    animateScoreCountUp(scorePctEl, winner.score * 100);
    requestAnimationFrame(() => {
      document.querySelectorAll("#sec-ringkasan .bar-fill-scale").forEach((bar) => {
        bar.style.setProperty("--bar-scale", bar.dataset.targetScale || "0");
      });
    });
  }

  renderInteractiveSVGChart(topsis, parsedAlternatives);
  renderWhatIfSection(ahp.weights);
  renderFormulaAccordions(ahp, topsis, parsedAlternatives);
  renderEvidencePanel(topsis, parsedAlternatives);
}

function renderInteractiveSVGChart(topsis, parsedAlternatives) {
  const ws = getActiveWorkspace();
  const rows = topsis.ranking;
  const barH = 30;
  const gap = 16;
  const topPad = 14;
  const leftPad = 155;
  const rightPad = 68;
  const chartW = 600;
  const maxBarW = chartW - leftPad - rightPad;
  const svgH = topPad + rows.length * (barH + gap) + 10;

  const palette =
    state.mode === "teliti"
      ? ["#1D4ED8", "#0F766E", "#4338CA", "#0369A1", "#312E81"]
      : ["#D9381E", "#2563EB", "#B45309", "#047857", "#7C3AED"];

  const barsSvg = rows
    .map((r, i) => {
      const y = topPad + i * (barH + gap);
      const w = Math.max(4, r.score * maxBarW);
      const shortLabel = r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name;
      const color = palette[i % palette.length];
      const focused = r.index === ws.focusedAltIndex ? "is-focused" : "";
      return `
        <g
          class="svg-bar-group ${focused}"
          tabindex="0"
          role="button"
          data-chart-alt="${r.index}"
          aria-label="${escapeHtml(r.name)} skor ${formatIndonesianNumber(r.score * 100, 1)}%"
        >
          <text x="${leftPad - 10}" y="${y + 20}" text-anchor="end" font-size="12.5" font-weight="600" fill="currentColor">
            #${r.rank} ${escapeHtml(shortLabel)}
          </text>
          <rect x="${leftPad}" y="${y}" width="${maxBarW}" height="${barH}" rx="8" fill="var(--surface-muted)" />
          <rect class="svg-bar-rect" x="${leftPad}" y="${y}" width="${w.toFixed(1)}" height="${barH}" rx="8" fill="${color}" />
          <text x="${leftPad + maxBarW + 8}" y="${y + 20}" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="currentColor">
            ${formatIndonesianNumber(r.score * 100, 1, 1)}%
          </text>
        </g>
      `;
    })
    .join("");

  const focusedRankItem = rows.find((r) => r.index === ws.focusedAltIndex) || rows[0];
  const focusedAlt = parsedAlternatives[focusedRankItem.index];

  const contribCells = CRITERIA.map((c, j) => {
    const span = Math.abs(topsis.idealBest[j] - topsis.idealWorst[j]);
    const closeness =
      span > 1e-12
        ? 1 - Math.abs(topsis.weightedMatrix[focusedRankItem.index][j] - topsis.idealBest[j]) / span
        : 0.5;
    const pct = closeness * 100;
    return `
      <div class="contrib-cell" data-contrib-crit="${j}">
        <div class="contrib-cell-top">
          <span>${c.id} • ${escapeHtml(c.shortName)}</span>
          <span class="tabular">${formatIndonesianNumber(pct, 0)}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill ${pct >= 70 ? "win" : ""}" style="width: ${pct.toFixed(1)}%"></div>
        </div>
      </div>
    `;
  }).join("");

  els.svgChartContainer.innerHTML = `
    <svg class="score-svg" viewBox="0 0 ${chartW} ${svgH}" role="img" aria-label="Grafik perbandingan skor TOPSIS">
      ${barsSvg}
    </svg>
    <div style="margin-top:12px;font-size:0.8rem;font-weight:700;color:var(--ink-muted)">
      Kedekatan ke Solusi Ideal (${escapeHtml(focusedAlt.name)}):
    </div>
    <div class="contrib-breakdown">${contribCells}</div>
  `;

  updateAnchoredChartInfo(focusedRankItem, null);
}

function updateAnchoredChartInfo(rankItem, critIdx = null) {
  const ws = getActiveWorkspace();
  if (!ws.lastTOPSIS || !ws.lastParsedAlternatives) return;
  const alt = ws.lastParsedAlternatives[rankItem.index];

  if (critIdx === null) {
    els.chartInfoStrip.innerHTML = `
      <span><strong>#${rankItem.rank} ${escapeHtml(rankItem.name)}</strong> — Skor Vᵢ = <code class="tabular">${formatIndonesianNumber(rankItem.score, 4, 4)}</code> (${formatIndonesianNumber(rankItem.score * 100, 1, 1)}%)</span>
      <span class="mono-chip">D+ = ${formatIndonesianNumber(rankItem.dPlus, 4, 4)} · D- = ${formatIndonesianNumber(rankItem.dMinus, 4, 4)}</span>
    `;
    return;
  }

  const c = CRITERIA[critIdx];
  const yVal = ws.lastTOPSIS.weightedMatrix[rankItem.index][critIdx];
  const best = ws.lastTOPSIS.idealBest[critIdx];
  const worst = ws.lastTOPSIS.idealWorst[critIdx];
  const rawFormatted = formatCriterionValue(c, alt.values[critIdx]);

  els.chartInfoStrip.innerHTML = `
    <span><strong>${escapeHtml(alt.name)} · ${c.id} (${escapeHtml(c.name)})</strong>: ${escapeHtml(rawFormatted)}</span>
    <span class="mono-chip">y = ${formatIndonesianNumber(yVal, 4, 4)} · A+ = ${formatIndonesianNumber(best, 4, 4)} · A- = ${formatIndonesianNumber(worst, 4, 4)}</span>
  `;
}

function renderWhatIfSection(baseWeights) {
  const ws = getActiveWorkspace();
  ws.whatIfRawWeights = baseWeights.map((w) => Math.max(1, Math.round(w * 100)));
  const norm = normalizeWeights(ws.whatIfRawWeights);

  els.whatIfSliders.innerHTML = CRITERIA.map((c, idx) => `
    <div class="whatif-item">
      <div class="whatif-top">
        <span>${c.id} • ${escapeHtml(c.shortName)}</span>
        <span class="tabular" data-whatif-pct="${idx}">${formatIndonesianNumber(norm[idx] * 100, 1, 1)}%</span>
      </div>
      <input
        type="range"
        class="smooth-slider"
        data-slider-kind="weight"
        min="1"
        max="100"
        step="1"
        value="${ws.whatIfRawWeights[idx]}"
        data-whatif-idx="${idx}"
        aria-label="Bobot What-If ${c.name}"
      />
    </div>
  `).join("");

  updateWhatIfResults({ markSimulated: false });
}

function updateWhatIfResults({ markSimulated = true } = {}) {
  if (markSimulated) cancelScoreCountUp();
  const ws = getActiveWorkspace();
  if (!ws.lastTOPSIS || !ws.lastParsedAlternatives || !ws.whatIfRawWeights) return;

  const norm = normalizeWeights(ws.whatIfRawWeights);
  norm.forEach((w, idx) => {
    const lbl = els.whatIfSliders.querySelector(`[data-whatif-pct="${idx}"]`);
    if (lbl) lbl.textContent = `${formatIndonesianNumber(w * 100, 1, 1)}%`;
  });
  syncAllSliderVisuals(els.whatIfSliders);

  const sim = calculateTOPSIS({
    alternatives: ws.lastParsedAlternatives,
    criteria: CRITERIA,
    weights: norm,
  });

  if (markSimulated) ws.lastWhatIfTOPSIS = sim;

  const baseTop = ws.lastTOPSIS.ranking[0];
  const simTop = sim.ranking[0];
  const changed = baseTop.id !== simTop.id;

  els.whatIfStatusPill.classList.toggle("changed", changed);
  els.whatIfStatusPill.textContent = changed
    ? `⚡ Peringkat Berubah! (${baseTop.name} → ${simTop.name})`
    : "Pemenang Tetap Stabil ✓";

  els.whatIfRanking.innerHTML = sim.ranking
    .map(
      (r) => `
        <div class="whatif-row">
          <strong class="tabular">#${r.rank}</strong>
          <span>${escapeHtml(r.name)}</span>
          <div class="bar-track">
            <div class="bar-fill ${r.rank === 1 ? "win" : ""}" style="width: ${(r.score * 100).toFixed(2)}%"></div>
          </div>
          <strong class="tabular" style="text-align:right">${formatIndonesianNumber(r.score, 4, 4)}</strong>
        </div>
      `
    )
    .join("");
}

function buildTableHtml(headers, rows, fmtFn = (v) => formatIndonesianNumber(v, 4, 4)) {
  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
        <tbody>
          ${rows
            .map(
              (r) => `
                <tr class="${r.highlight ? "highlight-row" : ""}">
                  <td>${escapeHtml(r.label)}</td>
                  ${r.values
                    .map((v) => `<td>${typeof v === "string" ? escapeHtml(v) : fmtFn(v)}</td>`)
                    .join("")}
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderFormulaAccordions(ahp, topsis, parsedAlternatives) {
  const cHeads = ["Kriteria", ...CRITERIA.map((c) => c.id)];

  const pairwiseRows = CRITERIA.map((c, i) => ({
    label: `${c.id} (${c.shortName})`,
    values: ahp.matrix[i],
  }));
  pairwiseRows.push({ label: "Jumlah Kolom", values: ahp.colSums, highlight: true });

  const ahpNormRows = CRITERIA.map((c, i) => ({
    label: `${c.id} (${c.shortName})`,
    values: [...ahp.normalizedMatrix[i], ahp.weights[i]],
  }));

  const ahpConsRows = CRITERIA.map((c, i) => ({
    label: `${c.id} (${c.shortName})`,
    values: [ahp.weights[i], ahp.weightedSumVector[i], ahp.consistencyVector[i]],
  }));

  const decRows = parsedAlternatives.map((alt, i) => ({
    label: alt.name,
    values: topsis.decisionMatrix[i].map((v, j) => formatCriterionValue(CRITERIA[j], v)),
  }));
  decRows.push({
    label: "Pembagi √Σ(x²)",
    values: topsis.denominators.map((d) => formatIndonesianNumber(d, 4, 4)),
    highlight: true,
  });

  const normRows = parsedAlternatives.map((alt, i) => ({
    label: alt.name,
    values: topsis.normalizedMatrix[i],
  }));

  const weightRows = parsedAlternatives.map((alt, i) => ({
    label: alt.name,
    values: topsis.weightedMatrix[i],
  }));
  weightRows.push({ label: "Ideal Positif (A+)", values: topsis.idealBest, highlight: true });
  weightRows.push({ label: "Ideal Negatif (A-)", values: topsis.idealWorst, highlight: true });

  const distRows = topsis.ranking.map((r) => ({
    label: `#${r.rank} ${r.name}`,
    values: [r.dPlus, r.dMinus, r.score, r.tier.code],
    highlight: r.rank === 1,
  }));

  els.formulaAccordions.innerHTML = `
    <details class="calc-accordion">
      <summary>1. Matriks Pairwise Comparison AHP (6×6 Resiprokal)</summary>
      <div class="calc-body">${buildTableHtml(cHeads, pairwiseRows)}</div>
    </details>
    <details class="calc-accordion">
      <summary>2. Normalisasi Kolom AHP &amp; Uji Konsistensi (λmax, CI, CR)</summary>
      <div class="calc-body">
        ${buildTableHtml([...cHeads, "Bobot (w)"], ahpNormRows)}
        <div style="height:10px"></div>
        ${buildTableHtml(["Kriteria", "Bobot (w)", "A · w", "(A · w) / w"], ahpConsRows)}
        <p class="panel-desc tabular" style="margin-top:10px">
          λmax = <strong>${formatIndonesianNumber(ahp.lambdaMax, 4, 4)}</strong> •
          CI = <strong>${formatIndonesianNumber(ahp.ci, 4, 4)}</strong> •
          RI (n=6) = <strong>1,24</strong> •
          CR = <strong>${formatIndonesianNumber(ahp.cr, 4, 4)}</strong> (${ahp.isConsistent ? "Konsisten" : "Tidak Konsisten"})
        </p>
      </div>
    </details>
    <details class="calc-accordion">
      <summary>3. Matriks Keputusan (X) &amp; Normalisasi Vektor TOPSIS (R)</summary>
      <div class="calc-body">
        ${buildTableHtml(["Alternatif", ...CRITERIA.map((c) => `${c.id} (${c.type})`)], decRows)}
        <div style="height:10px"></div>
        ${buildTableHtml(["Alternatif (R)", ...CRITERIA.map((c) => c.id)], normRows)}
      </div>
    </details>
    <details class="calc-accordion">
      <summary>4. Matriks Terbobot (Y) &amp; Solusi Ideal (A+ / A-)</summary>
      <div class="calc-body">
        ${buildTableHtml(["Alternatif (Y)", ...CRITERIA.map((c) => `${c.id} (${c.type})`)], weightRows)}
      </div>
    </details>
    <details class="calc-accordion">
      <summary>5. Jarak Euclidean (D+, D-) &amp; Skor Preferensi (Vᵢ)</summary>
      <div class="calc-body">
        ${buildTableHtml(["Alternatif", "D+", "D-", "Skor Vᵢ", "Tier"], distRows)}
      </div>
    </details>
  `;
}

function renderEvidencePanel(topsis, parsedAlternatives) {
  els.evidencePanelList.innerHTML = topsis.ranking
    .map((r, pos) => {
      const alt = parsedAlternatives[r.index];
      const entries = CRITERIA.map((c) => {
        const text = (alt.evidence?.[c.id] || "").trim();
        const meta = alt.evidenceMeta?.[c.id] || null;
        return { id: c.id, name: c.shortName, text, meta };
      }).filter((e) => e.text.length > 0 || e.meta);

      const listHtml =
        entries.length > 0
          ? `<ul class="ev-structured-list">${entries
              .map((e) => {
                const badge = renderEvidenceBadge(e.meta, e.text.length > 0);
                const safeMetaUrl = e.meta?.sourceUrl ? sanitizeUrl(e.meta.sourceUrl) : null;
                const directUrl = !safeMetaUrl ? sanitizeUrl(e.text) : null;
                const linkUrl = safeMetaUrl || directUrl;
                const linkLabel =
                  e.meta?.sourceTitle || e.meta?.sourceDomain || directUrl || "";
                const bodyText = directUrl ? "" : escapeHtml(e.text);
                const linkHtml = linkUrl
                  ? `<div><a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkLabel)}</a></div>`
                  : "";
                return `
                  <li class="ev-structured-item">
                    <div class="ev-structured-head">
                      <strong>${e.id} (${escapeHtml(e.name)})</strong>
                      ${badge}
                    </div>
                    ${bodyText ? `<div>${bodyText}</div>` : ""}
                    ${linkHtml}
                  </li>
                `;
              })
              .join("")}</ul>`
          : `<span class="muted-meta">Belum ada catatan sumber bukti yang diisi untuk ide ini.</span>`;

      return `
        <details class="evidence-details" ${pos === 0 ? "open" : ""}>
          <summary>
            <span>#${r.rank} ${escapeHtml(r.name)}</span>
            <span class="mono-chip">${entries.length}/6 bukti</span>
          </summary>
          <div class="evidence-details-body">${listHtml}</div>
        </details>
      `;
    })
    .join("");
}

async function copySummaryText() {
  const ws = getActiveWorkspace();
  const activeTopsis = ws.lastWhatIfTOPSIS || ws.lastTOPSIS;
  if (!ws.lastAHP || !activeTopsis) return;

  const lines = [
    "Hasil Perbandingan Ide Usaha — Ini atau itu? (AHP + TOPSIS)",
    `Konsistensi AHP: CR = ${formatIndonesianNumber(ws.lastAHP.cr, 4, 4)} (${ws.lastAHP.isConsistent ? "Valid < 0,10" : "Tidak Konsisten"})`,
    "",
    "Peringkat TOPSIS:",
    ...activeTopsis.ranking.map(
      (r) =>
        `#${r.rank} ${r.name} — Skor Vi: ${formatIndonesianNumber(r.score, 4, 4)} (${formatIndonesianNumber(r.score * 100, 1, 1)}%, Tier ${r.tier.code})`
    ),
  ];
  await copyTextToClipboard(lines.join("\n"));
  showToast("Ringkasan hasil disalin ke clipboard ✓");
}

/* ============================================================
   LOAD EXAMPLES / SAMPLE (ISOLATED PER WORKSPACE)
   ============================================================ */
function applyPendingExampleToForm() {
  const ws = state.workspaces.santai;
  const ex = QUICK_EXAMPLES.find((e) => e.id === ws.pendingExampleId);
  if (!ex) return;
  activeRunId++;
  cancelScoreCountUp();

  ws.alternatives = ex.alternatives.map((item) => {
    const ev = createEmptyEvidence();
    const meta = createEmptyEvidenceMeta();
    for (const c of CRITERIA) {
      ev[c.id] = item.evidence?.[c.id] || "";
      if (ev[c.id].trim()) meta[c.id] = { type: "manual", label: "Catatan Manual" };
    }
    return {
      id: `alt-${altSeq++}`,
      name: item.name,
      values: { ...item.values },
      evidence: ev,
      evidenceMeta: meta,
      showEvidence: false,
    };
  });

  const preset = PRIORITY_PRESETS.find((p) => p.id === ex.presetId) || BALANCED_PRESET;
  ws.prioritySource = preset.id;
  ws.pairwiseUpper = { ...preset.pairwiseUpper };
  ws.activeScenarioId = ex.id;
  ws.isSampleLoaded = false;
  ws.hasResult = false;
  ws.lastWhatIfTOPSIS = null;

  renderGlobalAlert([], [], null);
  renderAlternatives(new Set(), { immediateReveal: true });
  renderStep2();
  syncAllQuickChips();
  syncAllSliderVisuals();

  if (!prefersReducedMotion()) {
    const cards = Array.from(els.altContainer.querySelectorAll(".duel-card"));
    cards.forEach((card) => {
      card.classList.remove("is-data-applied");
      void card.offsetWidth;
      card.classList.add("is-data-applied");
    });
    window.setTimeout(() => {
      cards.forEach((card) => card.classList.remove("is-data-applied"));
    }, 950);
  }

  playStep();
  showToast("Contoh berhasil dimasukkan ke form! Kamu masih bisa ubah angkanya.");
  scrollToStepperPinpoint("smooth");
}

function syncPrecisionCaseBar() {
  const ws = state.workspaces.teliti;
  const selected =
    PRECISION_CASE_STUDIES.find((cs) => cs.id === ws.pendingPrecisionCaseId) || null;
  if (els.precisionCaseMeta) {
    if (selected) {
      els.precisionCaseMeta.innerHTML = `<strong>${escapeHtml(selected.title)}:</strong> ${escapeHtml(selected.metaSummary)}`;
    } else {
      els.precisionCaseMeta.textContent =
        "Pilih salah satu studi kasus di atas dulu untuk melihat spesifikasinya.";
    }
  }
  if (els.btnApplyPrecisionCase) {
    els.btnApplyPrecisionCase.disabled = !selected;
  }
}

function renderPrecisionCases() {
  if (!els.precisionCasesGrid) return;
  const ws = state.workspaces.teliti;
  els.precisionCasesGrid.innerHTML = PRECISION_CASE_STUDIES.map((cs) => {
    const selected = ws.pendingPrecisionCaseId === cs.id;
    return `
      <button
        type="button"
        class="precision-case-card ${selected ? "is-selected" : ""}"
        aria-pressed="${selected}"
        data-precision-case="${cs.id}"
      >
        <span class="precision-case-badge">${escapeHtml(cs.badge)}</span>
        <span class="precision-case-title">${escapeHtml(cs.title)}</span>
      </button>
    `;
  }).join("");
  syncPrecisionCaseBar();
}

function formatPrecisionInputValue(criterion, rawVal) {
  if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
    return formatExtractedValueForInput(criterion, rawVal);
  }
  const parsed = parseIndonesianNumber(rawVal);
  if (parsed.ok) {
    return formatExtractedValueForInput(criterion, parsed.value);
  }
  return String(rawVal ?? "");
}

function applyPendingPrecisionCaseToForm() {
  const ws = state.workspaces.teliti;
  const cs = PRECISION_CASE_STUDIES.find((item) => item.id === ws.pendingPrecisionCaseId);
  if (!cs) return;
  activeRunId++;
  cancelScoreCountUp();

  ws.alternatives = cs.alternatives.map((item) => {
    const formattedValues = {};
    const ev = createEmptyEvidence();
    const meta = createEmptyEvidenceMeta();
    for (const c of CRITERIA) {
      formattedValues[c.id] = formatPrecisionInputValue(c, item.values[c.id]);
      ev[c.id] = item.evidence?.[c.id] || "";
      if (ev[c.id].trim()) {
        meta[c.id] = { type: "manual", label: "Catatan Manual" };
      }
    }
    return {
      id: `alt-${altSeq++}`,
      name: item.name,
      values: formattedValues,
      evidence: ev,
      evidenceMeta: meta,
      showEvidence: true,
    };
  });

  ws.pairwiseUpper = { ...cs.pairwiseUpper };
  ws.prioritySource = "custom";
  ws.isSampleLoaded = Boolean(cs.isValidationSample);
  ws.hasResult = false;
  ws.lastTOPSIS = null;
  ws.lastWhatIfTOPSIS = null;
  ws.whatIfRawWeights = null;
  ws.lastParsedAlternatives = null;
  ws.step = 1;

  renderGlobalAlert([], [], null);
  renderAlternatives(new Set(), { immediateReveal: true });
  renderStep2();
  setActivePanel(1, { scrollMode: "none", stagger: false });
  syncAllQuickChips();
  syncAllSliderVisuals();

  if (!prefersReducedMotion()) {
    const cards = Array.from(els.altContainer.querySelectorAll(".duel-card"));
    cards.forEach((card) => {
      card.classList.remove("is-data-applied");
      void card.offsetWidth;
      card.classList.add("is-data-applied");
    });
    window.setTimeout(() => {
      cards.forEach((card) => card.classList.remove("is-data-applied"));
    }, 950);
  }

  playStep();
  showToast(
    "Studi kasus & matriks AHP (CR < 0,10) dimuat ke Step 1. Cek angka & Kartu Bukti dulu, lalu lanjut ke Prioritas!"
  );
  scrollToStepperPinpoint("smooth");
}

/* ============================================================
   RESEARCH MODAL (ISOLATED BY originMode + originIdeaId)
   ============================================================ */
function renderResearchProgressUI(stage) {
  const s1Class =
    stage === "tavily" ? "is-active" : stage === "llm" || stage === "llm_fallback" ? "is-done" : "";
  const s1Status =
    stage === "tavily"
      ? "MENCARI..."
      : stage === "llm" || stage === "llm_fallback"
        ? "SELESAI"
        : "SIAP";

  const s2Class = stage === "llm" || stage === "llm_fallback" ? "is-active" : "";
  const s2Status =
    stage === "llm" || stage === "llm_fallback" ? "MENGANALISIS..." : "MENUNGGU";

  els.researchModalBody.innerHTML = `
    <div class="research-progress-list">
      <div class="research-stage-row ${s1Class}">
        <span>1. Mengumpulkan data pasar terkini</span>
        <span class="mono-chip">${s1Status}</span>
      </div>
      <div class="research-stage-row ${s2Class}">
        <span>2. Menganalisis 6 kriteria &amp; menyusun Kartu Bukti</span>
        <span class="mono-chip">${s2Status}</span>
      </div>
    </div>
    <p class="panel-desc" style="margin-top:4px">
      Menutup jendela ini akan membatalkan permintaan secara aman tanpa mengubah data form Anda.
    </p>
  `;
}

function renderResearchPreviewUI(originMode, originIdeaId, result) {
  const { extraction, fromCache } = result;
  const sourceStatusText = fromCache
    ? "Diambil dari cache lokal"
    : "Data Pasar Terbaru";

  const warningsHtml =
    extraction.warnings.length > 0
      ? `
        <div class="alert-banner" style="margin-bottom:0">
          <strong>Catatan Validasi (${extraction.warnings.length})</strong>
          <ul>${extraction.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>
        </div>
      `
      : "";

  const rowsHtml = CRITERIA.map((c) => {
    const item = extraction.criteria[c.id];
    const hasWarn = item.missing || item.outOfRange || item.suspiciousScale;
    const formattedVal =
      item.value !== null ? formatCriterionValue(c, item.value) : "Tidak ditemukan (null)";
    const badgeHtml =
      item.evidenceType === "verified_source"
        ? `<span class="ev-badge is-web">Sumber Referensi Pasar</span>`
        : `<span class="ev-badge is-ai">${escapeHtml(item.evidenceLabel)}</span>`;
    const safeUrl = item.sourceUrl ? sanitizeUrl(item.sourceUrl) : null;
    const sourceHtml = safeUrl
      ? `<div class="research-crit-source">Sumber: <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.sourceTitle || item.sourceDomain || safeUrl)}</a></div>`
      : "";
    const warnNote = item.suspiciousScale
      ? `<div class="field-err">Nilai C1 sangat kecil (&lt; 10.000) — periksa apakah satuan juta belum dikalikan.</div>`
      : item.outOfRange
        ? `<div class="field-err">${escapeHtml(item.rangeReason || "Nilai di luar rentang wajar.")}</div>`
        : item.missing
          ? `<div class="field-hint">Nilai sebelumnya di form akan dipertahankan (tidak ditimpa).</div>`
          : "";

    return `
      <div class="research-crit-card ${hasWarn ? "has-warning" : ""}">
        <div class="research-crit-top">
          <div>
            <strong>${c.id} · ${escapeHtml(c.name)}</strong>
            <span class="research-crit-val" style="margin-left:8px">${escapeHtml(formattedVal)}</span>
          </div>
          ${badgeHtml}
        </div>
        <p class="research-crit-reason">${escapeHtml(item.reason)}</p>
        ${sourceHtml}
        ${warnNote}
      </div>
    `;
  }).join("");

  els.researchModalBody.innerHTML = `
    <div class="research-meta-bar">
      <div class="research-meta-pills">
        <span class="meta-pill">Hasil Riset Otomatis</span>
        <span class="meta-pill ${fromCache ? "is-cache" : "is-fresh"}">${escapeHtml(sourceStatusText)}</span>
        <span class="meta-pill">${extraction.verifiedSourceCount}/6 Sumber Referensi</span>
      </div>
      ${
        fromCache
          ? `<button type="button" class="btn btn-ghost btn-sm" data-force-refresh-alt="${originIdeaId}" data-force-refresh-mode="${originMode}">Riset Ulang</button>`
          : ""
      }
    </div>
    ${warningsHtml}
    <div class="research-criteria-list">${rowsHtml}</div>
  `;

  els.btnApplyResearch.classList.remove("hidden");
}

function renderResearchErrorUI(err, originMode, originIdeaId) {
  let msg =
    "Layanan riset otomatis sedang sibuk atau tidak merespons. Silakan coba lagi sebentar atau isi angka secara manual.";
  if (err?.code === "NETWORK_OR_CORS") {
    msg =
      "Tidak dapat terhubung ke layanan riset otomatis. Periksa koneksi internet Anda atau isi angka secara manual.";
  } else if (err?.code === "INVALID_NAME") {
    msg = err.message;
  }

  els.researchModalBody.innerHTML = `
    <div class="alert-banner" style="margin-bottom:0">
      <strong>Riset Otomatis Belum Berhasil</strong>
      <div>${escapeHtml(msg)}</div>
      <div style="margin-top:6px;font-size:0.82rem">Data form Anda yang sudah ada tetap aman dan tidak berubah.</div>
    </div>
    <div style="display:flex;justify-content:flex-end">
      <button type="button" class="btn btn-primary-soft btn-sm" data-force-refresh-alt="${originIdeaId}" data-force-refresh-mode="${originMode}">
        Coba Lagi
      </button>
    </div>
  `;
  els.btnApplyResearch.classList.add("hidden");
}

function closeResearchModal() {
  if (researchAbortController) {
    researchAbortController.abort();
    researchAbortController = null;
  }
  const wasLoading = state.researchLoadingAltId !== null;
  state.researchLoadingAltId = null;
  state.pendingResearch = null;
  closeModalEl(els.researchModal);
  els.btnApplyResearch.classList.add("hidden");
  if (wasLoading) renderAlternatives();
}

async function openResearchForAlternative(altId, { forceRefresh = false, originMode = state.mode } = {}) {
  const targetWs = state.workspaces[originMode];
  const alt = targetWs?.alternatives.find((a) => a.id === altId);
  if (!alt) return;

  const ideaName = alt.name.trim();
  if (isPlaceholderIdeaName(ideaName)) {
    showToast(
      "Ketik nama ide bisnis dulu (minimal 3 huruf) sebelum minta AI carikan data."
    );
    const nameInput = els.altContainer.querySelector(`[data-alt-name="${altId}"]`);
    if (nameInput) nameInput.focus();
    return;
  }

  if (state.researchLoadingAltId) return;

  state.researchLoadingAltId = altId;
  state.pendingResearch = null;
  renderAlternatives();

  els.researchModalTitle.textContent = `Riset: ${ideaName}`;
  els.btnApplyResearch.classList.add("hidden");
  openModalEl(els.researchModal);
  renderResearchProgressUI("tavily");

  researchAbortController = new AbortController();

  try {
    const result = await researchBusinessIdea(ideaName, {
      forceRefresh,
      signal: researchAbortController.signal,
      onStage: (stage) => {
        if (stage !== "cache_hit") renderResearchProgressUI(stage);
      },
    });

    if (state.researchLoadingAltId !== altId) return;
    state.researchLoadingAltId = null;
    researchAbortController = null;
    state.pendingResearch = { originMode, originIdeaId: altId, result };
    renderAlternatives();
    renderResearchPreviewUI(originMode, altId, result);
  } catch (err) {
    if (err?.name === "AbortError") return;
    state.researchLoadingAltId = null;
    researchAbortController = null;
    renderAlternatives();
    renderResearchErrorUI(err, originMode, altId);
  }
}

function formatExtractedValueForInput(criterion, val) {
  if (criterion.id === "C1") {
    return formatIndonesianNumber(Math.round(val), 0, 0);
  }
  const isInt = Math.abs(val - Math.round(val)) < 1e-6;
  return isInt ? String(Math.round(val)) : formatIndonesianNumber(val, 2, 0);
}

function applyPendingResearch() {
  if (!state.pendingResearch) return;
  const { originMode, originIdeaId, result } = state.pendingResearch;
  const targetWs = state.workspaces[originMode];
  const alt = targetWs?.alternatives.find((a) => a.id === originIdeaId);
  if (!alt) {
    closeResearchModal();
    showToast("Kartu ide usaha sudah dihapus sebelumnya.");
    return;
  }

  if (!alt.evidenceMeta) alt.evidenceMeta = createEmptyEvidenceMeta();

  const skippedNull = [];
  let appliedCount = 0;

  for (const c of CRITERIA) {
    const item = result.extraction.criteria[c.id];
    if (!item) continue;

    if (item.value !== null && Number.isFinite(item.value)) {
      alt.values[c.id] = formatExtractedValueForInput(c, item.value);
      appliedCount++;
    } else {
      skippedNull.push(c.id);
    }

    alt.evidence[c.id] = item.reason;
    alt.evidenceMeta[c.id] = {
      type: item.evidenceType,
      label: item.evidenceLabel,
      reason: item.reason,
      sourceTitle: item.sourceTitle,
      sourceUrl: item.sourceUrl,
      sourceDomain: item.sourceDomain,
      confidence: item.confidence,
    };
  }

  alt.showEvidence = true;
  targetWs.isSampleLoaded = false;
  targetWs.hasResult = false;
  targetWs.lastWhatIfTOPSIS = null;

  closeResearchModal();

  if (state.mode === originMode) {
    renderAlternatives();
    const { hardErrors, rangeWarnings } = validateWorkspaceAlternatives(targetWs);
    renderGlobalAlert(hardErrors, rangeWarnings, null);
  }

  if (skippedNull.length > 0) {
    showToast(
      `${appliedCount}/6 kriteria diterapkan. Cek manual untuk: ${skippedNull.join(", ")}.`
    );
  } else {
    showToast(`6/6 kriteria & Kartu Bukti berhasil diterapkan ke "${alt.name}" ✓`);
  }
}

/* ============================================================
   SHARE SECTION & MODAL PREVIEW 4:5 (WORKSPACE-SCOPED)
   ============================================================ */
async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error("Fallback");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    return true;
  }
}

function triggerPngDownload(dataUrl, filename = "ini-atau-itu-hasil.png") {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function buildActiveSharePayload() {
  const ws = getActiveWorkspace();
  const activeTopsis = ws.lastWhatIfTOPSIS || ws.lastTOPSIS;
  const alts = ws.lastParsedAlternatives;
  const ahp = ws.lastAHP;
  if (!activeTopsis || !alts || !ahp) return null;

  const winner = activeTopsis.ranking[0];
  const runnerUp = activeTopsis.ranking[1] || null;
  const winnerAlt = alts[winner.index];

  let priorityLabel = `CR = ${formatIndonesianNumber(ahp.cr, 3, 3)} · ${ahp.isConsistent ? "Konsisten" : "Perlu Revisi"}`;
  if (ws.lastWhatIfTOPSIS && ws.lastWhatIfTOPSIS !== ws.lastTOPSIS) {
    const baseTop = ws.lastTOPSIS?.ranking?.[0];
    const isChanged = baseTop && baseTop.id !== winner.id;
    priorityLabel = isChanged ? "Simulasi What-If (Peringkat Berubah)" : "Simulasi What-If Aktif";
  } else if (state.mode === "santai" && ws.prioritySource && ws.prioritySource !== "custom") {
    const preset = PRIORITY_PRESETS.find((p) => p.id === ws.prioritySource);
    if (preset) priorityLabel = `Prioritas: ${preset.title}`;
  }

  return {
    mode: state.mode,
    winnerName: winner.name,
    winnerScorePct: winner.score * 100,
    winnerTier: winner.tier.code,
    totalIdeas: alts.length,
    runnerUpName: runnerUp ? runnerUp.name : "",
    priorityLabel,
    rankings: activeTopsis.ranking.map((r) => ({
      rank: r.rank,
      name: r.name,
      scorePct: r.score * 100,
    })),
    winnerModalLabel: formatCriterionValue(CRITERIA[0], winnerAlt.values[0]),
    winnerMarginLabel: formatCriterionValue(CRITERIA[1], winnerAlt.values[1]),
    winnerHoursLabel: `Jam kerja: ${formatCriterionValue(CRITERIA[4], winnerAlt.values[4])}/minggu`,
    winnerDemandLabel: `Permintaan pasar: ${formatCriterionValue(CRITERIA[2], winnerAlt.values[2])}`,
  };
}

function closeShareModal() {
  closeModalEl(els.shareModal);
}

async function openShareModal() {
  const payload = buildActiveSharePayload();
  if (!payload) {
    showToast("Selesaikan perhitungan terlebih dahulu untuk membuat kartu share.");
    return;
  }

  playTap();
  state.shareAssets = null;
  els.shareLoading.classList.remove("hidden");
  els.sharePreviewContent.classList.add("hidden");
  els.btnShareNative.disabled = true;
  els.btnShareDownload.disabled = true;
  els.btnShareCopyCaption.disabled = true;
  openModalEl(els.shareModal);

  try {
    const assets = await renderShareCardCanvas(payload);
    state.shareAssets = assets;
    els.shareCardImg.src = assets.dataUrl;
    els.shareCaptionPreview.textContent = assets.caption;

    els.shareLoading.classList.add("hidden");
    els.sharePreviewContent.classList.remove("hidden");
    els.btnShareNative.disabled = false;
    els.btnShareDownload.disabled = false;
    els.btnShareCopyCaption.disabled = false;
    playReveal();
  } catch (err) {
    closeShareModal();
    showToast(`Gagal membuat kartu PNG: ${err?.message || "coba lagi"}`);
  }
}

function handleNativeShareClick() {
  const assets = state.shareAssets;
  if (!assets) return;
  const { pngFile, dataUrl, caption } = assets;

  if (
    typeof navigator !== "undefined" &&
    navigator.share &&
    pngFile &&
    navigator.canShare?.({ files: [pngFile] })
  ) {
    navigator.clipboard?.writeText(caption).catch(() => {});
    navigator
      .share({
        files: [pngFile],
        title: "Hasil Ini atau itu?",
        text: caption,
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        triggerPngDownload(dataUrl);
        copyTextToClipboard(caption).then(() => {
          showToast("Kartu PNG diunduh & caption disalin! Tinggal kirim ke WhatsApp.");
        });
      });
    return;
  }

  triggerPngDownload(dataUrl);
  copyTextToClipboard(caption).then(() => {
    showToast("Kartu PNG diunduh & caption disalin! Tinggal kirim ke WhatsApp.");
  });
}

/* ============================================================
   EVENTS
   ============================================================ */
function bindEvents() {
  els.btnModeSantai.addEventListener("click", () => setMode("santai"));
  els.btnModeTeliti.addEventListener("click", () => setMode("teliti"));

  // Mode Presisi: 2-step curated technical case studies (pilih dulu -> klik Muat Studi Kasus ke Form)
  if (els.precisionCasesGrid) {
    els.precisionCasesGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-precision-case]");
      if (!card) return;
      playTap();
      const ws = state.workspaces.teliti;
      ws.pendingPrecisionCaseId = card.dataset.precisionCase;
      els.precisionCasesGrid.querySelectorAll("[data-precision-case]").forEach((btn) => {
        const selected = btn.dataset.precisionCase === ws.pendingPrecisionCaseId;
        btn.classList.toggle("is-selected", selected);
        btn.setAttribute("aria-pressed", String(selected));
      });
      syncPrecisionCaseBar();
    });
  }

  if (els.btnApplyPrecisionCase) {
    els.btnApplyPrecisionCase.addEventListener("click", applyPendingPrecisionCaseToForm);
  }

  // Step 1 Quick Examples: 2-step flow (pilih chip dulu -> klik Pakai Contoh Ini ke Form)
  els.quickExamplesContainer.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-ex]");
    if (!btn) return;
    playTap();
    const ws = state.workspaces.santai;
    ws.pendingExampleId = btn.dataset.quickEx;
    els.quickExamplesContainer.querySelectorAll("[data-quick-ex]").forEach((chip) => {
      const selected = chip.dataset.quickEx === ws.pendingExampleId;
      chip.classList.toggle("is-selected", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    syncExampleApplyBar();
  });

  if (els.btnRandomExample) {
    els.btnRandomExample.addEventListener("click", () => {
      playTap();
      if (els.iconRefreshExample && !prefersReducedMotion()) {
        exampleSpinDeg += 360;
        els.iconRefreshExample.style.transform = `rotate(${exampleSpinDeg}deg)`;
      }
      const ws = state.workspaces.santai;
      const totalBatches = getTotalExampleBatches();
      ws.currentBatchIndex = (ws.currentBatchIndex + 1) % totalBatches;
      ws.pendingExampleId = null;
      renderQuickExamples({ animateBatch: true });
    });
  }

  if (els.btnApplyExample) {
    els.btnApplyExample.addEventListener("click", applyPendingExampleToForm);
  }

  // Navigasi eksplisit antar tahap (Stepper 1-2-3 terkunci non-clickable)
  els.btnNextStep2.addEventListener("click", () => goToStep(2));
  els.btnBackStep1.addEventListener("click", () => goToStep(1));
  els.btnBackStep2.addEventListener("click", () => goToStep(2));
  els.btnEditInput.addEventListener("click", () => goToStep(1));
  els.btnRunDuel.addEventListener("click", () => {
    playTap();
    startChoreographedCalculation();
  });
  els.btnRerunDuel.addEventListener("click", () => {
    playTap();
    startChoreographedCalculation();
  });
  els.btnResetAll.addEventListener("click", resetActiveWorkspace);
  els.btnRestartStep2.addEventListener("click", resetActiveWorkspace);
  els.btnRestartStep3.addEventListener("click", resetActiveWorkspace);
  els.btnCopySummary.addEventListener("click", () => {
    playTap();
    copySummaryText();
  });

  els.btnToggleProcLog.addEventListener("click", () => {
    playTap();
    const hidden = els.processExpanded.classList.toggle("hidden");
    els.btnToggleProcLog.textContent = hidden
      ? "✓ 3 Tahap Hitung Selesai · Lihat Log ▾"
      : "✓ 3 Tahap Hitung Selesai · Tutup Log ▴";
  });

  els.btnAddAlt.addEventListener("click", () => {
    const ws = getActiveWorkspace();
    const maxAlts = state.mode === "santai" ? 4 : MAX_ALTERNATIVES;
    if (ws.alternatives.length >= maxAlts) return;
    playTap();
    ws.alternatives.push(createBlankIdea());
    ws.isSampleLoaded = false;
    ws.hasResult = false;
    renderAlternatives();
  });

  els.btnResetAhp.addEventListener("click", () => {
    playTap();
    const ws = getActiveWorkspace();
    ws.prioritySource = "seimbang";
    ws.pairwiseUpper = { ...BALANCED_PRESET.pairwiseUpper };
    renderStep2();
    renderGlobalAlert([], [], ws.lastAHP);
    showToast("Bobot AHP disetel seimbang (1:1)");
  });

  // Step 1 delegated clicks
  els.altContainer.addEventListener("click", (e) => {
    const ws = getActiveWorkspace();

    const researchBtn = e.target.closest("[data-research-alt]");
    if (researchBtn) {
      playTap();
      openResearchForAlternative(researchBtn.dataset.researchAlt, { originMode: state.mode });
      return;
    }

    const removeBtn = e.target.closest("[data-remove-alt]");
    if (removeBtn && ws.alternatives.length > MIN_ALTERNATIVES) {
      playTap();
      ws.alternatives = ws.alternatives.filter((a) => a.id !== removeBtn.dataset.removeAlt);
      ws.isSampleLoaded = false;
      ws.hasResult = false;
      renderAlternatives();
      return;
    }

    const chip = e.target.closest("[data-chip-alt]");
    if (chip) {
      playTap();
      const altId = chip.dataset.chipAlt;
      const critId = chip.dataset.chipCrit;
      const chipVal = chip.dataset.chipVal;
      const alt = ws.alternatives.find((a) => a.id === altId);
      const crit = CRITERIA.find((c) => c.id === critId);
      if (!alt || !crit) return;

      alt.values[critId] = chipVal;
      ws.isSampleLoaded = false;
      ws.hasResult = false;

      const card = chip.closest("[data-alt-card]");
      if (card) {
        card.classList.remove("is-incomplete");
        // Sinkronkan input angka (mis. C1) dan slider (mis. C5) secara in-place!
        const numInput = card.querySelector(`[data-alt-id="${altId}"][data-crit-id="${critId}"]`);
        if (numInput) {
          numInput.value = chipVal;
          numInput.classList.remove("is-invalid");
        }
        const slider = card.querySelector(`[data-slider-alt="${altId}"][data-slider-crit="${critId}"]`);
        if (slider) {
          const parsed = parseIndonesianNumber(chipVal);
          if (parsed.ok) {
            slider.value = String(Math.round(parsed.value));
            updateSliderVisual(slider);
          }
        }
        const readout = card.querySelector(`[data-readout="${altId}-${critId}"]`);
        if (readout) {
          readout.textContent = formatSantaiReadout(crit, chipVal);
        }
        syncAllQuickChips(card);
      }

      if (!els.globalAlert.classList.contains("hidden")) {
        const { hardErrors, rangeWarnings } = validateWorkspaceAlternatives(ws);
        renderGlobalAlert(hardErrors, rangeWarnings, null);
      }
      return;
    }

    const evToggle = e.target.closest("[data-toggle-ev]");
    if (evToggle) {
      const alt = ws.alternatives.find((a) => a.id === evToggle.dataset.toggleEv);
      if (!alt) return;
      alt.showEvidence = !alt.showEvidence;
      renderAlternatives();
    }
  });

  // Step 1 delegated inputs (IN-PLACE updates ONLY — anti-hilang fokus!)
  els.altContainer.addEventListener("input", (e) => {
    const ws = getActiveWorkspace();
    const target = e.target;
    const card = target.closest("[data-alt-card]");

    if (target.matches("[data-alt-name]")) {
      const alt = ws.alternatives.find((a) => a.id === target.dataset.altName);
      if (alt) {
        alt.name = target.value;
        ws.isSampleLoaded = false;
        ws.hasResult = false;
        if (card) card.classList.remove("is-incomplete");
        if (!els.globalAlert.classList.contains("hidden")) {
          const { hardErrors, rangeWarnings } = validateWorkspaceAlternatives(ws);
          renderGlobalAlert(hardErrors, rangeWarnings, null);
        }
      }
      return;
    }

    if (target.matches("[data-slider-alt][data-slider-crit]")) {
      const altId = target.dataset.sliderAlt;
      const critId = target.dataset.sliderCrit;
      const alt = ws.alternatives.find((a) => a.id === altId);
      const crit = CRITERIA.find((c) => c.id === critId);
      if (!alt || !crit) return;

      alt.values[critId] = target.value;
      ws.isSampleLoaded = false;
      ws.hasResult = false;

      if (card) {
        card.classList.remove("is-incomplete");
        const readout = card.querySelector(`[data-readout="${altId}-${critId}"]`);
        if (readout) readout.textContent = formatSantaiReadout(crit, target.value);
        syncAllQuickChips(card);
      }
      updateSliderVisual(target);

      if (!els.globalAlert.classList.contains("hidden")) {
        const { hardErrors, rangeWarnings } = validateWorkspaceAlternatives(ws);
        renderGlobalAlert(hardErrors, rangeWarnings, null);
      }
      return;
    }

    if (target.matches("[data-alt-id][data-crit-id]")) {
      const altId = target.dataset.altId;
      const critId = target.dataset.critId;
      const alt = ws.alternatives.find((a) => a.id === altId);
      const crit = CRITERIA.find((c) => c.id === critId);
      if (!alt || !crit) return;

      alt.values[critId] = target.value;
      ws.isSampleLoaded = false;
      ws.hasResult = false;

      const parsed = parseIndonesianNumber(target.value);
      const invalid =
        target.value.trim() !== "" &&
        (!parsed.ok || parsed.value <= 0 || !validateCriterionValue(crit, parsed.value).ok);
      target.classList.toggle("is-invalid", invalid);

      if (card) {
        card.classList.remove("is-incomplete");
        const readout = card.querySelector(`[data-readout="${altId}-${critId}"]`);
        if (readout) readout.textContent = formatSantaiReadout(crit, target.value);
        syncAllQuickChips(card);
      }

      if (!els.globalAlert.classList.contains("hidden")) {
        const { hardErrors, rangeWarnings } = validateWorkspaceAlternatives(ws);
        renderGlobalAlert(hardErrors, rangeWarnings, null);
      }
      return;
    }

    if (target.matches("[data-ev-alt][data-ev-crit]")) {
      const alt = ws.alternatives.find((a) => a.id === target.dataset.evAlt);
      if (alt) {
        const critId = target.dataset.evCrit;
        alt.evidence[critId] = target.value;
        if (!alt.evidenceMeta) alt.evidenceMeta = createEmptyEvidenceMeta();
        alt.evidenceMeta[critId] = target.value.trim()
          ? { type: "manual", label: "Catatan Manual" }
          : null;
      }
    }
  });

  // Step 2 presets & AHP sliders
  els.presetCardsContainer.addEventListener("click", (e) => {
    const card = e.target.closest("[data-preset-id]");
    if (!card) return;
    const preset = PRIORITY_PRESETS.find((p) => p.id === card.dataset.presetId);
    if (!preset) return;
    playTap();
    const ws = getActiveWorkspace();
    ws.prioritySource = preset.id;
    ws.pairwiseUpper = { ...preset.pairwiseUpper };
    ws.hasResult = false;
    renderStep2();
    syncAllQuickChips();
    showToast(`Gaya Main "${preset.title}" dipilih`);
  });

  els.ahpPairsContainer.addEventListener("input", (e) => {
    const slider = e.target.closest("[data-pair-key]");
    if (!slider) return;
    const ws = getActiveWorkspace();
    ws.pairwiseUpper[slider.dataset.pairKey] = sliderToSaaty(slider.value);
    ws.prioritySource = "custom";
    ws.hasResult = false;
    renderStep2();
    renderGlobalAlert([], [], ws.lastAHP);
  });

  // Step 3 SVG chart hover/tap interactions
  const handleChartInteraction = (e) => {
    const ws = getActiveWorkspace();
    if (!ws.lastTOPSIS || !ws.lastParsedAlternatives) return;
    const barGroup = e.target.closest("[data-chart-alt]");
    if (barGroup) {
      const altIdx = Number(barGroup.dataset.chartAlt);
      if (altIdx !== ws.focusedAltIndex) {
        ws.focusedAltIndex = altIdx;
        renderInteractiveSVGChart(ws.lastTOPSIS, ws.lastParsedAlternatives);
      } else {
        const item = ws.lastTOPSIS.ranking.find((r) => r.index === altIdx);
        if (item) updateAnchoredChartInfo(item, null);
      }
      return;
    }

    const contribCell = e.target.closest("[data-contrib-crit]");
    if (contribCell) {
      const critIdx = Number(contribCell.dataset.contribCrit);
      const item =
        ws.lastTOPSIS.ranking.find((r) => r.index === ws.focusedAltIndex) ||
        ws.lastTOPSIS.ranking[0];
      els.svgChartContainer
        .querySelectorAll(".contrib-cell")
        .forEach((el) => el.classList.toggle("is-focused", el === contribCell));
      updateAnchoredChartInfo(item, critIdx);
    }
  };

  els.svgChartContainer.addEventListener("click", handleChartInteraction);
  els.svgChartContainer.addEventListener("mouseover", handleChartInteraction);

  // Winner Card 2D Cursor Specular Light (Desktop Mouse Only — Zero 3D Rotation)
  els.winnerCardSlot.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
    const card = e.target.closest(".winner-card");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    card.style.setProperty("--mx", `${x.toFixed(1)}%`);
    card.style.setProperty("--my", `${y.toFixed(1)}%`);
  });

  // What-If sliders (NO audio on slider input!)
  els.whatIfSliders.addEventListener("input", (e) => {
    cancelScoreCountUp();
    const ws = getActiveWorkspace();
    const slider = e.target.closest("[data-whatif-idx]");
    if (!slider || !ws.whatIfRawWeights) return;
    ws.whatIfRawWeights[Number(slider.dataset.whatifIdx)] = Number(slider.value);
    updateWhatIfResults({ markSimulated: true });
  });

  els.btnResetWhatIf.addEventListener("click", () => {
    cancelScoreCountUp();
    playTap();
    const ws = getActiveWorkspace();
    if (!ws.lastAHP) return;
    renderWhatIfSection(ws.lastAHP.weights);
    ws.lastWhatIfTOPSIS = null;
    showToast("Bobot What-If dikembalikan ke bobot AHP");
  });

  // Share Section & Modal events
  els.btnOpenShareModal.addEventListener("click", openShareModal);
  els.btnShareNewIdea.addEventListener("click", resetActiveWorkspace);
  els.btnCloseShareModal.addEventListener("click", closeShareModal);
  els.btnShareNative.addEventListener("click", () => {
    playTap();
    handleNativeShareClick();
  });
  els.btnShareDownload.addEventListener("click", () => {
    if (!state.shareAssets?.dataUrl) return;
    playTap();
    triggerPngDownload(state.shareAssets.dataUrl);
    showToast("Kartu PNG berhasil disimpan!");
  });
  els.btnShareCopyCaption.addEventListener("click", async () => {
    if (!state.shareAssets?.caption) return;
    playTap();
    await copyTextToClipboard(state.shareAssets.caption);
    showToast("Caption WhatsApp berhasil disalin!");
  });
  els.shareModal.addEventListener("click", (e) => {
    if (e.target.matches("[data-share-close]")) closeShareModal();
  });

  // Research Modal events
  els.btnCloseResearchModal.addEventListener("click", closeResearchModal);
  els.btnCancelResearch.addEventListener("click", closeResearchModal);
  els.btnApplyResearch.addEventListener("click", () => {
    playTap();
    applyPendingResearch();
  });

  els.researchModal.addEventListener("click", (e) => {
    if (e.target.matches("[data-modal-close]")) {
      closeResearchModal();
      return;
    }
    const refreshBtn = e.target.closest("[data-force-refresh-alt]");
    if (refreshBtn) {
      playTap();
      const targetAltId = refreshBtn.dataset.forceRefreshAlt;
      const originMode = refreshBtn.dataset.forceRefreshMode || state.mode;
      state.researchLoadingAltId = null;
      openResearchForAlternative(targetAltId, { forceRefresh: true, originMode });
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (els.shareModal.classList.contains("is-open")) {
        closeShareModal();
      } else if (els.researchModal.classList.contains("is-open")) {
        closeResearchModal();
      }
    }
  });

  // Back to top, scroll spy & subtle bookend aurora parallax (passive + rAF)
  els.btnBackToTop.addEventListener("click", () => {
    playTap();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener(
    "scroll",
    () => {
      updateScrollSpyAndBackToTop();
      scheduleParallaxUpdate();
    },
    { passive: true }
  );
  window.addEventListener(
    "resize",
    () => {
      syncHeaderHeight();
      scheduleParallaxUpdate();
      revealVisibleBottomItems();
    },
    { passive: true }
  );
}

/* ============================================================
   RUNTIME DOMAIN LOCK & ANTI-IFRAME GUARD (LOCAL DEV SAFE)
   ============================================================ */
const OFFICIAL_DOMAIN = "hnffporto1.github.io";
const OFFICIAL_URL = "https://hnffporto1.github.io";

function isLocalDevEnvironment() {
  if (typeof window === "undefined" || !window.location) return true;
  const hostname = String(window.location.hostname || "").toLowerCase();
  const protocol = String(window.location.protocol || "").toLowerCase();
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]" ||
    protocol === "file:"
  );
}

function renderGuardOverlay(title, message) {
  if (typeof document === "undefined" || !document.body) return;
  const overlay = document.createElement("div");
  overlay.className = "domain-guard-overlay";
  overlay.setAttribute("role", "alertdialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `
    <div class="domain-guard-card">
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <a class="domain-guard-btn" href="${OFFICIAL_URL}" target="_top" rel="noopener noreferrer">
        Buka Situs Resmi Ini atau Itu?™
      </a>
    </div>
  `;
  document.body.appendChild(overlay);
}

function enforceOriginAndFrameGuard() {
  const isLocalDev = isLocalDevEnvironment();
  if (isLocalDev) return true;

  const hostname = String(window.location.hostname || "").toLowerCase();
  if (hostname !== OFFICIAL_DOMAIN) {
    renderGuardOverlay(
      "Domain Tidak Resmi",
      "Ini atau Itu?™ adalah perangkat lunak milik T. Hanif A. (All Rights Reserved). Gunakan aplikasi hanya melalui situs resmi hnffporto1.github.io."
    );
    return false;
  }

  let isFramed = false;
  try {
    isFramed = window.top !== window.self;
  } catch {
    isFramed = true;
  }

  if (isFramed) {
    try {
      window.top.location.replace(OFFICIAL_URL);
    } catch {
      renderGuardOverlay(
        "Tampilan Frame Tidak Diizinkan",
        "Untuk keamanan dan perlindungan hak cipta, Ini atau Itu?™ tidak dapat disematkan di dalam iframe pihak ketiga."
      );
    }
    return false;
  }

  return true;
}

// Init
if (enforceOriginAndFrameGuard()) {
  try {
    console.info(
      "%cIni atau Itu?™%c Copyright © 2026 T. Hanif A. All Rights Reserved. — https://hnffporto1.github.io",
      "font-weight:800;color:#7C3AED;font-size:13px;",
      "color:#524B5C;font-size:12px;"
    );
  } catch {
    // Abaikan jika console tidak tersedia
  }

  syncHeaderHeight();
  document.fonts?.ready?.then(syncHeaderHeight);
  renderQuickExamples();
  renderPrecisionCases();
  renderAlternatives();
  triggerStaggerIn(els.altContainer, ".duel-card");
  renderStep2();
  syncAllQuickChips();
  syncAllSliderVisuals();
  bindEvents();
  refreshScrollReveal();
  scheduleParallaxUpdate();

  window.__INI_ATAU_ITU__ = {
    owner: "T. Hanif A.",
    product: "Ini atau Itu?™",
    workerBaseUrl: WORKER_BASE_URL,
    presets: PRIORITY_PRESETS,
  };
}
