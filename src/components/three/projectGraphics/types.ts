export type ProjectGraphicId = "amanda" | "dinkup";

export interface ProjectGraphicRenderer {
  readonly width: number;
  readonly height: number;
  /** Total loop duration in seconds. */
  readonly duration: number;
  /** Draw a single frame at `t` seconds (wraps modulo duration internally or expects normalized time). */
  render: (ctx: CanvasRenderingContext2D, t: number, reduced: boolean) => void;
  dispose?: () => void;
}

export type AppFonts = {
  sans: string;
  mono: string;
};

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const invLerp = (a: number, b: number, v: number): number =>
  clamp01((v - a) / Math.max(b - a, 1e-6));

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / Math.max(e1 - e0, 1e-6));
  return t * t * (3 - 2 * t);
};

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export function resolveAppFonts(): AppFonts {
  if (typeof window === "undefined") {
    return { sans: "system-ui, sans-serif", mono: "ui-monospace, monospace" };
  }
  const root = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body);
  const sansVar = root.getPropertyValue("--font-grotesk").trim();
  const monoVar = root.getPropertyValue("--font-mono").trim();
  return {
    sans: sansVar ? `${sansVar}, system-ui, sans-serif` : body.fontFamily || "system-ui, sans-serif",
    mono: monoVar ? `${monoVar}, ui-monospace, monospace` : "ui-monospace, monospace",
  };
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    r?: number;
    fill?: string;
    stroke?: string;
    lineWidth?: number;
  } = {},
) {
  const { r = 10, fill = "#141210", stroke = "rgba(235, 226, 211, 0.14)", lineWidth = 1 } = opts;
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function drawAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  initials: string,
  fonts: AppFonts,
  highlighted = false,
) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = highlighted ? "#2b2722" : "#211e1a";
  ctx.fill();
  ctx.strokeStyle = highlighted ? "rgba(235, 226, 211, 0.25)" : "rgba(235, 226, 211, 0.1)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = highlighted ? "#f0e7d8" : "#9c9489";
  ctx.font = `600 ${Math.round(radius * 0.85)}px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials, cx, cy + 0.5);
}

export function drawCaption(
  ctx: CanvasRenderingContext2D,
  width: number,
  y: number,
  text: string,
  alpha: number,
  fonts: AppFonts,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `500 17px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#efe8dc";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 12;
  ctx.fillText(text, width * 0.5, y);
  ctx.restore();
}

export function drawVectorCursor(ctx: CanvasRenderingContext2D, x: number, y: number, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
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

export function drawGridBackdrop(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  bg: string,
  gridStrokeRgba: string,
  gridAlpha: number,
) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);

  if (gridAlpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = gridAlpha;
  ctx.strokeStyle = gridStrokeRgba;
  ctx.lineWidth = 1;
  const step = 36;
  ctx.beginPath();
  for (let x = step * 0.5; x < vw; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, vh);
  }
  for (let y = step * 0.5; y < vh; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(vw, y);
  }
  ctx.stroke();

  const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.48, 90, vw * 0.5, vh * 0.5, vw * 0.62);
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, "rgba(4, 7, 6, 0.85)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, vw, vh);
  ctx.restore();
}
