import type { FreelanceClient, FreelanceClientId } from "../../content/site";
import { drawRoundedRect, resolveAppFonts } from "./projectGraphics/types";

type ClientFonts = {
  sans: string;
  mono: string;
  serif: string;
  display: string;
};

function resolveClientFonts(): ClientFonts {
  const base = resolveAppFonts();
  if (typeof window === "undefined") {
    return {
      ...base,
      serif: "Georgia, serif",
      display: "Impact, sans-serif",
    };
  }
  const root = getComputedStyle(document.documentElement);
  const serifVar = root.getPropertyValue("--font-serif").trim();
  const displayVar = root.getPropertyValue("--font-anton").trim();
  return {
    ...base,
    serif: serifVar ? `${serifVar}, Georgia, serif` : "Georgia, serif",
    display: displayVar ? `${displayVar}, ${base.sans}` : base.sans,
  };
}

function drawFourPointSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r, 0);
  ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r, 0);
  ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawIndexPill(
  ctx: CanvasRenderingContext2D,
  indexText: string,
  x: number,
  y: number,
  bg: string,
  fg: string,
  border: string,
  fonts: ClientFonts,
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, 74, 34, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = `700 18px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(indexText, x + 37, y + 18);
  ctx.restore();
}

function drawFooterBar(
  ctx: CanvasRenderingContext2D,
  size: number,
  bg: string,
  accent: string,
  leftText: string,
  rightText: string,
  fonts: ClientFonts,
) {
  const barH = 52;
  const y = size - barH;
  ctx.fillStyle = bg;
  ctx.fillRect(0, y, size, barH);
  ctx.fillStyle = accent;
  ctx.fillRect(0, y, size, 2);

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 15px ${fonts.mono}`;
  ctx.fillText(leftText, 24, y + barH * 0.52);

  ctx.textAlign = "right";
  ctx.fillStyle = accent;
  ctx.font = `600 12px ${fonts.mono}`;
  ctx.fillText(rightText, size - 24, y + barH * 0.52);
}

function drawTableTalkMockup(
  ctx: CanvasRenderingContext2D,
  client: FreelanceClient,
  size: number,
  fonts: ClientFonts,
) {
  // Deep crimson studio backdrop
  const grad = ctx.createRadialGradient(size * 0.35, size * 0.25, 20, size * 0.5, size * 0.5, size * 0.85);
  grad.addColorStop(0, "#D31B13");
  grad.addColorStop(0.55, "#A3110C");
  grad.addColorStop(1, "#3A0404");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle pinstripe pattern
  ctx.strokeStyle = "rgba(255, 243, 227, 0.045)";
  ctx.lineWidth = 1;
  for (let x = 0; x < size; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Top meta & index pill
  drawIndexPill(ctx, client.index, 24, 24, "rgba(26, 6, 6, 0.85)", "#FFD447", "rgba(255, 212, 71, 0.55)", fonts);

  drawRoundedRect(ctx, size - 242, 26, 218, 30, 15);
  ctx.fillStyle = "rgba(26, 6, 6, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 243, 227, 0.3)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#FFF3E3";
  ctx.font = `600 11px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PARTIES ACROSS THE TRICITY", size - 133, 41);

  // Editorial display headline: "ARE YOU IN LOVE?"
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFF3E3";
  ctx.font = `800 54px ${fonts.sans}`;
  ctx.fillText("ARE YOU", 28, 78);
  ctx.fillText("IN LOVE?", 28, 134);

  // Tilted canary yellow highlighter badge: "no, but I'm on the guest list."
  ctx.save();
  ctx.translate(210, 224);
  ctx.rotate(-0.045);
  ctx.fillStyle = "#1A0606";
  drawRoundedRect(ctx, -182, -26, 376, 56, 6);
  ctx.fill();
  ctx.fillStyle = "#FFD447";
  drawRoundedRect(ctx, -186, -30, 376, 56, 6);
  ctx.fill();
  // Hot pink masking tape on corner
  ctx.fillStyle = "#FF6FB5";
  ctx.fillRect(156, -36, 36, 16);
  ctx.fillStyle = "#1A0606";
  ctx.font = `italic 700 26px ${fonts.serif}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("no, but I'm on the guest list.", 2, -2);
  ctx.restore();

  // Bottom-left perforated "ADMIT ONE" QR ticket stub
  ctx.save();
  ctx.translate(180, 405);
  ctx.rotate(-0.06);
  drawRoundedRect(ctx, -148, -110, 296, 220, 12);
  ctx.fillStyle = "#FFF3E3";
  ctx.fill();
  ctx.strokeStyle = "#1A0606";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ticket crimson header
  ctx.fillStyle = "#B3140E";
  ctx.fillRect(-148, -110, 296, 42);
  ctx.fillStyle = "#FFF3E3";
  ctx.font = `800 16px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("ADMIT ONE", -132, -89);
  ctx.fillStyle = "#FFD447";
  ctx.font = `700 12px ${fonts.mono}`;
  ctx.textAlign = "right";
  ctx.fillText("DROP 01", 132, -89);

  // Perforation circles + dashed cut
  ctx.fillStyle = "#7D0B07";
  ctx.beginPath();
  ctx.arc(54, -110, 10, 0, Math.PI * 2);
  ctx.arc(54, 110, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(26, 6, 6, 0.35)";
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(54, -95);
  ctx.lineTo(54, 95);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left ticket info
  ctx.textAlign = "left";
  ctx.fillStyle = "#B3140E";
  ctx.font = `700 11px ${fonts.mono}`;
  ctx.fillText("NEXT UP · TRICITY", -132, -45);
  ctx.fillStyle = "#1A0606";
  ctx.font = `800 22px ${fonts.sans}`;
  ctx.fillText("THE TABLE", -132, -16);
  ctx.fillText("DROP #01", -132, 10);
  ctx.fillStyle = "#5F2421";
  ctx.font = `600 11px ${fonts.mono}`;
  ctx.fillText("1,000+ GUESTS", -132, 48);
  ctx.fillText("CHANDIGARH · MOHALI", -132, 68);

  // Crisp procedural QR block on ticket right
  const qrX = 72;
  const qrY = -36;
  const cell = 7;
  const qrPattern = [
    1, 1, 1, 0, 1, 1, 1,
    1, 0, 1, 1, 0, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
    0, 1, 0, 1, 0, 1, 0,
    1, 1, 1, 1, 0, 1, 1,
    1, 0, 1, 0, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
  ];
  ctx.fillStyle = "#1A0606";
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      if (qrPattern[row * 7 + col]) {
        ctx.fillRect(qrX + col * cell, qrY + row * cell, cell - 1, cell - 1);
      }
    }
  }
  ctx.font = `700 10px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText("SCAN PASS", qrX + 24, 34);
  ctx.restore();

  // Floating rotating circular stamp seal
  ctx.save();
  ctx.translate(352, 272);
  ctx.fillStyle = "#FFD447";
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1A0606";
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#1A0606";
  ctx.font = `800 9.5px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("GUEST", 0, -9);
  ctx.fillText("LIST", 0, 3);
  ctx.fillText("✦ 01 ✦", 0, 15);
  ctx.restore();

  // Tilted right "TT 400" film strip
  ctx.save();
  ctx.translate(505, 378);
  ctx.rotate(0.11);
  drawRoundedRect(ctx, -84, -185, 168, 370, 8);
  ctx.fillStyle = "#160606";
  ctx.fill();
  ctx.strokeStyle = "#FFD447";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Film sprocket holes on both vertical edges
  ctx.fillStyle = "#FFF3E3";
  for (let sy = -170; sy <= 165; sy += 22) {
    drawRoundedRect(ctx, -76, sy, 8, 12, 2);
    ctx.fill();
    drawRoundedRect(ctx, 68, sy, 8, 12, 2);
    ctx.fill();
  }

  // 3 Film frames
  const frames = [
    { name: "HOUSE OF JASHN", accent: "#FFD447" },
    { name: "HALLOWEEN NIGHT", accent: "#FF6FB5" },
    { name: "RED FLAG", accent: "#E5251D" },
  ];
  frames.forEach((f, idx) => {
    const fy = -165 + idx * 112;
    drawRoundedRect(ctx, -56, fy, 112, 96, 5);
    ctx.fillStyle = "#2E0C0C";
    ctx.fill();
    ctx.strokeStyle = f.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Stylized party glow inside frame
    const fg = ctx.createLinearGradient(-56, fy, 56, fy + 96);
    fg.addColorStop(0, f.accent + "55");
    fg.addColorStop(1, "rgba(26,6,6,0.9)");
    ctx.fillStyle = fg;
    ctx.fillRect(-52, fy + 4, 104, 62);

    ctx.fillStyle = "#FFF3E3";
    ctx.font = `700 9.5px ${fonts.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(f.name, 0, fy + 80);
  });

  ctx.fillStyle = "#FFD447";
  ctx.font = `800 10px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText("TT 400 · FILM", 0, -174);
  ctx.restore();

  drawFooterBar(
    ctx,
    size,
    "#140404",
    "#FFD447",
    "01 / TABLETALK",
    "1,000+ LOVERS · 13.7K IG",
    fonts,
  );
}

function drawFoundHerMockup(
  ctx: CanvasRenderingContext2D,
  client: FreelanceClient,
  size: number,
  fonts: ClientFonts,
) {
  // Soft lilac-to-warm-cream editorial wash
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#EFE5FC");
  grad.addColorStop(0.5, "#FFF7EC");
  grad.addColorStop(1, "#DEC9FA");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle notebook dot matrix
  ctx.fillStyle = "rgba(74, 31, 61, 0.085)";
  for (let y = 24; y < size - 52; y += 26) {
    for (let x = 24; x < size; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Twinkling 4-point sparkles
  drawFourPointSparkle(ctx, 570, 145, 16, "#FF7A6B");
  drawFourPointSparkle(ctx, 372, 108, 12, "#FFD95A");
  drawFourPointSparkle(ctx, 58, 290, 14, "#7A3B67");
  drawFourPointSparkle(ctx, 594, 520, 13, "#7A3B67");

  // Index pill top-left
  drawIndexPill(ctx, client.index, 24, 24, "#4A1F3D", "#FFF7EC", "rgba(122, 59, 103, 0.4)", fonts);

  // "HELLO my name is her" sticker badge top-right
  ctx.save();
  ctx.translate(495, 62);
  ctx.rotate(0.08);
  drawRoundedRect(ctx, -96, -34, 192, 70, 12);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#4A1F3D";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#FF7A6B";
  ctx.fillRect(-94, -32, 188, 22);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 10px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("HELLO · MY NAME IS", 0, -21);

  ctx.fillStyle = "#4A1F3D";
  ctx.font = `italic 700 32px ${fonts.serif}`;
  ctx.fillText("her.", 0, 14);
  ctx.restore();

  // Headline: "We found her. Now, it's your turn."
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#4A1F3D";
  ctx.font = `700 46px ${fonts.sans}`;
  ctx.fillText("We found", 28, 76);

  ctx.fillStyle = "#D84B5B";
  ctx.font = `italic 700 54px ${fonts.serif}`;
  ctx.fillText("her.", 258, 69);

  ctx.fillStyle = "#4A1F3D";
  ctx.font = `700 44px ${fonts.sans}`;
  ctx.fillText("Now, it's your turn.", 28, 126);

  // Pill CTA banner
  drawRoundedRect(ctx, 28, 188, 356, 36, 18);
  ctx.fillStyle = "#4A1F3D";
  ctx.fill();
  ctx.fillStyle = "#FFF7EC";
  ctx.font = `600 13px ${fonts.sans}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Come alone, leave with your girl gang.", 48, 206);

  // Two taped Polaroid cards bottom-left
  const polaroids = [
    { x: 112, y: 372, rot: -0.09, label: "dance girlies", tone: "#F7CFE0", accent: "#FF7A6B" },
    { x: 256, y: 406, rot: 0.06, label: "clay date crew", tone: "#FFE7C2", accent: "#7A3B67" },
  ];
  polaroids.forEach((p, idx) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    // Drop shadow
    ctx.fillStyle = "rgba(74, 31, 61, 0.16)";
    drawRoundedRect(ctx, -74, -88, 152, 182, 8);
    ctx.fill();
    // Paper frame
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, -78, -92, 152, 182, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(74, 31, 61, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner photo window
    drawRoundedRect(ctx, -64, -76, 124, 120, 4);
    ctx.fillStyle = p.tone;
    ctx.fill();

    // Minimal vector illustration inside each polaroid
    ctx.fillStyle = p.accent;
    if (idx === 0) {
      // Three silhouettes dancing together
      [-32, 0, 32].forEach((ox, sIdx) => {
        ctx.beginPath();
        ctx.arc(ox, -36 + (sIdx % 2) * 4, 11, 0, Math.PI * 2);
        ctx.fill();
        drawRoundedRect(ctx, ox - 12, -20, 24, 48, 8);
        ctx.fill();
      });
    } else {
      // Two ceramic mugs / bowls on a wheel
      drawRoundedRect(ctx, -40, -14, 34, 36, 10);
      ctx.fill();
      drawRoundedRect(ctx, 8, -22, 32, 44, 8);
      ctx.fill();
      ctx.fillStyle = "#FF7A6B";
      ctx.beginPath();
      ctx.arc(-10, -40, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Washi tape strip across top
    ctx.fillStyle = idx === 0 ? "rgba(255, 217, 90, 0.85)" : "rgba(205, 180, 240, 0.85)";
    ctx.fillRect(-34, -102, 68, 18);

    // Handwritten caption
    ctx.fillStyle = "#4A1F3D";
    ctx.font = `italic 700 18px ${fonts.serif}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.label, -2, 66);
    ctx.restore();
  });

  // Right-side "missing piece" 6-tile pastel jigsaw grid
  ctx.save();
  ctx.translate(485, 388);
  drawRoundedRect(ctx, -118, -118, 236, 236, 18);
  ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(74, 31, 61, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#4A1F3D";
  ctx.font = `700 11px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText("FIND YOUR MISSING PIECE", 0, -94);

  const tiles = [
    "#CDB4F0",
    "#FFD95A",
    "#FF9B8E",
    "#FFF7EC",
    "#E4B6D3",
    "#9AD4C0",
  ];
  const tileW = 62;
  const tileH = 62;
  const startX = -98;
  const startY = -74;
  tiles.forEach((col, i) => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    const tx = startX + c * (tileW + 5);
    const ty = startY + r * (tileH + 5);
    drawRoundedRect(ctx, tx, ty, tileW, tileH, 10);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = "#4A1F3D";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Puzzle connector dot
    ctx.fillStyle = "#4A1F3D";
    ctx.beginPath();
    ctx.arc(tx + tileW * 0.5, ty + tileH * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = "#7A3B67";
  ctx.font = `italic 600 15px ${fonts.serif}`;
  ctx.fillText("dance ✦ connect ✦ belong", 0, 88);
  ctx.restore();

  drawFooterBar(
    ctx,
    size,
    "#38152E",
    "#FFD95A",
    "02 / FOUNDHER",
    "CHANDIGARH CLUB · GIRLS ONLY",
    fonts,
  );
}

function drawAmrutamMockup(
  ctx: CanvasRenderingContext2D,
  client: FreelanceClient,
  size: number,
  fonts: ClientFonts,
) {
  // Deep navy upper header
  ctx.fillStyle = "#0B2240";
  ctx.fillRect(0, 0, size, 278);

  // Subtle architectural grid on navy header
  ctx.strokeStyle = "rgba(169, 207, 234, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < size; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 278);
    ctx.stroke();
  }

  // Index pill + Top right badge
  drawIndexPill(ctx, client.index, 24, 24, "#12345D", "#A9CFEA", "rgba(169, 207, 234, 0.5)", fonts);

  drawRoundedRect(ctx, size - 252, 26, 228, 30, 15);
  ctx.fillStyle = "rgba(46, 125, 50, 0.28)";
  ctx.fill();
  ctx.strokeStyle = "#7CC47F";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#9BE69E";
  ctx.font = `700 10.5px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SECTOR 125 · MOHALI · PUNJAB", size - 138, 41);

  // Main headline
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#F7FAFC";
  ctx.font = `700 34px ${fonts.sans}`;
  ctx.fillText("Surplus canal water,", 28, 76);
  ctx.fillStyle = "#7CC47F";
  ctx.font = `italic 700 38px ${fonts.serif}`;
  ctx.fillText("sent underground.", 28, 118);

  // Hero metric pill row
  const kpis = [
    { val: "22 CRORE L", lbl: "RECHARGED / YEAR" },
    { val: "2,20,464 m³", lbl: "HEAD RAJWAHA" },
    { val: "DCWR · IRRMS", lbl: "9-PAGE PROTOTYPE" },
  ];
  kpis.forEach((k, idx) => {
    const kx = 28 + idx * 196;
    drawRoundedRect(ctx, kx, 178, 184, 72, 10);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(169, 207, 234, 0.24)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = idx === 0 ? "#7CC47F" : "#A9CFEA";
    ctx.font = `800 17px ${fonts.mono}`;
    ctx.fillText(k.val, kx + 14, 194);
    ctx.fillStyle = "rgba(247, 250, 252, 0.68)";
    ctx.font = `600 10px ${fonts.mono}`;
    ctx.fillText(k.lbl, kx + 14, 224);
  });

  // Sub-surface Geological Cross Section (starting at y=278 down to 588)
  const strata = [
    { y: 278, h: 42, color: "#EEF3F5", label: "SURFACE CATCHMENT & CANAL INTAKE", ink: "#0F2C4C" },
    { y: 320, h: 52, color: "#E6D8BC", label: "ALLUVIAL TOPSOIL STRATUM", ink: "#5A472A" },
    { y: 372, h: 56, color: "#D3BC94", label: "KANKAR & CLAY IMPERVIOUS LAYER", ink: "#4E3C22" },
    { y: 428, h: 58, color: "#B79C74", label: "PERMEABLE SAND FILTRATION ZONE", ink: "#3A2B16" },
    { y: 486, h: 102, color: "#79BCE6", label: "DEEP CONFINED AQUIFER · CLEAN WATER", ink: "#0B2240" },
  ];
  strata.forEach((s) => {
    ctx.fillStyle = s.color;
    ctx.fillRect(0, s.y, size, s.h);
    ctx.strokeStyle = "rgba(15, 44, 76, 0.14)";
    ctx.beginPath();
    ctx.moveTo(0, s.y);
    ctx.lineTo(size, s.y);
    ctx.stroke();

    ctx.fillStyle = s.ink;
    ctx.font = `700 10px ${fonts.mono}`;
    ctx.textAlign = "left";
    ctx.fillText(s.label, 28, s.y + 14);
  });

  // Aquifer water wave shading inside bottom layer
  ctx.fillStyle = "rgba(15, 44, 76, 0.22)";
  ctx.beginPath();
  ctx.moveTo(0, 524);
  for (let x = 0; x <= size; x += 24) {
    ctx.lineTo(x, 524 + Math.sin(x * 0.03) * 6);
  }
  ctx.lineTo(size, 588);
  ctx.lineTo(0, 588);
  ctx.closePath();
  ctx.fill();

  // Vertical DCWR Recharge Shaft cutting through strata!
  const shaftX = 432;
  ctx.fillStyle = "#1F4975";
  ctx.fillRect(shaftX - 24, 288, 48, 232);
  ctx.strokeStyle = "#0B2240";
  ctx.lineWidth = 2;
  ctx.strokeRect(shaftX - 24, 288, 48, 232);

  // Clean blue recharge water column + filter gravel bands inside shaft
  ctx.fillStyle = "#A9CFEA";
  ctx.fillRect(shaftX - 14, 300, 28, 218);

  ctx.fillStyle = "#2E7D32";
  drawRoundedRect(ctx, shaftX - 66, 266, 132, 24, 6);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 10px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.fillText("DCWR RECHARGE WELL", shaftX, 273);

  // Downward recharge arrows inside water column
  ctx.fillStyle = "#0B2240";
  ctx.font = `800 16px ${fonts.mono}`;
  [330, 385, 440, 490].forEach((ay) => {
    ctx.fillText("↓", shaftX, ay - 6);
  });

  // Spreading blue recharge plume arrows at aquifer level
  ctx.fillStyle = "#0F2C4C";
  ctx.font = `800 15px ${fonts.mono}`;
  ctx.fillText("←  AQUIFER RECHARGE  →", shaftX, 536);

  drawFooterBar(
    ctx,
    size,
    "#08182E",
    "#7CC47F",
    "03 / AMRUTAM SANRAKSHAN",
    "22 CRORE L · PUNJAB",
    fonts,
  );
}

/** Draw the coded client mockup front face onto a square canvas context. */
export function drawClientFrontCard(
  ctx: CanvasRenderingContext2D,
  client: FreelanceClient,
  size = 640,
) {
  const fonts = resolveClientFonts();
  ctx.save();
  ctx.clearRect(0, 0, size, size);

  const byId: Record<FreelanceClientId, () => void> = {
    tabletalk: () => drawTableTalkMockup(ctx, client, size, fonts),
    foundher: () => drawFoundHerMockup(ctx, client, size, fonts),
    amrutam: () => drawAmrutamMockup(ctx, client, size, fonts),
  };
  byId[client.id]();
  ctx.restore();
}

/** Draw the sleek obsidian-chrome reverse plaque shown as the square self-rotates. */
export function drawClientBackCard(
  ctx: CanvasRenderingContext2D,
  client: FreelanceClient,
  size = 640,
) {
  const fonts = resolveClientFonts();
  const [primary, accent] = client.palette;

  ctx.save();
  ctx.clearRect(0, 0, size, size);

  // Deep metallic obsidian gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#12131a");
  grad.addColorStop(0.5, "#07070b");
  grad.addColorStop(1, "#141621");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft primary glow behind center numeral
  const glow = ctx.createRadialGradient(size * 0.5, size * 0.45, 20, size * 0.5, size * 0.45, size * 0.55);
  glow.addColorStop(0, primary + "48");
  glow.addColorStop(0.6, accent + "18");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Precision hairline border frame
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Giant sculptural index numeral
  ctx.fillStyle = accent;
  ctx.font = `800 184px ${fonts.display}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(client.index, size * 0.5, size * 0.39);

  // Client name + category
  ctx.fillStyle = "#fafafa";
  ctx.font = `700 34px ${fonts.sans}`;
  ctx.fillText(client.name, size * 0.5, size * 0.65);

  ctx.fillStyle = "rgba(250,250,250,0.62)";
  ctx.font = `600 14px ${fonts.mono}`;
  ctx.fillText(client.category.toUpperCase(), size * 0.5, size * 0.72);

  // Color swatch dots
  const dotColors = client.palette;
  dotColors.forEach((col, i) => {
    const cx = size * 0.5 + (i - 1.5) * 30;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, size * 0.82, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.font = `600 12px ${fonts.mono}`;
  ctx.fillText("FREELANCE CLIENT ARCHIVE", size * 0.5, size - 44);
  ctx.restore();
}

/** Draw a sleek orbital index marker square ("01", "02", "03") for satellite badges. */
export function drawSatelliteIndexCard(
  ctx: CanvasRenderingContext2D,
  indexText: string,
  primary: string,
  accent: string,
  size = 256,
) {
  const fonts = resolveClientFonts();
  const s = size / 256;
  ctx.save();
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#161822");
  grad.addColorStop(1, "#08090d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, 10 * s);
  const pad = 10 * s;
  ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

  const innerPad = 22 * s;
  ctx.fillStyle = primary + "36";
  ctx.fillRect(innerPad, innerPad, size - innerPad * 2, size - innerPad * 2);

  ctx.fillStyle = "#fafafa";
  ctx.font = `800 ${Math.round(98 * s)}px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(indexText, size * 0.5, size * 0.53);
  ctx.restore();
}
