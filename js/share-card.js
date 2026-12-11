/**
 * Ini atau Itu?™ — Proprietary Software
 * Copyright (c) 2026 T. Hanif A. All Rights Reserved.
 * Official Website: https://hnffporto1.github.io
 *
 * Generator Kartu Share PNG 4:5 (1080×1350) murni HTML5 Canvas 2D API
 * + Helper Caption & Text Wrapping tanpa akses DOM di level atas modul.
 */

export function buildShareCaption(shareData = {}) {
  const cleanWinner =
    typeof shareData.winnerName === "string" && shareData.winnerName.trim()
      ? shareData.winnerName.trim()
      : "Ide Pilihan";

  const rawPct = Number(shareData.winnerScorePct);
  const safePct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
  const scoreId = safePct.toFixed(1).replace(".", ",");

  const totalIdeas = Number.isFinite(Number(shareData.totalIdeas))
    ? Math.max(2, Math.round(Number(shareData.totalIdeas)))
    : 2;
  const cleanRunnerUp =
    typeof shareData.runnerUpName === "string" ? shareData.runnerUpName.trim() : "";

  const competitorNote =
    totalIdeas === 2 && cleanRunnerUp
      ? `"${cleanRunnerUp}"`
      : `${Math.max(1, totalIdeas - 1)} ide lainnya`;

  return [
    `Di web ini gua berhasil nentuin ide bisnis terbaik! Gua dapet "${cleanWinner}" (skor kecocokan ${scoreId}% · unggul dari ${competitorNote})!`,
    "",
    "Ini atau itu? Pilih aja yang terbaik!! Tentukan Ide Bisnis terbaik bersama Ini atau itu? Sung aja cobain!",
    "https://hnffporto1.github.io",
  ].join("\n");
}

function truncateWithEllipsis(measureFn, text, maxWidth) {
  const ellipsis = "…";
  if (measureFn(text) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && measureFn(`${out}${ellipsis}`) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}${ellipsis}`;
}

export function wrapTextLines(measureFn, text, maxWidth, maxLines = 2) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return [""];
  if (maxLines <= 1) {
    return [truncateWithEllipsis(measureFn, clean, maxWidth)];
  }

  const words = clean.split(" ");
  const lines = [];
  let current = "";

  const pushWordSafe = (word) => {
    if (measureFn(word) <= maxWidth) {
      if (!current) {
        current = word;
      } else if (measureFn(`${current} ${word}`) <= maxWidth) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
      return;
    }

    // Potong kata super panjang tanpa spasi
    if (current) {
      lines.push(current);
      current = "";
    }
    let chunk = "";
    for (const ch of word) {
      if (measureFn(chunk + ch) > maxWidth && chunk.length > 0) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    current = chunk;
  };

  for (const w of words) {
    pushWordSafe(w);
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;

  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && measureFn(`${last}…`) > maxWidth) {
    last = last.slice(0, -1);
  }
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawRadialGlow(ctx, cx, cy, radius, colorStops) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  for (const [offset, color] of colorStops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawAuroraBrandMark(ctx, x, y, isTeliti) {
  ctx.save();
  ctx.translate(x, y);

  // Stamp INI / ITU miring ringan
  ctx.save();
  ctx.translate(32, 28);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.strokeStyle = "rgba(24, 19, 31, 0.22)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-28, -9);
  ctx.lineTo(28, -9);
  ctx.moveTo(-28, 9);
  ctx.lineTo(28, 9);
  ctx.stroke();

  ctx.font = '800 10px "JetBrains Mono", monospace';
  ctx.fillStyle = isTeliti ? "#0F172A" : "#18131F";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("INI", -20, 0);
  ctx.fillText("ITU", 20, 0);
  ctx.restore();

  // Giant ? Vektor 3-Stop Aurora
  const qGrad = ctx.createLinearGradient(25, 4, 36, 48);
  if (isTeliti) {
    qGrad.addColorStop(0.06, "#1E1B4B");
    qGrad.addColorStop(0.5, "#C026D3");
    qGrad.addColorStop(0.94, "#0891B2");
  } else {
    qGrad.addColorStop(0.06, "#E11D48");
    qGrad.addColorStop(0.5, "#7C3AED");
    qGrad.addColorStop(0.94, "#0891B2");
  }

  ctx.font = '800 50px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = isTeliti ? "#F4F7FB" : "#FFFBF7";
  ctx.strokeText("?", 32, 28);
  ctx.fillStyle = qGrad;
  ctx.fillText("?", 32, 28);
  ctx.restore();
}

export async function renderShareCardCanvas(shareData = {}) {
  if (typeof document === "undefined") {
    throw new Error("renderShareCardCanvas hanya dapat dijalankan di browser.");
  }

  // Pre-load Google Fonts dengan timeout 1500ms agar anti-hang saat offline
  try {
    await Promise.race([
      Promise.allSettled([
        document.fonts?.load('800 52px "Bricolage Grotesque"'),
        document.fonts?.load('700 28px "Plus Jakarta Sans"'),
        document.fonts?.load('600 22px "JetBrains Mono"'),
      ]),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
    await Promise.race([
      document.fonts?.ready,
      new Promise((resolve) => setTimeout(resolve, 400)),
    ]);
  } catch {
    // Tetap lanjut memakai font fallback
  }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const isTeliti = shareData.mode === "teliti";
  const ink = isTeliti ? "#0F172A" : "#18131F";
  const muted = isTeliti ? "#475569" : "#524B5C";
  const borderCol = isTeliti ? "rgba(30, 58, 138, 0.14)" : "rgba(217, 198, 182, 0.55)";

  // 1. Kanvas Dasar + Bookend Aurora Lembut (Atas & Bawah, Tengah Bersih)
  ctx.fillStyle = isTeliti ? "#F4F7FB" : "#FFFBF7";
  ctx.fillRect(0, 0, W, H);

  if (isTeliti) {
    drawRadialGlow(ctx, 180, 90, 440, [
      [0, "rgba(29, 78, 216, 0.24)"],
      [0.45, "rgba(29, 78, 216, 0.08)"],
      [1, "rgba(29, 78, 216, 0)"],
    ]);
    drawRadialGlow(ctx, 880, 110, 420, [
      [0, "rgba(14, 165, 233, 0.22)"],
      [0.45, "rgba(14, 165, 233, 0.07)"],
      [1, "rgba(14, 165, 233, 0)"],
    ]);
    drawRadialGlow(ctx, 220, 1260, 440, [
      [0, "rgba(79, 70, 229, 0.22)"],
      [0.45, "rgba(79, 70, 229, 0.07)"],
      [1, "rgba(79, 70, 229, 0)"],
    ]);
    drawRadialGlow(ctx, 880, 1250, 420, [
      [0, "rgba(20, 184, 166, 0.22)"],
      [0.45, "rgba(20, 184, 166, 0.07)"],
      [1, "rgba(20, 184, 166, 0)"],
    ]);
  } else {
    drawRadialGlow(ctx, 160, 90, 460, [
      [0, "rgba(255, 90, 95, 0.30)"],
      [0.45, "rgba(255, 90, 95, 0.10)"],
      [1, "rgba(255, 90, 95, 0)"],
    ]);
    drawRadialGlow(ctx, 560, 60, 420, [
      [0, "rgba(255, 158, 94, 0.28)"],
      [0.45, "rgba(255, 158, 94, 0.09)"],
      [1, "rgba(255, 158, 94, 0)"],
    ]);
    drawRadialGlow(ctx, 900, 110, 420, [
      [0, "rgba(124, 58, 237, 0.22)"],
      [0.45, "rgba(124, 58, 237, 0.07)"],
      [1, "rgba(124, 58, 237, 0)"],
    ]);
    drawRadialGlow(ctx, 220, 1260, 440, [
      [0, "rgba(255, 158, 94, 0.26)"],
      [0.45, "rgba(255, 158, 94, 0.08)"],
      [1, "rgba(255, 158, 94, 0)"],
    ]);
    drawRadialGlow(ctx, 880, 1250, 440, [
      [0, "rgba(8, 145, 178, 0.26)"],
      [0.45, "rgba(8, 145, 178, 0.08)"],
      [1, "rgba(8, 145, 178, 0)"],
    ]);
  }

  const PAD = 64;

  // 2. HEADER BRAND
  drawAuroraBrandMark(ctx, PAD, 64, isTeliti);
  ctx.font = '800 36px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Ini atau itu?", PAD + 74, 86);

  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(
    isTeliti ? "DSS · AHP-TOPSIS · Tervalidasi" : "Pembanding IDE Usaha simple tapi lengkap!",
    PAD + 74,
    114
  );

  // Mode Pill Kanan Atas
  const modePillText = isTeliti ? "AUDIT AHP-TOPSIS · PRESISI" : "HASIL ADU IDE · SANTAI";
  ctx.font = '700 17px "JetBrains Mono", monospace';
  const pillW = Math.ceil(ctx.measureText(modePillText).width + 36);
  const pillX = W - PAD - pillW;
  drawRoundedRect(ctx, pillX, 74, pillW, 40, 20);
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = isTeliti ? "#1E3A8A" : "#5B21B6";
  ctx.textAlign = "center";
  ctx.fillText(modePillText, pillX + pillW / 2, 95);

  // 3. HERO WINNER CARD
  const heroY = 166;
  const heroH = 380;
  ctx.save();
  ctx.shadowColor = isTeliti ? "rgba(15, 23, 42, 0.08)" : "rgba(217, 56, 30, 0.12)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, PAD, heroY, W - PAD * 2, heroH, 32);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fill();
  ctx.restore();

  // Hairline Gradient Border
  const heroStroke = ctx.createLinearGradient(PAD, heroY, W - PAD, heroY + heroH);
  if (isTeliti) {
    heroStroke.addColorStop(0, "#1D4ED8");
    heroStroke.addColorStop(0.55, "#4F46E5");
    heroStroke.addColorStop(1, "#0F766E");
  } else {
    heroStroke.addColorStop(0, "#E11D48");
    heroStroke.addColorStop(0.5, "#7C3AED");
    heroStroke.addColorStop(1, "#0891B2");
  }
  drawRoundedRect(ctx, PAD, heroY, W - PAD * 2, heroH, 32);
  ctx.strokeStyle = heroStroke;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Pill JUARA #1 · TIER
  const rarity = shareData.winnerTier || "SSR";
  const tierText = `JUARA #1 · TIER ${rarity}`;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  const tierW = Math.ceil(ctx.measureText(tierText).width + 40);
  drawRoundedRect(ctx, PAD + 40, heroY + 38, tierW, 44, 22);
  const tierBg = ctx.createLinearGradient(PAD + 40, heroY + 38, PAD + 40 + tierW, heroY + 82);
  if (isTeliti) {
    tierBg.addColorStop(0, "#1E3A8A");
    tierBg.addColorStop(1, "#0F766E");
  } else {
    tierBg.addColorStop(0, "#047857");
    tierBg.addColorStop(1, "#0D9488");
  }
  ctx.fillStyle = tierBg;
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tierText, PAD + 40 + tierW / 2, heroY + 61);

  // Nama Ide Pemenang (Auto-wrap max 2 baris)
  ctx.font = '800 54px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const winnerLines = wrapTextLines(
    (t) => ctx.measureText(t).width,
    shareData.winnerName || "Ide Pilihan",
    W - PAD * 2 - 80,
    2
  );
  winnerLines.forEach((line, idx) => {
    ctx.fillText(line, PAD + 40, heroY + 106 + idx * 62);
  });

  // Skor Kecocokan Besar + Label Prioritas
  const scorePctNum = Number.isFinite(Number(shareData.winnerScorePct))
    ? Number(shareData.winnerScorePct)
    : 0;
  const scorePctText = `${scorePctNum.toFixed(1).replace(".", ",")}%`;
  const scoreY = heroY + 258;

  const scoreGrad = ctx.createLinearGradient(PAD + 40, scoreY, PAD + 300, scoreY + 80);
  if (isTeliti) {
    scoreGrad.addColorStop(0, "#1E3A8A");
    scoreGrad.addColorStop(1, "#0F766E");
  } else {
    scoreGrad.addColorStop(0, "#D9381E");
    scoreGrad.addColorStop(0.55, "#7C3AED");
    scoreGrad.addColorStop(1, "#0891B2");
  }
  ctx.font = '800 76px "JetBrains Mono", monospace';
  ctx.fillStyle = scoreGrad;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(scorePctText, PAD + 40, scoreY + 72);

  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = "right";
  ctx.fillText("Skor Kecocokan TOPSIS", W - PAD - 40, scoreY + 34);

  ctx.font = '700 21px "JetBrains Mono", monospace';
  ctx.fillStyle = isTeliti ? "#1E3A8A" : "#5B21B6";
  ctx.fillText(
    truncateWithEllipsis(
      (t) => ctx.measureText(t).width,
      shareData.priorityLabel || "Prioritas AHP Valid",
      460
    ),
    W - PAD - 40,
    scoreY + 68
  );

  // 4. PAPAN PERINGKAT VISUAL (MAKS 4 IDE)
  const boardY = heroY + heroH + 34;
  const rankings = Array.isArray(shareData.rankings) ? shareData.rankings.slice(0, 4) : [];
  const boardH = 382;

  drawRoundedRect(ctx, PAD, boardY, W - PAD * 2, boardH, 28);
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("PAPAN PERINGKAT IDE USAHA", PAD + 36, boardY + 30);

  const barColors = isTeliti
    ? ["#1D4ED8", "#0F766E", "#4338CA", "#0369A1"]
    : ["#D9381E", "#2563EB", "#D97706", "#047857"];

  const rowStartY = boardY + 78;
  const rowGap = 72;
  const barTrackX = PAD + 36;
  const barTrackW = W - PAD * 2 - 72;

  rankings.forEach((item, idx) => {
    const ry = rowStartY + idx * rowGap;
    const pct = Number.isFinite(Number(item.scorePct)) ? Math.min(100, Math.max(0, Number(item.scorePct))) : 0;
    const pctStr = `${pct.toFixed(1).replace(".", ",")}%`;

    ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const rowTitle = truncateWithEllipsis(
      (t) => ctx.measureText(t).width,
      `#${item.rank ?? idx + 1}  ${item.name || "Ide Usaha"}`,
      barTrackW - 120
    );
    ctx.fillText(rowTitle, barTrackX, ry);

    ctx.font = '700 23px "JetBrains Mono", monospace';
    ctx.fillStyle = barColors[idx % barColors.length];
    ctx.textAlign = "right";
    ctx.fillText(pctStr, barTrackX + barTrackW, ry);

    // Track + Fill
    const trackY = ry + 34;
    drawRoundedRect(ctx, barTrackX, trackY, barTrackW, 16, 8);
    ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
    ctx.fill();

    const fillW = Math.max(18, (pct / 100) * barTrackW);
    drawRoundedRect(ctx, barTrackX, trackY, fillW, 16, 8);
    ctx.fillStyle = barColors[idx % barColors.length];
    ctx.fill();
  });

  // 5. 2 KARTU HIGHLIGHT PEMENANG (MODAL AWAL & MARGIN KOTOR)
  const hiY = boardY + boardH + 30;
  const hiH = 180;
  const colGap = 24;
  const colW = (W - PAD * 2 - colGap) / 2;

  const drawHighlightCard = (cx, label, value, sub, accent) => {
    drawRoundedRect(ctx, cx, hiY, colW, hiH, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillStyle = accent;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(label, cx + 30, hiY + 28);

    ctx.font = '800 36px "JetBrains Mono", monospace';
    ctx.fillStyle = ink;
    ctx.fillText(
      truncateWithEllipsis((t) => ctx.measureText(t).width, value, colW - 60),
      cx + 30,
      hiY + 66
    );

    ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = muted;
    ctx.fillText(
      truncateWithEllipsis((t) => ctx.measureText(t).width, sub, colW - 60),
      cx + 30,
      hiY + 124
    );
  };

  drawHighlightCard(
    PAD,
    "MODAL AWAL PEMENANG",
    shareData.winnerModalLabel || "—",
    shareData.winnerHoursLabel || "Estimasi awal operasional",
    isTeliti ? "#1D4ED8" : "#D9381E"
  );

  drawHighlightCard(
    PAD + colW + colGap,
    "MARGIN KOTOR PEMENANG",
    shareData.winnerMarginLabel || "—",
    shareData.winnerDemandLabel || "Potensi permintaan pasar",
    isTeliti ? "#0F766E" : "#047857"
  );

  // 6. FOOTER BRAND PILL
  const footText = "Ini atau Itu?™  ·  hnffporto1.github.io  ·  © 2026 T. Hanif A.";
  ctx.font = '600 20px "JetBrains Mono", monospace';
  const footW = Math.ceil(ctx.measureText(footText).width + 56);
  const footX = (W - footW) / 2;
  const footY = H - 102;

  drawRoundedRect(ctx, footX, footY, footW, 48, 24);
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(footText, W / 2, footY + 25);

  // Pre-generate dataUrl + pngFile secara sinkron untuk iOS Safari user gesture safety
  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  const pngFile =
    blob && typeof File !== "undefined"
      ? new File([blob], "ini-atau-itu-hasil.png", { type: "image/png" })
      : null;

  const caption = buildShareCaption(shareData);
  return { canvas, dataUrl, pngFile, caption };
}
