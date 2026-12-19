---
title: Rain
description: Rain at three depths.
---

```ts
import { rain } from "pierlight/rain";

rain({ density: 0.8, wind: 0.2 });
```

Rain falls at three depths: fine, slow streaks far away, the main fall, and a few long, fast drops close to the viewer (one in fourteen). Each depth is its own layer, so your own drawing can sit between them.

## Options

| Option                 | Default              | What it does                                                                 |
| ---------------------- | -------------------- | ---------------------------------------------------------------------------- |
| `density`              | `1`                  | 1 is a steady downpour, 0 is dry, 2 is a storm. Scales with the canvas area. |
| `wind`                 | `0.14`               | Slant: sideways pixels per pixel of fall. Negative leans the other way.      |
| `speed`                | `1`                  | Fall speed. Changing it mid-fall is smooth.                                  |
| `length`               | `1`                  | Streak length.                                                               |
| `color`                | `rgb(190, 232, 222)` | Any CSS colour.                                                              |
| `opacity`              | `1`                  | Multiplies every drop's alpha.                                               |
| `far`, `main`, `close` | see below            | Per depth: `{ enabled, avoid }`.                                             |

Per depth, `enabled` turns it off and `avoid` makes it thin out over the scene's [avoid elements](../../guides/keeping-text-readable/). By default the far rain ignores them (it is faint) and the nearer two respect them.

## Depths

Set once, when the effect is made:

```ts
rain({ depth: { far: 120, main: 130, close: 400 } }); // the defaults
```

Lower draws first. See [custom layers](../layer/) for how to put your own art between them.

## How many drops

At density 1 the canvas gets one drop per 1,400 square pixels, kept between 460 and 1,100 so phones still read as rain and big screens don't drown, and 15% fewer below 600 pixels wide. Room is reserved for density 2, so changing density never rebuilds anything: it only changes how many are drawn. Adaptive quality may draw fewer under load.
