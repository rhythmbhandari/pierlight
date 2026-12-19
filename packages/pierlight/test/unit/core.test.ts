import { describe, expect, it, vi } from "vitest";
import { Tunable } from "../../src/core/tunable.js";
import { QualityController, LADDER } from "../../src/core/quality.js";
import { Pacer } from "../../src/core/scheduler.js";
import { Travel } from "../../src/core/travel.js";
import { Emitter } from "../../src/core/events.js";

describe("Tunable", () => {
  const defaults = { density: 1, color: "#000000", nested: { a: 1, b: 2 }, keys: [1, 2] };

  it("merges a patch over the defaults without touching them", () => {
    const t = new Tunable(defaults, { nested: { b: 5 } });
    expect(t.get(0)).toEqual({
      density: 1,
      color: "#000000",
      nested: { a: 1, b: 5 },
      keys: [1, 2],
    });
    expect(defaults.nested.b).toBe(2);
  });

  it("returns the same object while nothing glides", () => {
    const t = new Tunable(defaults, undefined);
    expect(t.get(0)).toBe(t.get(100));
  });

  it("glides numbers and colours, then settles", () => {
    const t = new Tunable(defaults, undefined);
    t.set({ density: 0, color: "#ffffff" }, 0, { duration: 1000, easing: "linear" });
    expect(t.get(500).density).toBeCloseTo(0.5);
    expect(t.get(500).color).toBe("rgba(128,128,128,1)");
    expect(t.gliding).toBe(true);
    expect(t.get(1000).density).toBe(0);
    expect(t.gliding).toBe(false);
  });

  it("starts a new glide from wherever the old one had got to", () => {
    const t = new Tunable(defaults, undefined);
    t.set({ density: 0 }, 0, { duration: 1000, easing: "linear" });
    t.set({ density: 2 }, 500, { duration: 1000, easing: "linear" });
    expect(t.get(500).density).toBeCloseTo(0.5);
    expect(t.get(1000).density).toBeCloseTo(1.25);
    expect(t.get(1500).density).toBe(2);
  });

  it("switches arrays and strings at once", () => {
    const t = new Tunable(defaults, undefined);
    t.set({ keys: [9] }, 0, { duration: 1000 });
    expect(t.get(1).keys).toEqual([9]);
  });

  it("validates every change", () => {
    const check = vi.fn((o: typeof defaults) => {
      if (o.density > 2) throw new RangeError("too much");
    });
    const t = new Tunable(defaults, undefined, check);
    expect(() => t.set({ density: 5 }, 0)).toThrow("too much");
    expect(t.get(0).density).toBe(1);
  });
});

describe("QualityController", () => {
  it("steps down when frames run late and back up after a long calm", () => {
    const changes: number[] = [];
    const q = new QualityController((_, i) => changes.push(i), { window: 10, calmFrames: 50 });
    for (let i = 0; i < 40; i++) q.sample(70, 33);
    expect(q.index).toBeGreaterThan(0);
    const low = q.index;
    let calm = 0;
    while (q.index === low && calm < 1000) {
      q.sample(33, 33);
      calm++;
    }
    expect(q.index).toBe(low - 1);
    // never sooner than the watch window plus the calm stretch
    expect(calm).toBeGreaterThanOrEqual(10 + 49);
    expect(calm).toBeLessThan(150);
    expect(changes[0]).toBe(1);
  });

  it("ignores a single hiccup", () => {
    const q = new QualityController(() => {}, { window: 10 });
    for (let i = 0; i < 100; i++) q.sample(i === 50 ? 500 : 33, 33);
    expect(q.index).toBe(0);
  });

  it("holds a pinned level", () => {
    const q = new QualityController(() => {});
    q.pin(3);
    for (let i = 0; i < 500; i++) q.sample(500, 33);
    expect(q.level).toBe(LADDER[3]);
  });
});

describe("Pacer", () => {
  it("draws every other frame for 30 fps on a 60 Hz display", () => {
    const p = new Pacer();
    const drawn = Array.from({ length: 60 }, (_, i) => p.due(i * (1000 / 60), 30)).filter(Boolean);
    expect(drawn.length).toBe(30);
  });

  it("keeps the rate on a jittery 60 Hz display", () => {
    const p = new Pacer();
    let n = 0;
    for (let i = 0; i < 600; i++) if (p.due(i * 16.667 + (i % 3) - 1, 30)) n++;
    expect(n).toBeGreaterThanOrEqual(295);
    expect(n).toBeLessThanOrEqual(305);
  });

  it("skips ahead after a stall instead of bursting", () => {
    const p = new Pacer();
    p.due(0, 30);
    expect(p.due(5000, 30)).toBe(true);
    expect(p.due(5016, 30)).toBe(false);
  });
});

describe("Travel", () => {
  it("integrates a changing rate smoothly", () => {
    const t = new Travel();
    expect(t.advance(1000, 1)).toBe(1000);
    expect(t.advance(1100, 2)).toBe(1200);
  });

  it("recomputes from scratch after a jump in time", () => {
    const t = new Travel();
    t.advance(0, 1);
    expect(t.advance(10_000, 2)).toBe(20_000);
    expect(t.advance(5_000, 2)).toBe(10_000);
  });
});

describe("Emitter", () => {
  it("delivers to listeners until they unsubscribe", () => {
    const e = new Emitter<{ ping: number }>();
    const fn = vi.fn();
    const off = e.on("ping", fn);
    e.emit("ping", 1);
    off();
    e.emit("ping", 2);
    expect(fn).toHaveBeenCalledOnce();
    expect(fn).toHaveBeenCalledWith(1);
  });
});
