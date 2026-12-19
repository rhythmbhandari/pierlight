import { poissonDisc } from "../../math/poisson.js";
import { shuffle, type Random } from "../../math/random.js";

/** Floats per ring: x, y, nearness (0 at the horizon, 1 at the bottom), phase (ms), period (ms). */
export const STRIDE = 5;

/**
 * Rings on the water, placed by Poisson-disc sampling so no two start on top of each other.
 * Sampling happens in "nearness" space and is then squeezed toward the horizon with a power
 * curve, so rings bunch up in the distance the way they do on real water.
 *
 * Points are shuffled after sampling, so any prefix is an even, random subset: drawing fewer
 * rings at lower density never leaves a bare patch.
 */
export class RippleField {
  readonly data: Float32Array;
  readonly capacity: number;
  readonly baseCount: number;
  /** Ring time already folded into the phases (see `rebase`). */
  folded = 0;
  readonly #phase: Float64Array;

  constructor(width: number, top: number, bottom: number, random: Random) {
    const depth = Math.max(1, bottom - top);
    this.baseCount = Math.max(1, Math.round(width / 6));
    const want = this.baseCount * 2;
    // Bridson fills roughly one point per 1.5 r² of area
    const radius = Math.sqrt((width * depth) / (want * 1.5));
    const pts = poissonDisc(width, depth, radius, random);
    const order = shuffle(
      Array.from({ length: pts.length / 2 }, (_, i) => i),
      random,
    ).slice(0, want);
    this.capacity = order.length;
    this.data = new Float32Array(this.capacity * STRIDE);
    this.#phase = new Float64Array(this.capacity);
    order.forEach((p, i) => {
      const near = Math.pow((pts[p * 2 + 1] as number) / depth, 1.5);
      this.data.set(
        [
          pts[p * 2] as number,
          top + 4 + near * (depth - 4),
          near,
          random() * 900,
          380 + random() * 420,
        ],
        i * STRIDE,
      );
      this.#phase[i] = this.data[i * STRIDE + 3] as number;
    });
  }

  /** A ring's progress from 0 (just landed) to 1 (gone) at `clock` ms, in double precision. */
  progress(i: number, clock: number): number {
    const period = this.data[i * STRIDE + 4] as number;
    return ((((clock + (this.#phase[i] as number)) % period) + period) % period) / period;
  }

  /** Same idea as RainField.rebase: keep the GPU's clock small. True when the data changed. */
  rebase(clock: number): boolean {
    if (Math.abs(clock - this.folded) < 1e5) return false;
    for (let i = 0; i < this.capacity; i++) {
      const period = this.data[i * STRIDE + 4] as number;
      this.data[i * STRIDE + 3] =
        ((((this.#phase[i] as number) + clock) % period) + period) % period;
    }
    this.folded = clock;
    return true;
  }

  count(density: number): number {
    return Math.min(this.capacity, Math.round(this.baseCount * density));
  }
}
