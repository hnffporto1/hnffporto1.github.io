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
import { PRIORITY_PRESETS, SANTAI_CHIPS, QUICK_EXAMPLES } from "./presets.js";

const MIN_ALTERNATIVES = 2;
const MAX_ALTERNATIVES = 5;

let altSeq = 1;
let activeRunId = 0;
let scrollRevealObserver = null;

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
  lastParsedAlternatives: null,
  whatIfRawWeights: null,
  focusedAltIndex: 0,
};

const els = {
  siteHeader: document.getElementById("site-header"),
  btnModeSantai: document.getElementById("btn-mode-santai"),
  btnModeTeliti: document.getElementById("btn-mode-teliti"),
  heroSantai: document.getElementById("hero-santai"),
  heroTeliti: document.getElementById("hero-teliti"),
  quickExamplesContainer: document.getElementById("quick-examples-container"),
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
};

/* ============================================================
   UTILITIES: HEADER HEIGHT, TOAST, SCROLL-REVEAL, SCROLL-SPY
   ============================================================ */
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
    ? "Tambahkan 2 hingga 4 ide usaha. Pakai chip preset atau ketik angkanya langsung—nilai tidak pernah hilang saat pindah mode."
    : "Isi angka presisi format Indonesia (mis. 15.000.000,5) untuk C1–C6 beserta slot Kartu Bukti pendukung.";

  els.step2Heading.textContent = isSantai
    ? "2. Pilih Gaya Mainmu"
    : "2. Pembobotan AHP Mode Teliti (15 Pasangan)";

  els.step2Desc.innerHTML = isSantai
    ? "Setiap gaya main memetakan langsung ke matriks pairwise AHP 6×6 yang sudah terverifikasi konsisten (<code>CR &lt; 0,02</code>)."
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
  els.quickExamplesContainer.innerHTML = QUICK_EXAMPLES.map(
    (ex) => `
      <button type="button" class="quick-example-chip" data-quick-ex="${ex.id}">
        ${escapeHtml(ex.label)}
      </button>
    `
  ).join("");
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
          <span>${escapeHtml(label)}</span>
          <span class="val-badge" data-readout="${alt.id}-${critId}">${escapeHtml(displayText)}</span>
        </div>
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
  const c2Parsed = parseIndonesianNumber(alt.values.C2);
  const c2SliderVal = c2Parsed.ok ? Math.min(90, Math.max(5, Math.round(c2Parsed.value))) : 45;
  const c2Badge = c2Parsed.ok
    ? `${formatIndonesianNumber(c2Parsed.value, 1)}% • ${getMarginLabel(c2Parsed.value)}`
    : "Perlu angka";
  const c2Block = `
    <div class="santai-block">
      <div class="santai-block-top">
        <span>Margin Kotor</span>
        <span class="val-badge" data-readout="${alt.id}-C2">${escapeHtml(c2Badge)}</span>
      </div>
      <input
        type="range"
        class="smooth-slider"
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

function renderCardEvidence(alt) {
  const filled = CRITERIA.filter((c) => (alt.evidence[c.id] || "").trim().length > 0).length;
  const open = state.mode === "teliti" || alt.showEvidence;

  const inputsHtml = CRITERIA.map(
    (c) => `
      <div class="evidence-row">
        <span class="ev-code">${c.id}</span>
        <input
          type="text"
          class="evidence-input"
          data-ev-alt="${alt.id}"
          data-ev-crit="${c.id}"
          value="${escapeHtml(alt.evidence[c.id] || "")}"
          placeholder="Sumber/link/catatan ${escapeHtml(c.name)} (opsional)"
        />
      </div>
    `
  ).join("");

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

      return `
        <article class="duel-card" data-alt-card="${alt.id}">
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
          ${bodyHtml}
          ${renderCardEvidence(alt)}
        </article>
      `;
    })
    .join("");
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

  const sim = calculateTOPSIS({
    alternatives: state.lastParsedAlternatives,
    criteria: CRITERIA,
    weights: norm,
  });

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
      const entries = CRITERIA.map((c) => ({
        id: c.id,
        name: c.shortName,
        text: (alt.evidence?.[c.id] || "").trim(),
      })).filter((e) => e.text.length > 0);

      const listHtml =
        entries.length > 0
          ? `<ul>${entries
              .map((e) => {
                const isUrl = /^https?:\/\//i.test(e.text);
                const val = isUrl
                  ? `<a href="${escapeHtml(e.text)}" target="_blank" rel="noopener noreferrer">${escapeHtml(e.text)}</a>`
                  : escapeHtml(e.text);
                return `<li><strong>${e.id} (${escapeHtml(e.name)}):</strong> ${val}</li>`;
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
    for (const c of CRITERIA) ev[c.id] = item.evidence?.[c.id] || "";
    return {
      id: `alt-${altSeq++}`,
      name: item.name,
      values: { ...item.values },
      evidence: ev,
      showEvidence: false,
    };
  });

  const preset = PRIORITY_PRESETS.find((p) => p.id === ex.presetId) || defaultPreset;
  state.prioritySource = preset.id;
  state.pairwiseUpper = { ...preset.pairwiseUpper };
  state.isSampleLoaded = false;
  state.hasResult = false;

  renderGlobalAlert([], [], null);
  renderAlternatives();
  renderStep2();
  setActivePanel(1);
  showToast(`Contoh "${ex.label}" dimuat ke form ✓`);
}

function loadManualValidationDataset() {
  activeRunId++;
  state.alternatives = MANUAL_VALIDATION_DATASET.alternatives.map((item) => ({
    id: `alt-${altSeq++}`,
    name: item.name,
    values: { ...item.values },
    evidence: { ...item.evidence },
    showEvidence: true,
  }));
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
  state.isSampleLoaded = false;
  state.hasResult = false;
  state.lastTOPSIS = null;
  state.lastParsedAlternatives = null;

  renderGlobalAlert([], [], null);
  renderAlternatives();
  renderStep2();
  setActivePanel(1);
  showToast("Form berhasil direset");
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
      if (!els.globalAlert.classList.contains("hidden")) {
        const { hardErrors, rangeWarnings } = validateAlternativesState();
        renderGlobalAlert(hardErrors, rangeWarnings, null);
      }
      return;
    }

    if (target.matches("[data-ev-alt][data-ev-crit]")) {
      const alt = state.alternatives.find((a) => a.id === target.dataset.evAlt);
      if (alt) alt.evidence[target.dataset.evCrit] = target.value;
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
    showToast("Bobot What-If dikembalikan ke bobot AHP");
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
renderQuickExamples();
renderAlternatives();
renderStep2();
bindEvents();
refreshScrollReveal();

window.__INI_ATAU_ITU__ = {
  workerBaseUrl: WORKER_BASE_URL,
  presets: PRIORITY_PRESETS,
};
