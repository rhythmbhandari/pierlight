---
title: Custom layers
description: Your own Canvas2D drawing, placed among the weather's depths.
---

```ts
import { layer } from "pierlight/layer";

layer({
  depth: 145,
  draw(ctx, view) {
    ctx.fillStyle = "#04171a";
    ctx.fillRect(0, view.height * 0.6, view.width, view.height * 0.4);
  },
});
```

A layer is your own drawing with the ordinary Canvas2D API, placed at a depth among the weather. It works on both renderers. The context is already scaled to CSS pixels.

## Depths of the built-in effects

| Depth | Layer                              |
| ----- | ---------------------------------- |
| 100   | fog                                |
| 105   | light halo                         |
| 110   | light                              |
| 120   | far rain                           |
| 130   | main rain                          |
| 140   | ripples                            |
| 150   | light reflection                   |
| 300   | a second, low fog (in the presets) |
| 400   | close rain                         |

So a pier at 145 stands in front of the far and main rain and the ripples, and behind the close drops and the low fog. That is exactly how the [green light demo](../../demos/green-light/) is built.

## Still or animated

By default a layer is drawn once per resize and reused, so it costs nothing per frame. If what you draw changes, either call `redraw()` on the layer, or pass `animated: true` to draw every frame.

```ts
const sky = layer({ depth: 0, draw: drawSky });
// later
sky.redraw();
```

| Setup                    | Default   |                                             |
| ------------------------ | --------- | ------------------------------------------- |
| `depth`                  | required  |                                             |
| `draw(ctx, view, frame)` | required  | `frame.time` is the weather time in ms.     |
| `animated`               | `false`   |                                             |
| `opacity`                | `1`       | Can be changed and glided with `scene.set`. |
| `name`                   | `"layer"` | Needed when there is more than one.         |
