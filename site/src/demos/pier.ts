// The pier, the man at its end and the night around them, drawn with plain Canvas2D. This is
// the scenery from rhyb.dev/gatsby/; the weather around it comes from pierlight.
import type { View } from "pierlight";

const EYE = 1.7; // metres: eye height
const HALF = 1.4; // half the pier's width
const END = 11; // where the pier ends
const AT = 10.2; // where he stands

export interface PierGeometry {
  readonly vx: number;
  readonly vy: number;
  readonly focal: number;
  readonly man: { x: number; y: number; h: number };
  readonly deckEnd: number;
  readonly light: { x: number; y: number; size: number };
}

export function geometry({ width: w, height: h }: View): PierGeometry {
  const tall = h > w;
  const vx = w * (tall ? 0.55 : 0.6);
  const vy = h * (tall ? 0.52 : 0.47);
  const focal = tall ? Math.min(h * 0.62, w * 1.35) : h * 0.95;
  const proj = (X: number, Y: number, d: number) =>
    [vx + (X * focal) / d, vy + ((EYE - Y) * focal) / d] as const;
  const [mx, my] = proj(0, 0, AT);
  const H = (1.8 * focal) / AT;
  return {
    vx,
    vy,
    focal,
    man: { x: mx, y: my, h: H },
    deckEnd: proj(0, 0, END)[1],
    light: { x: mx + H * 0.2, y: my - H * 1.0, size: H * 0.32 },
  };
}

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

/** Sky and open water, behind everything. */
export function drawBackdrop(c: CanvasRenderingContext2D, view: View): void {
  const { width: w, height: h } = view;
  const horizon = geometry(view).vy;
  let g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, "#041012");
  g.addColorStop(0.6, "#0c2a2d");
  g.addColorStop(1, "#1a4648");
  c.fillStyle = g;
  c.fillRect(0, 0, w, horizon);
  g = c.createLinearGradient(0, horizon, 0, h);
  g.addColorStop(0, "#163e40");
  g.addColorStop(0.35, "#0b2427");
  g.addColorStop(1, "#030c0d");
  c.fillStyle = g;
  c.fillRect(0, horizon, w, h - horizon);
  const r = seeded(3);
  for (let i = 0; i < 60; i++) {
    const f = Math.pow(r(), 2);
    const y = horizon + 2 + f * (h - horizon);
    const len = (0.03 + r() * 0.16) * w * (0.3 + f * 1.4);
    c.fillStyle = `rgba(140,210,205,${0.02 + r() * 0.03})`;
    c.fillRect(r() * w - len / 2, y, len, 1);
  }
}

function drawMan(
  c: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  Hf: number,
  ink: string,
): void {
  const P = (x: number, y: number): [number, number] => [fx + x * Hf * 0.86, fy + y * Hf];
  c.fillStyle = ink;
  c.beginPath();
  c.ellipse(...P(0.006, -0.905), Hf * 0.04, Hf * 0.056, 0.06, 0, Math.PI * 2);
  c.fill();
  c.fillRect(...P(-0.026, -0.868), Hf * 0.046, Hf * 0.04);
  c.beginPath();
  c.moveTo(...P(-0.03, -0.842));
  c.bezierCurveTo(...P(-0.07, -0.838), ...P(-0.11, -0.832), ...P(-0.128, -0.805));
  c.bezierCurveTo(...P(-0.145, -0.77), ...P(-0.145, -0.7), ...P(-0.142, -0.6));
  c.lineTo(...P(-0.14, -0.47));
  c.lineTo(...P(-0.128, -0.44));
  c.lineTo(...P(-0.11, -0.47));
  c.lineTo(...P(-0.11, -0.5));
  c.lineTo(...P(-0.098, -0.52));
  c.lineTo(...P(-0.09, -0.46));
  c.lineTo(...P(-0.078, 0));
  c.lineTo(...P(-0.02, 0));
  c.lineTo(...P(0.002, -0.42));
  c.lineTo(...P(0.022, 0));
  c.lineTo(...P(0.08, 0));
  c.lineTo(...P(0.092, -0.46));
  c.lineTo(...P(0.1, -0.52));
  c.lineTo(...P(0.112, -0.5));
  c.lineTo(...P(0.114, -0.46));
  c.lineTo(...P(0.13, -0.43));
  c.lineTo(...P(0.142, -0.46));
  c.lineTo(...P(0.144, -0.6));
  c.bezierCurveTo(...P(0.146, -0.7), ...P(0.146, -0.765), ...P(0.128, -0.795));
  c.bezierCurveTo(...P(0.11, -0.825), ...P(0.07, -0.835), ...P(0.03, -0.842));
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(150,255,210,.4)";
  c.lineWidth = 1;
  c.beginPath();
  c.ellipse(...P(0.006, -0.905), Hf * 0.04, Hf * 0.056, 0.06, -2.6, 0.5);
  c.stroke();
  c.beginPath();
  c.moveTo(...P(0.03, -0.842));
  c.bezierCurveTo(...P(0.07, -0.835), ...P(0.11, -0.825), ...P(0.128, -0.795));
  c.bezierCurveTo(...P(0.146, -0.765), ...P(0.146, -0.7), ...P(0.144, -0.6));
  c.stroke();
  c.strokeStyle = "rgba(150,255,210,.22)";
  c.beginPath();
  c.moveTo(...P(-0.03, -0.842));
  c.bezierCurveTo(...P(-0.07, -0.838), ...P(-0.11, -0.832), ...P(-0.128, -0.805));
  c.stroke();
  c.strokeStyle = "rgba(120,220,190,.08)";
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.moveTo(...P(sx * 0.1, -0.77));
    c.lineTo(...P(sx * 0.105, -0.5));
    c.stroke();
  }
}

/** The deck, the railings and him, with the corners falling away into dark. */
export function drawPier(c: CanvasRenderingContext2D, view: View): void {
  const { width: w, height: h } = view;
  const G = geometry(view);
  const proj = (X: number, Y: number, d: number) =>
    [G.vx + (X * G.focal) / d, G.vy + ((EYE - Y) * G.focal) / d] as [number, number];
  const haze = (d: number) => Math.exp(-(d - 1) / 5.5);
  const near = 1.15;
  const [ax, ay] = proj(-HALF, 0, near);
  const [bx] = proj(HALF, 0, near);
  const [cx2, cy] = proj(HALF, 0, END);
  const [dx2] = proj(-HALF, 0, END);
  let g = c.createLinearGradient(0, cy, 0, h);
  g.addColorStop(0, "#1d4547");
  g.addColorStop(0.25, "#0e2a2c");
  g.addColorStop(1, "#030b0c");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(bx, ay);
  c.lineTo(cx2, cy);
  c.lineTo(dx2, cy);
  c.closePath();
  c.fill();
  c.lineWidth = 1;
  for (let X = -HALF + 0.2; X < HALF; X += 0.2) {
    c.strokeStyle = "rgba(150,210,205,.05)";
    c.beginPath();
    c.moveTo(...proj(X, 0, near));
    c.lineTo(...proj(X, 0, END));
    c.stroke();
  }
  const posts: number[] = [];
  for (let d = near + 0.55; d < END; d += 0.62) posts.push(d);
  posts.push(END);
  const iron = (d: number) => 0.42 * haze(d);
  for (const side of [-1, 1]) {
    const X = side * HALF;
    for (let i = 0; i < posts.length - 1; i++) {
      const d0 = posts[i] as number;
      const d1 = posts[i + 1] as number;
      const a = iron((d0 + d1) / 2);
      for (const [Y, weight] of [
        [1.0, 0.035],
        [0.55, 0.022],
      ] as const) {
        c.strokeStyle = `rgba(160,205,202,${a})`;
        c.lineWidth = Math.max(0.6, (weight * G.focal) / d0);
        c.beginPath();
        c.moveTo(...proj(X, Y, d0));
        c.lineTo(...proj(X, Y, d1));
        c.stroke();
      }
    }
    for (const d of posts) {
      const a = iron(d);
      c.strokeStyle = `rgba(160,205,202,${a})`;
      c.lineWidth = Math.max(0.6, (0.045 * G.focal) / d);
      c.beginPath();
      c.moveTo(...proj(X, 0, d));
      c.lineTo(...proj(X, 1.04, d));
      c.stroke();
      c.fillStyle = `rgba(170,212,210,${a})`;
      c.beginPath();
      c.arc(...proj(X, 1.1, d), Math.max(0.8, (0.055 * G.focal) / d), 0, Math.PI * 2);
      c.fill();
    }
  }
  const aEnd = iron(END);
  for (const Y of [1.0, 0.55]) {
    c.strokeStyle = `rgba(175,215,212,${aEnd})`;
    c.lineWidth = Math.max(0.6, (0.03 * G.focal) / END);
    c.beginPath();
    c.moveTo(...proj(-HALF, Y, END));
    c.lineTo(...proj(HALF, Y, END));
    c.stroke();
  }
  const H = G.man.h;
  g = c.createLinearGradient(0, G.vy - H * 0.6, 0, G.deckEnd + H * 1.4);
  g.addColorStop(0, "rgba(60,140,135,0)");
  g.addColorStop(0.45, "rgba(60,140,135,.28)");
  g.addColorStop(1, "rgba(60,140,135,0)");
  c.fillStyle = g;
  c.fillRect(0, G.vy - H * 0.6, w, H * 2.6);
  drawMan(c, G.man.x, G.man.y, H, "#04171a");
  g = c.createRadialGradient(G.vx, G.vy, Math.min(w, h) * 0.2, G.vx, G.vy, Math.max(w, h) * 0.8);
  g.addColorStop(0, "rgba(1,6,7,0)");
  g.addColorStop(1, "rgba(1,6,7,.75)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  g = c.createLinearGradient(0, 0, w * 0.55, h * 0.45);
  g.addColorStop(0, "rgba(1,6,7,.55)");
  g.addColorStop(1, "rgba(1,6,7,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

/** Spray hanging over the boards where the rain lands. */
export function drawSpray(c: CanvasRenderingContext2D, { width: w, height: h }: View): void {
  const g = c.createLinearGradient(0, h * 0.72, 0, h);
  g.addColorStop(0, "rgba(140,200,195,0)");
  g.addColorStop(1, "rgba(140,200,195,0.08)");
  c.fillStyle = g;
  c.fillRect(0, h * 0.72, w, h * 0.28);
}
