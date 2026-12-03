import { rng } from "../rng";
import {
  type AppFonts,
  type ProjectGraphicRenderer,
  clamp01,
  drawAvatar,
  drawCaption,
  drawCard,
  drawRoundedRect,
  easeInOutCubic,
  easeOutCubic,
  invLerp,
  lerp,
  resolveAppFonts,
  smoothstep,
} from "./types";

const VW = 960;
const VH = 540;
const DURATION = 60;

const C = {
  bg: "#0b0a09",
  card: "#141210",
  cardRaised: "#1a1714",
  border: "rgba(235, 226, 211, 0.14)",
  borderStrong: "rgba(235, 226, 211, 0.24)",
  sand: "#ebe2d3",
  sandDim: "#b3aa9e",
  sandMuted: "#867e73",
  creamBtn: "#ddd3c2",
  creamBtnText: "#12100e",
  sage: "#8ec88d",
  sageBg: "rgba(142, 200, 141, 0.14)",
  sageBorder: "rgba(142, 200, 141, 0.42)",
  coral: "#e05a47",
  coralDark: "#8f2c21",
  sticky: "#dfd296",
  paper: "#dcd5c9",
} as const;

const PARTICLE_TINTS = ["#ebe2d3", "#d6cbb9", "#fff4e2", "#9e9588", "#c2b6a3"] as const;

type ParticlePool = {
  count: number;
  tx: Float32Array;
  ty: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  cx: Float32Array;
  cy: Float32Array;
  bx: Float32Array;
  by: Float32Array;
  phase: Float32Array;
  delay: Float32Array;
  size: Float32Array;
  tintIdx: Uint8Array;
};

const BENTO_ZONES: readonly [number, number, number, number][] = [
  [82, 74, 175, 162],
  [280, 74, 376, 162],
  [680, 74, 198, 162],
  [145, 260, 320, 150],
  [495, 260, 320, 150],
];

function buildAmandaParticles(fonts: AppFonts, mobile: boolean): ParticlePool {
  const sw = 340;
  const sh = 74;
  const off = document.createElement("canvas");
  off.width = sw;
  off.height = sh;
  const g = off.getContext("2d", { willReadFrequently: true })!;

  const letters = ["A", "M", "A", "N", "D", "A"];
  g.font = `800 58px ${fonts.sans}`;
  g.textBaseline = "middle";
  g.textAlign = "center";
  const tracking = 12;
  const widths = letters.map((ch) => g.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + tracking * (letters.length - 1);
  let cursorX = (sw - totalW) * 0.5;
  g.fillStyle = "#ffffff";
  for (let i = 0; i < letters.length; i++) {
    const w = widths[i];
    g.fillText(letters[i], cursorX + w * 0.5, sh * 0.5 + 2);
    cursorX += w + tracking;
  }

  const pixels = g.getImageData(0, 0, sw, sh).data;
  const step = mobile ? 3 : 2;
  const rand = rng(42);
  const targets: [number, number][] = [];

  for (let y = 0; y < sh; y += step) {
    for (let x = 0; x < sw; x += step) {
      const a = pixels[(y * sw + x) * 4 + 3];
      if (a > 110) {
        // 2x uniform scale into 960x540 centered around y=246
        const tx = 140 + x * 2 + (rand() - 0.5) * 2.2;
        const ty = 172 + y * 2 + (rand() - 0.5) * 2.2;
        targets.push([tx, ty]);
      }
    }
  }

  // Add subtle ambient halo dots so the initial starfield fills the whole canvas
  const extraAmbient = mobile ? 140 : 280;
  const count = targets.length + extraAmbient;
  const tx = new Float32Array(count);
  const ty = new Float32Array(count);
  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const cx = new Float32Array(count);
  const cy = new Float32Array(count);
  const bx = new Float32Array(count);
  const by = new Float32Array(count);
  const phase = new Float32Array(count);
  const delay = new Float32Array(count);
  const size = new Float32Array(count);
  const tintIdx = new Uint8Array(count);

  for (let i = 0; i < count; i++) {
    const isLetter = i < targets.length;
    if (isLetter) {
      tx[i] = targets[i][0];
      ty[i] = targets[i][1];
      size[i] = (mobile ? 2.5 : 2.1) + rand() * 0.9;
    } else {
      tx[i] = rand() * VW;
      ty[i] = rand() * VH;
      size[i] = 1.0 + rand() * 0.9;
    }
    sx[i] = rand() * VW;
    sy[i] = rand() * VH;
    cx[i] = 70 + rand() * (VW - 140);
    cy[i] = 55 + rand() * (VH - 130);

    const z = BENTO_ZONES[i % BENTO_ZONES.length];
    bx[i] = z[0] + rand() * z[2];
    by[i] = z[1] + rand() * z[3];

    phase[i] = rand() * Math.PI * 2;
    delay[i] = rand() * 0.34;
    tintIdx[i] = Math.floor(rand() * PARTICLE_TINTS.length);
  }

  return { count, tx, ty, sx, sy, cx, cy, bx, by, phase, delay, size, tintIdx };
}

/* ── Shared canvas backdrop & chrome ────────────────────────── */

function drawBackdrop(ctx: CanvasRenderingContext2D, gridAlpha: number, watermarkAlpha: number, fonts: AppFonts) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, VW, VH);

  if (gridAlpha > 0.005) {
    ctx.save();
    ctx.strokeStyle = `rgba(235, 226, 211, ${(0.055 * gridAlpha).toFixed(4)})`;
    ctx.lineWidth = 1;
    const step = 36;
    ctx.beginPath();
    for (let x = step * 0.5; x < VW; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VH);
    }
    for (let y = step * 0.5; y < VH; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(VW, y);
    }
    ctx.stroke();

    // Soft radial vignette so grid fades cleanly toward the edges
    const vig = ctx.createRadialGradient(VW * 0.5, VH * 0.48, 80, VW * 0.5, VH * 0.5, VW * 0.62);
    vig.addColorStop(0, "rgba(11, 10, 9, 0)");
    vig.addColorStop(1, "rgba(11, 10, 9, 0.84)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  if (watermarkAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = watermarkAlpha * 0.38;
    ctx.fillStyle = C.sand;
    ctx.font = `600 11px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("A M A N D A", 28, 22);
    ctx.restore();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  pool: ParticlePool,
  mode: "intro" | "chaosToCalm" | "finale",
  progress: number,
  time: number,
  alpha: number,
) {
  if (alpha <= 0.01) return;
  const letterLimit = pool.count - (pool.count > 1200 ? 280 : 140);

  for (let i = 0; i < pool.count; i++) {
    const isLetter = i < letterLimit;
    const localP = easeInOutCubic(invLerp(pool.delay[i], pool.delay[i] + 0.66, progress));
    let px: number;
    let py: number;
    let pAlpha = alpha;

    if (mode === "intro") {
      const driftX = Math.sin(time * 0.8 + pool.phase[i]) * (1 - localP * 0.88) * 14;
      const driftY = Math.cos(time * 0.7 + pool.phase[i] * 1.3) * (1 - localP * 0.88) * 12;
      if (isLetter) {
        px = lerp(pool.sx[i], pool.tx[i], localP) + driftX;
        py = lerp(pool.sy[i], pool.ty[i], localP) + driftY;
        pAlpha *= 0.45 + 0.55 * localP;
      } else {
        px = pool.sx[i] + Math.sin(time * 0.5 + pool.phase[i]) * 18;
        py = pool.sy[i] + Math.cos(time * 0.45 + pool.phase[i]) * 14;
        pAlpha *= (1 - smoothstep(0.35, 0.9, progress)) * (0.28 + 0.22 * Math.sin(time * 2 + pool.phase[i]));
      }
    } else if (mode === "chaosToCalm") {
      const swirl = Math.sin(localP * Math.PI) * 28;
      px = lerp(pool.cx[i], pool.sx[i], localP) + Math.cos(pool.phase[i] + time * 1.6) * swirl;
      py = lerp(pool.cy[i], pool.sy[i], localP) + Math.sin(pool.phase[i] + time * 1.6) * swirl;
      pAlpha *= (0.35 + 0.5 * Math.sin(pool.phase[i] + time * 2)) * (1 - smoothstep(0.65, 1.0, progress));
    } else {
      // finale: bento cards shatter from (bx, by) -> swirl -> converge into AMANDA (tx, ty)
      const arc = Math.sin(localP * Math.PI) * 46;
      if (isLetter) {
        px = lerp(pool.bx[i], pool.tx[i], localP) + Math.cos(pool.phase[i] * 2) * arc;
        py = lerp(pool.by[i], pool.ty[i], localP) + Math.sin(pool.phase[i] * 2) * arc * 0.7;
        pAlpha *= 0.45 + 0.55 * smoothstep(0.15, 0.8, localP);
      } else {
        px = lerp(pool.bx[i], pool.sx[i], localP);
        py = lerp(pool.by[i], pool.sy[i], localP);
        pAlpha *= (1 - smoothstep(0.45, 0.95, progress)) * 0.35;
      }
    }

    if (pAlpha <= 0.02) continue;
    ctx.globalAlpha = clamp01(pAlpha);
    ctx.fillStyle = PARTICLE_TINTS[pool.tintIdx[i]];
    const sz = pool.size[i];
    ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
  }
  ctx.globalAlpha = 1;
}

/* ── Scene 2: The Chaos ────────────────────────────────────── */

const CHAT_MSGS: readonly { t: number; who: string; msg: string }[] = [
  { t: 5.35, who: "Riya", msg: "can I take Friday off??" },
  { t: 6.2, who: "Dev", msg: "who approved Arjun's leave??" },
  { t: 7.05, who: "Sam", msg: "@here who's in office today?" },
  { t: 7.95, who: "Riya", msg: "Friday?? anyone??" },
  { t: 8.85, who: "Dev", msg: "which sheet is the latest one" },
  { t: 9.75, who: "Neha", msg: "wait, do I report to Sam or Dev?" },
  { t: 10.65, who: "Sam", msg: "checking..." },
  { t: 11.55, who: "Kunal", msg: "is Friday a holiday or not" },
];

const SHEET_ROWS: readonly [string, string, string, string, string, string][] = [
  ["Riya", "P", "P", "?", "A", "WFH"],
  ["Dev", "P", "P", "P", "P", "?"],
  ["Sam", "A", "A", "P", "#REF!", "P"],
  ["Neha", "P", "P", "WFH", "P", "A"],
  ["Arjun", "?", "P", "P", "A", "A"],
  ["Riya", "P", "A", "P", "P", "P"],
  ["Kunal", "P", "?", "#REF!", "P", "WFH"],
];

function drawSceneChaos(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const enter = easeOutCubic(invLerp(5.0, 5.7, t));
  const burst = invLerp(14.1, 14.95, t);
  const fade = enter * (1 - easeInOutCubic(burst));
  if (fade <= 0.01) return;

  const shake = burst > 0 ? Math.sin(t * 60) * burst * 5 : 0;

  // 1. Left card: # general chat
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(197 + shake - burst * 38, 240 - burst * 20);
  ctx.rotate(-0.025 + burst * -0.05);
  ctx.translate(-141, -178);
  drawCard(ctx, 0, 0, 282, 356, { r: 10, fill: "#13110f", stroke: C.borderStrong });

  // Header
  ctx.fillStyle = C.sand;
  ctx.font = `600 14px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("# general", 18, 26);

  const unread = Math.min(41, 1 + Math.floor(invLerp(5.3, 12.6, t) * 40));
  drawRoundedRect(ctx, 234, 15, 28, 22, 11);
  ctx.fillStyle = C.coral;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 11px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText(String(unread), 248, 26.5);

  ctx.strokeStyle = C.border;
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(282, 48);
  ctx.stroke();

  // Scrolling chat bubbles
  ctx.save();
  ctx.beginPath();
  ctx.rect(10, 54, 262, 292);
  ctx.clip();

  const visibleCount = CHAT_MSGS.filter((m) => t >= m.t).length;
  const scrollShift = Math.max(0, visibleCount - 5) * 52;
  for (let i = 0; i < CHAT_MSGS.length; i++) {
    const m = CHAT_MSGS[i];
    if (t < m.t) continue;
    const pop = easeOutCubic(invLerp(m.t, m.t + 0.35, t));
    const y = 70 + i * 52 - scrollShift + (1 - pop) * 14;
    ctx.globalAlpha = fade * pop;
    drawCard(ctx, 14, y, 250, 42, { r: 7, fill: "#1b1815", stroke: "rgba(235,226,211,0.08)" });
    ctx.fillStyle = C.sandDim;
    ctx.font = `600 10px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(m.who, 24, y + 13);
    ctx.fillStyle = C.sand;
    ctx.font = `400 12px ${fonts.sans}`;
    ctx.fillText(m.msg, 24, y + 29);
  }
  ctx.restore();
  ctx.restore();

  // 2. Center card: messy Excel spreadsheet
  const sheetEnter = easeOutCubic(invLerp(5.5, 6.3, t));
  if (sheetEnter > 0.01) {
    ctx.save();
    ctx.globalAlpha = fade * sheetEnter;
    ctx.translate(502 + shake, 200 - burst * 36);
    ctx.rotate(0.015 + burst * 0.04);
    ctx.translate(-154, -126);
    drawCard(ctx, 0, 0, 308, 252, { r: 8, fill: "#12100e", stroke: C.borderStrong });

    // Top bar
    const v2 = t > 10.6;
    ctx.fillStyle = C.sandDim;
    ctx.font = `500 11px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(v2 ? "attendance_FINAL_v3 (2).xlsx" : "attendance_FINAL_v3.xlsx", 16, 20);

    const cols = ["Name", "Mon", "Tue", "Wed", "Thu", "Fri"];
    const colX = [16, 86, 130, 174, 218, 262];
    ctx.fillStyle = C.sandMuted;
    ctx.font = `600 10px ${fonts.mono}`;
    for (let c = 0; c < cols.length; c++) {
      ctx.fillText(cols[c], colX[c], 46);
    }

    ctx.strokeStyle = C.border;
    ctx.beginPath();
    ctx.moveTo(12, 58);
    ctx.lineTo(296, 58);
    ctx.stroke();

    for (let r = 0; r < SHEET_ROWS.length; r++) {
      const row = SHEET_ROWS[r];
      const ry = 76 + r * 25;
      ctx.fillStyle = C.sand;
      ctx.font = `500 10.5px ${fonts.sans}`;
      ctx.textAlign = "left";
      ctx.fillText(v2 && r % 2 === 1 ? `Dev` : row[0], colX[0], ry);

      for (let c = 1; c < row.length; c++) {
        const val = row[c];
        const cx = colX[c];
        if (val === "#REF!") {
          const blink = 0.65 + 0.35 * Math.sin(t * 7 + r + c);
          drawRoundedRect(ctx, cx - 4, ry - 9, 36, 17, 3);
          ctx.fillStyle = `rgba(224, 90, 71, ${(0.85 * blink).toFixed(2)})`;
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.font = `700 9px ${fonts.mono}`;
          ctx.fillText(val, cx, ry);
        } else if (val === "?") {
          ctx.fillStyle = C.coral;
          ctx.font = `700 11px ${fonts.mono}`;
          ctx.fillText("?", cx + 6, ry);
        } else {
          ctx.fillStyle = val === "WFH" ? C.sand : C.sandDim;
          ctx.font = `500 10px ${fonts.mono}`;
          ctx.fillText(val, cx, ry);
        }
      }
    }
    ctx.restore();
  }

  // 3. Right paper card: org chart (??)
  const orgEnter = easeOutCubic(invLerp(7.1, 7.9, t));
  if (orgEnter > 0.01) {
    ctx.save();
    ctx.globalAlpha = fade * orgEnter;
    ctx.translate(792 + shake + burst * 40, 196 - burst * 18);
    ctx.rotate(0.055 + burst * 0.08);
    ctx.translate(-108, -135);
    drawCard(ctx, 0, 0, 216, 270, { r: 4, fill: C.paper, stroke: "rgba(0,0,0,0.2)" });

    ctx.fillStyle = "#2b2722";
    ctx.font = `600 13px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("org chart (??)", 18, 26);

    const drawNode = (nx: number, ny: number, label: string, rot: number) => {
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(rot);
      drawCard(ctx, -32, -13, 64, 26, { r: 3, fill: "#cdc5b7", stroke: "#5c5449", lineWidth: 1.3 });
      ctx.fillStyle = "#1d1a16";
      ctx.font = `600 11px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.fillText(label, 0, 0.5);
      ctx.restore();
    };

    ctx.strokeStyle = "#4b443c";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(108, 72);
    ctx.lineTo(62, 114);
    ctx.moveTo(108, 72);
    ctx.lineTo(154, 114);
    ctx.moveTo(62, 140);
    ctx.lineTo(108, 178);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(154, 140);
    ctx.lineTo(118, 178);
    ctx.moveTo(108, 204);
    ctx.lineTo(62, 236);
    ctx.stroke();
    ctx.restore();

    drawNode(108, 60, "CEO", -0.02);
    drawNode(62, 126, "Dev", 0.03);
    drawNode(154, 126, "Sam", -0.04);
    drawNode(110, 190, "Neha", 0.02);
    drawNode(58, 236, "Kunal", -0.04);

    if (t > 8.6) {
      const qPop = easeOutCubic(invLerp(8.6, 9.2, t));
      ctx.globalAlpha = fade * orgEnter * qPop;
      ctx.fillStyle = C.coral;
      ctx.font = `800 28px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.fillText("??", 164, 166);
      ctx.font = `800 22px ${fonts.sans}`;
      ctx.fillText("?", 136, 236);
    }
    ctx.restore();
  }

  // 4. Yellow sticky note
  const stickyEnter = easeOutCubic(invLerp(8.0, 8.7, t));
  if (stickyEnter > 0.01) {
    ctx.save();
    ctx.globalAlpha = fade * stickyEnter;
    ctx.translate(498 + shake, 392 + burst * 28);
    ctx.rotate(-0.032 - burst * 0.06);
    ctx.translate(-86, -48);
    drawCard(ctx, 0, 0, 172, 96, { r: 3, fill: C.sticky, stroke: "rgba(0,0,0,0.18)" });
    ctx.fillStyle = "#231f18";
    ctx.font = `500 13px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("who's on leave", 86, 40);
    ctx.fillText("next week??", 86, 59);
    ctx.restore();
  }
}

/* ── Scene 4: Create Organisation ──────────────────────────── */

function drawSceneCreateOrg(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(19.5, 20.1, t)) * (1 - easeInOutCubic(invLerp(24.0, 24.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = 245;
  const cy = 114;
  drawCard(ctx, cx, cy, 470, 264, { r: 12, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.sandMuted;
  ctx.font = `600 10px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("O R G A N I S A T I O N", cx + 28, cy + 32);

  ctx.fillStyle = C.sand;
  ctx.font = `600 22px ${fonts.sans}`;
  ctx.fillText("Create your organisation", cx + 28, cy + 58);

  const nameStr = "Kestrel Labs";
  const cityStr = "Bengaluru";
  const countryStr = "India";

  const nProg = invLerp(20.15, 21.0, t);
  const cProg = invLerp(21.1, 21.85, t);
  const coProg = invLerp(21.95, 22.55, t);

  const drawField = (
    x: number,
    y: number,
    w: number,
    label: string,
    fullText: string,
    prog: number,
    isActive: boolean,
  ) => {
    ctx.fillStyle = C.sandMuted;
    ctx.font = `500 10px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(label, x, y - 10);

    drawCard(ctx, x, y, w, 34, {
      r: 7,
      fill: "#0f0d0c",
      stroke: isActive ? "rgba(235,226,211,0.45)" : C.border,
    });

    const typed = fullText.slice(0, Math.round(prog * fullText.length));
    ctx.fillStyle = C.sand;
    ctx.font = `500 13px ${fonts.sans}`;
    ctx.fillText(typed, x + 12, y + 17.5);
    if (isActive && Math.sin(t * 10) > 0) {
      const tw = ctx.measureText(typed).width;
      ctx.fillStyle = C.sand;
      ctx.fillRect(x + 14 + tw, y + 9, 1.5, 16);
    }
  };

  drawField(cx + 28, cy + 98, 414, "Name", nameStr, nProg, t >= 20.1 && t < 21.1);
  drawField(cx + 28, cy + 162, 198, "City", cityStr, cProg, t >= 21.1 && t < 21.95);
  drawField(cx + 244, cy + 162, 198, "Country", countryStr, coProg, t >= 21.95 && t < 22.75);

  // Create button + click press
  const press = t >= 22.85 && t <= 23.15 ? 0.96 : 1;
  ctx.save();
  ctx.translate(cx + 372, cy + 225);
  ctx.scale(press, press);
  drawCard(ctx, -70, -17, 140, 34, { r: 7, fill: C.creamBtn, lineWidth: 0 });
  ctx.fillStyle = C.creamBtnText;
  ctx.font = `600 12px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("Create organisation", 0, 0.5);
  ctx.restore();

  // Created badge
  const created = easeOutCubic(invLerp(23.1, 23.5, t));
  if (created > 0.01) {
    ctx.save();
    ctx.globalAlpha = alpha * created;
    drawCard(ctx, cx + 28, cy + 208, 168, 34, {
      r: 7,
      fill: C.sageBg,
      stroke: C.sageBorder,
    });
    ctx.fillStyle = C.sage;
    ctx.font = `600 12px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("✓  Organisation created", cx + 42, cy + 225.5);
    ctx.restore();
  }

  ctx.restore();
}

/* ── Scene 5: Departments & People ─────────────────────────── */

const DEPTS: readonly {
  name: string;
  members: readonly { init: string; name: string; role: string; at: number }[];
}[] = [
  {
    name: "Engineering",
    members: [
      { init: "AM", name: "Aarav Mehta", role: "Backend Engineer", at: 24.9 },
      { init: "PN", name: "Priya Nair", role: "Frontend Engineer", at: 25.6 },
      { init: "IG", name: "Ishaan Gupta", role: "DevOps Engineer", at: 26.4 },
    ],
  },
  {
    name: "Design",
    members: [
      { init: "KS", name: "Kabir Singh", role: "Product Designer", at: 25.15 },
      { init: "MI", name: "Meera Iyer", role: "Brand Designer", at: 25.95 },
    ],
  },
  {
    name: "Sales",
    members: [
      { init: "AR", name: "Ananya Rao", role: "Sales Lead", at: 25.4 },
      { init: "RD", name: "Rohan Das", role: "Account Executive", at: 26.2 },
    ],
  },
];

function drawScenePeople(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(24.5, 25.0, t)) * (1 - easeInOutCubic(invLerp(29.0, 29.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Company location chip
  drawCard(ctx, 64, 62, 232, 30, { r: 15, fill: C.card, stroke: C.border });
  ctx.beginPath();
  ctx.arc(82, 77, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = C.sage;
  ctx.fill();
  ctx.fillStyle = C.sand;
  ctx.font = `500 11.5px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Kestrel Labs · Bengaluru, India", 94, 77.5);

  // 3 Dept Columns
  const colW = 266;
  const gap = 17;
  const startX = 64;
  const startY = 108;

  for (let d = 0; d < DEPTS.length; d++) {
    const dept = DEPTS[d];
    const x = startX + d * (colW + gap);
    drawCard(ctx, x, startY, colW, 302, { r: 10, fill: C.card, stroke: C.border });

    const arrivedCount = dept.members.filter((m) => t >= m.at + 0.15).length;

    ctx.fillStyle = C.sand;
    ctx.font = `600 14px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(dept.name, x + 18, startY + 26);

    drawCard(ctx, x + colW - 42, startY + 15, 26, 22, { r: 11, fill: "#1e1b18", stroke: C.border });
    ctx.fillStyle = C.sandDim;
    ctx.font = `600 11px ${fonts.mono}`;
    ctx.textAlign = "center";
    ctx.fillText(String(arrivedCount), x + colW - 29, startY + 26.5);

    for (let mIdx = 0; mIdx < dept.members.length; mIdx++) {
      const m = dept.members[mIdx];
      const p = easeOutCubic(invLerp(m.at, m.at + 0.45, t));
      if (p <= 0.01) continue;
      const my = startY + 52 + mIdx * 76;
      const mx = x + 14 + (1 - p) * 26;

      ctx.save();
      ctx.globalAlpha = alpha * p;
      drawCard(ctx, mx, my, colW - 28, 64, { r: 8, fill: C.cardRaised, stroke: C.border });
      drawAvatar(ctx, mx + 26, my + 32, 15, m.init, fonts, true);

      ctx.fillStyle = C.sand;
      ctx.font = `600 13px ${fonts.sans}`;
      ctx.textAlign = "left";
      ctx.fillText(m.name, mx + 52, my + 24);
      ctx.fillStyle = C.sandMuted;
      ctx.font = `400 11px ${fonts.sans}`;
      ctx.fillText(m.role, mx + 52, my + 42);
      ctx.restore();
    }
  }

  ctx.restore();
}

/* ── Scene 6: Today's Attendance ───────────────────────────── */

const TODAY_ROWS: readonly {
  init: string;
  name: string;
  role: string;
  status: string;
  kind: "in" | "leave" | "out";
  at: number;
}[] = [
  { init: "AM", name: "Aarav Mehta", role: "Engineering", status: "09:02", kind: "in", at: 29.85 },
  { init: "PN", name: "Priya Nair", role: "Engineering", status: "09:04", kind: "in", at: 30.35 },
  { init: "KS", name: "Kabir Singh", role: "Design", status: "09:11", kind: "in", at: 30.85 },
  { init: "AR", name: "Ananya Rao", role: "Sales", status: "09:15", kind: "in", at: 31.35 },
  { init: "IG", name: "Ishaan Gupta", role: "Engineering", status: "09:23", kind: "in", at: 31.85 },
  { init: "MI", name: "Meera Iyer", role: "Design", status: "On leave", kind: "leave", at: 32.35 },
  { init: "RD", name: "Rohan Das", role: "Sales", status: "Not in yet", kind: "out", at: 32.6 },
];

function drawSceneToday(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(29.5, 30.0, t)) * (1 - easeInOutCubic(invLerp(34.0, 34.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = 245;
  const cy = 68;
  drawCard(ctx, cx, cy, 470, 366, { r: 12, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.sand;
  ctx.font = `600 22px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Today", cx + 26, cy + 32);

  ctx.fillStyle = C.sandMuted;
  ctx.font = `400 11px ${fonts.sans}`;
  ctx.fillText("Attendance · Kestrel Labs", cx + 26, cy + 54);

  const inCount = TODAY_ROWS.filter((r) => r.kind === "in" && t >= r.at).length;
  ctx.textAlign = "right";
  ctx.fillStyle = C.sandMuted;
  ctx.font = `500 13px ${fonts.mono}`;
  const suffix = "/ 7 In";
  const suffixW = ctx.measureText(suffix).width;
  ctx.fillText(suffix, cx + 444, cy + 42);
  ctx.fillStyle = C.sand;
  ctx.font = `700 26px ${fonts.sans}`;
  ctx.fillText(String(inCount), cx + 444 - suffixW - 6, cy + 40);

  ctx.strokeStyle = C.border;
  ctx.beginPath();
  ctx.moveTo(cx + 22, cy + 72);
  ctx.lineTo(cx + 448, cy + 72);
  ctx.stroke();

  for (let i = 0; i < TODAY_ROWS.length; i++) {
    const r = TODAY_ROWS[i];
    const ry = cy + 94 + i * 38;
    const active = t >= r.at;

    drawAvatar(ctx, cx + 38, ry, 13, r.init, fonts, active && r.kind === "in");
    ctx.textAlign = "left";
    ctx.fillStyle = active ? C.sand : C.sandDim;
    ctx.font = `500 12.5px ${fonts.sans}`;
    ctx.fillText(r.name, cx + 62, ry - 5);
    ctx.fillStyle = C.sandMuted;
    ctx.font = `400 10px ${fonts.sans}`;
    ctx.fillText(r.role, cx + 62, ry + 10);

    if (active) {
      if (r.kind === "in") {
        ctx.beginPath();
        ctx.arc(cx + 392, ry, 4, 0, Math.PI * 2);
        ctx.fillStyle = C.sage;
        ctx.fill();
        ctx.fillStyle = C.sand;
        ctx.font = `500 11.5px ${fonts.mono}`;
        ctx.textAlign = "right";
        ctx.fillText(r.status, cx + 444, ry + 0.5);
      } else if (r.kind === "leave") {
        drawCard(ctx, cx + 380, ry - 10, 64, 20, { r: 10, fill: "#1e1b18", stroke: C.border });
        ctx.fillStyle = C.sandDim;
        ctx.font = `500 10px ${fonts.sans}`;
        ctx.textAlign = "center";
        ctx.fillText("On leave", cx + 412, ry + 0.5);
      } else {
        ctx.fillStyle = C.sandMuted;
        ctx.font = `400 11px ${fonts.sans}`;
        ctx.textAlign = "right";
        ctx.fillText(r.status, cx + 444, ry + 0.5);
      }
    } else {
      ctx.strokeStyle = C.border;
      ctx.beginPath();
      ctx.arc(cx + 436, ry, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/* ── Scene 7: Leave Request & Approval ─────────────────────── */

function drawSceneLeave(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(34.5, 35.0, t)) * (1 - easeInOutCubic(invLerp(41.0, 41.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const sent = t >= 36.1;
  const arrived = t >= 37.0;
  const approved = t >= 39.1;

  // Labels above each panel
  ctx.fillStyle = C.sandMuted;
  ctx.font = `600 10px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("E M P L O Y E E", 262, 68);
  ctx.fillText("A D M I N", 616, 86);

  // Left: Employee phone
  const px = 155;
  const py = 84;
  drawCard(ctx, px, py, 214, 354, { r: 24, fill: "#100f0d", stroke: C.borderStrong, lineWidth: 1.5 });
  // Speaker notch
  drawRoundedRect(ctx, px + 82, py + 11, 50, 4, 2);
  ctx.fillStyle = "rgba(235,226,211,0.14)";
  ctx.fill();

  if (approved) {
    const toastP = easeOutCubic(invLerp(39.1, 39.55, t));
    ctx.save();
    ctx.globalAlpha = alpha * toastP;
    drawCard(ctx, px + 16, py + 23, 182, 24, { r: 7, fill: C.sageBg, stroke: C.sageBorder });
    ctx.fillStyle = C.sage;
    ctx.font = `600 10px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("✓  Your leave was approved", px + 107, py + 35.5);
    ctx.restore();
  }

  ctx.fillStyle = C.sand;
  ctx.font = `600 16px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.fillText("Request leave", px + 20, py + 66);

  const phoneField = (fy: number, label: string, val: string, fh = 34) => {
    ctx.fillStyle = C.sandMuted;
    ctx.font = `500 9.5px ${fonts.sans}`;
    ctx.fillText(label, px + 20, fy - 9);
    drawCard(ctx, px + 20, fy, 174, fh, { r: 7, fill: "#171411", stroke: C.border });
    ctx.fillStyle = C.sand;
    ctx.font = `500 11.5px ${fonts.sans}`;
    ctx.fillText(val, px + 30, fy + fh * 0.5 + 0.5);
  };
  phoneField(py + 102, "Type", "Casual leave");
  phoneField(py + 158, "Date", "Friday · 1 day");
  phoneField(py + 214, "Reason", "Family function", 42);

  // Phone action button
  if (!sent) {
    const tap = t >= 35.85 && t < 36.1 ? 0.95 : 1;
    ctx.save();
    ctx.translate(px + 107, py + 314);
    ctx.scale(tap, tap);
    drawCard(ctx, -87, -17, 174, 34, { r: 8, fill: C.creamBtn, lineWidth: 0 });
    ctx.fillStyle = C.creamBtnText;
    ctx.font = `600 12px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Send request", 0, 0.5);
    ctx.restore();
  } else if (!approved) {
    drawCard(ctx, px + 20, py + 297, 174, 34, { r: 8, fill: "#1c1916", stroke: C.border });
    ctx.fillStyle = C.sandDim;
    ctx.font = `500 11.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Pending approval", px + 107, py + 314.5);
  } else {
    drawCard(ctx, px + 20, py + 297, 174, 34, { r: 8, fill: C.sageBg, stroke: C.sageBorder });
    ctx.fillStyle = C.sage;
    ctx.font = `600 12px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("✓  Approved", px + 107, py + 314.5);
  }

  // Right: Admin Leave Requests card
  const ax = 422;
  const ay = 104;
  drawCard(ctx, ax, ay, 390, 260, { r: 12, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.sand;
  ctx.font = `600 18px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.fillText("Leave requests", ax + 24, ay + 32);

  const pendingLabel = !arrived ? "1 pending" : !approved ? "2 pending" : "1 pending";
  ctx.fillStyle = C.sandMuted;
  ctx.font = `500 11px ${fonts.sans}`;
  ctx.fillText(pendingLabel, ax + 24, ay + 53);

  const priyaSlide = easeOutCubic(invLerp(36.95, 37.45, t));

  // Priya row (slides open at top)
  if (priyaSlide > 0.01) {
    ctx.save();
    ctx.globalAlpha = alpha * priyaSlide;
    const pyRow = ay + 72;
    drawCard(ctx, ax + 20, pyRow, 350, 68, { r: 9, fill: C.cardRaised, stroke: C.border });
    drawAvatar(ctx, ax + 46, pyRow + 34, 15, "PN", fonts, true);
    ctx.fillStyle = C.sand;
    ctx.font = `600 12.5px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("Priya Nair", ax + 72, pyRow + 25);
    ctx.fillStyle = C.sandMuted;
    ctx.font = `400 11px ${fonts.sans}`;
    ctx.fillText("Friday · Casual leave", ax + 72, pyRow + 44);

    if (!approved) {
      drawCard(ctx, ax + 230, pyRow + 21, 60, 26, { r: 6, fill: "#1b1815", stroke: C.border });
      ctx.fillStyle = C.sandDim;
      ctx.font = `500 11px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.fillText("Decline", ax + 260, pyRow + 34.5);

      const clickScale = t >= 38.85 && t < 39.1 ? 0.94 : 1;
      ctx.save();
      ctx.translate(ax + 328, pyRow + 34);
      ctx.scale(clickScale, clickScale);
      drawCard(ctx, -32, -13, 64, 26, { r: 6, fill: C.creamBtn, lineWidth: 0 });
      ctx.fillStyle = C.creamBtnText;
      ctx.font = `600 11px ${fonts.sans}`;
      ctx.fillText("Approve", 0, 0.5);
      ctx.restore();
    } else {
      drawCard(ctx, ax + 280, pyRow + 21, 76, 26, { r: 13, fill: C.sageBg, stroke: C.sageBorder });
      ctx.fillStyle = C.sage;
      ctx.font = `600 11px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.fillText("✓ Approved", ax + 318, pyRow + 34.5);
    }
    ctx.restore();
  }

  // Rohan row
  const rohanY = ay + 74 + priyaSlide * 78;
  drawCard(ctx, ax + 20, rohanY, 350, 62, { r: 9, fill: C.cardRaised, stroke: C.border });
  drawAvatar(ctx, ax + 46, rohanY + 31, 14, "RD", fonts, false);
  ctx.fillStyle = C.sand;
  ctx.font = `600 12.5px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.fillText("Rohan Das", ax + 72, rohanY + 23);
  ctx.fillStyle = C.sandMuted;
  ctx.font = `400 11px ${fonts.sans}`;
  ctx.fillText("Mon – Tue · Personal leave", ax + 72, rohanY + 41);

  drawCard(ctx, ax + 292, rohanY + 19, 64, 24, { r: 12, fill: "#1f1c18", stroke: C.border });
  ctx.fillStyle = C.sandDim;
  ctx.font = `500 10.5px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("Pending", ax + 324, rohanY + 31.5);

  // Flying "Leave · Fri" pill from phone to admin card
  if (t >= 36.15 && t <= 37.05) {
    const fp = easeInOutCubic(invLerp(36.15, 37.05, t));
    const fx = lerp(262, 540, fp);
    const fy = lerp(378, 198, fp) - Math.sin(fp * Math.PI) * 38;
    drawCard(ctx, fx - 48, fy - 14, 96, 28, { r: 14, fill: "#28231d", stroke: C.borderStrong });
    ctx.fillStyle = C.sand;
    ctx.font = `500 11px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Leave · Fri", fx, fy + 0.5);
  }

  // Animated cursor clicking Approve
  if (t >= 37.5 && t <= 40.3) {
    const moveP = easeInOutCubic(invLerp(37.6, 38.75, t));
    const curAlpha = easeOutCubic(invLerp(37.5, 37.8, t)) * (1 - invLerp(39.7, 40.3, t));
    const curX = lerp(615, ax + 328, moveP);
    const curY = lerp(320, ay + 108, moveP);

    ctx.save();
    ctx.globalAlpha = alpha * curAlpha;
    ctx.translate(curX, curY);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(4, 11.5);
    ctx.lineTo(8, 17);
    ctx.lineTo(10, 16);
    ctx.lineTo(6.5, 10.5);
    ctx.lineTo(11.5, 10);
    ctx.closePath();
    ctx.fillStyle = "#f2ebe0";
    ctx.fill();
    ctx.strokeStyle = "#0b0a09";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/* ── Scene 8: Role-Scoped Permissions ──────────────────────── */

function drawCompanyOverviewPane(ctx: CanvasRenderingContext2D, wx: number, wy: number, fonts: AppFonts) {
  drawCard(ctx, wx, wy, 398, 288, { r: 12, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.sandMuted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("A M A N D A", wx + 18, wy + 24);

  const navItems = ["Organisation", "Employees", "Departments", "Designations", "Attendance", "Leave"];
  for (let i = 0; i < navItems.length; i++) {
    ctx.fillStyle = i === 0 ? C.sand : C.sandMuted;
    ctx.font = `${i === 0 ? "600" : "400"} 11px ${fonts.sans}`;
    ctx.fillText(navItems[i], wx + 18, wy + 58 + i * 28);
  }

  ctx.strokeStyle = C.border;
  ctx.beginPath();
  ctx.moveTo(wx + 112, wy + 12);
  ctx.lineTo(wx + 112, wy + 276);
  ctx.stroke();

  ctx.fillStyle = C.sand;
  ctx.font = `600 15px ${fonts.sans}`;
  ctx.fillText("Company overview", wx + 130, wy + 34);

  const tiles: readonly [string, string][] = [
    ["Employees", "7"],
    ["Departments", "3"],
    ["Designations", "7"],
    ["In today", "5"],
    ["Leave requests", "1"],
    ["Organisation", "Kestrel"],
  ];
  for (let i = 0; i < tiles.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const tx = wx + 130 + col * 84;
    const ty = wy + 60 + row * 72;
    drawCard(ctx, tx, ty, 76, 62, { r: 8, fill: C.cardRaised, stroke: C.border });
    ctx.fillStyle = C.sandMuted;
    ctx.font = `400 8.5px ${fonts.sans}`;
    ctx.fillText(tiles[i][0], tx + 8, ty + 16);
    ctx.fillStyle = C.sand;
    ctx.font = `700 ${tiles[i][1].length > 2 ? "15" : "20"}px ${fonts.sans}`;
    ctx.fillText(tiles[i][1], tx + 8, ty + 41);
  }
}

function drawEmployeeScopedPane(ctx: CanvasRenderingContext2D, wx: number, wy: number, fonts: AppFonts) {
  drawCard(ctx, wx, wy, 398, 288, { r: 12, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.sandMuted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("A M A N D A", wx + 18, wy + 24);

  const navItems = ["My profile", "My attendance", "My leave"];
  for (let i = 0; i < navItems.length; i++) {
    ctx.fillStyle = i === 0 ? C.sand : C.sandMuted;
    ctx.font = `${i === 0 ? "600" : "400"} 11px ${fonts.sans}`;
    ctx.fillText(navItems[i], wx + 18, wy + 58 + i * 28);
  }

  ctx.strokeStyle = C.border;
  ctx.beginPath();
  ctx.moveTo(wx + 112, wy + 12);
  ctx.lineTo(wx + 112, wy + 276);
  ctx.stroke();

  ctx.fillStyle = C.sand;
  ctx.font = `600 16px ${fonts.sans}`;
  ctx.fillText("Hi, Priya", wx + 130, wy + 34);

  const cards: readonly [string, string, boolean][] = [
    ["My attendance", "Checked in · 09:04", true],
    ["My leave", "Friday · Approved", true],
    ["My profile", "Frontend Engineer", false],
  ];
  for (let i = 0; i < cards.length; i++) {
    const cy = wy + 60 + i * 64;
    drawCard(ctx, wx + 130, cy, 246, 52, { r: 8, fill: C.cardRaised, stroke: C.border });
    ctx.fillStyle = C.sandMuted;
    ctx.font = `400 9.5px ${fonts.sans}`;
    ctx.fillText(cards[i][0], wx + 144, cy + 17);
    ctx.fillStyle = cards[i][2] ? C.sage : C.sand;
    ctx.font = `600 13px ${fonts.sans}`;
    ctx.fillText(cards[i][1], wx + 144, cy + 36);
  }
}

function drawSceneRoles(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(41.5, 42.0, t)) * (1 - easeInOutCubic(invLerp(46.0, 46.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const drawPill = (cx: number, cy: number, text: string) => {
    drawCard(ctx, cx - 44, cy - 11, 88, 22, { r: 11, fill: C.cardRaised, stroke: C.borderStrong });
    ctx.fillStyle = C.sand;
    ctx.font = `600 10px ${fonts.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, cy + 0.5);
  };

  drawPill(267, 82, "A D M I N");
  drawPill(693, 82, "E M P L O Y E E");

  drawCompanyOverviewPane(ctx, 68, 106, fonts);

  // Right side transitions cleanly from Admin view into Priya's scoped view
  const scopeSwitch = easeInOutCubic(invLerp(43.0, 43.75, t));
  if (scopeSwitch < 0.99) {
    ctx.save();
    ctx.globalAlpha = alpha * (1 - scopeSwitch);
    drawCompanyOverviewPane(ctx, 494, 106, fonts);
    ctx.restore();
  }
  if (scopeSwitch > 0.01) {
    ctx.save();
    ctx.globalAlpha = alpha * scopeSwitch;
    drawEmployeeScopedPane(ctx, 494, 106, fonts);
    ctx.restore();
  }

  ctx.restore();
}

/* ── Scene 9: 5-Card Bento Overview ────────────────────────── */

function drawSceneBento(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts, reduced: boolean) {
  const alpha = reduced
    ? 1
    : easeOutCubic(invLerp(46.5, 47.0, t)) * (1 - easeInOutCubic(invLerp(54.45, 55.1, t)));
  if (alpha <= 0.01) return;

  const zoomOut = reduced ? 1 : easeOutCubic(invLerp(46.6, 49.4, t));
  const scale = lerp(1.42, 1.0, zoomOut);
  const offsetY = lerp(64, 0, zoomOut);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VW * 0.5, VH * 0.45 + offsetY);
  ctx.scale(scale, scale);
  ctx.translate(-VW * 0.5, -VH * 0.45);

  const sideAlpha = reduced ? 1 : smoothstep(0.18, 0.85, zoomOut);

  // Top-center: Today card
  const tx = 276;
  const ty = 72;
  drawCard(ctx, tx, ty, 380, 174, { r: 11, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.sand;
  ctx.font = `600 15px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Today", tx + 20, ty + 24);

  const miniPeople = [
    ["AM", "Aarav Mehta"],
    ["PN", "Priya Nair"],
    ["KS", "Kabir Singh"],
    ["AR", "Ananya Rao"],
    ["IG", "Ishaan Gupta"],
  ];
  for (let i = 0; i < miniPeople.length; i++) {
    const ry = ty + 52 + i * 24;
    drawAvatar(ctx, tx + 30, ry, 8.5, miniPeople[i][0], fonts, true);
    ctx.fillStyle = C.sand;
    ctx.font = `500 11px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(miniPeople[i][1], tx + 48, ry + 0.5);
    ctx.beginPath();
    ctx.arc(tx + 348, ry, 3, 0, Math.PI * 2);
    ctx.fillStyle = C.sage;
    ctx.fill();
  }

  if (sideAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = alpha * sideAlpha;

    // Top-left: Organisation
    drawCard(ctx, 76, 72, 184, 174, { r: 11, fill: C.card, stroke: C.border });
    ctx.fillStyle = C.sand;
    ctx.font = `600 13px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("Organisation", 92, 96);
    const orgFields = [
      ["Name", "Kestrel Labs"],
      ["City", "Bengaluru"],
      ["Country", "India"],
    ];
    for (let i = 0; i < orgFields.length; i++) {
      const fy = 122 + i * 38;
      ctx.fillStyle = C.sandMuted;
      ctx.font = `400 8.5px ${fonts.sans}`;
      ctx.fillText(orgFields[i][0], 92, fy);
      drawCard(ctx, 92, fy + 8, 152, 20, { r: 4, fill: "#0f0d0c", stroke: C.border });
      ctx.fillStyle = C.sand;
      ctx.font = `500 10px ${fonts.sans}`;
      ctx.fillText(orgFields[i][1], 100, fy + 18.5);
    }

    // Top-right: Employees
    drawCard(ctx, 672, 72, 212, 174, { r: 11, fill: C.card, stroke: C.border });
    ctx.fillStyle = C.sand;
    ctx.font = `600 13px ${fonts.sans}`;
    ctx.fillText("Employees", 688, 96);
    const cols: readonly [string, string[]][] = [
      ["Eng", ["Aarav", "Priya", "Ishaan"]],
      ["Design", ["Kabir", "Meera"]],
      ["Sales", ["Ananya", "Rohan"]],
    ];
    for (let c = 0; c < cols.length; c++) {
      const cx = 688 + c * 62;
      ctx.fillStyle = C.sandMuted;
      ctx.font = `600 8.5px ${fonts.sans}`;
      ctx.textAlign = "left";
      ctx.fillText(cols[c][0], cx, 118);
      for (let r = 0; r < cols[c][1].length; r++) {
        const py = 128 + r * 30;
        drawCard(ctx, cx, py, 56, 24, { r: 4, fill: C.cardRaised, stroke: C.border });
        ctx.fillStyle = C.sand;
        ctx.font = `500 9.5px ${fonts.sans}`;
        ctx.fillText(cols[c][1][r], cx + 8, py + 12.5);
      }
    }

    // Bottom-left: Leave requests
    drawCard(ctx, 144, 266, 326, 148, { r: 11, fill: C.card, stroke: C.border });
    ctx.fillStyle = C.sand;
    ctx.font = `600 13px ${fonts.sans}`;
    ctx.fillText("Leave requests", 162, 290);
    const leaveRows: readonly [string, string, string, boolean][] = [
      ["PN", "Priya Nair", "Approved", true],
      ["RD", "Rohan Das", "Pending", false],
    ];
    for (let i = 0; i < leaveRows.length; i++) {
      const ly = 310 + i * 48;
      drawCard(ctx, 162, ly, 290, 38, { r: 7, fill: C.cardRaised, stroke: C.border });
      drawAvatar(ctx, 182, ly + 19, 10, leaveRows[i][0], fonts, leaveRows[i][3]);
      ctx.fillStyle = C.sand;
      ctx.font = `500 11px ${fonts.sans}`;
      ctx.textAlign = "left";
      ctx.fillText(leaveRows[i][1], 200, ly + 19.5);
      drawCard(ctx, 378, ly + 9, 64, 20, {
        r: 10,
        fill: leaveRows[i][3] ? C.sageBg : "#1f1c18",
        stroke: leaveRows[i][3] ? C.sageBorder : C.border,
      });
      ctx.fillStyle = leaveRows[i][3] ? C.sage : C.sandDim;
      ctx.font = `600 9.5px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.fillText(leaveRows[i][2], 410, ly + 19.5);
    }

    // Bottom-right: Roles
    drawCard(ctx, 490, 266, 326, 148, { r: 11, fill: C.card, stroke: C.border });
    ctx.fillStyle = C.sand;
    ctx.font = `600 13px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("Roles", 508, 290);

    const roleRows: readonly [string, string, boolean][] = [
      ["ADMIN", "Whole company", true],
      ["EMPLOYEE", "Only their own", false],
    ];
    for (let i = 0; i < roleRows.length; i++) {
      const ry = 314 + i * 44;
      drawCard(ctx, 508, ry, 290, 34, { r: 7, fill: C.cardRaised, stroke: C.border });
      drawCard(ctx, 518, ry + 7, 74, 20, {
        r: 4,
        fill: roleRows[i][2] ? C.creamBtn : "#1e1b18",
        stroke: C.border,
        lineWidth: roleRows[i][2] ? 0 : 1,
      });
      ctx.fillStyle = roleRows[i][2] ? C.creamBtnText : C.sandDim;
      ctx.font = `700 8.5px ${fonts.mono}`;
      ctx.textAlign = "center";
      ctx.fillText(roleRows[i][0], 555, ry + 17.5);
      ctx.fillStyle = C.sandDim;
      ctx.font = `400 11px ${fonts.sans}`;
      ctx.textAlign = "left";
      ctx.fillText(roleRows[i][1], 606, ry + 17.5);
    }

    ctx.restore();
  }

  ctx.restore();
}

/* ── Caption Timeline ──────────────────────────────────────── */

const CAPTIONS: readonly { start: number; end: number; text: string }[] = [
  { start: 5.2, end: 8.85, text: "You started a company, not an HR department." },
  {
    start: 9.0,
    end: 14.35,
    text: "But leave lives in chats, attendance lives in a spreadsheet, and nobody's sure who reports to whom.",
  },
  { start: 15.3, end: 19.0, text: "AMANDA puts it all in one calm place." },
  { start: 19.9, end: 24.15, text: "Set up your company in minutes." },
  { start: 24.8, end: 29.15, text: "Add your people, departments and designations." },
  { start: 29.8, end: 34.15, text: "See who's in, at a glance." },
  { start: 34.7, end: 37.75, text: "Employees request leave from their own app." },
  { start: 37.9, end: 41.25, text: "You approve it from yours." },
  { start: 41.8, end: 46.2, text: "Admins see the whole company. Employees see only what's theirs." },
  { start: 47.0, end: 54.0, text: "No bloated HR portal. Just the screens you actually need." },
];

/* ── Public Factory ────────────────────────────────────────── */

export function createAmandaGraphic(mobile: boolean): ProjectGraphicRenderer {
  const width = mobile ? 640 : VW;
  const height = mobile ? 360 : VH;
  const scale = width / VW;
  const fonts = resolveAppFonts();
  const particles = buildAmandaParticles(fonts, mobile);

  const render = (ctx: CanvasRenderingContext2D, rawTime: number, reduced: boolean) => {
    const t = reduced ? 51.5 : ((rawTime % DURATION) + DURATION) % DURATION;

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // Subtle grid strength ramps up after logo forms, stays visible across scenes 3–9
    const gridAlpha =
      t < 5.0
        ? smoothstep(2.0, 3.6, t) * 0.7
        : t < 15.0
          ? 0.45
          : t < 55.0
            ? lerp(0.45, 1.0, smoothstep(16.0, 18.5, t))
            : 0.75;

    const watermarkAlpha = t >= 19.4 && t < 54.6 ? smoothstep(19.4, 20.0, t) * (1 - smoothstep(54.1, 54.6, t)) : 0;
    drawBackdrop(ctx, gridAlpha, watermarkAlpha, fonts);

    // Scene 1: Particle Logo Intro (0.0s - 5.2s)
    if (t < 5.2) {
      const pProg = invLerp(0.85, 2.75, t);
      const introAlpha = 1 - smoothstep(4.55, 5.15, t);
      drawParticles(ctx, particles, "intro", pProg, t, introAlpha);

      const subAlpha = smoothstep(2.45, 3.25, t) * (1 - smoothstep(4.45, 5.0, t));
      if (subAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = subAlpha;
        ctx.fillStyle = C.sandDim;
        ctx.font = `500 12px ${fonts.mono}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("H R   F O R   S M A L L   S T A R T U P S", VW * 0.5, 336);
        ctx.restore();
      }
    }

    // Scene 2: Chaos (5.0s - 15.0s)
    if (t >= 5.0 && t < 15.05) {
      drawSceneChaos(ctx, t, fonts);
    }

    // Scene 3: Particle swirl into calm grid (14.4s - 19.2s)
    if (t >= 14.4 && t < 19.2) {
      const calmP = invLerp(14.7, 18.6, t);
      const calmAlpha = smoothstep(14.4, 15.0, t) * (1 - smoothstep(18.0, 19.1, t));
      drawParticles(ctx, particles, "chaosToCalm", calmP, t, calmAlpha);
    }

    // Scene 4: Create organisation (19.5s - 24.5s)
    if (t >= 19.5 && t < 24.55) {
      drawSceneCreateOrg(ctx, t, fonts);
    }

    // Scene 5: Departments & people (24.5s - 29.5s)
    if (t >= 24.5 && t < 29.55) {
      drawScenePeople(ctx, t, fonts);
    }

    // Scene 6: Today's attendance (29.5s - 34.5s)
    if (t >= 29.5 && t < 34.55) {
      drawSceneToday(ctx, t, fonts);
    }

    // Scene 7: Leave request & approval (34.5s - 41.5s)
    if (t >= 34.5 && t < 41.55) {
      drawSceneLeave(ctx, t, fonts);
    }

    // Scene 8: Role-scoped permissions (41.5s - 46.5s)
    if (t >= 41.5 && t < 46.55) {
      drawSceneRoles(ctx, t, fonts);
    }

    // Scene 9: Bento overview (46.5s - 55.1s)
    if (reduced || (t >= 46.5 && t < 55.1)) {
      drawSceneBento(ctx, t, fonts, reduced);
    }

    // Scene 10: Finale particle dissolve -> AMANDA wordmark (54.45s - 60.0s)
    if (!reduced && t >= 54.45) {
      const finP = invLerp(54.65, 57.15, t);
      const finAlpha = smoothstep(54.45, 55.05, t) * (1 - smoothstep(59.45, 60.0, t));
      drawParticles(ctx, particles, "finale", finP, t, finAlpha);

      const tagAlpha = smoothstep(56.85, 57.6, t) * (1 - smoothstep(59.45, 60.0, t));
      if (tagAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = tagAlpha;
        ctx.fillStyle = C.sand;
        ctx.font = `500 20px ${fonts.sans}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("HR that stays out of your way.", VW * 0.5, 344);
        ctx.restore();
      }

      const soonAlpha = smoothstep(57.45, 58.15, t) * (1 - smoothstep(59.45, 60.0, t));
      if (soonAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = soonAlpha;
        ctx.fillStyle = C.sandMuted;
        ctx.font = `500 10.5px ${fonts.mono}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("E A R L Y   A C C E S S   ·   C O M I N G   S O O N", VW * 0.5, 384);
        ctx.restore();
      }
    }

    // Active subtitle caption
    if (!reduced) {
      for (const cap of CAPTIONS) {
        if (t >= cap.start && t <= cap.end) {
          const capAlpha = smoothstep(cap.start, cap.start + 0.35, t) * (1 - smoothstep(cap.end - 0.35, cap.end, t));
          drawCaption(ctx, VW, 496, cap.text, capAlpha, fonts);
          break;
        }
      }
    }

    ctx.restore();
  };

  return { width, height, duration: DURATION, render };
}
