import { afterEach, describe, expect, it, vi } from "vitest";
import { createScene } from "../../src/core/scene.js";
import { rain } from "../../src/effects/rain/index.js";
import { light, type Light } from "../../src/effects/light/index.js";
import { fog } from "../../src/effects/fog/index.js";
import { layer } from "../../src/effects/layer/index.js";
import { alphaIn, cleanup, environment, host, nextFrame } from "./helpers.js";

afterEach(cleanup);

describe.each(["webgl2", "canvas2d"] as const)("scene on %s", (renderer) => {
  it("starts, draws and reports its renderer", async () => {
    const scene = createScene(host(), {
      renderer,
      effects: [rain()],
      environment: environment(true),
    });
    await scene.ready;
    expect(scene.renderer).toBe(renderer);
    expect(scene.canvas.width).toBeGreaterThan(0);
    scene.renderAt(1000);
    expect(alphaIn(scene.canvas, 0, 0, scene.canvas.width, scene.canvas.height)).toBeGreaterThan(0);
    scene.destroy();
  });

  it("gives the same picture for the same seed and time", async () => {
    const shot = async (seed: number) => {
      const scene = createScene(host(), {
        renderer,
        seed,
        effects: [rain(), fog()],
        motion: "reduced",
      });
      await scene.ready;
      scene.renderAt(4321);
      const url = scene.canvas.toDataURL();
      scene.destroy();
      return url;
    };
    const a = await shot(5);
    expect(await shot(5)).toBe(a);
    expect(await shot(6)).not.toBe(a);
  });

  it("keeps near rain off the avoid elements", async () => {
    const el = host(400, 300);
    const words = document.createElement("p");
    words.style.cssText =
      "position:absolute;left:150px;top:100px;width:100px;height:100px;margin:0";
    el.append(words);
    const scene = createScene(el, {
      renderer,
      effects: [rain({ density: 2, far: { enabled: false, avoid: false } })],
      avoid: [{ element: words, padding: 0, feather: 1, keep: 0 }],
      maxPixelRatio: 1,
      motion: "reduced",
    });
    await scene.ready;
    scene.renderAt(2000);
    // Canvas2D samples the mask once per streak, so an edge drop may poke a pixel in
    expect(alphaIn(scene.canvas, 165, 115, 70, 70)).toBeLessThan(0.001);
    expect(alphaIn(scene.canvas, 10, 10, 120, 80)).toBeGreaterThan(0);
    scene.destroy();
  });

  it("puts custom layers at their depth", async () => {
    const order: string[] = [];
    const scene = createScene(host(), {
      renderer,
      motion: "reduced",
      effects: [
        layer({ name: "front", depth: 500, draw: () => void order.push("front") }),
        layer({ name: "back", depth: 0, draw: () => void order.push("back") }),
      ],
    });
    await scene.ready;
    expect(order.slice(0, 2)).toEqual(["back", "front"]);
    scene.destroy();
  });
});

describe("scene", () => {
  it("draws once and stays idle when motion is reduced", async () => {
    const env = environment(true);
    const scene = createScene(host(), { effects: [rain()], environment: env });
    await scene.ready;
    for (let i = 0; i < 3; i++) await nextFrame(); // the first resize may ask for one redraw
    const before = env.frames;
    for (let i = 0; i < 5; i++) await nextFrame();
    expect(env.frames).toBe(before);
    scene.destroy();
  });

  it("animates when motion is allowed, and stops on pause", async () => {
    const env = environment(false);
    const scene = createScene(host(), { effects: [rain()], environment: env, fps: 60 });
    await scene.ready;
    const start = env.frames;
    for (let i = 0; i < 5; i++) await nextFrame();
    expect(env.frames).toBeGreaterThan(start);
    scene.pause();
    expect(scene.paused).toBe(true);
    const paused = env.frames;
    for (let i = 0; i < 5; i++) await nextFrame();
    expect(env.frames - paused).toBeLessThanOrEqual(2);
    scene.destroy();
  });

  it("tells the page where the light is and how bright", async () => {
    const el = host(400, 200);
    const scene = createScene(el, { effects: [light({ x: 0.5, y: 0.5 })], motion: "reduced" });
    const seen = vi.fn();
    scene.on("light", seen);
    await scene.ready;
    expect(seen).toHaveBeenCalledWith({ level: 1, x: 200, y: 100 });
    expect(el.style.getPropertyValue("--pierlight-level")).toBe("1.000");
    scene.destroy();
  });

  it("changes options live, and glides them", async () => {
    const scene = createScene(host(), { effects: [light()], motion: "reduced" });
    await scene.ready;
    scene.set({ light: { intensity: 0.5 } });
    expect(scene.effect<Light>("light")?.options.intensity).toBe(0.5);
    scene.set({ light: { intensity: 1 } }, { duration: 200 });
    const mid = scene.effect<Light>("light")?.options.intensity ?? 0;
    expect(mid).toBeLessThan(1);
    await new Promise((r) => setTimeout(r, 260));
    expect(scene.effect<Light>("light")?.options.intensity).toBe(1);
    scene.destroy();
  });

  it("explains mistakes", async () => {
    const scene = createScene(host(), { effects: [rain()], motion: "reduced" });
    expect(() => scene.set({ snow: { density: 1 } })).toThrow('no setting or effect named "snow"');
    expect(() => scene.set({ fps: 0 })).toThrow("fps must be between 1 and 240");
    expect(() => createScene(host(), { effects: [fog(), fog()] })).toThrow(
      'two effects are named "fog"',
    );
    scene.destroy();
  });

  it("cleans up after itself", async () => {
    const el = host();
    const scene = createScene(el, { effects: [rain()] });
    await scene.ready;
    scene.destroy();
    expect(el.querySelector("canvas")).toBeNull();
  });

  it("survives losing the WebGL context", async () => {
    const scene = createScene(host(), { effects: [rain()], renderer: "webgl2", motion: "reduced" });
    await scene.ready;
    const gl = scene.canvas.getContext("webgl2") as WebGL2RenderingContext;
    const ext = gl.getExtension("WEBGL_lose_context");
    expect(ext).toBeTruthy();
    const lost = new Promise((r) => scene.on("contextlost", r));
    const restored = new Promise((r) => scene.on("contextrestored", r));
    ext?.loseContext();
    await lost;
    await new Promise((r) => setTimeout(r, 50));
    ext?.restoreContext();
    await restored;
    scene.renderAt(800);
    expect(alphaIn(scene.canvas, 0, 0, scene.canvas.width, scene.canvas.height)).toBeGreaterThan(0);
    scene.destroy();
  });
});
