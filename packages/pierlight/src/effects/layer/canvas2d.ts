import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import type { Frame, Painter } from "../../types.js";
import type { CustomLayer } from "./index.js";
import { Picture } from "./picture.js";

export class CustomLayer2D implements Painter<Canvas2DSurface> {
  #ctx!: CanvasRenderingContext2D;
  readonly #picture: Picture;

  constructor(readonly layer: CustomLayer) {
    this.#picture = new Picture(layer);
  }

  init(surface: Canvas2DSurface): void {
    this.#ctx = surface.ctx;
  }

  draw(_index: number, frame: Frame): void {
    const opacity = this.layer.options.opacity;
    if (opacity <= 0) return;
    const ctx = this.#ctx;
    ctx.save();
    ctx.globalAlpha = opacity;
    if (this.layer.animated && opacity === 1) {
      this.layer.draw(ctx, frame.view, frame); // straight onto the canvas: no copy needed
    } else {
      this.#picture.update(frame);
      ctx.drawImage(this.#picture.canvas, 0, 0, frame.view.width, frame.view.height);
    }
    ctx.restore();
  }

  dispose(): void {
    this.#picture.dispose();
  }
}
