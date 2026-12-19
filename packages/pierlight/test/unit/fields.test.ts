import { describe, expect, it } from "vitest";
import { createRandom } from "../../src/math/random.js";
import { RainField, STRIDE, baseCount, MARGIN_TOP } from "../../src/effects/rain/field.js";
import { RippleField, STRIDE as RS } from "../../src/effects/ripples/field.js";

describe("RainField", () => {
  const field = new RainField(1280, 800, createRandom(19, "rain"));

  it("sizes the rain to the view, within bounds", () => {
    expect(baseCount(1280, 800)).toBe(731);
    expect(baseCount(200, 200)).toBe(Math.round(460 * 0.85));
    expect(baseCount(4000, 3000)).toBe(1100);
  });

  it("splits drops into far, main and a few close ones", () => {
    const { far, main, close } = field.bands;
    expect(far.capacity + main.capacity + close.capacity).toBe(731 * 2);
    expect(close.capacity / (far.capacity + main.capacity + close.capacity)).toBeCloseTo(1 / 14, 2);
  });

  it("draws a prefix for lower density", () => {
    expect(field.count("main", 0)).toBe(0);
    expect(field.count("main", 1)).toBe(field.baseCounts.main);
    expect(field.count("main", 2)).toBe(field.bands.main.capacity);
  });

  it("is the same for the same seed", () => {
    const again = new RainField(1280, 800, createRandom(19, "rain"));
    expect(again.bands.main.data).toEqual(field.bands.main.data);
  });

  it("keeps the GPU's sum exact after rebasing", () => {
    const f = new RainField(800, 600, createRandom(2, "rain"));
    const band = f.bands.main;
    const travel = 3_456_789.25; // about an hour of fall
    expect(f.rebase(travel)).toBe(true);
    const local = travel - f.folded;
    for (let i = 0; i < 50; i++) {
      const gpuY0 = band.data[i * STRIDE + 1]!;
      const v = band.data[i * STRIDE + 2]!;
      const gpu = ((((gpuY0 + local * v) % f.span) + f.span) % f.span) - MARGIN_TOP;
      expect(gpu).toBeCloseTo(f.headY(band, i, travel), 2);
    }
    expect(f.rebase(travel + 10)).toBe(false);
  });
});

describe("RippleField", () => {
  const field = new RippleField(1200, 400, 800, createRandom(4, "ripples"));

  it("places about one ring per 6 px of width, with room for density 2", () => {
    expect(field.baseCount).toBe(200);
    expect(field.capacity).toBeGreaterThan(300);
    expect(field.count(1)).toBe(200);
  });

  it("keeps rings on the water", () => {
    for (let i = 0; i < field.capacity; i++) {
      const y = field.data[i * RS + 1]!;
      expect(y).toBeGreaterThanOrEqual(400);
      expect(y).toBeLessThanOrEqual(800);
    }
  });

  it("agrees with itself after rebasing", () => {
    const f = new RippleField(600, 300, 600, createRandom(9, "ripples"));
    const clock = 7_777_777;
    const before = Array.from({ length: 20 }, (_, i) => f.progress(i, clock));
    f.rebase(clock);
    for (let i = 0; i < 20; i++) {
      const phase = f.data[i * RS + 3]!;
      const period = f.data[i * RS + 4]!;
      const gpu = ((((clock - f.folded + phase) % period) + period) % period) / period;
      expect(gpu).toBeCloseTo(before[i]!, 4);
    }
  });
});
