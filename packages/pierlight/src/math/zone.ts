import { smoothstep } from "./ease.js";

/** A rectangle the near rain avoids, in CSS pixels of the canvas. */
export interface Zone {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Corner radius. */
  readonly radius: number;
  /** How far outside the rectangle the rain takes to come back to full strength. */
  readonly feather: number;
  /** How much rain is left inside: 0 is none, 1 is untouched. */
  readonly keep: number;
}

/** Signed distance from a point to a rounded rectangle: negative inside (Inigo Quilez). */
export function roundedRectDistance(px: number, py: number, z: Zone): number {
  const hw = z.width / 2;
  const hh = z.height / 2;
  const r = Math.min(z.radius, hw, hh);
  const qx = Math.abs(px - (z.x + hw)) - hw + r;
  const qy = Math.abs(py - (z.y + hh)) - hh + r;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - r;
}

/** How much rain survives at a point, 0 to 1, across all zones. The shaders use the same formula. */
export function zoneMask(px: number, py: number, zones: readonly Zone[]): number {
  let m = 1;
  for (const z of zones) {
    const fade = smoothstep(-z.feather * 0.5, z.feather, roundedRectDistance(px, py, z));
    m = Math.min(m, z.keep + (1 - z.keep) * fade);
  }
  return m;
}
