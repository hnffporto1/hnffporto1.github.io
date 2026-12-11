/**
 * Optional Tactile Micro-Sound Engine (Pure Web Audio API Synthesis)
 * - Zero top-level access to window/document/AudioContext (Node.js ESM import safe)
 * - 1 lazy singleton AudioContext
 * - Smooth linear attack (4ms) + exponential decay envelope (zero pop/click)
 */

const STORAGE_KEY = "iniAtauItu_sfx";
let audioCtx = null;

export function isSoundEnabled() {
  try {
    if (typeof localStorage === "undefined") return true;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    return raw !== "0" && raw !== "false";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Abaikan di mode private/sandbox yang memblokir localStorage
  }
}

function getAudioContext() {
  try {
    if (typeof window === "undefined") return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function scheduleTone(ctx, { startFreq, endFreq, durationSec, peakGain, type = "sine", offsetSec = 0 }) {
  try {
    const now = ctx.currentTime + offsetSec;
    const endTime = now + durationSec;
    const attackEnd = now + Math.min(0.004, durationSec * 0.25);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), endTime);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, attackEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(endTime + 0.015);
  } catch {
    // Gagal sunyi jika browser memblokir autoplay audio
  }
}

/**
 * Klik taktil halus (520Hz -> 260Hz, 32ms, gain 0.032)
 * Hanya untuk klik diskrit (chip, tombol aksi, switcher mode, toggle suara).
 */
export function playTap() {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone(ctx, {
    startFreq: 520,
    endFreq: 260,
    durationSec: 0.032,
    peakGain: 0.032,
    type: "sine",
  });
}

/**
 * Dua nada lembut naik (440Hz -> 587Hz, 75ms, gain 0.038)
 * Dipanggil saat berhasil pindah ke Step 2.
 */
export function playStep() {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone(ctx, {
    startFreq: 440,
    endFreq: 440,
    durationSec: 0.042,
    peakGain: 0.034,
    type: "sine",
    offsetSec: 0,
  });
  scheduleTone(ctx, {
    startFreq: 587.33,
    endFreq: 587.33,
    durationSec: 0.075,
    peakGain: 0.038,
    type: "sine",
    offsetSec: 0.036,
  });
}

/**
 * Arpeggio hangat lembut (C5 - E5 - G5, 150ms, gain 0.042)
 * Dipanggil saat Juara #1 muncul atau preview Share Modal selesai dirender.
 */
export function playReveal() {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    scheduleTone(ctx, {
      startFreq: freq,
      endFreq: freq,
      durationSec: idx === 2 ? 0.15 : 0.095,
      peakGain: idx === 2 ? 0.042 : 0.034,
      type: "triangle",
      offsetSec: idx * 0.052,
    });
  });
}
