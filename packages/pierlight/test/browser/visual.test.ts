import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createScene } from "../../src/core/scene.js";
import { greenLight, downpour, mist } from "../../src/presets/index.js";
import { cleanup, host } from "./helpers.js";

afterEach(cleanup);

const presets = { "green-light": greenLight, downpour, mist };

/**
 * A fixed seed and time make every frame reproducible, so each preset is compared against a
 * stored picture on both renderers. WebGL runs on SwiftShader, a software GPU, for stable output.
 */
describe.each(["webgl2", "canvas2d"] as const)("%s", (renderer) => {
  it.each(Object.keys(presets) as (keyof typeof presets)[])("%s", async (name) => {
    const el = host(480, 300);
    const scene = createScene(el, {
      ...presets[name](),
      renderer,
      seed: 3,
      motion: "reduced",
      maxPixelRatio: 1,
    });
    await scene.ready;
    scene.renderAt(2600);
    await expect.element(page.getByTestId("host")).toMatchScreenshot(`${name}-${renderer}`, {
      comparatorOptions: { allowedMismatchedPixelRatio: 0.01, threshold: 0.2 },
    });
    scene.destroy();
  });
});
