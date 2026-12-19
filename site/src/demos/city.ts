import { createScene, createRandom, type View } from "pierlight";
import { layer } from "pierlight/layer";
import { downpour } from "pierlight/presets";

// A skyline seen through a storm: buildings and their lit windows are one still layer,
// drawn once per resize and set between the far rain and the near rain.
function drawCity(ctx: CanvasRenderingContext2D, { width: w, height: h }: View): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#05080f");
  sky.addColorStop(1, "#1a2236");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const random = createRandom(11, "city");
  for (const [base, shade, scale] of [
    [0.55, "#0c111c", 0.7],
    [0.68, "#080b13", 1],
  ] as const) {
    let x = -20;
    while (x < w) {
      const bw = (40 + random() * 90) * scale;
      const top = h * (base - random() * 0.3 * scale);
      ctx.fillStyle = shade;
      ctx.fillRect(x, top, bw, h - top);
      for (let wy = top + 10; wy < h - 12; wy += 14 * scale) {
        for (let wx = x + 6; wx < x + bw - 8; wx += 11 * scale) {
          if (random() > 0.78) {
            ctx.fillStyle = `rgba(255, ${190 + random() * 50}, 120, ${0.25 + random() * 0.5})`;
            ctx.fillRect(wx, wy, 4 * scale, 6 * scale);
          }
        }
      }
      x += bw + 2;
    }
  }
}

const preset = downpour({
  avoid: ["h1"],
  rain: { color: "rgb(200, 210, 235)" },
  fog: { color: "rgb(90, 100, 130)", y: 0.55 },
  ripples: { top: 0.92, color: "rgb(200, 210, 235)" },
});

createScene("#city", {
  ...preset,
  effects: [layer({ name: "city", depth: 0, draw: drawCity }), ...(preset.effects ?? [])],
  alt: "A city skyline at night through heavy rain.",
});
