import type { Frame, View } from "../../types.js";
import type { CustomLayer } from "./index.js";

/**
 * Keeps the layer's picture in a canvas at device resolution and repaints it only when it has
 * to: every frame if animated, otherwise when the view or the layer's version changes.
 * Returns true when the picture changed.
 */
export class Picture {
  readonly canvas: HTMLCanvasElement = document.createElement("canvas");
  #view: View | null = null;
  #version = -1;

  constructor(readonly layer: CustomLayer) {}

  update(frame: Frame): boolean {
    const v = frame.view;
    if (!this.layer.animated && v === this.#view && this.layer.version === this.#version)
      return false;
    const w = Math.max(1, Math.round(v.width * v.pixelRatio));
    const h = Math.max(1, Math.round(v.height * v.pixelRatio));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const ctx = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(v.pixelRatio, 0, 0, v.pixelRatio, 0, 0);
    this.layer.draw(ctx, v, frame);
    this.#view = v;
    this.#version = this.layer.version;
    return true;
  }

  dispose(): void {
    this.canvas.width = this.canvas.height = 0;
  }
}
