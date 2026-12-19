---
title: Live changes
description: Change any option while the scene runs, and glide between values.
---

`scene.set` changes scene settings and any effect's options, by the effect's name:

```ts
scene.set({ rain: { density: 0.2 }, fps: 24 });
```

Add a duration and numbers and colours glide to their new values instead of jumping:

```ts
scene.set({ rain: { density: 0, wind: 0 }, fog: { color: "#c9d6df" } }, { duration: 4000 });
```

Easing is `"inOut"` by default; `"linear"`, `"in"` and `"out"` are there too. A new glide on the same option starts from wherever the old one had got to, so interrupting is smooth. Everything else (switches, arrays) changes at once.

Options are checked as you set them. In development a mistake throws with a message that names the option and the allowed range:

```
pierlight: rain.density must be between 0 and 2, got 5
```

Production builds leave the checks out.

## Pausing and exact moments

```ts
scene.pause();
scene.resume();
scene.renderAt(12_500); // draws weather time 12.5 s
```

The same seed and time always give the same picture, on any device. Pause first if you want a moment to stay on screen. `renderAt` then reading the canvas in the same task (`toBlob`, `toDataURL`) works on both renderers: see the [poster demo](../../demos/poster/).

## Reading the current values

```ts
scene.effect("rain")?.options.density; // mid-glide values included
```
