import { rng } from "../rng";
import {
  type AppFonts,
  type ProjectGraphicRenderer,
  clamp01,
  drawCaption,
  drawCard,
  drawGridBackdrop,
  drawRoundedRect,
  drawVectorCursor,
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
  bg: "#070b09",
  card: "#0f1512",
  cardRaised: "#151d19",
  border: "rgba(218, 236, 224, 0.14)",
  borderStrong: "rgba(218, 236, 224, 0.25)",
  white: "#edf2ec",
  dim: "#96a49b",
  muted: "#6d7b73",
  lime: "#b7f034",
  limeDarkText: "#0a1009",
  limeTint: "rgba(183, 240, 52, 0.14)",
  limeBorder: "rgba(183, 240, 52, 0.45)",
  emerald: "#6cd48c",
  emeraldBg: "rgba(108, 212, 140, 0.14)",
  emeraldBorder: "rgba(108, 212, 140, 0.45)",
  amber: "#e39a4b",
  amberBg: "rgba(227, 154, 75, 0.15)",
  amberBorder: "rgba(227, 154, 75, 0.45)",
  coral: "#e05a47",
  coralBg: "rgba(224, 90, 71, 0.16)",
  coralBorder: "rgba(224, 90, 71, 0.48)",
  sticky: "#dfd28f",
  paper: "#dcd7cc",
} as const;

type ParticlePool = {
  count: number;
  letterLimit: number;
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
  isUp: Uint8Array;
};

const BENTO_ZONES: readonly [number, number, number, number][] = [
  [110, 82, 238, 175],
  [110, 280, 238, 130],
  [372, 170, 224, 170],
  [622, 82, 230, 145],
  [622, 250, 230, 155],
];

function buildDinkUpParticles(fonts: AppFonts, mobile: boolean): ParticlePool {
  const sw = 340;
  const sh = 74;
  const off = document.createElement("canvas");
  off.width = sw;
  off.height = sh;
  const g = off.getContext("2d", { willReadFrequently: true })!;

  const chars = [
    { ch: "D", up: false },
    { ch: "I", up: false },
    { ch: "N", up: false },
    { ch: "K", up: false },
    { ch: "U", up: true },
    { ch: "P", up: true },
  ];
  g.font = `800 58px ${fonts.sans}`;
  g.textBaseline = "middle";
  g.textAlign = "center";
  const tracking = 7;
  const widths = chars.map((c) => g.measureText(c.ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
  let cursorX = (sw - totalW) * 0.5;
  let splitX = 0;

  for (let i = 0; i < chars.length; i++) {
    const w = widths[i];
    if (i === 4) splitX = cursorX - tracking * 0.5;
    g.fillStyle = "#ffffff";
    g.fillText(chars[i].ch, cursorX + w * 0.5, sh * 0.5 + 2);
    cursorX += w + tracking;
  }

  const pixels = g.getImageData(0, 0, sw, sh).data;
  const step = mobile ? 3 : 2;
  const rand = rng(73);
  const targets: [number, number, number][] = [];

  for (let y = 0; y < sh; y += step) {
    for (let x = 0; x < sw; x += step) {
      const a = pixels[(y * sw + x) * 4 + 3];
      if (a > 110) {
        targets.push([
          140 + x * 2 + (rand() - 0.5) * 2.2,
          172 + y * 2 + (rand() - 0.5) * 2.2,
          x >= splitX ? 1 : 0,
        ]);
      }
    }
  }

  const extraAmbient = mobile ? 140 : 280;
  const letterLimit = targets.length;
  const count = letterLimit + extraAmbient;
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
  const isUp = new Uint8Array(count);

  for (let i = 0; i < count; i++) {
    if (i < letterLimit) {
      tx[i] = targets[i][0];
      ty[i] = targets[i][1];
      isUp[i] = targets[i][2];
      size[i] = (mobile ? 2.4 : 2.0) + rand() * 0.9;
    } else {
      tx[i] = rand() * VW;
      ty[i] = rand() * VH;
      isUp[i] = rand() > 0.65 ? 1 : 0;
      size[i] = 1.0 + rand() * 0.9;
    }

    // Ambient center-weighted cluster at t=0 matching video
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.7) * 260;
    sx[i] = VW * 0.5 + Math.cos(ang) * rad * 1.45;
    sy[i] = VH * 0.46 + Math.sin(ang) * rad * 0.72;
    cx[i] = 75 + rand() * (VW - 150);
    cy[i] = 60 + rand() * (VH - 140);

    const z = BENTO_ZONES[i % BENTO_ZONES.length];
    bx[i] = z[0] + rand() * z[2];
    by[i] = z[1] + rand() * z[3];

    phase[i] = rand() * Math.PI * 2;
    delay[i] = rand() * 0.34;
  }

  return { count, letterLimit, tx, ty, sx, sy, cx, cy, bx, by, phase, delay, size, isUp };
}

function drawDinkParticles(
  ctx: CanvasRenderingContext2D,
  pool: ParticlePool,
  mode: "intro" | "chaosToCalm" | "finale",
  progress: number,
  time: number,
  alpha: number,
) {
  if (alpha <= 0.01) return;
  for (let i = 0; i < pool.count; i++) {
    const isLetter = i < pool.letterLimit;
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
      const arc = Math.sin(localP * Math.PI) * 44;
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
    ctx.fillStyle = pool.isUp[i] ? C.lime : C.white;
    const sz = pool.size[i];
    ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
  }
  ctx.globalAlpha = 1;
}

/* ── Scene 2: Court Booking Chaos ──────────────────────────── */

const CHAT_MSGS: readonly { t: number; who: string; msg: string }[] = [
  { t: 5.3, who: "Ravi", msg: "anyone free for doubles tonight?" },
  { t: 6.4, who: "Simran", msg: "which court is open at 6??" },
  { t: 7.5, who: "Aman", msg: "mohali or sec 17? idk" },
  { t: 9.0, who: "Ravi", msg: "calling the venue again..." },
  { t: 10.6, who: "Karan", msg: "need one more player!!" },
];

function drawSceneChaos(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const enter = easeOutCubic(invLerp(5.0, 5.7, t));
  const burst = invLerp(14.8, 15.6, t);
  const fade = enter * (1 - easeInOutCubic(burst));
  if (fade <= 0.01) return;

  const shake = burst > 0 ? Math.sin(t * 58) * burst * 5 : 0;

  // 1. Left: #tuesday-doubles chat
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(190 + shake - burst * 36, 206 - burst * 20);
  ctx.rotate(-0.02 + burst * -0.05);
  ctx.translate(-134, -138);
  drawCard(ctx, 0, 0, 268, 276, { r: 10, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.white;
  ctx.font = `600 12.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("#tuesday-doubles", 16, 24);

  const unread = Math.min(7, 1 + Math.floor(invLerp(5.3, 11.5, t) * 6));
  drawRoundedRect(ctx, 228, 13, 24, 22, 11);
  ctx.fillStyle = C.coral;
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `700 10.5px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText(String(unread), 240, 24.5);

  ctx.strokeStyle = C.border;
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.lineTo(268, 44);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(8, 48, 252, 220);
  ctx.clip();
  const visCount = CHAT_MSGS.filter((m) => t >= m.t).length;
  const shift = Math.max(0, visCount - 4) * 48;
  for (let i = 0; i < CHAT_MSGS.length; i++) {
    const m = CHAT_MSGS[i];
    if (t < m.t) continue;
    const pop = easeOutCubic(invLerp(m.t, m.t + 0.35, t));
    const y = 58 + i * 48 - shift + (1 - pop) * 12;
    ctx.globalAlpha = fade * pop;
    drawCard(ctx, 12, y, 244, 40, { r: 7, fill: C.cardRaised, stroke: C.border });
    ctx.fillStyle = C.dim;
    ctx.font = `600 9.5px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(m.who, 22, y + 12);
    ctx.fillStyle = C.white;
    ctx.font = `400 11.5px ${fonts.sans}`;
    ctx.fillText(m.msg, 22, y + 27);
  }
  ctx.restore();
  ctx.restore();

  // Missed call toast below chat
  const missed = easeOutCubic(invLerp(7.3, 7.9, t));
  if (missed > 0.01) {
    ctx.save();
    ctx.globalAlpha = fade * missed;
    drawCard(ctx, 128 - burst * 28, 366 + burst * 20, 174, 42, { r: 8, fill: C.card, stroke: C.coralBorder });
    ctx.beginPath();
    ctx.arc(148 - burst * 28, 387 + burst * 20, 8, 0, Math.PI * 2);
    ctx.fillStyle = C.coralBg;
    ctx.fill();
    ctx.fillStyle = C.coral;
    ctx.font = `700 10px ${fonts.mono}`;
    ctx.textAlign = "center";
    ctx.fillText("×", 148 - burst * 28, 387.5 + burst * 20);
    ctx.textAlign = "left";
    ctx.fillStyle = C.white;
    ctx.font = `600 11px ${fonts.sans}`;
    ctx.fillText("Missed call", 164 - burst * 28, 380 + burst * 20);
    ctx.fillStyle = C.muted;
    ctx.font = `400 9.5px ${fonts.sans}`;
    ctx.fillText("Venue desk · 3 attempts", 164 - burst * 28, 395 + burst * 20);
    ctx.restore();
  }

  // 2. Center: court_bookings_final_v5.xlsx
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(506 + shake, 176 - burst * 32);
  ctx.rotate(0.012 + burst * 0.04);
  ctx.translate(-160, -110);
  drawCard(ctx, 0, 0, 320, 220, { r: 9, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.dim;
  ctx.font = `500 10.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("court_bookings_final_v5.xlsx", 16, 20);

  const cHeads = ["COURT 1", "COURT 2", "COURT 3"];
  const cX = [74, 156, 238];
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  for (let i = 0; i < 3; i++) ctx.fillText(cHeads[i], cX[i], 48);

  const sRows: readonly [string, string, string, string][] = [
    ["5 PM", "Ravi", "", "Simran"],
    ["6 PM", "?", "Aman", "?"],
    ["7 PM", "Karan", "Ravi / Aman", ""],
    ["8 PM", "", "?", "Aman"],
  ];
  for (let r = 0; r < sRows.length; r++) {
    const ry = 76 + r * 32;
    ctx.strokeStyle = "rgba(218, 236, 224, 0.07)";
    ctx.beginPath();
    ctx.moveTo(14, ry - 15);
    ctx.lineTo(306, ry - 15);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.font = `600 9.5px ${fonts.mono}`;
    ctx.fillText(sRows[r][0], 16, ry);

    for (let c = 1; c <= 3; c++) {
      const val = sRows[r][c];
      const cx = cX[c - 1];
      if (!val) continue;
      if (val === "Ravi / Aman" && t >= 10.6) {
        const pulse = 0.65 + 0.35 * Math.sin(t * 8);
        drawCard(ctx, cx - 6, ry - 11, 74, 22, {
          r: 4,
          fill: `rgba(224, 90, 71, ${(0.28 * pulse).toFixed(2)})`,
          stroke: C.coral,
        });
        ctx.fillStyle = C.white;
        ctx.font = `600 10px ${fonts.sans}`;
        ctx.fillText(val, cx, ry);
      } else if (val === "?") {
        ctx.fillStyle = C.coral;
        ctx.font = `700 11px ${fonts.mono}`;
        ctx.fillText("?", cx + 6, ry);
      } else {
        ctx.fillStyle = C.white;
        ctx.font = `500 10.5px ${fonts.sans}`;
        ctx.fillText(val, cx, ry);
      }
    }
  }

  if (t >= 11.1) {
    const cPop = easeOutCubic(invLerp(11.1, 11.55, t));
    ctx.save();
    ctx.globalAlpha = fade * cPop;
    drawCard(ctx, 134, 206, 112, 22, { r: 11, fill: C.coral, lineWidth: 0 });
    ctx.fillStyle = "#fff";
    ctx.font = `700 9.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("2 bookings, 1 court", 190, 217.5);
    ctx.restore();
  }
  ctx.restore();

  // 3. Right paper: doubles Sat?
  const papEnter = easeOutCubic(invLerp(6.2, 6.9, t));
  if (papEnter > 0.01) {
    ctx.save();
    ctx.globalAlpha = fade * papEnter;
    ctx.translate(796 + shake + burst * 36, 174 - burst * 18);
    ctx.rotate(0.05 + burst * 0.07);
    ctx.translate(-98, -105);
    drawCard(ctx, 0, 0, 196, 210, { r: 4, fill: C.paper, stroke: "rgba(0,0,0,0.2)" });
    ctx.fillStyle = "#222520";
    ctx.font = `600 13px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("doubles Sat?", 20, 28);

    // Court grid sketch
    ctx.strokeStyle = "#525048";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(26, 54, 144, 92);
    ctx.beginPath();
    ctx.moveTo(98, 54);
    ctx.lineTo(98, 146);
    ctx.moveTo(26, 100);
    ctx.lineTo(170, 100);
    ctx.stroke();

    ctx.fillStyle = "#2b2923";
    ctx.font = `700 15px ${fonts.mono}`;
    ctx.textAlign = "center";
    ctx.fillText("x", 62, 77);
    ctx.fillText("x", 134, 123);

    if (t >= 7.2) {
      ctx.fillStyle = C.coral;
      ctx.font = `800 22px ${fonts.mono}`;
      ctx.fillText("?  ?  ?", 98, 178);
    }
    ctx.restore();
  }

  // 4. Yellow sticky note
  const stEnter = easeOutCubic(invLerp(7.6, 8.2, t));
  if (stEnter > 0.01) {
    ctx.save();
    ctx.globalAlpha = fade * stEnter;
    ctx.translate(598 + shake, 358 + burst * 28);
    ctx.rotate(-0.032 - burst * 0.05);
    ctx.translate(-79, -45);
    drawCard(ctx, 0, 0, 158, 90, { r: 3, fill: C.sticky, stroke: "rgba(0,0,0,0.18)" });
    ctx.fillStyle = "#201e17";
    ctx.font = `500 12.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("6 PM, Court 2 -", 79, 36);
    ctx.fillText("still free??", 79, 55);
    ctx.restore();
  }
}

/* ── Scene 4: Explore Venues & Courts ──────────────────────── */

const CITIES = ["Chandigarh", "Mohali", "Panchkula"] as const;

const VENUES: Record<(typeof CITIES)[number], readonly [string, string][]> = {
  Chandigarh: [
    ["Rally Hub", "Sector 26 · 4 courts"],
    ["Net Ninjas Arena", "Sector 22 · 3 courts"],
    ["Baseline Club", "Sector 8 · 2 courts"],
  ],
  Mohali: [
    ["Smash Arena", "Phase 7 · 3 courts"],
    ["Dink Yard", "Sector 70 · 3 courts"],
    ["Paddle Point", "Phase 3B2 · 2 courts"],
  ],
  Panchkula: [
    ["Ace Courts", "Sector 5 · 3 courts"],
    ["Drop Shot Club", "Sector 11 · 2 courts"],
  ],
};

function drawSceneExplore(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(19.0, 19.6, t)) * (1 - easeInOutCubic(invLerp(25.0, 25.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const cx = 160;
  const cy = 72;
  drawCard(ctx, cx, cy, 640, 358, { r: 12, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.white;
  ctx.font = `600 19px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Explore courts", cx + 26, cy + 32);

  const isMohali = t >= 20.6;
  const activeCity = isMohali ? "Mohali" : "Chandigarh";

  // City toggle pills
  for (let i = 0; i < CITIES.length; i++) {
    const px = cx + 358 + i * 88;
    const active = CITIES[i] === activeCity;
    drawCard(ctx, px, cy + 19, 80, 26, {
      r: 13,
      fill: active ? C.lime : C.cardRaised,
      stroke: C.border,
      lineWidth: active ? 0 : 1,
    });
    ctx.fillStyle = active ? C.limeDarkText : C.dim;
    ctx.font = `${active ? "700" : "500"} 10.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText(CITIES[i], px + 40, cy + 32.5);
  }

  // Left venue list
  const list = VENUES[activeCity];
  const venueSelected = t >= 22.35;
  for (let i = 0; i < list.length; i++) {
    const vy = cy + 66 + i * 74;
    const isHit = isMohali && i === 0 && venueSelected;
    drawCard(ctx, cx + 24, vy, 276, 62, {
      r: 9,
      fill: C.cardRaised,
      stroke: isHit ? C.limeBorder : C.border,
    });
    drawCard(ctx, cx + 38, vy + 17, 28, 28, { r: 6, fill: "#101714", stroke: C.limeBorder });
    ctx.strokeStyle = C.lime;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx + 45, vy + 24, 14, 14);

    ctx.fillStyle = C.white;
    ctx.font = `600 12.5px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(list[i][0], cx + 78, vy + 24);
    ctx.fillStyle = C.muted;
    ctx.font = `400 10px ${fonts.sans}`;
    ctx.fillText(list[i][1], cx + 78, vy + 41);

    drawCard(ctx, cx + 236, vy + 18, 48, 26, { r: 6, fill: C.lime, lineWidth: 0 });
    ctx.fillStyle = C.limeDarkText;
    ctx.font = `700 10.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("View", cx + 260, vy + 31.5);
  }

  // Right detail pane
  const dx = cx + 320;
  const dy = cy + 66;
  drawCard(ctx, dx, dy, 296, 266, { r: 10, fill: "#0c110f", stroke: C.border });

  if (!venueSelected) {
    ctx.fillStyle = C.muted;
    ctx.font = `400 11.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Select a venue to see its courts", dx + 148, dy + 133);
  } else {
    const rev = easeOutCubic(invLerp(22.35, 22.8, t));
    ctx.save();
    ctx.globalAlpha = alpha * rev;
    ctx.fillStyle = C.muted;
    ctx.font = `600 9.5px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.fillText("V E N U E", dx + 22, dy + 26);
    ctx.fillStyle = C.white;
    ctx.font = `600 17px ${fonts.sans}`;
    ctx.fillText("Smash Arena", dx + 22, dy + 49);
    ctx.fillStyle = C.muted;
    ctx.font = `400 10.5px ${fonts.sans}`;
    ctx.fillText("Phase 7, Mohali", dx + 22, dy + 68);

    const courts: readonly [string, string, string][] = [
      ["Court 01", "Available now", C.lime],
      ["Court 02", "Next free 6:00 PM", C.amber],
      ["Court 03", "Available now", C.lime],
    ];
    for (let i = 0; i < courts.length; i++) {
      const cyRow = dy + 90 + i * 38;
      drawCard(ctx, dx + 20, cyRow, 256, 30, { r: 6, fill: C.cardRaised, stroke: C.border });
      ctx.beginPath();
      ctx.arc(dx + 34, cyRow + 15, 3, 0, Math.PI * 2);
      ctx.fillStyle = courts[i][2];
      ctx.fill();
      ctx.fillStyle = C.white;
      ctx.font = `600 11px ${fonts.sans}`;
      ctx.textAlign = "left";
      ctx.fillText(courts[i][0], dx + 46, cyRow + 15.5);
      ctx.fillStyle = courts[i][2];
      ctx.font = `500 10px ${fonts.sans}`;
      ctx.textAlign = "right";
      ctx.fillText(courts[i][1], dx + 264, cyRow + 15.5);
    }

    ctx.fillStyle = C.muted;
    ctx.font = `600 9px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.fillText("T I M E S   T O D A Y", dx + 22, dy + 214);
    const times = ["5 PM", "6 PM", "7 PM", "8 PM"];
    for (let i = 0; i < times.length; i++) {
      const tx = dx + 22 + i * 64;
      const sel = i === 1 && t >= 23.6;
      drawCard(ctx, tx, dy + 226, 56, 26, {
        r: 6,
        fill: sel ? C.limeTint : C.cardRaised,
        stroke: sel ? C.limeBorder : C.border,
      });
      ctx.fillStyle = sel ? C.lime : C.white;
      ctx.font = `600 10px ${fonts.mono}`;
      ctx.textAlign = "center";
      ctx.fillText(times[i], tx + 28, dy + 239.5);
    }
    ctx.restore();
  }

  // Animated cursor
  if (t >= 19.6 && t <= 24.4) {
    let curX = 560;
    let curY = 260;
    if (t < 20.6) {
      const p = easeInOutCubic(invLerp(19.6, 20.5, t));
      curX = lerp(560, cx + 486, p);
      curY = lerp(260, cy + 104, p);
    } else if (t < 22.35) {
      const p = easeInOutCubic(invLerp(20.9, 22.15, t));
      curX = lerp(cx + 486, cx + 260, p);
      curY = lerp(cy + 104, cy + 97, p);
    } else {
      const p = easeInOutCubic(invLerp(22.6, 23.5, t));
      curX = lerp(cx + 260, dx + 114, p);
      curY = lerp(cy + 97, dy + 239, p);
    }
    drawVectorCursor(ctx, curX, curY, alpha);
  }

  ctx.restore();
}

/* ── Scene 5: Live Availability Grid ───────────────────────── */

function drawSceneLiveGrid(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(25.5, 26.0, t)) * (1 - easeInOutCubic(invLerp(30.5, 31.0, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const cx = 200;
  const cy = 68;
  drawCard(ctx, cx, cy, 560, 366, { r: 12, fill: C.card, stroke: C.borderStrong });

  ctx.fillStyle = C.white;
  ctx.font = `600 19px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Smash Arena", cx + 24, cy + 30);

  ctx.fillStyle = C.muted;
  ctx.font = `400 11px ${fonts.sans}`;
  ctx.fillText("Phase 7 · Today", cx + 150, cy + 31);

  // Live toast notification
  if (t >= 27.1) {
    const tp = easeOutCubic(invLerp(27.1, 27.55, t));
    ctx.save();
    ctx.globalAlpha = alpha * tp;
    drawCard(ctx, cx + 260, cy + 16, 198, 26, { r: 13, fill: C.cardRaised, stroke: C.borderStrong });
    ctx.beginPath();
    ctx.arc(cx + 275, cy + 29, 3, 0, Math.PI * 2);
    ctx.fillStyle = C.lime;
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.font = `500 10px ${fonts.sans}`;
    ctx.fillText("Court 01 · 7:00 PM just booked", cx + 286, cy + 29.5);
    ctx.restore();
  }

  // LIVE badge
  drawCard(ctx, cx + 476, cy + 16, 62, 26, { r: 13, fill: C.emeraldBg, stroke: C.emeraldBorder });
  ctx.beginPath();
  ctx.arc(cx + 492, cy + 29, 3, 0, Math.PI * 2);
  ctx.fillStyle = C.emerald;
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = `700 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText("LIVE", cx + 501, cy + 29.5);

  const colHeads = ["Court 01", "Court 02", "Court 03"];
  const colX = [cx + 158, cx + 294, cx + 430];
  for (let c = 0; c < 3; c++) {
    ctx.fillStyle = C.white;
    ctx.font = `600 12px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText(colHeads[c], colX[c] + 54, cy + 68);
    ctx.fillStyle = C.muted;
    ctx.font = `400 9.5px ${fonts.sans}`;
    ctx.fillText("Indoor", colX[c] + 54, cy + 83);
  }

  const slots = ["5:00 PM", "6:00 PM", "7:00 PM", "8:00 PM"];
  const c1JustBooked = t >= 27.1;
  const c2Selected = t >= 29.15;

  for (let r = 0; r < 4; r++) {
    const ry = cy + 102 + r * 56;
    ctx.fillStyle = C.dim;
    ctx.font = `500 11px ${fonts.mono}`;
    ctx.textAlign = "right";
    ctx.fillText(slots[r], cx + 76, ry + 22);

    for (let c = 0; c < 3; c++) {
      const sx = colX[c];
      let state: "avail" | "booked" | "held" | "selected" = "avail";
      if (r === 0 && (c === 0 || c === 1)) state = "booked";
      if (r === 1 && c === 2) state = "booked";
      if (r === 1 && c === 1 && c2Selected) state = "selected";
      if (r === 2 && c === 0 && c1JustBooked) state = "booked";
      if (r === 2 && c === 2) state = "held";

      if (state === "selected") {
        drawCard(ctx, sx, ry, 108, 44, { r: 7, fill: C.lime, lineWidth: 0 });
        ctx.fillStyle = C.limeDarkText;
        ctx.font = `700 11.5px ${fonts.sans}`;
        ctx.textAlign = "center";
        ctx.fillText("Selected", sx + 54, ry + 16);
        ctx.font = `500 9px ${fonts.sans}`;
        ctx.fillText("Court 02 · 6:00 PM", sx + 54, ry + 31);
      } else if (state === "avail") {
        drawCard(ctx, sx, ry, 108, 44, { r: 7, fill: C.limeTint, stroke: C.limeBorder });
        ctx.fillStyle = C.lime;
        ctx.font = `600 11px ${fonts.sans}`;
        ctx.textAlign = "center";
        ctx.fillText("Available", sx + 54, ry + 22.5);
      } else if (state === "held") {
        drawCard(ctx, sx, ry, 108, 44, { r: 7, fill: C.amberBg, stroke: C.amberBorder });
        ctx.fillStyle = C.amber;
        ctx.font = `600 11px ${fonts.sans}`;
        ctx.textAlign = "center";
        ctx.fillText("Held", sx + 54, ry + 16);
        ctx.font = `500 9.5px ${fonts.mono}`;
        ctx.fillText("04:59", sx + 54, ry + 31);
      } else {
        drawCard(ctx, sx, ry, 108, 44, { r: 7, fill: "#0c110f", stroke: "rgba(218,236,224,0.06)" });
        ctx.fillStyle = C.muted;
        ctx.font = `500 10.5px ${fonts.sans}`;
        ctx.textAlign = "center";
        ctx.fillText("Booked", sx + 54, ry + 22.5);
      }
    }
  }

  // Legend
  const legs: readonly [string, string][] = [
    ["Available", C.lime],
    ["Held", C.amber],
    ["Booked", C.muted],
  ];
  for (let i = 0; i < legs.length; i++) {
    const lx = cx + 28 + i * 74;
    ctx.beginPath();
    ctx.arc(lx, cy + 344, 3, 0, Math.PI * 2);
    ctx.fillStyle = legs[i][1];
    ctx.fill();
    ctx.fillStyle = C.muted;
    ctx.font = `400 10px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(legs[i][0], lx + 8, cy + 344.5);
  }

  // Cursor clicks Court 02 · 6:00 PM
  if (t >= 26.8 && t <= 30.2) {
    const mp = easeInOutCubic(invLerp(27.8, 29.0, t));
    const curX = lerp(colX[2] + 54, colX[1] + 54, mp);
    const curY = lerp(cy + 275, cy + 180, mp);
    drawVectorCursor(ctx, curX, curY, alpha);
  }

  ctx.restore();
}

/* ── Scene 6: 3-Step Hold & Verified Payment ───────────────── */

function drawSceneCheckout(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(31.0, 31.5, t)) * (1 - easeInOutCubic(invLerp(37.5, 38.0, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const w = 236;
  const h = 258;
  const y = 104;
  const xs = [110, 362, 614];

  const paid = t >= 35.1;
  const processing = t >= 34.2 && t < 35.1;

  // 01 HOLD SLOT
  drawCard(ctx, xs[0], y, w, h, { r: 11, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("01  HOLD SLOT", xs[0] + 20, y + 26);
  ctx.fillStyle = C.white;
  ctx.font = `600 16px ${fonts.sans}`;
  ctx.fillText("Smash Arena", xs[0] + 20, y + 52);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10.5px ${fonts.sans}`;
  ctx.fillText("Court 02 · Today 6:00–7:00 PM", xs[0] + 20, y + 72);

  // Countdown ring
  const secsLeft = Math.max(397, Math.round(480 - invLerp(31.2, 37.2, t) * 83));
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, "0");
  const ss = String(secsLeft % 60).padStart(2, "0");
  const cxRing = xs[0] + w * 0.5;
  const cyRing = y + 150;
  ctx.beginPath();
  ctx.arc(cxRing, cyRing, 44, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(218,236,224,0.1)";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cxRing, cyRing, 44, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * (secsLeft / 480));
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = C.white;
  ctx.font = `700 20px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText(`${mm}:${ss}`, cxRing, cyRing + 1);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10.5px ${fonts.sans}`;
  ctx.fillText("Held for you while you pay", cxRing, y + 228);

  // 02 CHECK OUT
  drawCard(ctx, xs[1], y, w, h, { r: 11, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText("02  CHECK OUT", xs[1] + 20, y + 26);
  ctx.fillStyle = C.white;
  ctx.font = `600 16px ${fonts.sans}`;
  ctx.fillText("Pay securely", xs[1] + 20, y + 52);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10.5px ${fonts.sans}`;
  ctx.fillText("Court 02 · 1 hr", xs[1] + 20, y + 72);

  ctx.fillStyle = C.white;
  ctx.font = `600 13px ${fonts.mono}`;
  ctx.textAlign = "right";
  ctx.fillText("₹600", xs[1] + w - 20, y + 72);

  ctx.strokeStyle = C.border;
  ctx.beginPath();
  ctx.moveTo(xs[1] + 20, y + 92);
  ctx.lineTo(xs[1] + w - 20, y + 92);
  ctx.stroke();

  ctx.fillStyle = C.dim;
  ctx.font = `400 11px ${fonts.sans}`;
  ctx.textAlign = "left";
  ctx.fillText("Total", xs[1] + 20, y + 114);
  ctx.fillStyle = C.white;
  ctx.font = `700 18px ${fonts.mono}`;
  ctx.textAlign = "right";
  ctx.fillText("₹600", xs[1] + w - 20, y + 114);

  drawCard(ctx, xs[1] + 20, y + 142, 46, 26, { r: 5, fill: C.cardRaised, stroke: C.borderStrong });
  drawCard(ctx, xs[1] + 74, y + 142, 52, 26, { r: 5, fill: C.cardRaised, stroke: C.border });
  ctx.fillStyle = C.white;
  ctx.font = `600 10px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("UPI", xs[1] + 43, y + 155.5);
  ctx.fillStyle = C.dim;
  ctx.fillText("Card", xs[1] + 100, y + 155.5);

  if (!processing && !paid) {
    drawCard(ctx, xs[1] + 20, y + 194, w - 40, 38, { r: 7, fill: C.lime, lineWidth: 0 });
    ctx.fillStyle = C.limeDarkText;
    ctx.font = `700 12px ${fonts.sans}`;
    ctx.fillText("Pay ₹600", xs[1] + w * 0.5, y + 213.5);
  } else if (processing) {
    drawCard(ctx, xs[1] + 20, y + 194, w - 40, 38, { r: 7, fill: C.cardRaised, stroke: C.limeBorder });
    ctx.fillStyle = C.white;
    ctx.font = `500 11.5px ${fonts.sans}`;
    ctx.fillText("Processing...", xs[1] + w * 0.5, y + 213.5);
  } else {
    drawCard(ctx, xs[1] + 20, y + 194, w - 40, 38, { r: 7, fill: C.emeraldBg, stroke: C.emeraldBorder });
    ctx.fillStyle = C.emerald;
    ctx.font = `600 11.5px ${fonts.sans}`;
    ctx.fillText("Payment verified", xs[1] + w * 0.5, y + 213.5);
  }

  // 03 CONFIRM
  drawCard(ctx, xs[2], y, w, h, {
    r: 11,
    fill: C.card,
    stroke: paid ? C.limeBorder : C.border,
  });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText("03  CONFIRM", xs[2] + 20, y + 26);

  const cxConf = xs[2] + w * 0.5;
  ctx.beginPath();
  ctx.arc(cxConf, y + 104, 24, 0, Math.PI * 2);
  ctx.fillStyle = paid ? C.limeTint : C.cardRaised;
  ctx.fill();
  ctx.strokeStyle = paid ? C.limeBorder : C.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = paid ? C.lime : C.muted;
  ctx.font = `700 16px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("✓", cxConf, y + 105);

  ctx.fillStyle = paid ? C.white : C.dim;
  ctx.font = `600 15px ${fonts.sans}`;
  ctx.fillText("Booking confirmed", cxConf, y + 150);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10.5px ${fonts.sans}`;
  ctx.fillText("Smash Arena · Court 02", cxConf, y + 172);
  ctx.fillText("Today 6:00–7:00 PM", cxConf, y + 188);
  if (paid) {
    ctx.fillStyle = C.emerald;
    ctx.font = `600 10.5px ${fonts.sans}`;
    ctx.fillText("Payment verified", cxConf, y + 216);

    const toastP = easeOutCubic(invLerp(35.1, 35.6, t));
    ctx.save();
    ctx.globalAlpha = alpha * toastP;
    drawCard(ctx, 352, 386, 256, 30, { r: 8, fill: C.cardRaised, stroke: C.borderStrong });
    ctx.beginPath();
    ctx.arc(370, 401, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = C.lime;
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.font = `500 10.5px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("You are booked · Court 02 at 6:00 PM", 382, 401.5);
    ctx.restore();
  }

  ctx.restore();
}

/* ── Scene 7: Atomic Double-Booking Prevention ─────────────── */

function drawSceneAtomic(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(38.0, 38.5, t)) * (1 - easeInOutCubic(invLerp(44.0, 44.5, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const resolved = t >= 40.0;
  const race = invLerp(38.8, 40.0, t);

  // Connecting trace lines
  ctx.strokeStyle = resolved ? C.limeBorder : C.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(276, 174);
  ctx.lineTo(356, 174);
  ctx.stroke();

  ctx.strokeStyle = resolved ? C.coralBorder : C.border;
  ctx.beginPath();
  ctx.moveTo(604, 174);
  ctx.lineTo(684, 174);
  ctx.stroke();

  if (race > 0 && !resolved) {
    const dotA = lerp(276, 356, race);
    const dotB = lerp(684, 604, race);
    ctx.fillStyle = C.lime;
    ctx.beginPath();
    ctx.arc(dotA, 174, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.coral;
    ctx.beginPath();
    ctx.arc(dotB, 174, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player A card
  drawCard(ctx, 64, 108, 212, 132, {
    r: 11,
    fill: C.card,
    stroke: resolved ? C.emeraldBorder : C.borderStrong,
  });
  ctx.beginPath();
  ctx.arc(90, 140, 13, 0, Math.PI * 2);
  ctx.fillStyle = C.emeraldBg;
  ctx.fill();
  ctx.fillStyle = C.emerald;
  ctx.font = `700 12px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("A", 90, 140.5);

  ctx.textAlign = "left";
  ctx.fillStyle = C.white;
  ctx.font = `600 14px ${fonts.sans}`;
  ctx.fillText("Player A", 112, 134);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10.5px ${fonts.sans}`;
  ctx.fillText("Book this slot", 112, 150);

  drawCard(ctx, 84, 184, 172, 34, {
    r: 6,
    fill: resolved ? C.emeraldBg : C.cardRaised,
    stroke: resolved ? C.emeraldBorder : C.emeraldBorder,
  });
  ctx.fillStyle = resolved ? C.emerald : C.white;
  ctx.font = `700 10.5px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText(resolved ? "YOU GOT IT" : "REQUEST BOOKING", 170, 201.5);

  // Center Slot Card
  drawCard(ctx, 356, 94, 248, 160, {
    r: 12,
    fill: C.card,
    stroke: resolved ? C.emeraldBorder : C.amberBorder,
  });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText("COURT 02 · 6:00 PM", 480, 124);

  ctx.fillStyle = resolved ? C.emerald : C.lime;
  ctx.font = `800 32px ${fonts.sans}`;
  ctx.fillText(resolved ? "BOOKED" : "AVAILABLE", 480, 174);

  ctx.fillStyle = C.dim;
  ctx.font = `400 11px ${fonts.sans}`;
  ctx.fillText(resolved ? "Player A · confirmed" : "Smash Arena · Phase 7", 480, 218);

  // Player B card
  drawCard(ctx, 684, 108, 212, 132, {
    r: 11,
    fill: C.card,
    stroke: resolved ? C.coralBorder : C.borderStrong,
  });
  ctx.beginPath();
  ctx.arc(710, 140, 13, 0, Math.PI * 2);
  ctx.fillStyle = C.coralBg;
  ctx.fill();
  ctx.fillStyle = C.coral;
  ctx.font = `700 12px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("B", 710, 140.5);

  ctx.textAlign = "left";
  ctx.fillStyle = C.white;
  ctx.font = `600 14px ${fonts.sans}`;
  ctx.fillText("Player B", 732, 134);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10.5px ${fonts.sans}`;
  ctx.fillText("Book this slot", 732, 150);

  drawCard(ctx, 704, 184, 172, 34, {
    r: 6,
    fill: resolved ? C.coralBg : C.cardRaised,
    stroke: C.coralBorder,
  });
  ctx.fillStyle = resolved ? C.coral : C.white;
  ctx.font = `700 10.5px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText(resolved ? "SLOT TAKEN" : "REQUEST BOOKING", 790, 201.5);

  if (resolved) {
    const np = easeOutCubic(invLerp(40.1, 40.6, t));
    ctx.save();
    ctx.globalAlpha = alpha * np;
    drawCard(ctx, 720, 258, 176, 28, { r: 6, fill: C.cardRaised, stroke: C.borderStrong });
    ctx.beginPath();
    ctx.arc(734, 272, 3, 0, Math.PI * 2);
    ctx.fillStyle = C.coral;
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.font = `500 10px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("Just booked · try 7:00 PM", 745, 272.5);

    drawCard(ctx, 356, 304, 248, 66, { r: 8, fill: C.card, stroke: C.border });
    ctx.fillStyle = C.dim;
    ctx.font = `600 8.5px ${fonts.mono}`;
    ctx.fillText("ONE CONFIRMED BOOKING", 374, 323);
    ctx.fillStyle = C.white;
    ctx.font = `400 10.5px ${fonts.sans}`;
    ctx.fillText("Player A gets the slot. Player B is", 374, 342);
    ctx.fillText("offered the next one.", 374, 357);
    ctx.restore();
  }

  ctx.restore();
}

/* ── Scene 8: Split Cost & Open Seats ──────────────────────── */

function drawSceneSplit(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts) {
  const alpha = easeOutCubic(invLerp(44.5, 45.0, t)) * (1 - easeInOutCubic(invLerp(50.5, 51.0, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const kabirIn = t >= 46.8;
  const meeraIn = t >= 48.4;

  // Left: YOUR BOOKING
  const lx = 88;
  const ly = 72;
  drawCard(ctx, lx, ly, 356, 294, { r: 12, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Y O U R   B O O K I N G", lx + 24, ly + 28);
  ctx.fillStyle = C.white;
  ctx.font = `600 20px ${fonts.sans}`;
  ctx.fillText("Smash Arena", lx + 24, ly + 54);
  ctx.fillStyle = C.muted;
  ctx.font = `400 11px ${fonts.sans}`;
  ctx.fillText("Court 02 · Today 6:00 PM", lx + 24, ly + 74);

  ctx.fillStyle = C.dim;
  ctx.font = `500 11px ${fonts.sans}`;
  ctx.fillText("Doubles · 4 players", lx + 24, ly + 108);

  const seats: readonly { code: string; label: string; color: string; filled: boolean }[] = [
    { code: "Y", label: "You", color: C.lime, filled: true },
    { code: "R", label: "Ravi", color: "#5ec8e5", filled: true },
    { code: kabirIn ? "K" : "+", label: kabirIn ? "Kabir" : "Open", color: "#f0a45d", filled: kabirIn },
    { code: meeraIn ? "M" : "+", label: meeraIn ? "Meera" : "Open", color: "#ea7ba8", filled: meeraIn },
  ];

  for (let i = 0; i < 4; i++) {
    const sx = lx + 56 + i * 78;
    const sy = ly + 150;
    const s = seats[i];
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    if (s.filled) {
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.fillStyle = "#080c0a";
      ctx.font = `700 15px ${fonts.sans}`;
    } else {
      ctx.fillStyle = C.cardRaised;
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = C.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.muted;
      ctx.font = `500 16px ${fonts.sans}`;
    }
    ctx.textAlign = "center";
    ctx.fillText(s.code, sx, sy + 1);
    ctx.fillStyle = s.filled ? C.white : C.muted;
    ctx.font = `400 10.5px ${fonts.sans}`;
    ctx.fillText(s.label, sx, sy + 34);
  }

  const cost = meeraIn ? "₹150" : kabirIn ? "₹200" : "₹300";
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText("COST PER PLAYER", lx + 24, ly + 218);
  ctx.fillStyle = C.white;
  ctx.font = `700 24px ${fonts.mono}`;
  ctx.fillText(cost, lx + 24, ly + 244);

  if (!meeraIn) {
    drawCard(ctx, lx + 24, ly + 264, 308, 22, { r: 5, fill: C.lime, lineWidth: 0 });
    ctx.fillStyle = C.limeDarkText;
    ctx.font = `700 10.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Open remaining seats", lx + 178, ly + 275.5);
  } else {
    drawCard(ctx, lx + 24, ly + 264, 308, 22, { r: 5, fill: C.emeraldBg, stroke: C.emeraldBorder });
    ctx.fillStyle = C.emerald;
    ctx.font = `600 10.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Game full", lx + 178, ly + 275.5);
  }

  // Right: OPEN GAMES NEAR YOU
  const rx = 492;
  const ry = 72;
  drawCard(ctx, rx, ry, 380, 294, { r: 12, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9.5px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText("O P E N   G A M E S   N E A R   Y O U", rx + 22, ry + 28);

  const games: readonly [string, string, string, boolean][] = [
    ["Smash Arena · Phase 7", "Today 6:00 PM · Doubles", meeraIn ? "4/4" : kabirIn ? "3/4" : "2/4", true],
    ["Dink Yard · Sector 70", "Today 7:00 PM · Doubles", "3/4", false],
    ["Paddle Point · Phase 3B2", "Tomorrow 6:30 PM · Doubles", "1/4", false],
  ];

  for (let i = 0; i < games.length; i++) {
    const gy = ry + 54 + i * 74;
    drawCard(ctx, rx + 20, gy, 340, 62, {
      r: 8,
      fill: C.cardRaised,
      stroke: i === 0 && kabirIn ? C.limeBorder : C.border,
    });
    ctx.fillStyle = C.white;
    ctx.font = `600 13px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText(games[i][0], rx + 34, gy + 23);
    ctx.fillStyle = C.muted;
    ctx.font = `400 10px ${fonts.sans}`;
    ctx.fillText(games[i][1], rx + 34, gy + 41);

    ctx.fillStyle = C.white;
    ctx.font = `600 11px ${fonts.mono}`;
    ctx.textAlign = "right";
    ctx.fillText(games[i][2], rx + 344, gy + 22);

    if (!games[i][3] || !meeraIn) {
      drawCard(ctx, rx + 302, gy + 32, 44, 20, { r: 5, fill: C.lime, lineWidth: 0 });
      ctx.fillStyle = C.limeDarkText;
      ctx.font = `700 9.5px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.fillText("Join", rx + 324, gy + 42.5);
    }
  }

  if (meeraIn) {
    const gp = easeOutCubic(invLerp(48.5, 49.0, t));
    ctx.save();
    ctx.globalAlpha = alpha * gp;
    drawCard(ctx, 198, 392, 232, 30, { r: 8, fill: C.cardRaised, stroke: C.borderStrong });
    ctx.beginPath();
    ctx.arc(216, 407, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = C.lime;
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.font = `500 10.5px ${fonts.sans}`;
    ctx.textAlign = "left";
    ctx.fillText("Game full · see you at Court 02", 228, 407.5);
    ctx.restore();
  }

  ctx.restore();
}

/* ── Scene 9: Bento Summary ────────────────────────────────── */

function drawSceneBento(ctx: CanvasRenderingContext2D, t: number, fonts: AppFonts, reduced: boolean) {
  const alpha = reduced
    ? 1
    : easeOutCubic(invLerp(51.0, 51.5, t)) * (1 - easeInOutCubic(invLerp(55.0, 55.6, t)));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Top-left: EXPLORE COURTS
  drawCard(ctx, 110, 74, 244, 184, { r: 10, fill: C.card, stroke: C.border });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("EXPLORE COURTS", 128, 96);
  const vList: readonly [string, string][] = [
    ["Smash Arena", "Phase 7 · 3 courts"],
    ["Dink Yard", "Sector 70 · 3 courts"],
    ["Paddle Point", "Phase 3B2 · 2 courts"],
  ];
  for (let i = 0; i < 3; i++) {
    const vy = 114 + i * 44;
    drawCard(ctx, 126, vy, 212, 36, { r: 6, fill: C.cardRaised, stroke: C.border });
    ctx.fillStyle = C.white;
    ctx.font = `600 11px ${fonts.sans}`;
    ctx.fillText(vList[i][0], 138, vy + 13);
    ctx.fillStyle = C.muted;
    ctx.font = `400 8.5px ${fonts.sans}`;
    ctx.fillText(vList[i][1], 138, vy + 26);
    drawCard(ctx, 290, vy + 8, 38, 20, { r: 4, fill: C.lime, lineWidth: 0 });
    ctx.fillStyle = C.limeDarkText;
    ctx.font = `700 8.5px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("View", 309, vy + 18.5);
    ctx.textAlign = "left";
  }

  // Bottom-left: NOTIFICATIONS
  drawCard(ctx, 110, 276, 244, 134, { r: 10, fill: C.card, stroke: C.border });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9px ${fonts.mono}`;
  ctx.fillText("NOTIFICATIONS", 128, 298);
  const notes = ["Booking confirmed", "Kabir joined your game", "Game full · see you at 6"];
  for (let i = 0; i < 3; i++) {
    const ny = 324 + i * 28;
    ctx.beginPath();
    ctx.arc(134, ny, 3, 0, Math.PI * 2);
    ctx.fillStyle = C.lime;
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.font = `500 10.5px ${fonts.sans}`;
    ctx.fillText(notes[i], 146, ny + 0.5);
  }

  // Center: LIVE AVAILABILITY
  drawCard(ctx, 370, 174, 224, 172, { r: 10, fill: C.card, stroke: C.borderStrong });
  ctx.fillStyle = C.white;
  ctx.font = `600 11px ${fonts.mono}`;
  ctx.fillText("LIVE AVAILABILITY", 390, 198);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const gx = 390 + c * 62;
      const gy = 216 + r * 38;
      const lit = r === 1 && c === 1;
      drawCard(ctx, gx, gy, 54, 30, {
        r: 5,
        fill: lit ? C.lime : C.cardRaised,
        stroke: lit ? C.lime : C.border,
      });
    }
  }

  // Top-right: Booking confirmed
  drawCard(ctx, 610, 74, 240, 146, { r: 10, fill: C.card, stroke: C.border });
  ctx.beginPath();
  ctx.arc(730, 122, 16, 0, Math.PI * 2);
  ctx.fillStyle = C.limeTint;
  ctx.fill();
  ctx.strokeStyle = C.limeBorder;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = C.lime;
  ctx.font = `700 13px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("✓", 730, 122.5);
  ctx.fillStyle = C.white;
  ctx.font = `600 15px ${fonts.sans}`;
  ctx.fillText("Booking confirmed", 730, 158);
  ctx.fillStyle = C.muted;
  ctx.font = `400 10px ${fonts.sans}`;
  ctx.fillText("Court 02 · Today 6:00 PM", 730, 180);

  // Bottom-right: YOUR GAME
  drawCard(ctx, 610, 238, 240, 172, { r: 10, fill: C.card, stroke: C.border });
  ctx.fillStyle = C.muted;
  ctx.font = `600 9px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText("YOUR GAME", 630, 260);
  const pills: readonly [string, string][] = [
    ["Y", C.lime],
    ["R", "#5ec8e5"],
    ["K", "#f0a45d"],
    ["M", "#ea7ba8"],
  ];
  for (let i = 0; i < 4; i++) {
    const px = 656 + i * 48;
    ctx.beginPath();
    ctx.arc(px, 302, 16, 0, Math.PI * 2);
    ctx.fillStyle = pills[i][1];
    ctx.fill();
    ctx.fillStyle = "#080c0a";
    ctx.font = `700 12px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText(pills[i][0], px, 302.5);
  }
  drawCard(ctx, 630, 344, 200, 34, { r: 7, fill: C.lime, lineWidth: 0 });
  ctx.fillStyle = C.limeDarkText;
  ctx.font = `700 11.5px ${fonts.sans}`;
  ctx.fillText("Game full!", 730, 361.5);

  ctx.restore();
}

/* ── Captions ──────────────────────────────────────────────── */

const CAPTIONS: readonly { start: number; end: number; text: string }[] = [
  { start: 5.2, end: 8.9, text: "You wanted a game, not a logistics project." },
  {
    start: 9.1,
    end: 15.0,
    text: "But slots live in chats, bookings in notebooks, and nobody knows who's in.",
  },
  { start: 15.6, end: 18.7, text: "DINKUP puts it all in one place." },
  { start: 19.3, end: 25.1, text: "Browse venues and courts across Chandigarh, Mohali and Panchkula." },
  { start: 25.8, end: 30.6, text: "See live availability, slot by slot." },
  { start: 31.2, end: 34.3, text: "Hold your slot while you check out." },
  { start: 34.4, end: 37.6, text: "Verified payment confirms the booking." },
  { start: 38.3, end: 44.1, text: "Two players, one slot. Only one booking goes through." },
  { start: 44.8, end: 50.6, text: "Open the spare seats. Split the cost. Fill your game." },
  { start: 51.2, end: 55.1, text: "No group-chat chaos. Just the screens you actually need." },
];

export function createDinkUpGraphic(mobile: boolean): ProjectGraphicRenderer {
  const width = mobile ? 640 : VW;
  const height = mobile ? 360 : VH;
  const scale = width / VW;
  const fonts = resolveAppFonts();
  const particles = buildDinkUpParticles(fonts, mobile);

  const render = (ctx: CanvasRenderingContext2D, rawTime: number, reduced: boolean) => {
    const t = reduced ? 53.0 : ((rawTime % DURATION) + DURATION) % DURATION;

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const gridAlpha =
      t < 5.0
        ? smoothstep(2.0, 3.6, t) * 0.7
        : t < 15.5
          ? 0.48
          : t < 55.6
            ? lerp(0.48, 1.0, smoothstep(16.2, 18.6, t))
            : 0.75;

    drawGridBackdrop(ctx, VW, VH, C.bg, "rgba(183, 240, 52, 0.05)", gridAlpha);

    // Top-left brand chrome during app scenes
    if (t >= 5.2 && t < 55.4) {
      const wmAlpha = smoothstep(5.2, 5.7, t) * (1 - smoothstep(54.8, 55.4, t));
      ctx.save();
      ctx.globalAlpha = wmAlpha;
      ctx.beginPath();
      ctx.arc(32, 26, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = C.lime;
      ctx.fill();
      ctx.fillStyle = C.white;
      ctx.font = `700 10.5px ${fonts.mono}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("D I N K U P", 42, 26.5);
      if (t >= 19.0) {
        ctx.fillStyle = C.muted;
        ctx.font = `400 9.5px ${fonts.sans}`;
        ctx.fillText("Chandigarh Tricity", 32, 42);
      }
      ctx.restore();
    }

    // Scene 1: Particle Logo Intro
    if (t < 5.2) {
      const pProg = invLerp(0.85, 2.7, t);
      const introAlpha = 1 - smoothstep(4.55, 5.15, t);
      drawDinkParticles(ctx, particles, "intro", pProg, t, introAlpha);

      const subAlpha = smoothstep(2.4, 3.2, t) * (1 - smoothstep(4.45, 5.0, t));
      if (subAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = subAlpha;
        ctx.fillStyle = C.dim;
        ctx.font = `500 11.5px ${fonts.mono}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("P I C K L E B A L L   B O O K I N G S   ·   C H A N D I G A R H   T R I C I T Y", VW * 0.5, 336);
        ctx.restore();
      }
    }

    // Scene 2: Chaos
    if (t >= 5.0 && t < 15.6) {
      drawSceneChaos(ctx, t, fonts);
    }

    // Scene 3: Particle swirl into calm
    if (t >= 14.9 && t < 19.1) {
      const calmP = invLerp(15.2, 18.6, t);
      const calmAlpha = smoothstep(14.9, 15.4, t) * (1 - smoothstep(18.1, 19.0, t));
      drawDinkParticles(ctx, particles, "chaosToCalm", calmP, t, calmAlpha);
    }

    // Scene 4: Explore courts
    if (t >= 19.0 && t < 25.55) {
      drawSceneExplore(ctx, t, fonts);
    }

    // Scene 5: Live availability grid
    if (t >= 25.5 && t < 31.05) {
      drawSceneLiveGrid(ctx, t, fonts);
    }

    // Scene 6: 3-step hold & checkout
    if (t >= 31.0 && t < 38.05) {
      drawSceneCheckout(ctx, t, fonts);
    }

    // Scene 7: Atomic double-booking prevention
    if (t >= 38.0 && t < 44.55) {
      drawSceneAtomic(ctx, t, fonts);
    }

    // Scene 8: Open seats & split cost
    if (t >= 44.5 && t < 51.05) {
      drawSceneSplit(ctx, t, fonts);
    }

    // Scene 9: Bento summary
    if (reduced || (t >= 51.0 && t < 55.6)) {
      drawSceneBento(ctx, t, fonts, reduced);
    }

    // Scene 10: Finale particle morph -> DINKUP
    if (!reduced && t >= 55.0) {
      const finP = invLerp(55.2, 57.5, t);
      const finAlpha = smoothstep(55.0, 55.5, t) * (1 - smoothstep(59.45, 60.0, t));
      drawDinkParticles(ctx, particles, "finale", finP, t, finAlpha);

      const tagAlpha = smoothstep(57.2, 57.9, t) * (1 - smoothstep(59.45, 60.0, t));
      if (tagAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = tagAlpha;
        ctx.font = `600 20px ${fonts.sans}`;
        ctx.textBaseline = "middle";
        const leftTxt = "Find a court. ";
        const rightTxt = "Fill your game.";
        const lw = ctx.measureText(leftTxt).width;
        const rw = ctx.measureText(rightTxt).width;
        const startX = (VW - (lw + rw)) * 0.5;
        ctx.textAlign = "left";
        ctx.fillStyle = C.lime;
        ctx.fillText(leftTxt, startX, 344);
        ctx.fillStyle = C.white;
        ctx.fillText(rightTxt, startX + lw, 344);
        ctx.restore();
      }

      const soonAlpha = smoothstep(57.7, 58.35, t) * (1 - smoothstep(59.45, 60.0, t));
      if (soonAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = soonAlpha;
        ctx.fillStyle = C.muted;
        ctx.font = `500 10.5px ${fonts.mono}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("B U I L T   F O R   C H A N D I G A R H   T R I C I T Y   ·   C O M I N G   S O O N", VW * 0.5, 384);
        ctx.restore();
      }
    }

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
