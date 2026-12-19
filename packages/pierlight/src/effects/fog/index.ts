import { DEV, checkColor, checkNumber } from "../../core/dev.js";
import { Travel } from "../../core/travel.js";
import { BaseEffect, type Setup } from "../base.js";
import type { DeepPartial, Frame, LayerSpec, Painter, View } from "../../types.js";
import type { GLSurface } from "../../render/gl/surface.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import { FogGL } from "./gl.js";

export interface FogOptions {
  /** The middle of the bank, as a share of the canvas height (0 is the top). */
  readonly y: number;
  /** How tall the bank is, as a share of the canvas height. */
  readonly height: number;
  readonly color: string;
  readonly opacity: number;
  /** Drift in CSS pixels per second. Negative drifts left to right. */
  readonly speed: number;
  /** Size of the fog's shapes, 1 is natural. */
  readonly scale: number;
  /** How much the bank swells and thins over time, 0 to 1. */
  readonly breathe: number;
}

export const FOG_DEFAULTS: FogOptions = {
  y: 0.47,
  height: 0.5,
  color: "rgb(120, 190, 185)",
  opacity: 0.17,
  speed: 9,
  scale: 1,
  breathe: 0,
};

function check(o: FogOptions): void {
  if (!DEV) return;
  checkNumber("fog.y", o.y, -1, 2);
  checkNumber("fog.height", o.height, 0, 4);
  checkNumber("fog.opacity", o.opacity, 0, 1);
  checkNumber("fog.speed", o.speed, -1000, 1000);
  checkNumber("fog.scale", o.scale, 0.1, 10);
  checkNumber("fog.breathe", o.breathe, 0, 1);
  checkColor("fog.color", o.color);
}

/**
 * A bank of fog drifting across the view. Use one per depth: a far bank at the horizon and a
 * low bank rolling over the foreground read as real distance.
 */
export class Fog extends BaseEffect<FogOptions> {
  readonly kind = "fog";
  readonly layers: readonly LayerSpec[];
  /** Pixels drifted so far. */
  drift = 0;
  /** Current strength, opacity times the breathing. */
  strength = 0;
  /** A per-instance offset into the noise, so two banks never look alike. */
  offset: readonly [number, number] = [0, 0];
  readonly #drift = new Travel();

  constructor(options?: DeepPartial<FogOptions> & Setup) {
    const { depth, name, ...rest } = options ?? {};
    super(FOG_DEFAULTS, rest, check, name);
    this.layers = [{ name: "bank", depth: depth ?? 100 }];
  }

  layout(_view: View): void {
    const random = this.context?.random() ?? Math.random;
    this.offset = [random() * 1000, random() * 1000];
  }

  tick(frame: Frame): void {
    const o = this.options;
    this.drift = this.#drift.advance(frame.time, o.speed / 1000);
    const swell = frame.still ? 0 : Math.sin(frame.time / 6000);
    this.strength = o.opacity * (1 + o.breathe * swell);
  }

  protected glPainter(): Painter<GLSurface> {
    return new FogGL(this);
  }

  protected async canvas2dPainter(): Promise<Painter<Canvas2DSurface>> {
    const { Fog2D } = await import("./canvas2d.js");
    return new Fog2D(this);
  }
}

/** A drifting bank of fog. */
export const fog = (options?: DeepPartial<FogOptions> & Setup): Fog => new Fog(options);
