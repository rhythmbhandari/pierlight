import { parseColor, rgbaString } from "../../math/color.js";
import { createRandom } from "../../math/random.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import type { Frame, Painter, View } from "../../types.js";
import type { Fog } from "./index.js";

/** The tile is painted at a quarter of the view's size; fog has no detail worth more. */
const SCALE = 4;
const BLOBS = 16;

/**
 * Soft elliptical blobs painted once into a tile two views wide, then slid sideways. Each blob
 * is painted three times, a tile apart, so the seam never shows as the tile wraps.
 */
export class Fog2D implements Painter<Canvas2DSurface> {
  #s!: Canvas2DSurface;
  #key = "";
  #tile: HTMLCanvasElement | null = null;
  readonly #id = Math.random().toString(36).slice(2);

  constructor(readonly fog: Fog) {}

  init(surface: Canvas2DSurface): void {
    this.#s = surface;
    this.#key = "";
  }

  #paint(view: View): HTMLCanvasElement {
    const o = this.fog.options;
    const key = [view.width, view.height, o.y, o.height, o.color, o.scale].join();
    if (this.#tile && key === this.#key) return this.#tile;
    const tw = Math.ceil(view.width / SCALE) * 2;
    const th = Math.ceil(view.height / SCALE);
    const tile = this.#s.scratch(`fog-${this.#id}`, tw, th);
    const ctx = tile.getContext("2d") as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, tw, th);
    const rgba = parseColor(o.color);
    const random = createRandom(Math.round(this.fog.offset[0] * 1000), "fog-blobs");
    const unit = Math.max(tw / 2, th) * o.scale;
    for (let i = 0; i < BLOBS; i++) {
      const bx = random() * tw;
      const by = (o.y * view.height + (random() - 0.5) * o.height * view.height) / SCALE;
      const rx = unit * (0.12 + random() * 0.28);
      const ry = rx * (0.18 + random() * 0.22);
      const a = 0.5 + random() * 0.8;
      for (const ox of [-tw, 0, tw]) {
        ctx.save();
        ctx.translate(bx + ox, by);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, rgbaString(rgba, a));
        g.addColorStop(1, rgbaString(rgba, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    this.#tile = tile;
    this.#key = key;
    return tile;
  }

  draw(_index: number, frame: Frame): void {
    const strength = this.fog.strength;
    if (strength <= 0) return;
    const tile = this.#paint(frame.view);
    const ctx = this.#s.ctx;
    const w = tile.width * SCALE; // one whole period, twice the view
    const off = ((this.fog.drift % w) + w) % w;
    ctx.globalAlpha = Math.min(1, strength);
    ctx.drawImage(tile, -off, 0, w, frame.view.height);
    ctx.drawImage(tile, -off + w, 0, w, frame.view.height);
    ctx.globalAlpha = 1;
  }
}
