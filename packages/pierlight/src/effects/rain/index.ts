import { DEV, checkColor, checkNumber } from "../../core/dev.js";
import { Travel } from "../../core/travel.js";
import { BaseEffect } from "../base.js";
import type { DeepPartial, Frame, LayerSpec, Painter, View } from "../../types.js";
import type { GLSurface } from "../../render/gl/surface.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import { DEPTHS, RainField, type RainDepthName } from "./field.js";
import { RainGL } from "./gl.js";

export interface RainDepthOptions {
  /** Draw this depth at all. */
  readonly enabled: boolean;
  /** Thin out over the scene's `avoid` elements. */
  readonly avoid: boolean;
}

export interface RainOptions {
  /** 1 is a steady downpour, 0 is dry, 2 is a storm. */
  readonly density: number;
  /** Slant: sideways pixels for every pixel of fall. Negative leans the other way. */
  readonly wind: number;
  /** Fall speed, 1 is natural. */
  readonly speed: number;
  /** Streak length, 1 is natural. */
  readonly length: number;
  readonly color: string;
  /** Multiplies every drop's alpha. */
  readonly opacity: number;
  readonly far: RainDepthOptions;
  readonly main: RainDepthOptions;
  readonly close: RainDepthOptions;
}

/** Where each depth draws among other layers. Fixed when the effect is created. */
export interface RainSetup {
  readonly name?: string;
  readonly depth?: Partial<Record<RainDepthName, number>>;
}

export const RAIN_DEFAULTS: RainOptions = {
  density: 1,
  wind: 0.14,
  speed: 1,
  length: 1,
  color: "rgb(190, 232, 222)",
  opacity: 1,
  far: { enabled: true, avoid: false },
  main: { enabled: true, avoid: true },
  close: { enabled: true, avoid: true },
};

function check(o: RainOptions): void {
  if (!DEV) return;
  checkNumber("rain.density", o.density, 0, 2);
  checkNumber("rain.wind", o.wind, -2, 2);
  checkNumber("rain.speed", o.speed, 0, 5);
  checkNumber("rain.length", o.length, 0, 5);
  checkNumber("rain.opacity", o.opacity, 0, 4);
  checkColor("rain.color", o.color);
}

/**
 * Rain at three depths: fine far rain, the main fall and a few long close drops. Each drop's
 * position is a closed-form function of how far the rain has fallen, so nothing accumulates.
 */
export class Rain extends BaseEffect<RainOptions> {
  readonly kind = "rain";
  readonly layers: readonly LayerSpec[];
  field: RainField | null = null;
  /** Pixels fallen at speed 1 so far. */
  travel = 0;
  readonly #travel = new Travel();

  constructor(options?: DeepPartial<RainOptions> & RainSetup) {
    const { depth, name, ...rest } = options ?? {};
    super(RAIN_DEFAULTS, rest, check, name);
    const d = { far: 120, main: 130, close: 400, ...depth };
    this.layers = DEPTHS.map((name) => ({ name, depth: d[name] }));
  }

  layout(view: View): void {
    const random = this.context?.random() ?? (() => 0.5);
    this.field = new RainField(view.width, view.height, random);
  }

  tick(frame: Frame): void {
    this.travel = this.#travel.advance(frame.time, this.options.speed);
  }

  protected glPainter(): Painter<GLSurface> {
    return new RainGL(this);
  }

  protected async canvas2dPainter(): Promise<Painter<Canvas2DSurface>> {
    const { Rain2D } = await import("./canvas2d.js");
    return new Rain2D(this);
  }
}

/** Rain at three depths. */
export const rain = (options?: DeepPartial<RainOptions> & RainSetup): Rain => new Rain(options);
