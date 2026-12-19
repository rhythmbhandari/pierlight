---
title: Writing an effect
description: Add your own weather by implementing the Effect interface.
---

The scene only knows the `Effect` interface. Built-in effects get no special treatment, so a new kind of weather is a new module and nothing else changes.

The quickest way is to extend `BaseEffect`, which handles options, glides, validation and the connection to the scene:

```ts
import {
  BaseEffect,
  type Frame,
  type Painter,
  type GLSurface,
  type Canvas2DSurface,
} from "pierlight";

interface StarOptions {
  count: number;
  color: string;
}

class Stars extends BaseEffect<StarOptions> {
  readonly kind = "stars";
  readonly layers = [{ name: "stars", depth: 50 }];

  constructor(options?: Partial<StarOptions>) {
    super({ count: 200, color: "#ffffff" }, options);
  }

  protected glPainter(): Painter<GLSurface> {
    return new StarsGL(this);
  }

  protected async canvas2dPainter(): Promise<Painter<Canvas2DSurface>> {
    return new Stars2D(this);
  }
}

class Stars2D implements Painter<Canvas2DSurface> {
  #ctx!: CanvasRenderingContext2D;
  constructor(readonly stars: Stars) {}
  init(surface: Canvas2DSurface) {
    this.#ctx = surface.ctx;
  }
  draw(_layer: number, frame: Frame) {
    const { count, color } = this.stars.options;
    // ...draw with this.#ctx, in CSS pixels
  }
}
```

## The pieces

| Hook                              | When                                                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `attach(context)`                 | Once, when the scene takes the effect. `context.random()` is a seeded stream that belongs to this effect alone. |
| `layout(view)`                    | Before the first frame and on every resize. Build anything that depends on size here.                           |
| `tick(frame)`                     | Once per frame, before any layer draws. Advance clocks here.                                                    |
| `painter("webgl2" \| "canvas2d")` | One painter per backend, with `init`, `draw(layer, frame)` and optional `resize` and `dispose`.                 |

Keep the simulation (where things are) apart from the painters (how they are drawn), as the built-in effects do. Then both renderers share one model and can't drift apart, and the model can be unit-tested without a browser.

GL painters get a `GLSurface` with compiled-program caching, a shared unit quad, offscreen targets and helpers for the view and avoid-zone uniforms. Everything is premultiplied alpha, drawn "over".

The custom [layer](../../effects/layer/) is often enough when you only need to draw something.
