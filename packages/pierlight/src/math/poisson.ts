import type { Random } from "./random.js";

/**
 * Bridson's Poisson-disc sampling ("Fast Poisson Disk Sampling in Arbitrary Dimensions", 2007).
 * Every point is at least `radius` from every other, and the whole area fills in O(n) using a
 * background grid with one point per cell. Returns flat [x0, y0, x1, y1, ...] in [0, width) x [0, height).
 */
export function poissonDisc(
  width: number,
  height: number,
  radius: number,
  random: Random,
  tries = 30,
): Float64Array {
  if (!(width > 0 && height > 0 && radius > 0)) return new Float64Array(0);
  const cell = radius / Math.SQRT2;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const grid = new Int32Array(cols * rows).fill(-1);
  const points: number[] = [];
  const active: number[] = [];
  const r2 = radius * radius;

  const add = (x: number, y: number) => {
    const index = points.length / 2;
    points.push(x, y);
    active.push(index);
    grid[Math.floor(y / cell) * cols + Math.floor(x / cell)] = index;
  };

  const farEnough = (x: number, y: number) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    const x0 = Math.max(0, cx - 2);
    const x1 = Math.min(cols - 1, cx + 2);
    const y0 = Math.max(0, cy - 2);
    const y1 = Math.min(rows - 1, cy + 2);
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const p = grid[gy * cols + gx] as number;
        if (p < 0) continue;
        const dx = (points[p * 2] as number) - x;
        const dy = (points[p * 2 + 1] as number) - y;
        if (dx * dx + dy * dy < r2) return false;
      }
    }
    return true;
  };

  add(random() * width, random() * height);
  while (active.length) {
    const slot = Math.floor(random() * active.length);
    const p = active[slot] as number;
    const px = points[p * 2] as number;
    const py = points[p * 2 + 1] as number;
    let placed = false;
    for (let k = 0; k < tries; k++) {
      // uniform over the annulus [r, 2r]: sqrt keeps area density even
      const angle = random() * Math.PI * 2;
      const dist = radius * Math.sqrt(1 + 3 * random());
      const x = px + Math.cos(angle) * dist;
      const y = py + Math.sin(angle) * dist;
      if (x < 0 || y < 0 || x >= width || y >= height || !farEnough(x, y)) continue;
      add(x, y);
      placed = true;
      break;
    }
    if (!placed) {
      active[slot] = active[active.length - 1] as number;
      active.pop();
    }
  }
  return Float64Array.from(points);
}
