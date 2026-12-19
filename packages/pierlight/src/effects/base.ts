import { Tunable } from "../core/tunable.js";
import type {
  DeepPartial,
  Effect,
  EffectContext,
  LayerSpec,
  Painter,
  RendererKind,
  TweenOptions,
} from "../types.js";
import type { GLSurface } from "../render/gl/surface.js";
import type { Canvas2DSurface } from "../render/canvas2d/surface.js";

/** Options every built-in effect takes when it is created. */
export interface Setup {
  /** Key for `scene.set`; needed when a scene has two of the same effect. */
  readonly name?: string;
  /** Draw order among all layers; lower is further back. */
  readonly depth?: number;
}

/** Shared plumbing for the built-in effects: options, glides and the scene connection. */
export abstract class BaseEffect<O extends object> implements Effect<O> {
  abstract readonly kind: string;
  abstract readonly layers: readonly LayerSpec[];
  readonly #name: string | undefined;
  protected readonly tunable: Tunable<O>;
  protected context: EffectContext | undefined;

  constructor(
    defaults: O,
    patch: DeepPartial<O> | undefined,
    check?: (options: O) => void,
    name?: string,
  ) {
    this.tunable = new Tunable(defaults, patch, check);
    this.#name = name;
  }

  get name(): string {
    return this.#name ?? this.kind;
  }

  get options(): Readonly<O> {
    return this.tunable.get(this.context?.now() ?? 0);
  }

  /** True while an option is still gliding toward a new value. */
  get gliding(): boolean {
    return this.tunable.gliding;
  }

  set(patch: DeepPartial<O>, tween?: TweenOptions): void {
    this.tunable.set(patch, this.context?.now() ?? 0, tween);
    this.context?.invalidate();
  }

  attach(context: EffectContext): void {
    this.context = context;
  }

  painter(kind: "webgl2"): Painter<GLSurface>;
  painter(kind: "canvas2d"): Promise<Painter<Canvas2DSurface>>;
  painter(kind: RendererKind): Painter | Promise<Painter> {
    return kind === "webgl2" ? this.glPainter() : this.canvas2dPainter();
  }

  protected abstract glPainter(): Painter<GLSurface>;
  protected abstract canvas2dPainter(): Promise<Painter<Canvas2DSurface>>;
}
