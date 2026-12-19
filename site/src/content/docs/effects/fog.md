---
title: Fog
description: A drifting bank of fog.
---

```ts
import { fog } from "pierlight/fog";

fog({ y: 0.5, height: 0.6, opacity: 0.2 });
```

Each `fog()` is one bank, centred at a height and fading out above and below. Use two for depth: one at the horizon behind everything, and a low one rolling over the foreground. Give the second a name so `scene.set` can tell them apart:

```ts
effects: [fog({ y: 0.47 }), fog({ name: "lowFog", y: 0.8, depth: 300, breathe: 0.2 })];
```

## Options

| Option    | Default              | What it does                                                   |
| --------- | -------------------- | -------------------------------------------------------------- |
| `y`       | `0.47`               | Middle of the bank, as a share of the canvas height.           |
| `height`  | `0.5`                | How tall the bank is, as a share of the canvas height.         |
| `color`   | `rgb(120, 190, 185)` | Any CSS colour.                                                |
| `opacity` | `0.17`               | Up to 1.                                                       |
| `speed`   | `9`                  | Drift in CSS pixels per second. Negative drifts the other way. |
| `scale`   | `1`                  | Size of the fog's shapes.                                      |
| `breathe` | `0`                  | How much the bank swells and thins over time, 0 to 1.          |

Setup: `name`, and `depth` (default 100).

## Looks

On WebGL2 the fog is animated noise that changes shape as it drifts. On Canvas2D it is a set of soft shapes painted once and slid sideways. Both are computed at a quarter of the canvas size: fog has no detail worth more.
