import type { Random } from "./math/random.js";
import type { Zone } from "./math/zone.js";
import type { GLSurface } from "./render/gl/surface.js";
import type { Canvas2DSurface } from "./render/canvas2d/surface.js";

export type { Zone };
export type RendererKind = "webgl2" | "canvas2d";

/** The drawable area in CSS pixels, and how many device pixels each one covers. */
export interface View {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
}

/** Everything a layer needs to draw one frame. */
export interface Frame {
  /** Milliseconds of weather time. It stands still when motion is reduced. */
  readonly time: number;
  readonly view: View;
  /** True when motion is reduced: draw a calm, complete picture rather than a moment of motion. */
  readonly still: boolean;
  /** Rectangles the near rain thins out over. */
  readonly zones: readonly Zone[];
  /** 0 to 1: how much of the full effect to draw. Adaptive quality lowers it under load. */
  readonly detail: number;
}

/** One drawing step of an effect, placed among all the others by depth (lower draws first). */
export interface LayerSpec {
  readonly name: string;
  readonly depth: number;
}

export type Surface = GLSurface | Canvas2DSurface;

/** Draws one effect on one kind of surface. Each backend has its own painter. */
export interface Painter<S extends Surface = Surface> {
  init(surface: S): void;
  resize?(view: View): void;
  /** Draws the effect's layer at `index` in its `layers` list. */
  draw(index: number, frame: Frame): void;
  dispose?(): void;
}

/** What a scene hands an effect when it joins. */
export interface EffectContext {
  /** A random stream that belongs to this effect alone. */
  readonly random: () => Random;
  /** Wall-clock milliseconds, used for tweens so they finish even when motion is reduced. */
  readonly now: () => number;
  /** Ask the scene to draw again, for example after options change while paused. */
  readonly invalidate: () => void;
  /** Tell anyone listening on the scene. */
  readonly emit: (event: string, detail: unknown) => void;
}

/**
 * A kind of weather. The scene only knows this interface: it never imports a concrete effect,
 * and new effects need no change anywhere else.
 */
export interface Effect<O extends object = object> {
  /** What sort of effect this is, such as "rain". */
  readonly kind: string;
  /** The key for `scene.set({ [name]: ... })`. The kind, unless you gave one: two fogs need two names. */
  readonly name: string;
  readonly layers: readonly LayerSpec[];
  /** The options as they are at this instant, tweens included. */
  readonly options: Readonly<O>;
  set(patch: DeepPartial<O>, tween?: TweenOptions): void;
  attach?(context: EffectContext): void;
  /** Rebuilds anything that depends on size. Called before the first frame and on every resize. */
  layout?(view: View): void;
  /** Called once per frame before any layer draws, with the same frame the layers get. */
  tick?(frame: Frame): void;
  /** WebGL2 painters ship with the effect; Canvas2D ones are loaded only when needed. */
  painter(kind: "webgl2"): Painter<GLSurface>;
  painter(kind: "canvas2d"): Promise<Painter<Canvas2DSurface>>;
  painter(kind: RendererKind): Painter | Promise<Painter>;
}

export interface TweenOptions {
  /** Milliseconds. 0 applies the change at once. */
  readonly duration?: number;
  readonly easing?: "linear" | "in" | "out" | "inOut";
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};
