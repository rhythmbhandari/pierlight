import { rgbaString } from "../../math/color.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import type { Frame, Painter, View } from "../../types.js";
import type { Light } from "./index.js";
import { lightParts, type Glow } from "./parts.js";

const HALO_SCALE = 4;

function fillGlow(ctx: CanvasRenderingContext2D, g: Glow, scale: number, lowerHalf = false): void {
  ctx.save();
  ctx.translate(g.x / scale, g.y / scale);
  ctx.scale(1, g.ry / g.rx);
  const r = g.rx / scale;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, rgbaString(g.inner, g.a0));
  if (g.stop > 0) grad.addColorStop(g.stop, rgbaString(g.outer, g.a1));
  grad.addColorStop(1, rgbaString(g.outer, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (lowerHalf) ctx.arc(0, 0, r, 0, Math.PI);
  else ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Bakes the halo and reflection once per size and option change, then draws them each frame
 * with a global alpha for the blink. Nothing is allocated per frame.
 */
export class Light2D implements Painter<Canvas2DSurface> {
  #s!: Canvas2DSurface;
  #key = "";
  #halo: HTMLCanvasElement | null = null;
  #glow: HTMLCanvasElement | null = null;
  #reflection: HTMLCanvasElement | null = null;
  #parts: ReturnType<typeof lightParts> | null = null;

  constructor(readonly light: Light) {}

  init(surface: Canvas2DSurface): void {
    this.#s = surface;
    this.#key = "";
  }

  #bake(view: View): ReturnType<typeof lightParts> {
    const o = this.light.options;
    const key = JSON.stringify([
      view.width,
      view.height,
      view.pixelRatio,
      o.x,
      o.y,
      o.size,
      o.color,
      o.halo,
      o.reflection,
    ]);
    if (this.#parts && key === this.#key) return this.#parts;
    const parts = lightParts(o, view);
    const hw = Math.ceil(view.width / HALO_SCALE);
    const hh = Math.ceil(view.height / HALO_SCALE);
    this.#halo = this.#s.scratch("light-halo", hw, hh);
    const hctx = this.#halo.getContext("2d") as CanvasRenderingContext2D;
    hctx.clearRect(0, 0, hw, hh);
    for (const g of parts.halo) fillGlow(hctx, g, HALO_SCALE);

    // the light's own glow at its largest (full boost), drawn scaled down when not boosted
    const core = parts.core(1);
    const size = Math.ceil(core.rx * 2 * view.pixelRatio) + 2;
    this.#glow = this.#s.scratch("light-core", size, size);
    const gctx = this.#glow.getContext("2d") as CanvasRenderingContext2D;
    gctx.clearRect(0, 0, size, size);
    fillGlow(gctx, { ...core, x: size / 2, y: size / 2, rx: size / 2, ry: size / 2 }, 1);
    // the reflection: the lower half of its ellipse, faded in at the waterline so it has no hard edge
    const r = parts.reflection;
    const rw = Math.max(1, Math.ceil(r.rx * 2 * view.pixelRatio));
    const rh = Math.max(1, Math.ceil(r.ry * view.pixelRatio));
    this.#reflection = this.#s.scratch("light-reflection", rw, rh);
    const rctx = this.#reflection.getContext("2d") as CanvasRenderingContext2D;
    rctx.clearRect(0, 0, rw, rh);
    fillGlow(rctx, { ...r, x: rw / 2, y: 0, rx: rw / 2, ry: rh }, 1, true);
    rctx.globalCompositeOperation = "destination-in";
    const fade = rctx.createLinearGradient(0, 0, 0, 8 * view.pixelRatio);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    rctx.fillStyle = fade;
    rctx.fillRect(0, 0, rw, rh);
    rctx.globalCompositeOperation = "source-over";
    this.#parts = parts;
    this.#key = key;
    return parts;
  }

  draw(index: number, frame: Frame): void {
    const parts = this.#bake(frame.view);
    const ctx = this.#s.ctx;
    const level = this.light.state.level;
    if (index === 0 && this.#halo) {
      ctx.globalAlpha = Math.min(1, 0.45 + 0.55 * level);
      ctx.drawImage(this.#halo, 0, 0, frame.view.width, frame.view.height);
    } else if (index === 1 && this.#glow) {
      const r = parts.core(this.light.options.boost).rx;
      ctx.globalAlpha = Math.min(1, level);
      ctx.drawImage(this.#glow, parts.dot.x - r, parts.dot.y - r, r * 2, r * 2);
      ctx.fillStyle = rgbaString(parts.dot.color, 1);
      ctx.beginPath();
      ctx.arc(parts.dot.x, parts.dot.y, parts.dot.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (index === 2 && this.light.options.reflection.enabled && this.#reflection) {
      const r = parts.reflection;
      ctx.globalAlpha = Math.min(1, level);
      ctx.drawImage(this.#reflection, r.x - r.rx, r.y, r.rx * 2, r.ry);
    }
    ctx.globalAlpha = 1;
  }
}
