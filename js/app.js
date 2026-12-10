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
import { PRIORITY_PRESETS, SANTAI_CHIPS, QUICK_EXAMPLES, getRandomScenario } from "./presets.js";
import { researchBusinessIdea, isPlaceholderIdeaName } from "./research.js";
import { sanitizeUrl } from "./research-validator.js";
import { renderShareCardCanvas } from "./share-card.js";

const SANTAI_MICRO_HINTS = Object.freeze({
  C1: "Perkiraan duit awal sampai usaha siap jalan.",
  C2: "Persentase untung sebelum biaya operasional.",
  C3: "Seberapa banyak orang yang butuh/nyari produk ini?",
  C4: "Seberapa padat pesaing di sekitarmu?",
  C5: "Total jam yang perlu kamu luangkan per minggu.",
  C6: "Seberapa ribet izin, alat, atau skill awalnya?",
});

const MIN_ALTERNATIVES = 2;
const MAX_ALTERNATIVES = 5;

let altSeq = 1;
let activeRunId = 0;
let scrollRevealObserver = null;
let researchAbortController = null;

function createEmptyEvidenceMeta() {
  const meta = {};
  for (const c of CRITERIA) meta[c.id] = null;
  return meta;
}

function createStarterAlternative(defaultName, variant = 0) {
  const starterValues =
    variant === 0
      ? { C1: "15.000.000", C2: "45", C3: "8", C4: "7", C5: "40", C6: "5" }
      : { C1: "3.000.000", C2: "60", C3: "5", C4: "4", C5: "15", C6: "2" };
  const evidence = {};
  for (const c of CRITERIA) evidence[c.id] = "";
  return {
    id: `alt-${altSeq++}`,
    name: defaultName,
    values: { ...starterValues },
    evidence,
    evidenceMeta: createEmptyEvidenceMeta(),
    showEvidence: false,
  };
}

const defaultPreset = PRIORITY_PRESETS.find((p) => p.id === "kejar-cuan") || PRIORITY_PRESETS[0];

const state = {
  mode: "santai", // "santai" | "teliti"
  step: 1, // 1 | 2 | 3
  prioritySource: defaultPreset.id, // preset id | "custom"
  alternatives: [
    createStarterAlternative("Ide Usaha A", 0),
    createStarterAlternative("Ide Usaha B", 1),
  ],
  pairwiseUpper: { ...defaultPreset.pairwiseUpper },
  isSampleLoaded: false,
  hasResult: false,
  lastAHP: null,
  lastTOPSIS: null,
  lastWhatIfTOPSIS: null,
  lastParsedAlternatives: null,
  whatIfRawWeights: null,
  focusedAltIndex: 0,
  activeScenarioId: null,
  researchLoadingAltId: null,
  pendingResearch: null,
  shareAssets: null,
};

const els = {
  siteHeader: document.getElementById("site-header"),
  btnModeSantai: document.getElementById("btn-mode-santai"),
  btnModeTeliti: document.getElementById("btn-mode-teliti"),
  heroSantai: document.getElementById("hero-santai"),
  heroTeliti: document.getElementById("hero-teliti"),
  quickExamplesContainer: document.getElementById("quick-examples-container"),
  btnRandomExample: document.getElementById("btn-random-example"),
  activeScenarioPill: document.getElementById("active-scenario-pill"),
  btnLoadSample: document.getElementById("btn-load-sample"),
  stepNavBtns: Array.from(document.querySelectorAll("[data-step-nav]")),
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
  btnEditInput: document.getElementById("btn-edit-input"),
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
   UTILITIES: HEADER HEIGHT, TOAST, SCROLL-REVEAL, SCROLL-SPY
   ============================================================ */
const SLIDER_BASE_COLOR = "var(--slider-base, rgba(148, 163, 184, 0.24))";

const SLIDER_PALETTES = Object.freeze({
  pairwise: [
    { pos: 0, rgb: [217, 56, 30] }, // #D9381E Coral
    { pos: 0.25, rgb: [219, 39, 119] }, // #DB2777 Berry Rose
    { pos: 0.5, rgb: [79, 70, 229] }, // #4F46E5 Indigo
    { pos: 0.75, rgb: [37, 99, 235] }, // #2563EB Cobalt
    { pos: 1, rgb: [15, 118, 110] }, // #0F766E Deep Teal
  ],
  benefit: [
    { pos: 0, rgb: [217, 56, 30] }, // #D9381E
    { pos: 0.5, rgb: [217, 119, 6] }, // #D97706
    { pos: 1, rgb: [4, 120, 87] }, // #047857
  ],
  cost: [
    { pos: 0, rgb: [4, 120, 87] }, // #047857
    { pos: 0.5, rgb: [37, 99, 235] }, // #2563EB
    { pos: 1, rgb: [225, 29, 72] }, // #E11D48
  ],
  weight: [
    { pos: 0, rgb: [2, 132, 199] }, // #0284C7
    { pos: 0.5, rgb: [124, 58, 237] }, // #7C3AED
    { pos: 1, rgb: [217, 56, 30] }, // #D9381E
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
  const stops = SLIDER_PALETTES[kind] || SLIDER_PALETTES.weight;

  const min = Number(inputEl.min ?? 0);
  const max = Number(inputEl.max ?? 100);
  const val = Number(inputEl.value ?? min);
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

function syncAllSliderVisuals() {
  document.querySelectorAll('input[type="range"].smooth-slider').forEach(updateSliderVisual);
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
  if (pct < 25) return "Tipis";
  if (pct < 55) return "Sehat";
  return "Tebal";
}

function refreshScrollReveal() {
  const targets = Array.from(document.querySelectorAll(".scroll-reveal"));
  if (targets.length === 0) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof IntersectionObserver === "undefined") {
    targets.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  if (scrollRevealObserver) scrollRevealObserver.disconnect();

  scrollRevealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          scrollRevealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: "0px 0px -24px 0px" }
  );

  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.98) {
      el.classList.add("is-revealed");
    } else {
      scrollRevealObserver.observe(el);
    }
  });
}

function updateScrollSpyAndBackToTop() {
  const y = window.scrollY || window.pageYOffset;
  els.btnBackToTop.classList.toggle("is-visible", y > 260);

  if (state.step !== 3 || els.resultsWrapper.classList.contains("hidden")) return;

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
   VALIDATION & AHP COMPUTATION
   ============================================================ */
function computeCurrentAHP() {
  const matrix = buildPairwiseMatrix(CRITERIA.length, state.pairwiseUpper);
  const ahp = calculateAHP(matrix);
  state.lastAHP = ahp;
  return ahp;
}

function validateAlternativesState() {
  const hardErrors = [];
  const rangeWarnings = [];
  const fieldErrors = {};
  const parsedAlternatives = [];

  if (state.alternatives.length < MIN_ALTERNATIVES) {
    hardErrors.push("Minimal harus ada 2 ide usaha untuk dibandingkan.");
  }

  state.alternatives.forEach((alt, idx) => {
    const label = alt.name.trim() || `Ide Usaha #${idx + 1}`;
    const numericValues = [];
    fieldErrors[alt.id] = {};

    if (!alt.name.trim()) {
      hardErrors.push(`Ide #${idx + 1}: nama ide usaha tidak boleh kosong.`);
    }

    CRITERIA.forEach((c) => {
      const raw = alt.values[c.id];
      const parsed = parseIndonesianNumber(raw);

      if (!parsed.ok) {
        fieldErrors[alt.id][c.id] = parsed.error;
        hardErrors.push(`${label} — ${c.id} (${c.name}): ${parsed.error}`);
        numericValues.push(NaN);
        return;
      }

      // Hard-block untuk Modal Awal <= 0
      if (c.id === "C1" && parsed.value <= 0) {
        const msg = `${c.id} (${c.name}) harus lebih besar dari 0.`;
        fieldErrors[alt.id][c.id] = msg;
        hardErrors.push(`${label} — ${msg}`);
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

  return { hardErrors, rangeWarnings, fieldErrors, parsedAlternatives };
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
    <strong>${hardErrors.length > 0 ? "Periksa Input Wajib" : "Banner Peringatan Luar Rentang / Konsistensi"} (${items.length})</strong>
    <ul>${items.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>
  `;
}

/* ============================================================
   MODE SWITCHING & STEP NAVIGATION (SHARED STATE SAFE)
   ============================================================ */
function setMode(nextMode) {
  if (state.mode === nextMode) return;
  activeRunId++; // Cancel any in-flight calculation choreography
  if (researchAbortController || state.researchLoadingAltId) {
    closeResearchModal();
  }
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
    : "Isi angka presisi format Indonesia (mis. 15.000.000,5) untuk C1–C6 atau gunakan tombol Riset AI + Kartu Bukti.";

  els.step2Heading.textContent = isSantai
    ? "2. Pilih Gaya Mainmu"
    : "2. Pembobotan AHP Mode Teliti (15 Pasangan)";

  els.step2Desc.innerHTML = isSantai
    ? "Pilih gaya yang paling cocok dengan kondisimu sekarang—bobot di balik layar otomatis terhitung pakai rumus AHP valid."
    : "Atur 15 pasangan kriteria (skala Saaty 9–1–9). Sisi bawah matriks otomatis resiprokal (<code>1/a</code>) dengan live <code>CR</code>.";

  renderAlternatives();
  renderStep2();
  syncHeaderHeight();
  refreshScrollReveal();
  showToast(
    isSantai
      ? "Mode Santai aktif (Sunset Peach Glass)"
      : "Mode Teliti aktif (Dusk Slate Glass)"
  );
}

function setActivePanel(stepNum) {
  state.step = stepNum;
  [els.panel1, els.panel2, els.panel3].forEach((panel, idx) => {
    const active = idx + 1 === stepNum;
    panel.classList.toggle("hidden", !active);
    panel.classList.toggle("is-visible", active);
  });

  els.stepNavBtns.forEach((btn) => {
    const n = Number(btn.dataset.stepNav);
    btn.classList.toggle("is-active", n === stepNum);
    btn.classList.toggle("is-done", n < stepNum);
  });

  if (stepNum === 2) renderStep2();
  refreshScrollReveal();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function goToStep(targetStep) {
  if (targetStep === 1) {
    activeRunId++;
    setActivePanel(1);
    return;
  }

  const { hardErrors, rangeWarnings } = validateAlternativesState();
  const ahp = computeCurrentAHP();
  renderGlobalAlert(hardErrors, rangeWarnings, targetStep >= 2 ? ahp : null);

  if (hardErrors.length > 0) {
    renderAlternatives();
    els.globalAlert.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  if (targetStep === 2) {
    activeRunId++;
    setActivePanel(2);
    return;
  }

  if (targetStep === 3) {
    startChoreographedCalculation();
  }
}

/* ============================================================
   STEP 1 RENDERING (SANTAI & TELITI)
   ============================================================ */
function renderQuickExamples() {
  const featured = QUICK_EXAMPLES.slice(0, 3);
  els.quickExamplesContainer.innerHTML = featured
    .map((ex, idx) => {
      const isActive = state.activeScenarioId === ex.id;
      return `
        <button
          type="button"
          class="quick-example-chip ${isActive ? "is-active" : ""}"
          data-quick-ex="${ex.id}"
          data-chip-tone="${idx}"
        >
          ${escapeHtml(ex.label)}
        </button>
      `;
    })
    .join("");

  const activeScenario = QUICK_EXAMPLES.find((e) => e.id === state.activeScenarioId);
  const isInFeatured = featured.some((f) => f.id === state.activeScenarioId);

  if (activeScenario && !isInFeatured && els.activeScenarioPill) {
    els.activeScenarioPill.textContent = `Skenario aktif: ${activeScenario.label}`;
    els.activeScenarioPill.classList.remove("hidden");
  } else if (els.activeScenarioPill) {
    els.activeScenarioPill.classList.add("hidden");
  }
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
    const displayText = parsed.ok ? formatCriterionValue(crit, parsed.value) : "Perlu angka";
    const err = errMap[critId];

    // PENTING: Jangan paksa chip aktif jika nilai user tidak persis sama dengan chip!
    const chipsHtml = chips
      .map((ch) => {
        const chParsed = parseIndonesianNumber(ch.value);
        const exactMatch =
          parsed.ok && chParsed.ok && Math.abs(parsed.value - chParsed.value) < 1e-6;
        return `
          <button
            type="button"
            class="chip-btn ${exactMatch ? "is-active" : ""}"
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

  // C1: Modal Awal (chip + field angka format Indonesia)
  const c1Input = `
    <input
      type="text"
      inputmode="decimal"
      class="num-input ${errMap.C1 ? "is-invalid" : ""}"
      data-alt-id="${alt.id}"
      data-crit-id="C1"
      value="${escapeHtml(alt.values.C1 ?? "")}"
      placeholder="Ketik modal (mis. 15.000.000)"
      autocomplete="off"
    />
  `;

  // C2: Margin Kotor (slider 5%-90% + label dinamis Tipis/Sehat/Tebal + angka pasti)
  const c2Crit = CRITERIA.find((c) => c.id === "C2");
  const c2Parsed = parseIndonesianNumber(alt.values.C2);
  const c2SliderVal = c2Parsed.ok ? Math.min(90, Math.max(5, Math.round(c2Parsed.value))) : 45;
  const c2Badge = c2Parsed.ok
    ? `${formatIndonesianNumber(c2Parsed.value, 1)}% • ${getMarginLabel(c2Parsed.value)}`
    : "Perlu angka";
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
        min="5"
        max="90"
        step="1"
        value="${c2SliderVal}"
        data-slider-alt="${alt.id}"
        data-slider-crit="C2"
        aria-label="Slider Margin Kotor ${escapeHtml(alt.name)}"
      />
      ${errMap.C2 ? `<span class="field-err">${escapeHtml(errMap.C2)}</span>` : ""}
    </div>
  `;

  // C5: Jam Kerja/Minggu (chip + slider halus)
  const c5Parsed = parseIndonesianNumber(alt.values.C5);
  const c5SliderVal = c5Parsed.ok ? Math.min(100, Math.max(5, Math.round(c5Parsed.value))) : 40;
  const c5Slider = `
    <input
      type="range"
      class="smooth-slider"
      data-slider-kind="cost"
      min="5"
      max="100"
      step="1"
      value="${c5SliderVal}"
      data-slider-alt="${alt.id}"
      data-slider-crit="C5"
      aria-label="Slider Jam Kerja ${escapeHtml(alt.name)}"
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
        const val = alt.values[c.id] ?? "";
        const err = errMap[c.id] || "";
        const showErr = val !== "" && err;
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
              value="${escapeHtml(val)}"
              placeholder="${escapeHtml(c.placeholder)}"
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
      ? `<div class="research-crit-source" style="grid-column:2"><a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(meta.sourceTitle || meta.sourceDomain || safeLink)}</a></div>`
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

function renderAlternatives() {
  const maxAlts = state.mode === "santai" ? 4 : MAX_ALTERNATIVES;
  els.btnAddAlt.disabled = state.alternatives.length >= maxAlts;
  els.altCountLabel.textContent = `${state.alternatives.length} ide usaha aktif (min. 2, maks. ${maxAlts})`;

  if (state.isSampleLoaded) {
    els.sampleNotice.classList.remove("hidden");
    els.sampleNotice.innerHTML = `
      <strong>Kasus Uji Validasi Manual:</strong> Dataset uji standar untuk pencocokan Excel
      (bukan riset pasar aktual). Bebas diubah kapan saja.
    `;
  } else {
    els.sampleNotice.classList.add("hidden");
  }

  const { fieldErrors } = validateAlternativesState();

  els.altContainer.innerHTML = state.alternatives
    .map((alt, idx) => {
      const slotName = idx === 0 ? "INI" : idx === 1 ? "ITU" : `IDE #${idx + 1}`;
      const bodyHtml =
        state.mode === "santai"
          ? renderSantaiCardBody(alt, fieldErrors[alt.id] || {})
          : renderTelitiCardBody(alt, fieldErrors[alt.id] || {});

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
            <span>${isResearching ? "Sedang Meriset..." : "Isi Otomatis via Riset AI"}</span>
          </button>
          <span class="ai-research-hint">Estimasi otomatis dari data pasar</span>
        </div>
      `;

      return `
        <article class="duel-card" data-alt-card="${alt.id}" data-card-index="${idx % 4}">
          <div class="duel-card-head">
            <span class="slot-tag slot-${idx % 5}">${slotName}</span>
            <input
              type="text"
              class="alt-name-input"
              data-alt-name="${alt.id}"
              value="${escapeHtml(alt.name)}"
              placeholder="Nama ide usaha..."
              aria-label="Nama ide usaha ${idx + 1}"
            />
            <button
              type="button"
              class="btn-icon-remove"
              data-remove-alt="${alt.id}"
              ${state.alternatives.length <= MIN_ALTERNATIVES ? "disabled" : ""}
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

  syncAllSliderVisuals();
}

/* ============================================================
   STEP 2 RENDERING (PRESETS & 15 PAIRWISE AHP)
   ============================================================ */
function renderStep2() {
  const ahp = computeCurrentAHP();

  if (state.mode === "santai") {
    if (state.prioritySource === "custom") {
      els.customPriorityBanner.classList.remove("hidden");
      els.customPriorityBanner.innerHTML = `
        <strong>Prioritas Kustom (dari Mode Teliti)</strong> — Bobot AHP kustom Anda tetap
        dipertahankan (CR = <code>${formatIndonesianNumber(ahp.cr, 4, 4)}</code>). Klik salah satu
        kartu Gaya Main di bawah jika ingin menggantinya dengan preset.
      `;
    } else {
      els.customPriorityBanner.classList.add("hidden");
    }

    els.presetCardsContainer.innerHTML = PRIORITY_PRESETS.map((p) => {
      const selected = state.prioritySource === p.id;
      return `
        <button
          type="button"
          class="preset-card ${selected ? "is-selected" : ""}"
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
    renderAHPPairsDOM();
  } else {
    syncAHPPairsDOM();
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

  syncAllSliderVisuals();
}

function renderAHPPairsDOM() {
  const parts = [];
  for (let i = 0; i < CRITERIA.length; i++) {
    for (let j = i + 1; j < CRITERIA.length; j++) {
      const key = `${i}-${j}`;
      const left = CRITERIA[i];
      const right = CRITERIA[j];
      const val = state.pairwiseUpper[key] ?? 1;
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

function syncAHPPairsDOM() {
  for (let i = 0; i < CRITERIA.length; i++) {
    for (let j = i + 1; j < CRITERIA.length; j++) {
      const key = `${i}-${j}`;
      const val = state.pairwiseUpper[key] ?? 1;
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
  const { hardErrors, rangeWarnings, parsedAlternatives } = validateAlternativesState();
  const ahp = computeCurrentAHP();
  renderGlobalAlert(hardErrors, rangeWarnings, ahp);

  if (hardErrors.length > 0) {
    setActivePanel(1);
    renderAlternatives();
    els.globalAlert.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const topsis = calculateTOPSIS({
    alternatives: parsedAlternatives,
    criteria: CRITERIA,
    weights: ahp.weights,
  });

  state.lastAHP = ahp;
  state.lastTOPSIS = topsis;
  state.lastWhatIfTOPSIS = null;
  state.lastParsedAlternatives = parsedAlternatives;
  state.hasResult = true;
  state.focusedAltIndex = topsis.ranking[0].index;

  const runId = ++activeRunId;
  setActivePanel(3);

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

    renderFullResults(ahp, topsis, parsedAlternatives);
    els.resultsWrapper.classList.remove("hidden");
    syncHeaderHeight();
    refreshScrollReveal();
    updateScrollSpyAndBackToTop();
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

function renderFullResults(ahp, topsis, parsedAlternatives) {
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
          <div class="winner-pct">${formatIndonesianNumber(winner.score * 100, 1, 1)}%</div>
          <div class="winner-vi">Skor Vᵢ = ${formatIndonesianNumber(winner.score, 4, 4)}</div>
        </div>
      </div>
      <div class="bar-track">
        <div class="bar-fill coral" style="width: ${(winner.score * 100).toFixed(2)}%"></div>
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
      return `
        <article class="runner-card">
          <div class="runner-top">
            <span class="tier-pill ${r.tier.tone}">#${r.rank} • ${escapeHtml(r.tier.code)}</span>
            <strong class="tabular">${formatIndonesianNumber(r.score * 100, 1, 1)}% (Vᵢ ${formatIndonesianNumber(r.score, 4, 4)})</strong>
          </div>
          <h4 class="runner-name">${escapeHtml(r.name)}</h4>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${(r.score * 100).toFixed(2)}%"></div>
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

  renderInteractiveSVGChart(topsis, parsedAlternatives);
  renderWhatIfSection(ahp.weights);
  renderFormulaAccordions(ahp, topsis, parsedAlternatives);
  renderEvidencePanel(topsis, parsedAlternatives);
}

function renderInteractiveSVGChart(topsis, parsedAlternatives) {
  const rows = topsis.ranking;
  const barH = 30;
  const gap = 16;
  const topPad = 14;
  const leftPad = 155;
  const rightPad = 68;
  const chartW = 600;
  const maxBarW = chartW - leftPad - rightPad;
  const svgH = topPad + rows.length * (barH + gap) + 10;

  const palette = ["#DC4326", "#2563EB", "#D97706", "#047857", "#3730A3"];

  const barsSvg = rows
    .map((r, i) => {
      const y = topPad + i * (barH + gap);
      const w = Math.max(4, r.score * maxBarW);
      const shortLabel = r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name;
      const color = palette[i % palette.length];
      const focused = r.index === state.focusedAltIndex ? "is-focused" : "";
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

  const focusedRankItem =
    rows.find((r) => r.index === state.focusedAltIndex) || rows[0];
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
  if (!state.lastTOPSIS || !state.lastParsedAlternatives) return;
  const alt = state.lastParsedAlternatives[rankItem.index];

  if (critIdx === null) {
    els.chartInfoStrip.innerHTML = `
      <span><strong>#${rankItem.rank} ${escapeHtml(rankItem.name)}</strong> — Skor Vᵢ = <code class="tabular">${formatIndonesianNumber(rankItem.score, 4, 4)}</code> (${formatIndonesianNumber(rankItem.score * 100, 1, 1)}%)</span>
      <span class="mono-chip">D+ = ${formatIndonesianNumber(rankItem.dPlus, 4, 4)} · D- = ${formatIndonesianNumber(rankItem.dMinus, 4, 4)}</span>
    `;
    return;
  }

  const c = CRITERIA[critIdx];
  const yVal = state.lastTOPSIS.weightedMatrix[rankItem.index][critIdx];
  const best = state.lastTOPSIS.idealBest[critIdx];
  const worst = state.lastTOPSIS.idealWorst[critIdx];
  const rawFormatted = formatCriterionValue(c, alt.values[critIdx]);

  els.chartInfoStrip.innerHTML = `
    <span><strong>${escapeHtml(alt.name)} · ${c.id} (${escapeHtml(c.name)})</strong>: ${escapeHtml(rawFormatted)}</span>
    <span class="mono-chip">y = ${formatIndonesianNumber(yVal, 4, 4)} · A+ = ${formatIndonesianNumber(best, 4, 4)} · A- = ${formatIndonesianNumber(worst, 4, 4)}</span>
  `;
}

function renderWhatIfSection(baseWeights) {
  state.whatIfRawWeights = baseWeights.map((w) => Math.max(1, Math.round(w * 100)));
  const norm = normalizeWeights(state.whatIfRawWeights);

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
        value="${state.whatIfRawWeights[idx]}"
        data-whatif-idx="${idx}"
        aria-label="Bobot What-If ${c.name}"
      />
    </div>
  `).join("");

  updateWhatIfResults();
}

function updateWhatIfResults() {
  if (!state.lastTOPSIS || !state.lastParsedAlternatives || !state.whatIfRawWeights) return;

  const norm = normalizeWeights(state.whatIfRawWeights);
  norm.forEach((w, idx) => {
    const lbl = els.whatIfSliders.querySelector(`[data-whatif-pct="${idx}"]`);
    if (lbl) lbl.textContent = `${formatIndonesianNumber(w * 100, 1, 1)}%`;
  });
  syncAllSliderVisuals();

  const sim = calculateTOPSIS({
    alternatives: state.lastParsedAlternatives,
    criteria: CRITERIA,
    weights: norm,
  });

  state.lastWhatIfTOPSIS = sim;

  const baseTop = state.lastTOPSIS.ranking[0];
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
  if (!state.lastAHP || !state.lastTOPSIS) return;
  const lines = [
    "Hasil Perbandingan Ide Usaha — Ini atau itu? (AHP + TOPSIS)",
    `Konsistensi AHP: CR = ${formatIndonesianNumber(state.lastAHP.cr, 4, 4)} (${state.lastAHP.isConsistent ? "Valid < 0,10" : "Tidak Konsisten"})`,
    "",
    "Peringkat TOPSIS:",
    ...state.lastTOPSIS.ranking.map(
      (r) =>
        `#${r.rank} ${r.name} — Skor Vi: ${formatIndonesianNumber(r.score, 4, 4)} (${formatIndonesianNumber(r.score * 100, 1, 1)}%, Tier ${r.tier.code})`
    ),
  ];
  const text = lines.join("\n");

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error("Fallback");
    }
    showToast("Ringkasan hasil disalin ke clipboard ✓");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast("Ringkasan hasil disalin ke clipboard ✓");
  }
}

/* ============================================================
   LOAD EXAMPLES / SAMPLE / RESET
   ============================================================ */
function loadQuickExample(exampleId) {
  const ex = QUICK_EXAMPLES.find((e) => e.id === exampleId);
  if (!ex) return;
  activeRunId++;

  state.alternatives = ex.alternatives.map((item) => {
    const ev = {};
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

  const preset = PRIORITY_PRESETS.find((p) => p.id === ex.presetId) || defaultPreset;
  state.prioritySource = preset.id;
  state.pairwiseUpper = { ...preset.pairwiseUpper };
  state.activeScenarioId = ex.id;
  state.isSampleLoaded = false;
  state.hasResult = false;

  renderGlobalAlert([], [], null);
  renderQuickExamples();
  renderAlternatives();
  renderStep2();
  setActivePanel(1);
  showToast(`Contoh "${ex.label}" dimuat ke form ✓`);
}

function loadManualValidationDataset() {
  activeRunId++;
  state.alternatives = MANUAL_VALIDATION_DATASET.alternatives.map((item) => {
    const meta = createEmptyEvidenceMeta();
    for (const c of CRITERIA) {
      if ((item.evidence?.[c.id] || "").trim()) {
        meta[c.id] = { type: "manual", label: "Catatan Manual" };
      }
    }
    return {
      id: `alt-${altSeq++}`,
      name: item.name,
      values: { ...item.values },
      evidence: { ...item.evidence },
      evidenceMeta: meta,
      showEvidence: true,
    };
  });
  state.pairwiseUpper = { ...MANUAL_VALIDATION_DATASET.pairwiseUpper };
  state.prioritySource = "custom";
  state.isSampleLoaded = true;
  state.hasResult = false;

  renderAlternatives();
  renderStep2();
  showToast("Kasus Uji Validasi Manual dimuat ✓");
  startChoreographedCalculation();
}

function resetAll() {
  activeRunId++;
  state.alternatives = [
    createStarterAlternative("Ide Usaha A", 0),
    createStarterAlternative("Ide Usaha B", 1),
  ];
  state.prioritySource = defaultPreset.id;
  state.pairwiseUpper = { ...defaultPreset.pairwiseUpper };
  state.activeScenarioId = null;
  state.isSampleLoaded = false;
  state.hasResult = false;
  state.lastTOPSIS = null;
  state.lastParsedAlternatives = null;

  renderGlobalAlert([], [], null);
  renderQuickExamples();
  renderAlternatives();
  renderStep2();
  setActivePanel(1);
  showToast("Form berhasil direset");
}

/* ============================================================
   FASE 4: RESEARCH MODAL (TAVILY + GEMINI/GROQ)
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

function renderResearchPreviewUI(altId, result) {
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
          ? `<button type="button" class="btn btn-ghost btn-sm" data-force-refresh-alt="${altId}">Riset Ulang</button>`
          : ""
      }
    </div>
    ${warningsHtml}
    <div class="research-criteria-list">${rowsHtml}</div>
  `;

  els.btnApplyResearch.classList.remove("hidden");
}

function renderResearchErrorUI(err, altId) {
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
      <button type="button" class="btn btn-primary-soft btn-sm" data-force-refresh-alt="${altId}">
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
  els.researchModal.classList.add("hidden");
  els.btnApplyResearch.classList.add("hidden");
  if (wasLoading) renderAlternatives();
}

async function openResearchForAlternative(altId, { forceRefresh = false } = {}) {
  const alt = state.alternatives.find((a) => a.id === altId);
  if (!alt) return;

  const ideaName = alt.name.trim();
  if (isPlaceholderIdeaName(ideaName)) {
    showToast(
      "Tulis nama ide usaha yang nyata dulu (min. 3 huruf, bukan 'Ide Usaha A/B') sebelum riset AI."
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
  els.researchModal.classList.remove("hidden");
  renderResearchProgressUI("tavily");

  researchAbortController = new AbortController();

  try {
    const result = await researchBusinessIdea(ideaName, {
      forceRefresh,
      signal: researchAbortController.signal,
      onStage: (stage, detail) => {
        if (stage !== "cache_hit") renderResearchProgressUI(stage, detail);
      },
    });

    if (state.researchLoadingAltId !== altId) return;
    state.researchLoadingAltId = null;
    researchAbortController = null;
    state.pendingResearch = { altId, result };
    renderAlternatives();
    renderResearchPreviewUI(altId, result);
  } catch (err) {
    if (err?.name === "AbortError") {
      return;
    }
    state.researchLoadingAltId = null;
    researchAbortController = null;
    renderAlternatives();
    renderResearchErrorUI(err, altId);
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
  const { altId, result } = state.pendingResearch;
  const alt = state.alternatives.find((a) => a.id === altId);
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

    // Partial-Null Safe: HANYA timpa field jika value valid & finite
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
  state.isSampleLoaded = false;
  state.hasResult = false;

  closeResearchModal();
  renderAlternatives();

  const { hardErrors, rangeWarnings } = validateAlternativesState();
  renderGlobalAlert(hardErrors, rangeWarnings, null);

  if (skippedNull.length > 0) {
    showToast(
      `${appliedCount}/6 kriteria diterapkan. Cek manual untuk: ${skippedNull.join(", ")}.`
    );
  } else {
    showToast(`6/6 kriteria & Kartu Bukti berhasil diterapkan ke "${alt.name}" ✓`);
  }
}

/* ============================================================
   SHARE SECTION & MODAL PREVIEW 4:5 (1080×1350 PURE CANVAS)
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
  const activeTopsis = state.lastWhatIfTOPSIS || state.lastTOPSIS;
  const alts = state.lastParsedAlternatives;
  const ahp = state.lastAHP;
  if (!activeTopsis || !alts || !ahp) return null;

  const winner = activeTopsis.ranking[0];
  const runnerUp = activeTopsis.ranking[1] || null;
  const winnerAlt = alts[winner.index];

  let priorityLabel = `CR = ${formatIndonesianNumber(ahp.cr, 3, 3)} · ${ahp.isConsistent ? "Konsisten" : "Perlu Revisi"}`;
  if (state.lastWhatIfTOPSIS && state.lastWhatIfTOPSIS !== state.lastTOPSIS) {
    const baseTop = state.lastTOPSIS?.ranking?.[0];
    const isChanged = baseTop && baseTop.id !== winner.id;
    priorityLabel = isChanged ? "Simulasi What-If (Peringkat Berubah)" : "Simulasi What-If Aktif";
  } else if (state.mode === "santai" && state.prioritySource && state.prioritySource !== "custom") {
    const preset = PRIORITY_PRESETS.find((p) => p.id === state.prioritySource);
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
  els.shareModal.classList.add("hidden");
}

async function openShareModal() {
  const payload = buildActiveSharePayload();
  if (!payload) {
    showToast("Selesaikan perhitungan terlebih dahulu untuk membuat kartu share.");
    return;
  }

  state.shareAssets = null;
  els.shareLoading.classList.remove("hidden");
  els.sharePreviewContent.classList.add("hidden");
  els.btnShareNative.disabled = true;
  els.btnShareDownload.disabled = true;
  els.btnShareCopyCaption.disabled = true;
  els.shareModal.classList.remove("hidden");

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
  } catch (err) {
    closeShareModal();
    showToast(`Gagal membuat kartu PNG: ${err?.message || "coba lagi"}`);
  }
}

function handleNativeShareClick() {
  const assets = state.shareAssets;
  if (!assets) return;
  const { pngFile, dataUrl, caption } = assets;

  // ZERO await sebelum navigator.share agar user gesture iOS Safari tidak hangus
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

  // Fallback Desktop / browser tanpa Web Share file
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

  els.quickExamplesContainer.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-ex]");
    if (btn) loadQuickExample(btn.dataset.quickEx);
  });

  if (els.btnRandomExample) {
    els.btnRandomExample.addEventListener("click", () => {
      const next = getRandomScenario(state.activeScenarioId);
      if (next) loadQuickExample(next.id);
    });
  }

  els.stepNavBtns.forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.stepNav)));
  });

  els.btnNextStep2.addEventListener("click", () => goToStep(2));
  els.btnBackStep1.addEventListener("click", () => goToStep(1));
  els.btnRunDuel.addEventListener("click", startChoreographedCalculation);
  els.btnRerunDuel.addEventListener("click", startChoreographedCalculation);
  els.btnEditInput.addEventListener("click", () => goToStep(1));
  els.btnLoadSample.addEventListener("click", loadManualValidationDataset);
  els.btnResetAll.addEventListener("click", resetAll);
  els.btnCopySummary.addEventListener("click", copySummaryText);

  els.btnToggleProcLog.addEventListener("click", () => {
    const hidden = els.processExpanded.classList.toggle("hidden");
    els.btnToggleProcLog.textContent = hidden
      ? "✓ 3 Tahap Hitung Selesai · Lihat Log ▾"
      : "✓ 3 Tahap Hitung Selesai · Tutup Log ▴";
  });

  els.btnAddAlt.addEventListener("click", () => {
    const maxAlts = state.mode === "santai" ? 4 : MAX_ALTERNATIVES;
    if (state.alternatives.length >= maxAlts) return;
    const nextLetter = String.fromCharCode(65 + state.alternatives.length);
    state.alternatives.push(
      createStarterAlternative(`Ide Usaha ${nextLetter}`, state.alternatives.length % 2)
    );
    state.isSampleLoaded = false;
    state.hasResult = false;
    renderAlternatives();
  });

  els.btnResetAhp.addEventListener("click", () => {
    const balanced = PRIORITY_PRESETS.find((p) => p.id === "seimbang");
    state.prioritySource = "seimbang";
    state.pairwiseUpper = { ...balanced.pairwiseUpper };
    renderStep2();
    showToast("Bobot AHP disetel seimbang (1:1)");
  });

  // Step 1 delegated clicks
  els.altContainer.addEventListener("click", (e) => {
    const researchBtn = e.target.closest("[data-research-alt]");
    if (researchBtn) {
      openResearchForAlternative(researchBtn.dataset.researchAlt);
      return;
    }

    const removeBtn = e.target.closest("[data-remove-alt]");
    if (removeBtn && state.alternatives.length > MIN_ALTERNATIVES) {
      state.alternatives = state.alternatives.filter((a) => a.id !== removeBtn.dataset.removeAlt);
      state.isSampleLoaded = false;
      state.hasResult = false;
      renderAlternatives();
      return;
    }

    const chip = e.target.closest("[data-chip-alt]");
    if (chip) {
      const alt = state.alternatives.find((a) => a.id === chip.dataset.chipAlt);
      if (!alt) return;
      alt.values[chip.dataset.chipCrit] = chip.dataset.chipVal;
      state.isSampleLoaded = false;
      state.hasResult = false;
      renderAlternatives();
      return;
    }

    const evToggle = e.target.closest("[data-toggle-ev]");
    if (evToggle) {
      const alt = state.alternatives.find((a) => a.id === evToggle.dataset.toggleEv);
      if (!alt) return;
      alt.showEvidence = !alt.showEvidence;
      renderAlternatives();
    }
  });

  // Step 1 delegated inputs
  els.altContainer.addEventListener("input", (e) => {
    const target = e.target;

    if (target.matches("[data-alt-name]")) {
      const alt = state.alternatives.find((a) => a.id === target.dataset.altName);
      if (alt) {
        alt.name = target.value;
        state.isSampleLoaded = false;
        state.hasResult = false;
        if (!els.globalAlert.classList.contains("hidden")) {
          const { hardErrors, rangeWarnings } = validateAlternativesState();
          renderGlobalAlert(hardErrors, rangeWarnings, null);
        }
      }
      return;
    }

    if (target.matches("[data-slider-alt][data-slider-crit]")) {
      const alt = state.alternatives.find((a) => a.id === target.dataset.sliderAlt);
      const critId = target.dataset.sliderCrit;
      if (!alt) return;
      alt.values[critId] = target.value;
      state.isSampleLoaded = false;
      state.hasResult = false;

      const readout = els.altContainer.querySelector(`[data-readout="${alt.id}-${critId}"]`);
      if (readout) {
        if (critId === "C2") {
          const num = Number(target.value);
          readout.textContent = `${num}% • ${getMarginLabel(num)}`;
        } else {
          readout.textContent = `${target.value} jam`;
        }
      }
      updateSliderVisual(target);
      if (!els.globalAlert.classList.contains("hidden")) {
        const { hardErrors, rangeWarnings } = validateAlternativesState();
        renderGlobalAlert(hardErrors, rangeWarnings, null);
      }
      return;
    }

    if (target.matches("[data-alt-id][data-crit-id]")) {
      const alt = state.alternatives.find((a) => a.id === target.dataset.altId);
      const crit = CRITERIA.find((c) => c.id === target.dataset.critId);
      if (!alt || !crit) return;
      alt.values[crit.id] = target.value;
      state.isSampleLoaded = false;
      state.hasResult = false;

      const parsed = parseIndonesianNumber(target.value);
      const readout = els.altContainer.querySelector(`[data-readout="${alt.id}-${crit.id}"]`);
      if (readout) {
        readout.textContent = parsed.ok ? formatCriterionValue(crit, parsed.value) : "Perlu angka";
      }

      const invalid =
        target.value.trim() !== "" &&
        (!parsed.ok || !validateCriterionValue(crit, parsed.value).ok);
      target.classList.toggle("is-invalid", invalid);
      updateSliderVisual(target);
      if (!els.globalAlert.classList.contains("hidden")) {
        const { hardErrors, rangeWarnings } = validateAlternativesState();
        renderGlobalAlert(hardErrors, rangeWarnings, null);
      }
      return;
    }

    if (target.matches("[data-ev-alt][data-ev-crit]")) {
      const alt = state.alternatives.find((a) => a.id === target.dataset.evAlt);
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
    state.prioritySource = preset.id;
    state.pairwiseUpper = { ...preset.pairwiseUpper };
    state.hasResult = false;
    renderStep2();
    showToast(`Gaya Main "${preset.title}" dipilih`);
  });

  els.ahpPairsContainer.addEventListener("input", (e) => {
    const slider = e.target.closest("[data-pair-key]");
    if (!slider) return;
    state.pairwiseUpper[slider.dataset.pairKey] = sliderToSaaty(slider.value);
    state.prioritySource = "custom";
    state.hasResult = false;
    renderStep2();
    renderGlobalAlert([], [], state.lastAHP);
  });

  // Step 3 SVG chart hover/tap interactions (anchored info strip)
  const handleChartInteraction = (e) => {
    if (!state.lastTOPSIS || !state.lastParsedAlternatives) return;
    const barGroup = e.target.closest("[data-chart-alt]");
    if (barGroup) {
      const altIdx = Number(barGroup.dataset.chartAlt);
      if (altIdx !== state.focusedAltIndex) {
        state.focusedAltIndex = altIdx;
        renderInteractiveSVGChart(state.lastTOPSIS, state.lastParsedAlternatives);
      } else {
        const item = state.lastTOPSIS.ranking.find((r) => r.index === altIdx);
        if (item) updateAnchoredChartInfo(item, null);
      }
      return;
    }

    const contribCell = e.target.closest("[data-contrib-crit]");
    if (contribCell) {
      const critIdx = Number(contribCell.dataset.contribCrit);
      const item =
        state.lastTOPSIS.ranking.find((r) => r.index === state.focusedAltIndex) ||
        state.lastTOPSIS.ranking[0];
      els.svgChartContainer
        .querySelectorAll(".contrib-cell")
        .forEach((el) => el.classList.toggle("is-focused", el === contribCell));
      updateAnchoredChartInfo(item, critIdx);
    }
  };

  els.svgChartContainer.addEventListener("click", handleChartInteraction);
  els.svgChartContainer.addEventListener("mouseover", handleChartInteraction);

  // What-If sliders
  els.whatIfSliders.addEventListener("input", (e) => {
    const slider = e.target.closest("[data-whatif-idx]");
    if (!slider || !state.whatIfRawWeights) return;
    state.whatIfRawWeights[Number(slider.dataset.whatifIdx)] = Number(slider.value);
    updateWhatIfResults();
  });

  els.btnResetWhatIf.addEventListener("click", () => {
    if (!state.lastAHP) return;
    renderWhatIfSection(state.lastAHP.weights);
    state.lastWhatIfTOPSIS = null;
    showToast("Bobot What-If dikembalikan ke bobot AHP");
  });

  // Share Section & Modal events
  els.btnOpenShareModal.addEventListener("click", openShareModal);
  els.btnShareNewIdea.addEventListener("click", () => goToStep(1));
  els.btnCloseShareModal.addEventListener("click", closeShareModal);
  els.btnShareNative.addEventListener("click", handleNativeShareClick);
  els.btnShareDownload.addEventListener("click", () => {
    if (!state.shareAssets?.dataUrl) return;
    triggerPngDownload(state.shareAssets.dataUrl);
    showToast("Kartu PNG berhasil disimpan!");
  });
  els.btnShareCopyCaption.addEventListener("click", async () => {
    if (!state.shareAssets?.caption) return;
    await copyTextToClipboard(state.shareAssets.caption);
    showToast("Caption WhatsApp berhasil disalin!");
  });
  els.shareModal.addEventListener("click", (e) => {
    if (e.target.matches("[data-share-close]")) closeShareModal();
  });

  // Research Modal events (X, backdrop, Escape, Batal, Apply, Riset Ulang)
  els.btnCloseResearchModal.addEventListener("click", closeResearchModal);
  els.btnCancelResearch.addEventListener("click", closeResearchModal);
  els.btnApplyResearch.addEventListener("click", applyPendingResearch);

  els.researchModal.addEventListener("click", (e) => {
    if (e.target.matches("[data-modal-close]")) {
      closeResearchModal();
      return;
    }
    const refreshBtn = e.target.closest("[data-force-refresh-alt]");
    if (refreshBtn) {
      const targetAltId = refreshBtn.dataset.forceRefreshAlt;
      state.researchLoadingAltId = null;
      openResearchForAlternative(targetAltId, { forceRefresh: true });
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.shareModal.classList.contains("hidden")) {
        closeShareModal();
      } else if (!els.researchModal.classList.contains("hidden")) {
        closeResearchModal();
      }
    }
  });

  // Back to top & scroll spy
  els.btnBackToTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("scroll", updateScrollSpyAndBackToTop, { passive: true });
  window.addEventListener("resize", syncHeaderHeight, { passive: true });
}

// Init
syncHeaderHeight();
document.fonts?.ready?.then(syncHeaderHeight);
renderQuickExamples();
renderAlternatives();
renderStep2();
syncAllSliderVisuals();
bindEvents();
refreshScrollReveal();

window.__INI_ATAU_ITU__ = {
  workerBaseUrl: WORKER_BASE_URL,
  presets: PRIORITY_PRESETS,
};
