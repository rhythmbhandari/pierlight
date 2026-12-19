import type { Random } from "./random.js";

// The plastic number: the 2D analogue of the golden ratio. Martin Roberts' R2 sequence steps by
// its inverse powers and gives the most even 2D coverage of any additive recurrence.
const G = 1.324717957244746;
const A1 = 1 / G;
const A2 = 1 / (G * G);

/**
 * Fills `out` with the first `count` points of the R2 sequence, shifted by a seeded random
 * offset (a Cranley-Patterson rotation) so different seeds give different but equally even sets.
 *
 * Every prefix of the sequence is itself evenly spread, so drawing only the first N points
 * gives an even pattern for any N. That is what lets density change without rebuilding.
 */
export function r2(count: number, random: Random, out = new Float64Array(count * 2)): Float64Array {
  const ox = random();
  const oy = random();
  for (let i = 0; i < count; i++) {
    out[i * 2] = (ox + A1 * (i + 1)) % 1;
    out[i * 2 + 1] = (oy + A2 * (i + 1)) % 1;
  }
  return out;
}
