---
title: Performance
description: What a frame costs and how pierlight keeps it low.
---

**The main thread does almost nothing.** Each drop's position is a closed-form function of how far the rain has fallen, worked out in the vertex shader. A frame of the full green light preset is about a dozen draw calls and no per-particle JavaScript.

**One frame loop for the page.** However many scenes there are, they share one `requestAnimationFrame`, and it stops entirely when no scene needs it.

**Steady frame rate.** The default is 30 frames a second, which is plenty for weather and half the work of 60. It drops to 8 after `idleAfter` (3 minutes) without input, and rises again on the next movement.

**Pauses.** Hidden tabs and canvases scrolled out of view draw nothing.

**Adaptive quality.** pierlight watches how late frames arrive. If more than a quarter run late it steps down a level (pixel ratio 2, 1.5, 1, then fewer particles) and steps back up only after a long calm stretch, so it never flickers between levels. Pin a level with `quality: 0` to `4`.

**Lost GPU.** If the browser drops the WebGL context, the scene waits for it to come back and rebuilds from the seed. If it doesn't come back within three seconds, and the canvas is one pierlight made, it carries on with Canvas2D.

**Bundle size.** Imports are per effect and `sideEffects` is declared, so unused effects never reach your bundle. The Canvas2D fallback is a separate chunk loaded only when needed. CI checks the sizes on every change.

## Measuring

```ts
scene.stats; // { fps, drawMs, quality, pixelRatio }
```

`drawMs` is main-thread time per frame, smoothed. The [benchmark page](../../demos/bench/) shows it live.
