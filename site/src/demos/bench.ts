import { createScene } from "pierlight";
import { greenLight } from "pierlight/presets";

// Runs the full green light preset uncapped and reports what it costs. Add ?renderer=canvas2d
// to compare backends, ?quality=0 to pin the best quality.
const params = new URLSearchParams(location.search);
const scene = createScene("#bench", {
  ...greenLight({ rain: { density: Number(params.get("density") ?? 1) } }),
  renderer: params.get("renderer") === "canvas2d" ? "canvas2d" : "auto",
  fps: Number(params.get("fps") ?? 60),
  quality: params.has("quality") ? Number(params.get("quality")) : "auto",
  idleAfter: Number.MAX_SAFE_INTEGER,
  motion: "full",
});
const hud = document.querySelector<HTMLPreElement>("#hud")!;
const samples: number[] = [];
setInterval(() => {
  const s = scene.stats;
  samples.push(s.drawMs);
  if (samples.length > 60) samples.shift();
  const sorted = [...samples].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  hud.textContent = [
    `renderer   ${scene.renderer ?? "starting"}`,
    `fps        ${s.fps.toFixed(1)}`,
    `draw (CPU) ${s.drawMs.toFixed(2)} ms   p95 ${p95.toFixed(2)} ms`,
    `quality    ${s.quality}   pixel ratio ${s.pixelRatio.toFixed(2)}`,
  ].join("\n");
  Object.assign(window, { benchResult: { ...s, p95, renderer: scene.renderer } });
}, 250);
