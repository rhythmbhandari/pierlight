---
title: How it works
description: The architecture and the algorithms behind each effect.
---

## Shape of the code

```
createScene ──> Scene ──> Effects (rain, fog, light, ripples, your own)
                  │            │
                  │            └── draw only through ──> Renderer: WebGL2 or Canvas2D
                  ├── FrameLoop and Pacer (one rAF per page, steady frame rate, idle)
                  ├── QualityController (late-frame average, hysteresis)
                  ├── ZoneTracker (avoid elements as rectangles)
                  └── Environment (clock, frames, preferences; fakeable in tests)
```

- The scene depends only on the `Effect` interface, so a new effect needs no change elsewhere.
- Each effect keeps its model (where things are, pure data) apart from its painters (how each backend draws it). Both renderers share the model, and the model is unit-tested without a browser.
- Effects reach the browser only through the `Environment` and the renderer surface, so tests swap in fakes.

## Algorithms

| Problem           | Approach                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drop motion       | Closed form: `y = (y0 + travel · v) mod span`. No state, no drift, any moment reproducible. `travel` integrates speed, so changing speed mid-fall is smooth.                      |
| Long sessions     | Float32 loses sub-pixel precision past about 2^24. Every so often the travel so far is folded into the start heights in double precision, and the GPU's clock restarts near zero. |
| Drawing drops     | One static buffer per depth, uploaded once; instanced quads, one draw call per depth. Round ends and coverage-based antialiasing in the fragment shader.                          |
| Where drops start | The R2 low-discrepancy sequence with a seeded offset. Every prefix is evenly spread, so density changes only how many are drawn.                                                  |
| Ripple placement  | Bridson's Poisson-disc sampling, O(n), squeezed toward the horizon, then shuffled so any prefix is still even.                                                                    |
| Ripple rings      | Instanced quads with an ellipse distance field (`f /                                                                                                                              | ∇f  | `), thin all the way round. |
| Fog               | Gradient noise with an integer hash, four octaves of fBm, domain-warped, at a quarter of the resolution.                                                                          |
| Light             | A cyclic envelope eased with smoothstep between keys. Glows are analytic falloffs in a shader, or sprites baked once for Canvas2D.                                                |
| Avoid zones       | Rounded-rectangle signed distance fields with a smoothstep fade, evaluated per pixel; per streak on Canvas2D.                                                                     |
| Random numbers    | sfc32 seeded through splitmix32, with an independent stream per effect.                                                                                                           |
| Frame pacing      | Slots advance by whole intervals, tolerant of vsync jitter, skipping ahead after a stall.                                                                                         |
| Adaptive quality  | Exponential moving average of the late-frame rate; quick to step down, slow to step up.                                                                                           |
