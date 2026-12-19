import { DEV, checkColor, checkNumber, fail } from "../../core/dev.js";
import { envelope, type EnvelopeKey } from "../../math/envelope.js";
import { BaseEffect } from "../base.js";
import type { DeepPartial, Frame, LayerSpec, Painter, View } from "../../types.js";
import type { GLSurface } from "../../render/gl/surface.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import { LightGL } from "./gl.js";

export interface LightOptions {
  /** Position as a share of the canvas: 0,0 is the top left. */
  readonly x: number;
  readonly y: number;
  /** Radius of the light's own glow in CSS pixels. */
  readonly size: number;
  readonly color: string;
  /** Overall brightness, 1 is natural. */
  readonly intensity: number;
  /** Milliseconds for one blink. At least 1,000, so it can never flash. */
  readonly period: number;
  /** Brightness through one blink, as [phase 0 to 1, level 0 to 1] keys, eased between. */
  readonly blink: readonly EnvelopeKey[];
  /** 0 to 1: brighter while someone points at it. Glide it with `scene.set`. */
  readonly boost: number;
  /** The wide glow the light makes in the fog around it. */
  readonly halo: {
    readonly radius: number;
    readonly opacity: number;
    readonly color: string;
  };
  /** The light's reflection on water below it. */
  readonly reflection: {
    readonly enabled: boolean;
    /** Where the water surface is, as a share of the canvas height. */
    readonly y: number;
    readonly opacity: number;
    /** How far the reflection stretches toward the viewer, as a share of the water below. */
    readonly length: number;
    readonly width: number;
    /** How much the water breaks it up, 0 to 1. */
    readonly wobble: number;
  };
}

export const LIGHT_DEFAULTS: LightOptions = {
  x: 0.62,
  y: 0.41,
  size: 26,
  color: "rgb(90, 255, 165)",
  intensity: 1,
  period: 5200,
  // on for a few breaths, then almost gone, then back
  blink: [
    [0, 0.14],
    [0.12, 1],
    [0.62, 1],
    [0.78, 0.14],
  ],
  boost: 0,
  halo: { radius: 0.75, opacity: 0.3, color: "rgb(80, 215, 170)" },
  reflection: { enabled: true, y: 0.5, opacity: 0.14, length: 1, width: 1, wobble: 0.5 },
};

function check(o: LightOptions): void {
  if (!DEV) return;
  checkNumber("light.x", o.x, -1, 2);
  checkNumber("light.y", o.y, -1, 2);
  checkNumber("light.size", o.size, 0, 2000);
  checkNumber("light.intensity", o.intensity, 0, 4);
  checkNumber("light.boost", o.boost, 0, 1);
  checkColor("light.color", o.color);
  // WCAG 2.3.1: nothing may flash more than three times a second. A slow minimum keeps it calm.
  checkNumber("light.period", o.period, 1000, 600000);
  if (!Array.isArray(o.blink)) fail("light.blink must be an array of [phase, level] pairs");
  for (const [p, v] of o.blink) {
    checkNumber("light.blink phase", p, 0, 1);
    checkNumber("light.blink level", v, 0, 1);
  }
  checkNumber("light.halo.radius", o.halo.radius, 0, 4);
  checkNumber("light.halo.opacity", o.halo.opacity, 0, 1);
  checkColor("light.halo.color", o.halo.color);
  checkNumber("light.reflection.y", o.reflection.y, 0, 1);
  checkNumber("light.reflection.opacity", o.reflection.opacity, 0, 1);
  checkNumber("light.reflection.length", o.reflection.length, 0, 4);
  checkNumber("light.reflection.width", o.reflection.width, 0, 10);
  checkNumber("light.reflection.wobble", o.reflection.wobble, 0, 1);
}

export interface LightState {
  /** Brightness now, 0 to about 1.2 with boost. */
  readonly level: number;
  /** Where the light is, in CSS pixels from the canvas's top left. */
  readonly x: number;
  readonly y: number;
}

export interface LightSetup {
  readonly name?: string;
  readonly depth?: {
    readonly halo?: number;
    readonly light?: number;
    readonly reflection?: number;
  };
}

/**
 * A light across the water that blinks slowly, glows in the fog and reflects on the water.
 * Emits a "light" event every frame with its level and position, so the page can follow it.
 */
export class Light extends BaseEffect<LightOptions> {
  readonly kind = "light";
  readonly layers: readonly LayerSpec[];
  state: LightState = { level: 1, x: 0, y: 0 };
  #curve: (phase: number) => number = () => 1;
  #keys: readonly EnvelopeKey[] | null = null;
  #view: View = { width: 0, height: 0, pixelRatio: 1 };

  constructor(options?: DeepPartial<LightOptions> & LightSetup) {
    const { depth, name, ...rest } = options ?? {};
    super(LIGHT_DEFAULTS, rest, check, name);
    this.layers = [
      { name: "halo", depth: depth?.halo ?? 105 },
      { name: "light", depth: depth?.light ?? 110 },
      { name: "reflection", depth: depth?.reflection ?? 150 },
    ];
  }

  layout(view: View): void {
    this.#view = view;
  }

  /** Brightness at a time, before boost and intensity. Exposed for tests and for syncing CSS. */
  levelAt(time: number): number {
    const o = this.options;
    if (o.blink !== this.#keys) {
      this.#keys = o.blink;
      this.#curve = envelope(o.blink);
    }
    return this.#curve(time / o.period);
  }

  tick(frame: Frame): void {
    const o = this.options;
    // a still picture shows the light on: off would read as broken
    const base = frame.still ? 1 : this.levelAt(frame.time);
    const level = Math.min(1.2, base + o.boost * 0.3) * o.intensity;
    this.state = { level, x: o.x * this.#view.width, y: o.y * this.#view.height };
    this.context?.emit("light", this.state);
  }

  protected glPainter(): Painter<GLSurface> {
    return new LightGL(this);
  }

  protected async canvas2dPainter(): Promise<Painter<Canvas2DSurface>> {
    const { Light2D } = await import("./canvas2d.js");
    return new Light2D(this);
  }
}

/** A blinking light with a halo and a reflection. */
export const light = (options?: DeepPartial<LightOptions> & LightSetup): Light =>
  new Light(options);
