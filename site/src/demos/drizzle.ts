import { createScene } from "pierlight";
import { drizzle } from "pierlight/presets";

// A product page with weather behind its hero. A light theme needs darker rain.
createScene(
  "#hero",
  drizzle({
    avoid: [{ element: ".copy", padding: 24, keep: 0.15 }],
    rain: { color: "rgb(70, 90, 110)", opacity: 1.6 },
    fog: { color: "rgb(255, 255, 255)", opacity: 0.35 },
    ripples: { color: "rgb(70, 90, 110)", top: 0.75 },
  }),
);
