import { createScene, type View } from "pierlight";
import { layer } from "pierlight/layer";
import { mist } from "pierlight/presets";

// Ridges fading into distance, with fog banks drifting between them.
function ridge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  y: number,
  amp: number,
  color: string,
  seed: number,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const t = x / w;
    const v =
      Math.sin(t * 7 + seed) * 0.5 +
      Math.sin(t * 17 + seed * 2) * 0.25 +
      Math.sin(t * 41 + seed * 3) * 0.1;
    ctx.lineTo(x, h * y - v * amp);
  }
  ctx.lineTo(w, h);
  ctx.fill();
}

const back = (ctx: CanvasRenderingContext2D, { width: w, height: h }: View) => {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0d1a24");
  sky.addColorStop(1, "#3b5260");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ridge(ctx, w, h, 0.5, 60, "#2a3d49", 1);
};
const front = (ctx: CanvasRenderingContext2D, { width: w, height: h }: View) => {
  ridge(ctx, w, h, 0.68, 70, "#16232c", 4);
  ridge(ctx, w, h, 0.86, 50, "#0a1117", 7);
};

const preset = mist({
  fog: { color: "rgb(190, 205, 215)", y: 0.5 },
  lowFog: { color: "rgb(170, 190, 200)", y: 0.75 },
});
createScene("#hills", {
  ...preset,
  // depth decides the order, so the ridges can simply be added to the preset's fog banks
  effects: [
    layer({ name: "far", depth: 0, draw: back }),
    layer({ name: "near", depth: 200, draw: front }),
    ...(preset.effects ?? []),
  ],
  alt: "Mountain ridges in drifting fog.",
});
