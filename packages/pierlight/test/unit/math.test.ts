import { describe, expect, it } from "vitest";
import { createRandom, shuffle } from "../../src/math/random.js";
import { r2 } from "../../src/math/sequence.js";
import { poissonDisc } from "../../src/math/poisson.js";
import { envelope } from "../../src/math/envelope.js";
import { parseColor } from "../../src/math/color.js";
import { roundedRectDistance, zoneMask, type Zone } from "../../src/math/zone.js";

describe("createRandom", () => {
  it("repeats for the same seed and stream", () => {
    const a = createRandom(7, "rain");
    const b = createRandom(7, "rain");
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b));
  });

  it("gives independent streams per name and per seed", () => {
    const first = (seed: number, stream: string) => createRandom(seed, stream)();
    expect(first(7, "rain")).not.toBe(first(7, "fog"));
    expect(first(7, "rain")).not.toBe(first(8, "rain"));
  });

  it("stays in [0, 1) with a sensible mean", () => {
    const r = createRandom(1);
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      sum += x;
    }
    expect(sum / 20000).toBeCloseTo(0.5, 1);
  });

  it("shuffles without losing anything", () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    expect([...shuffle([...items], createRandom(3))].sort((a, b) => a - b)).toEqual(items);
  });
});

describe("r2", () => {
  /** Largest number of points in any one cell of a k by k grid. */
  const crowding = (pts: Float64Array, n: number, k: number) => {
    const cells = new Uint32Array(k * k);
    for (let i = 0; i < n; i++)
      cells[Math.floor(pts[i * 2]! * k) * k + Math.floor(pts[i * 2 + 1]! * k)]!++;
    return Math.max(...cells);
  };

  it("spreads every prefix evenly, unlike plain random", () => {
    const pts = r2(4000, createRandom(1));
    for (const n of [100, 400, 1600, 4000]) {
      const k = Math.round(Math.sqrt(n / 4)); // about four points per cell on average
      expect(crowding(pts, n, k)).toBeLessThanOrEqual(8);
    }
    const random = createRandom(1);
    const plain = Float64Array.from({ length: 3200 }, random);
    expect(crowding(plain, 1600, 20)).toBeGreaterThan(crowding(pts, 1600, 20));
  });
});

describe("poissonDisc", () => {
  it("keeps every pair at least the radius apart and fills the area", () => {
    const r = 12;
    const pts = poissonDisc(300, 200, r, createRandom(5));
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const d = Math.hypot(pts[i * 2]! - pts[j * 2]!, pts[i * 2 + 1]! - pts[j * 2 + 1]!);
        expect(d).toBeGreaterThanOrEqual(r);
      }
    }
    // a maximal disc packing holds well over a quarter of the hexagonal limit
    expect(n).toBeGreaterThan((300 * 200) / (r * r) / 2);
  });

  it("returns nothing for an empty area", () => {
    expect(poissonDisc(0, 100, 5, createRandom(1)).length).toBe(0);
  });
});

describe("envelope", () => {
  const blink = envelope([
    [0, 0.14],
    [0.12, 1],
    [0.62, 1],
    [0.78, 0.14],
  ]);

  it("passes through every key", () => {
    expect(blink(0)).toBeCloseTo(0.14);
    expect(blink(0.12)).toBeCloseTo(1);
    expect(blink(0.4)).toBeCloseTo(1);
    expect(blink(0.78)).toBeCloseTo(0.14);
    expect(blink(0.9)).toBeCloseTo(0.14);
  });

  it("is continuous and wraps", () => {
    for (let p = 0; p < 2; p += 0.001)
      expect(Math.abs(blink(p + 0.001) - blink(p))).toBeLessThan(0.02);
    expect(blink(1.3)).toBeCloseTo(blink(0.3));
    expect(blink(-0.7)).toBeCloseTo(blink(0.3));
  });

  it("eases between keys", () => {
    expect(blink(0.06)).toBeCloseTo((0.14 + 1) / 2);
    expect(blink(0.03)).toBeLessThan(0.14 + (1 - 0.14) * 0.25);
  });

  it("is constant without keys", () => {
    expect(envelope([])(0.3)).toBe(1);
  });
});

describe("parseColor", () => {
  it("reads hex and rgb forms", () => {
    expect(parseColor("#ff0000")).toEqual([1, 0, 0, 1]);
    expect(parseColor("#0f08")).toEqual([0, 1, 0, 0x88 / 255]);
    expect(parseColor("rgb(0, 51, 255)")).toEqual([0, 0.2, 1, 1]);
    expect(parseColor("rgba(0 0 0 / 50%)")).toEqual([0, 0, 0, 0.5]);
  });
});

describe("zones", () => {
  const z: Zone = { x: 100, y: 100, width: 200, height: 100, radius: 20, feather: 40, keep: 0 };

  it("measures signed distance to a rounded rectangle", () => {
    expect(roundedRectDistance(200, 150, z)).toBeCloseTo(-50);
    expect(roundedRectDistance(350, 150, z)).toBeCloseTo(50);
    expect(roundedRectDistance(200, 60, z)).toBeCloseTo(40);
  });

  it("clears the inside and leaves the outside alone", () => {
    expect(zoneMask(200, 150, [z])).toBe(0);
    expect(zoneMask(600, 150, [z])).toBe(1);
    const edge = zoneMask(320, 150, [z]);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(1);
    expect(zoneMask(200, 150, [{ ...z, keep: 0.3 }])).toBeCloseTo(0.3);
  });
});
