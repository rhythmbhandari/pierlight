import { describe, expect, it } from "vitest";
import { light } from "../../src/effects/light/index.js";
import { rain } from "../../src/effects/rain/index.js";
import { fog } from "../../src/effects/fog/index.js";
import { ripples } from "../../src/effects/ripples/index.js";
import { greenLight } from "../../src/presets/index.js";
import type { Frame } from "../../src/types.js";

const frame = (time: number, still = false): Frame => ({
  time,
  still,
  view: { width: 1000, height: 600, pixelRatio: 1 },
  zones: [],
  detail: 1,
});

describe("options", () => {
  it("rejects out-of-range values with a readable message", () => {
    expect(() => rain({ density: 5 })).toThrow("rain.density must be between 0 and 2, got 5");
    expect(() => fog({ color: "" })).toThrow("fog.color must be a CSS colour");
    expect(() => ripples({ top: 0.8, bottom: 0.5 })).toThrow("must be below");
  });

  it("refuses a light that could flash", () => {
    expect(() => light({ period: 200 })).toThrow("light.period must be between 1000");
  });

  it("merges nested options", () => {
    const r = rain({ close: { enabled: false } });
    expect(r.options.close).toEqual({ enabled: false, avoid: true });
  });

  it("names effects by kind unless told otherwise", () => {
    expect(fog().name).toBe("fog");
    expect(fog({ name: "lowFog" }).name).toBe("lowFog");
  });
});

describe("light", () => {
  it("blinks through its envelope and is fully on when still", () => {
    const l = light();
    l.layout(frame(0).view);
    l.tick(frame(0));
    expect(l.state.level).toBeCloseTo(0.14);
    l.tick(frame(5200 * 0.4));
    expect(l.state.level).toBeCloseTo(1);
    l.tick(frame(0, true));
    expect(l.state.level).toBe(1);
  });

  it("reports its position in pixels", () => {
    const l = light({ x: 0.5, y: 0.25 });
    l.layout(frame(0).view);
    l.tick(frame(0));
    expect(l.state).toMatchObject({ x: 500, y: 150 });
  });
});

describe("presets", () => {
  it("builds the green light scene in depth order", () => {
    const { effects = [] } = greenLight({ rain: { density: 0.5 } });
    expect(effects.map((e) => e.name)).toEqual(["fog", "light", "rain", "ripples", "lowFog"]);
    const rainEffect = effects[2] as ReturnType<typeof rain>;
    expect(rainEffect.options.density).toBe(0.5);
  });
});
