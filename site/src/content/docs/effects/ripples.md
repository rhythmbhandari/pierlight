---
title: Ripples
description: Rings where drops land on water.
---

```ts
import { ripples } from "pierlight/ripples";

ripples({ top: 0.5, density: 1.2 });
```

Rings spread and fade where drops land. They are placed so no two start on top of each other, and bunch up toward the horizon the way they do on real water.

## Options

| Option          | Default              | What it does                                        |
| --------------- | -------------------- | --------------------------------------------------- |
| `top`, `bottom` | `0.47`, `1`          | Where the water is, as shares of the canvas height. |
| `density`       | `1`                  | 1 is a ring for every 6 pixels of width, up to 2.   |
| `size`          | `1`                  | Ring size.                                          |
| `speed`         | `1`                  | How fast rings spread.                              |
| `squash`        | `0.22`               | Height over width: lower is a lower viewing angle.  |
| `color`         | `rgb(175, 235, 220)` | Any CSS colour.                                     |
| `opacity`       | `1`                  |                                                     |

Setup: `name`, and `depth` (default 140).
