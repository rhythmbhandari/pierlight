import { r2 } from "../../math/sequence.js";
import type { Random } from "../../math/random.js";

export const DEPTHS = ["far", "main", "close"] as const;
export type RainDepthName = (typeof DEPTHS)[number];

/** Per depth: base fall speed (px/ms), streak length (px) and its random extra, line width (px). */
export const STYLE = {
  far: { speed: 0.9, length: 9, lengthVar: 8, width: 0.6, alpha: [0.05, 0.08, 0.11] },
  main: { speed: 1.35, length: 20, lengthVar: 16, width: 0.9, alpha: [0.09, 0.13, 0.18] },
  close: { speed: 2.1, length: 46, lengthVar: 34, width: 1.6, alpha: [0.1, 0.15, 0.2] },
} as const;

/** Floats per drop in `data`: x0, y0, speed, length, alpha. */
export const STRIDE = 5;
/** How far above the top drops start, and below the bottom they leave, so streaks enter and exit whole. */
export const MARGIN_TOP = 80;
export const MARGIN_BOTTOM = 40;
/** Extra width each side, so slanted rain still covers the corners. */
export const MARGIN_SIDE = 150;

/** The drops of one depth, stored contiguously so a prefix of them can be drawn in one call. */
export interface RainBand {
  readonly name: RainDepthName;
  /** x0, y0, speed, length, alpha for each drop. y0 here is already rebased for the GPU. */
  readonly data: Float32Array;
  /** The original start heights, kept in double precision for exact rebasing. */
  readonly origin: Float64Array;
  readonly capacity: number;
}

/**
 * How many drops the whole view holds at density 1: one per 1,400 px², kept between 460 and
 * 1,100 so phones still read as rain and 4K screens don't drown, and 15% fewer on narrow screens.
 */
export function baseCount(width: number, height: number): number {
  const n = Math.min(1100, Math.max(460, (width * height) / 1400));
  return Math.round(n * (width < 600 ? 0.85 : 1));
}

/** Room for density 2 (twice the base), so density changes never rebuild anything. */
export const CAPACITY_FACTOR = 2;

/**
 * The rain for one view size. Positions come from the R2 low-discrepancy sequence, so the
 * first N drops of each depth cover the view evenly for any N. Every 14th drop is close and the
 * rest alternate far and main, which keeps each depth evenly spread too.
 */
export class RainField {
  readonly bands: Record<RainDepthName, RainBand>;
  readonly span: number;
  readonly baseCounts: Record<RainDepthName, number>;
  /** The travel already folded into each band's y0 (see `rebase`). */
  folded = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    random: Random,
  ) {
    this.span = height + MARGIN_TOP + MARGIN_BOTTOM;
    const total = baseCount(width, height) * CAPACITY_FACTOR;
    const points = r2(total, random);
    const lists: Record<RainDepthName, number[]> = { far: [], main: [], close: [] };
    for (let i = 0; i < total; i++) {
      const name: RainDepthName = i % 14 === 0 ? "close" : i % 2 ? "main" : "far";
      const s = STYLE[name];
      const shade = i % 3;
      lists[name].push(
        (points[i * 2] as number) * (width + MARGIN_SIDE * 2) - MARGIN_SIDE,
        (points[i * 2 + 1] as number) * this.span,
        s.speed + random() * 0.35,
        s.length + random() * s.lengthVar,
        s.alpha[shade] as number,
      );
    }
    const band = (name: RainDepthName): RainBand => {
      const data = Float32Array.from(lists[name]);
      const capacity = data.length / STRIDE;
      const origin = new Float64Array(capacity);
      for (let i = 0; i < capacity; i++) origin[i] = lists[name][i * STRIDE + 1] as number;
      return { name, data, origin, capacity };
    };
    this.bands = { far: band("far"), main: band("main"), close: band("close") };
    this.baseCounts = {
      far: Math.round(this.bands.far.capacity / CAPACITY_FACTOR),
      main: Math.round(this.bands.main.capacity / CAPACITY_FACTOR),
      close: Math.round(this.bands.close.capacity / CAPACITY_FACTOR),
    };
  }

  /** How many drops of a depth to draw. */
  count(name: RainDepthName, density: number): number {
    return Math.min(this.bands[name].capacity, Math.round(this.baseCounts[name] * density));
  }

  /**
   * Where a drop's head is after `travel` (px of fall at speed 1), in double precision.
   * Canvas2D uses this every frame; the GPU does the same sum in single precision.
   */
  headY(band: RainBand, i: number, travel: number): number {
    const v = band.data[i * STRIDE + 2] as number;
    return (((band.origin[i] as number) + travel * v) % this.span) - MARGIN_TOP;
  }

  /**
   * Floats lose sub-pixel precision past about 2^24, and travel only grows. Every so often the
   * travel so far is folded into the start heights (in double precision) and the GPU's travel
   * starts again from zero. Returns true when the data changed and needs uploading.
   */
  rebase(travel: number): boolean {
    if (Math.abs(travel - this.folded) < 1e5) return false;
    for (const name of DEPTHS) {
      const b = this.bands[name];
      for (let i = 0; i < b.capacity; i++) {
        const v = b.data[i * STRIDE + 2] as number;
        b.data[i * STRIDE + 1] = ((b.origin[i] as number) + travel * v) % this.span;
      }
    }
    this.folded = travel;
    return true;
  }
}
