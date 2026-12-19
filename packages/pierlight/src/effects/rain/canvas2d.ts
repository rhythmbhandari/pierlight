import { parseColor, rgbaString } from "../../math/color.js";
import { zoneMask } from "../../math/zone.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import type { Frame, Painter } from "../../types.js";
import { DEPTHS, MARGIN_TOP, STRIDE, STYLE } from "./field.js";
import type { Rain } from "./index.js";

/** Alpha steps per depth. Each step is one path, so a whole depth is a handful of strokes. */
const STEPS = 8;

export class Rain2D implements Painter<Canvas2DSurface> {
  #ctx!: CanvasRenderingContext2D;
  readonly #paths: Path2D[] = [];
  readonly #used = new Uint8Array(STEPS);

  constructor(readonly rain: Rain) {}

  init(surface: Canvas2DSurface): void {
    this.#ctx = surface.ctx;
  }

  draw(index: number, frame: Frame): void {
    const field = this.rain.field;
    const name = DEPTHS[index];
    if (!field || !name) return;
    const o = this.rain.options;
    const depth = o[name];
    const count = field.count(name, o.density * frame.detail);
    if (!depth.enabled || count < 1 || o.opacity <= 0) return;

    const band = field.bands[name];
    const data = band.data;
    const travel = this.rain.travel;
    const zones = depth.avoid ? frame.zones : [];
    const top = Math.max(...STYLE[name].alpha) * o.opacity;
    const wind = o.wind;
    const stretch = o.length;
    for (let s = 0; s < STEPS; s++) this.#paths[s] = new Path2D();
    this.#used.fill(0);

    for (let i = 0; i < count; i++) {
      const at = i * STRIDE;
      const y = field.headY(band, i, travel);
      const x = (data[at] as number) - (y + MARGIN_TOP) * wind;
      const len = (data[at + 3] as number) * stretch;
      let a = (data[at + 4] as number) * o.opacity;
      // avoid zones are sampled once per drop, at its middle: cheaper than masking whole layers
      if (zones.length) a *= zoneMask(x - len * wind * 0.5, y + len * 0.5, zones);
      const step = Math.min(STEPS, Math.ceil((a / top) * STEPS)) - 1;
      if (step < 0) continue;
      const path = this.#paths[step] as Path2D;
      path.moveTo(x, y);
      path.lineTo(x - len * wind, y + len);
      this.#used[step] = 1;
    }

    const ctx = this.#ctx;
    const rgba = parseColor(o.color);
    ctx.lineCap = "round";
    ctx.lineWidth = STYLE[name].width;
    for (let s = 0; s < STEPS; s++) {
      if (!this.#used[s]) continue;
      ctx.strokeStyle = rgbaString(rgba, (top * (s + 1)) / STEPS);
      ctx.stroke(this.#paths[s] as Path2D);
    }
  }
}
