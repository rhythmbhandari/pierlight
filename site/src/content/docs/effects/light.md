---
title: Light
description: A light that blinks slowly across the water, with a halo and a reflection.
---

```ts
import { light } from "pierlight/light";

light({ x: 0.62, y: 0.41, color: "#5affa5" });
```

The light has three layers: a wide halo in the fog behind everything, the light itself, and its reflection on the water.

## Options

| Option       | Default                                                                      | What it does                                                                                     |
| ------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `x`, `y`     | `0.62`, `0.41`                                                               | Position as a share of the canvas.                                                               |
| `size`       | `26`                                                                         | Radius of the light's own glow, in CSS pixels.                                                   |
| `color`      | `rgb(90, 255, 165)`                                                          | Any CSS colour.                                                                                  |
| `intensity`  | `1`                                                                          | Overall brightness.                                                                              |
| `period`     | `5200`                                                                       | Milliseconds for one blink. At least 1,000.                                                      |
| `blink`      | see below                                                                    | Brightness through one blink.                                                                    |
| `boost`      | `0`                                                                          | 0 to 1: brighter, for example while someone points at it.                                        |
| `halo`       | `{ radius: 0.75, opacity: 0.3, color }`                                      | The glow in the fog. Radius is a share of the canvas's larger side.                              |
| `reflection` | `{ enabled: true, y: 0.5, opacity: 0.14, length: 1, width: 1, wobble: 0.5 }` | `y` is the waterline as a share of the height. `wobble` breaks it up like moving water (WebGL2). |

Setup: `name`, and `depth: { halo, light, reflection }` (defaults 105, 110, 150).

## The blink

`blink` is a list of `[phase, level]` keys through one period, eased between them so the light rests when fully on and fully off. The default is on for a few breaths, then nearly gone, then back:

```ts
light({
  blink: [
    [0, 0.14],
    [0.12, 1],
    [0.62, 1],
    [0.78, 0.14],
  ],
});
```

A steady light is one key: `blink: [[0, 1]]`.

For safety, `period` can't go below 1,000 ms, far slower than the three flashes a second that [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold) allows. When motion is reduced the light is simply on.

## Following it

The light reports its level and position every frame. See [following the light](../../guides/following-the-light/).
