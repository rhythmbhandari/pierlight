import { createScene, type View } from "pierlight";
import { layer } from "pierlight/layer";
import { greenLight } from "pierlight/presets";
import { drawBackdrop, drawPier, drawSpray, geometry } from "./pier.js";

const params = new URLSearchParams(location.search);
const renderer = params.get("renderer") === "canvas2d" ? "canvas2d" : "auto";
const preset = greenLight({
  avoid: [".words"],
  alt: "Night, heavy rain and fog. A man stands at the end of a long pier, facing a green light blinking slowly across the water.",
  renderer,
});

// The scenery is drawn by three layers between the weather's own. The light sits where the
// pier's perspective puts it, so it moves with every resize.
const place = (view: View) => {
  const g = geometry(view);
  scene.set({
    light: {
      x: g.light.x / view.width,
      y: g.light.y / view.height,
      size: g.light.size,
      reflection: { y: g.deckEnd / view.height },
    },
    ripples: { top: g.vy / view.height },
    fog: { y: g.vy / view.height },
    lowFog: { y: (g.deckEnd + (view.height - g.deckEnd) * 0.35) / view.height },
  });
};

const scene = createScene("#lake", {
  ...preset,
  seed: Number(params.get("seed") ?? 19),
  ...(params.has("still") && { motion: "reduced" as const }),
  effects: [
    layer({ name: "backdrop", depth: 0, draw: drawBackdrop }),
    ...(preset.effects ?? []),
    layer({ name: "pier", depth: 145, draw: drawPier }),
    layer({ name: "spray", depth: 310, draw: drawSpray }),
  ],
});

scene.on("resize", place);

const button = document.querySelector<HTMLButtonElement>("#light");
scene.on("light", ({ x, y }) => {
  if (button) button.style.translate = `${x}px ${y}px`;
});
button?.addEventListener("pointerenter", () =>
  scene.set({ light: { boost: 1 } }, { duration: 400 }),
);
button?.addEventListener("pointerleave", () =>
  scene.set({ light: { boost: 0 } }, { duration: 600 }),
);

const t = params.get("t");
if (t !== null) {
  void scene.ready.then(() => {
    scene.pause();
    scene.renderAt(Number(t));
    document.documentElement.dataset.ready = scene.renderer ?? "";
  });
}
Object.assign(window, { scene });
