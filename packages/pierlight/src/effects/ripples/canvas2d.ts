import { parseColor, rgbaString } from "../../math/color.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import type { Frame, Painter } from "../../types.js";
import { STRIDE } from "./field.js";
import type { Ripples } from "./index.js";

const STEPS = 6;

export class Ripples2D implements Painter<Canvas2DSurface> {
  #ctx!: CanvasRenderingContext2D;
  readonly #paths: Path2D[] = [];

  constructor(readonly ripples: Ripples) {}

  init(surface: Canvas2DSurface): void {
    this.#ctx = surface.ctx;
  }

  draw(_index: number, frame: Frame): void {
    const field = this.ripples.field;
    const o = this.ripples.options;
    if (!field || o.opacity <= 0) return;
    const count = field.count(o.density * frame.detail);
    const top = 0.26 * o.opacity;
    for (let s = 0; s < STEPS; s++) this.#paths[s] = new Path2D();
    const d = field.data;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE;
      const x = d[at] as number;
      const y = d[at + 1] as number;
      const near = d[at + 2] as number;
      const q = field.progress(i, this.ripples.clock);
      const r = (1 + q * 8) * (0.4 + near * 1.5) * o.size;
      const a = (1 - q) * (0.12 + near * 0.14) * o.opacity;
      const step = Math.min(STEPS, Math.ceil((a / top) * STEPS)) - 1;
      if (step < 0) continue;
      const path = this.#paths[step] as Path2D;
      path.moveTo(x + r, y);
      path.ellipse(x, y, r, r * o.squash, 0, 0, Math.PI * 2);
    }
    const ctx = this.#ctx;
    const rgba = parseColor(o.color);
    ctx.lineWidth = 0.8;
    for (let s = 0; s < STEPS; s++) {
      ctx.strokeStyle = rgbaString(rgba, (top * (s + 1)) / STEPS);
      ctx.stroke(this.#paths[s] as Path2D);
    }
  }
}
