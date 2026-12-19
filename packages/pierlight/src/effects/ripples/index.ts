import { DEV, checkColor, checkNumber, fail } from "../../core/dev.js";
import { Travel } from "../../core/travel.js";
import { BaseEffect, type Setup } from "../base.js";
import type { DeepPartial, Frame, LayerSpec, Painter, View } from "../../types.js";
import type { GLSurface } from "../../render/gl/surface.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import { RippleField } from "./field.js";
import { RipplesGL } from "./gl.js";

export interface RippleOptions {
  /** Where the water starts and ends, as a share of the canvas height (0 is the top). */
  readonly top: number;
  readonly bottom: number;
  /** 1 is one ring for every 6 px of width; up to 2. */
  readonly density: number;
  /** Ring size, 1 is natural. */
  readonly size: number;
  /** How fast rings spread, 1 is natural. */
  readonly speed: number;
  /** How flat the rings look: height over width. Lower is a lower viewing angle. */
  readonly squash: number;
  readonly color: string;
  readonly opacity: number;
}

export const RIPPLE_DEFAULTS: RippleOptions = {
  top: 0.47,
  bottom: 1,
  density: 1,
  size: 1,
  speed: 1,
  squash: 0.22,
  color: "rgb(175, 235, 220)",
  opacity: 1,
};

function check(o: RippleOptions): void {
  if (!DEV) return;
  checkNumber("ripples.top", o.top, 0, 1);
  checkNumber("ripples.bottom", o.bottom, 0, 1);
  if (o.bottom <= o.top) fail(`ripples.bottom (${o.bottom}) must be below ripples.top (${o.top})`);
  checkNumber("ripples.density", o.density, 0, 2);
  checkNumber("ripples.size", o.size, 0, 10);
  checkNumber("ripples.speed", o.speed, 0, 5);
  checkNumber("ripples.squash", o.squash, 0.01, 1);
  checkNumber("ripples.opacity", o.opacity, 0, 4);
  checkColor("ripples.color", o.color);
}

/** Rings where drops land on water. */
export class Ripples extends BaseEffect<RippleOptions> {
  readonly kind = "ripples";
  readonly layers: readonly LayerSpec[];
  field: RippleField | null = null;
  /** Milliseconds of ring time; runs faster or slower with `speed`. */
  clock = 0;
  readonly #clock = new Travel();
  #laidOut: { view: View; top: number; bottom: number } | null = null;

  constructor(options?: DeepPartial<RippleOptions> & Setup) {
    const { depth, name, ...rest } = options ?? {};
    super(RIPPLE_DEFAULTS, rest, check, name);
    this.layers = [{ name: "rings", depth: depth ?? 140 }];
  }

  layout(view: View): void {
    const { top, bottom } = this.options;
    const random = this.context?.random() ?? Math.random;
    this.field = new RippleField(view.width, top * view.height, bottom * view.height, random);
    this.#laidOut = { view, top, bottom };
  }

  tick(frame: Frame): void {
    const o = this.options;
    const l = this.#laidOut;
    // moving the waterline needs new rings; anything else is drawn from the same field
    if (l && (l.top !== o.top || l.bottom !== o.bottom)) this.layout(l.view);
    this.clock = this.#clock.advance(frame.time, o.speed);
  }

  protected glPainter(): Painter<GLSurface> {
    return new RipplesGL(this);
  }

  protected async canvas2dPainter(): Promise<Painter<Canvas2DSurface>> {
    const { Ripples2D } = await import("./canvas2d.js");
    return new Ripples2D(this);
  }
}

/** Rings where drops land on water. */
export const ripples = (options?: DeepPartial<RippleOptions> & Setup): Ripples =>
  new Ripples(options);
