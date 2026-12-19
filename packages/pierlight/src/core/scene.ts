import { createRandom } from "../math/random.js";
import { GLRenderer } from "../render/gl/renderer.js";
import type { Renderer } from "../render/renderer.js";
import type { Effect, Frame, Painter, RendererKind, TweenOptions, View, Zone } from "../types.js";
import type { LightState } from "../effects/light/index.js";
import { DEV, checkNumber, fail } from "./dev.js";
import { browserEnvironment, type Environment } from "./env.js";
import { Emitter } from "./events.js";
import { LADDER, QualityController, type QualityLevel } from "./quality.js";
import { Pacer, sharedLoop, type FrameLoop, type LoopClient } from "./scheduler.js";
import type { AvoidTarget, ZoneTracker } from "./zones.js";

export type Motion = "auto" | "full" | "reduced";

/** Scene settings that can change while it runs, through `scene.set`. */
export interface SceneSettings {
  /** Frames per second while someone is around. */
  readonly fps: number;
  /** Frames per second after `idleAfter` ms without pointer, key or touch. */
  readonly idleFps: number;
  readonly idleAfter: number;
  /** "auto" follows the visitor's reduced-motion setting, live. */
  readonly motion: Motion;
  /** "auto" adapts to the device; 0 (best) to 4 pins a level. */
  readonly quality: "auto" | number;
  /** Upper limit on device pixels per CSS pixel. */
  readonly maxPixelRatio: number;
  /** Elements the near rain keeps off, such as headings. */
  readonly avoid: readonly AvoidTarget[];
  /** The moment shown when motion is reduced, in ms of weather time. */
  readonly stillTime: number;
}

export interface SceneOptions extends Partial<SceneSettings> {
  readonly effects?: readonly Effect[];
  /** Same seed, same picture. */
  readonly seed?: number;
  /** "auto" uses WebGL2 and falls back to Canvas2D. */
  readonly renderer?: "auto" | RendererKind;
  /** Describe the scene for screen readers. Without it the canvas is hidden from them as decoration. */
  readonly alt?: string;
  /** Write the light's level to `--pierlight-level` on the canvas's parent each frame. */
  readonly cssVariable?: boolean;
  /** Stop drawing while the canvas is scrolled out of view. */
  readonly pauseOffscreen?: boolean;
  /** For tests: stand-ins for the browser's clock, frames and preferences. */
  readonly environment?: Environment;
}

export interface SceneEvents {
  /** The canvas changed size. Fired before effects lay out, so options set here apply at once. */
  resize: View;
  ready: { readonly renderer: RendererKind };
  light: LightState;
  quality: { readonly index: number; readonly level: QualityLevel };
  contextlost: { readonly renderer: RendererKind };
  contextrestored: { readonly renderer: RendererKind };
  error: { readonly error: unknown };
}

/** Live numbers for debugging and benchmarks. */
export interface SceneStats {
  /** Frames drawn per second, smoothed. */
  readonly fps: number;
  /** Main-thread milliseconds spent drawing a frame, smoothed. GPU time is not included. */
  readonly drawMs: number;
  /** The adaptive quality level, 0 (best) to 4. */
  readonly quality: number;
  readonly pixelRatio: number;
}

/** Effect options are keyed by the effect's name: `{ rain: { density: 0.4 } }`. */
export type ScenePatch = Partial<SceneSettings> & { readonly [effectName: string]: unknown };

export interface Scene {
  readonly canvas: HTMLCanvasElement;
  /** The backend in use, or null until the scene is ready. */
  readonly renderer: RendererKind | null;
  /** Resolves after the first frame is drawn. */
  readonly ready: Promise<Scene>;
  readonly effects: readonly Effect[];
  readonly paused: boolean;
  readonly stats: SceneStats;
  /** The effect with this name (its kind unless you named it). */
  effect<E extends Effect = Effect>(name: string): E | undefined;
  /** Change scene settings or any effect's options, optionally gliding numbers and colours. */
  set(patch: ScenePatch, tween?: TweenOptions): void;
  pause(): void;
  resume(): void;
  /** Draws one exact moment, in ms of weather time. Same seed and time, same picture. */
  renderAt(time: number): void;
  on<K extends keyof SceneEvents>(type: K, listener: (detail: SceneEvents[K]) => void): () => void;
  /** Stops everything and frees the GPU, observers and listeners. Removes a canvas it created. */
  destroy(): void;
}

const DEFAULTS: SceneSettings = {
  fps: 30,
  idleFps: 8,
  idleAfter: 180_000,
  motion: "auto",
  quality: "auto",
  maxPixelRatio: 2,
  avoid: [],
  stillTime: 1500,
};

const SETTING_KEYS = new Set(Object.keys(DEFAULTS));
const NO_ZONES: readonly Zone[] = [];

function checkSettings(s: SceneSettings): void {
  if (!DEV) return;
  checkNumber("fps", s.fps, 1, 240);
  checkNumber("idleFps", s.idleFps, 0, 240);
  checkNumber("idleAfter", s.idleAfter, 0, Number.MAX_SAFE_INTEGER);
  checkNumber("maxPixelRatio", s.maxPixelRatio, 0.25, 4);
  if (!["auto", "full", "reduced"].includes(s.motion))
    fail(`motion must be "auto", "full" or "reduced", got ${JSON.stringify(s.motion)}`);
  if (s.quality !== "auto") checkNumber("quality", s.quality, 0, LADDER.length - 1);
}

interface PlacedLayer {
  readonly depth: number;
  readonly order: number;
  readonly effect: Effect;
  readonly index: number;
  painter: Painter;
}

function resolveCanvas(target: HTMLCanvasElement | Element | string): {
  canvas: HTMLCanvasElement;
  created: boolean;
} {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) fail(`no element matches ${JSON.stringify(target)}`);
  if (el instanceof HTMLCanvasElement) return { canvas: el, created: false };
  return { canvas: makeCanvas(el), created: true };
}

function makeCanvas(parent: Element): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
  if (parent instanceof HTMLElement && getComputedStyle(parent).position === "static") {
    parent.style.position = "relative";
  }
  parent.appendChild(canvas);
  return canvas;
}

/**
 * Starts weather on a canvas, or in an element (a canvas is made to fill it), or in the first
 * element matching a selector.
 *
 * ```ts
 * const scene = createScene("#sky", { effects: [fog(), rain()] });
 * ```
 */
export function createScene(
  target: HTMLCanvasElement | Element | string,
  options: SceneOptions = {},
): Scene {
  return new WeatherScene(target, options);
}

class WeatherScene implements Scene, LoopClient {
  canvas: HTMLCanvasElement;
  renderer: RendererKind | null = null;
  readonly ready: Promise<Scene>;
  readonly effects: readonly Effect[];

  #settings: SceneSettings;
  readonly #options: SceneOptions;
  readonly #env: Environment;
  readonly #loop: FrameLoop;
  readonly #events = new Emitter<SceneEvents>();
  readonly #pacer = new Pacer();
  readonly #quality: QualityController;
  /** Loaded only once something is to be avoided. */
  #zones: ZoneTracker | null = null;
  #zonesLoading: Promise<void> | null = null;
  #created: boolean;
  #backend: Renderer | null = null;
  #layers: PlacedLayer[] = [];
  #view: View | null = null;
  #cssSize = { width: 0, height: 0, deviceWidth: 0 };
  #laidOut: View | null = null;
  #start: number;
  #pausedAt: number | null = null;
  #onscreen = true;
  #lost = false;
  #destroyed = false;
  #running = false;
  #lastFrame = NaN;
  #pendingDraw = 0;
  #lastLevel = -1;
  #fps = 0;
  #drawMs = 0;
  readonly #cleanup: (() => void)[] = [];

  constructor(target: HTMLCanvasElement | Element | string, options: SceneOptions) {
    const { canvas, created } = resolveCanvas(target);
    this.canvas = canvas;
    this.#created = created;
    this.#options = options;
    this.#env = options.environment ?? browserEnvironment();
    this.#loop = sharedLoop(this.#env);
    this.#start = this.#env.now();
    const settings: SceneSettings = { ...DEFAULTS };
    for (const key of SETTING_KEYS) {
      const v = (options as Record<string, unknown>)[key];
      if (v !== undefined) (settings as unknown as Record<string, unknown>)[key] = v;
    }
    checkSettings(settings);
    this.#settings = settings;
    this.effects = [...(options.effects ?? [])];
    if (DEV) {
      const names = new Set<string>();
      for (const e of this.effects) {
        if (names.has(e.name))
          fail(`two effects are named "${e.name}"; give one a name, e.g. fog({ name: "low" })`);
        names.add(e.name);
      }
    }

    this.#describe();
    this.#quality = new QualityController((level, index) => {
      this.#measure();
      this.#events.emit("quality", { index, level });
    });
    if (settings.quality !== "auto") this.#quality.pin(settings.quality);

    const seed = options.seed ?? 1;
    this.effects.forEach((effect, i) => {
      effect.attach?.({
        random: () => createRandom(seed, `${effect.name}:${i}`),
        now: () => this.#env.now(),
        invalidate: () => this.#invalidate(),
        emit: (type, detail) => this.#events.emit(type as keyof SceneEvents, detail as never),
      });
    });
    this.#cleanup.push(this.#events.on("light", (s) => this.#writeLevel(s.level)));

    this.#observe();
    const zones = this.#trackZones();
    this.ready = Promise.all([this.#init(), zones]).then(() => this as Scene);
    this.ready.catch((error: unknown) => this.#events.emit("error", { error }));
  }

  // ---- public ----

  get paused(): boolean {
    return this.#pausedAt !== null;
  }

  get stats(): SceneStats {
    return {
      fps: this.#fps,
      drawMs: this.#drawMs,
      quality: this.#quality.index,
      pixelRatio: this.#view?.pixelRatio ?? 1,
    };
  }

  effect<E extends Effect = Effect>(name: string): E | undefined {
    return this.effects.find((e) => e.name === name) as E | undefined;
  }

  on<K extends keyof SceneEvents>(type: K, listener: (detail: SceneEvents[K]) => void): () => void {
    return this.#events.on(type, listener);
  }

  set(patch: ScenePatch, tween?: TweenOptions): void {
    const next = { ...this.#settings } as Record<string, unknown>;
    let touched = false;
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue;
      if (SETTING_KEYS.has(key)) {
        next[key] = value;
        touched = true;
        continue;
      }
      const effect = this.effect(key);
      if (!effect) {
        if (DEV) fail(`set: there is no setting or effect named "${key}"`);
        continue;
      }
      effect.set(value as never, tween);
    }
    if (touched) this.#applySettings(next as unknown as SceneSettings);
    this.#invalidate();
  }

  pause(): void {
    if (this.#pausedAt !== null) return;
    this.#pausedAt = this.#env.now();
    this.#sync();
  }

  resume(): void {
    if (this.#pausedAt === null) return;
    this.#start += this.#env.now() - this.#pausedAt;
    this.#pausedAt = null;
    this.#sync();
  }

  renderAt(time: number): void {
    this.#draw(time);
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#loop.delete(this);
    if (this.#pendingDraw) this.#env.cancelFrame(this.#pendingDraw);
    for (const off of this.#cleanup) off();
    this.#zones?.dispose();
    this.#disposeLayers();
    if (this.#backend?.kind === "webgl2") {
      const gl = (this.#backend as GLRenderer).gl;
      this.#backend.dispose();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    } else {
      this.#backend?.dispose();
    }
    this.#backend = null;
    this.#events.clear();
    if (this.#created) this.canvas.remove();
  }

  // ---- the loop ----

  onFrame(now: number): void {
    const s = this.#settings;
    const idle = this.#loop.idleFor(now) > s.idleAfter;
    const fps = idle ? s.idleFps : s.fps;
    if (fps <= 0 || !this.#pacer.due(now, fps)) return;
    if (!Number.isNaN(this.#lastFrame)) {
      const gap = now - this.#lastFrame;
      this.#fps += (1000 / Math.max(gap, 1) - this.#fps) * 0.1;
      if (s.quality === "auto" && !idle) this.#quality.sample(gap, 1000 / fps);
    }
    this.#lastFrame = now;
    this.#draw(now - this.#start);
  }

  onResume(): void {
    this.#quality.reset();
    this.#pacer.reset();
    this.#lastFrame = NaN;
  }

  // ---- internals ----

  get #still(): boolean {
    const m = this.#settings.motion;
    return m === "reduced" || (m === "auto" && this.#env.prefersReducedMotion());
  }

  async #init(): Promise<void> {
    const want = this.#options.renderer ?? "auto";
    if (want !== "canvas2d") {
      let gl: GLRenderer | null = null;
      try {
        gl = GLRenderer.create(this.canvas);
        if (gl) {
          await this.#usePainters(gl);
          this.#begin(gl); // the first frame compiles every shader, so a bad driver shows up here
          this.#watchContext(gl);
          return;
        }
      } catch (error) {
        if (want === "webgl2") throw error;
        if (DEV) console.warn("pierlight: WebGL2 failed, using Canvas2D instead.", error);
        this.#disposeLayers();
        gl?.dispose();
        this.#backend = null;
        this.renderer = null;
        if (!this.#replaceCanvas()) throw error;
      }
      if (want === "webgl2") fail("WebGL2 isn't available here");
    }
    const { Canvas2DRenderer } = await import("../render/canvas2d/renderer.js");
    const backend = new Canvas2DRenderer(this.canvas);
    await this.#usePainters(backend);
    this.#begin(backend);
  }

  #begin(backend: Renderer): void {
    if (this.#destroyed) return;
    this.#backend = backend;
    this.renderer = backend.kind;
    this.#measure();
    this.#draw(this.#time());
    this.#events.emit("ready", { renderer: backend.kind });
    this.#sync();
  }

  async #usePainters(backend: Renderer): Promise<void> {
    const layers: PlacedLayer[] = [];
    let order = 0;
    for (const effect of this.effects) {
      const painter = await effect.painter(backend.kind);
      painter.init(backend.surface as never);
      effect.layers.forEach((spec, index) => {
        layers.push({ depth: spec.depth, order: order++, effect, index, painter });
      });
    }
    // stable: equal depths keep the order the effects were given in
    layers.sort((a, b) => a.depth - b.depth || a.order - b.order);
    this.#layers = layers;
    this.#laidOut = null;
  }

  #disposeLayers(): void {
    const seen = new Set<Painter>();
    for (const l of this.#layers) {
      if (seen.has(l.painter)) continue;
      seen.add(l.painter);
      try {
        l.painter.dispose?.();
      } catch {
        /* the context may already be gone */
      }
    }
    this.#layers = [];
  }

  /** A canvas that has given out a WebGL context can't give a 2D one: swap in a fresh canvas. */
  #replaceCanvas(): boolean {
    if (!this.#created) return false;
    const old = this.canvas;
    const fresh = makeCanvas(old.parentElement ?? document.body);
    old.replaceWith(fresh);
    for (const { name, value } of [...old.attributes]) fresh.setAttribute(name, value);
    this.canvas = fresh;
    this.#zones?.dispose();
    this.#zones = null;
    this.#zonesLoading = null;
    void this.#trackZones();
    this.#observeCanvas();
    return true;
  }

  #watchContext(backend: GLRenderer): void {
    const canvas = this.canvas;
    let fallback = 0;
    const lost = (e: Event) => {
      e.preventDefault(); // tells the browser we want it back
      this.#lost = true;
      this.#sync();
      this.#events.emit("contextlost", { renderer: "webgl2" });
      // if it doesn't come back soon and the canvas is ours, carry on with Canvas2D
      fallback = window.setTimeout(() => void this.#fallBack(), 3000);
    };
    const restored = () => {
      clearTimeout(fallback);
      backend.restore();
      for (const l of this.#layers) l.painter.init(backend.surface);
      this.#laidOut = null;
      this.#lost = false;
      this.#events.emit("contextrestored", { renderer: "webgl2" });
      this.#draw(this.#time());
      this.#sync();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    this.#cleanup.push(() => {
      clearTimeout(fallback);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    });
  }

  async #fallBack(): Promise<void> {
    if (this.#destroyed || !this.#lost || !this.#replaceCanvas()) return;
    this.#layers = [];
    const { Canvas2DRenderer } = await import("../render/canvas2d/renderer.js");
    const backend = new Canvas2DRenderer(this.canvas);
    await this.#usePainters(backend);
    this.#lost = false;
    this.#begin(backend);
  }

  #time(): number {
    if (this.#still) return this.#settings.stillTime;
    return (this.#pausedAt ?? this.#env.now()) - this.#start;
  }

  #observeCanvas(): void {
    if (typeof ResizeObserver === "undefined") return;
    const canvas = this.canvas;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.contentRect;
      const device = entry.devicePixelContentBoxSize?.[0];
      this.#cssSize = {
        width: box.width,
        height: box.height,
        deviceWidth: device?.inlineSize ?? 0,
      };
      this.#measure();
      this.#invalidate();
    });
    try {
      observer.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      observer.observe(canvas); // Safari before 17.4
    }
    this.#cleanup.push(() => observer.disconnect());
  }

  #observe(): void {
    this.#observeCanvas();
    this.#cleanup.push(
      this.#env.onReducedMotionChange(() => {
        this.#pacer.reset();
        this.#sync();
        this.#invalidate();
      }),
    );
    if ((this.#options.pauseOffscreen ?? true) && typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(([entry]) => {
        this.#onscreen = entry?.isIntersecting ?? true;
        this.#sync();
      });
      io.observe(this.canvas);
      this.#cleanup.push(() => io.disconnect());
    }
  }

  /** Works out the view from the canvas size, the device and the quality level. */
  #measure(): void {
    let { width, height, deviceWidth } = this.#cssSize;
    if (!width || !height) {
      const r = this.canvas.getBoundingClientRect();
      width = r.width;
      height = r.height;
      deviceWidth = 0;
    }
    if (!width || !height) return;
    const dpr = this.#env.devicePixelRatio();
    let pixelRatio = Math.min(dpr, this.#settings.maxPixelRatio, this.#quality.level.maxPixelRatio);
    // at the full device ratio, use the exact device-pixel size so the canvas maps 1:1
    if (pixelRatio === dpr && deviceWidth) pixelRatio = deviceWidth / width;
    const v = this.#view;
    if (v && v.width === width && v.height === height && v.pixelRatio === pixelRatio) return;
    this.#view = { width, height, pixelRatio };
  }

  #draw(time: number): void {
    const backend = this.#backend;
    const view = this.#view;
    if (!backend || !view || this.#lost || this.#destroyed) return;
    if (this.#laidOut !== view) {
      backend.resize(view);
      this.#events.emit("resize", view);
      for (const e of this.effects) e.layout?.(view);
      for (const l of this.#layers) l.painter.resize?.(view);
      this.#zones?.invalidate();
      this.#laidOut = view;
    }
    const still = this.#still;
    const frame: Frame = {
      time,
      view,
      still,
      zones: (this.#zones?.current() ?? NO_ZONES) as readonly Zone[],
      detail: this.#quality.level.detail * (this.#env.saveData() ? 0.6 : 1),
    };
    const started = this.#env.now();
    for (const e of this.effects) e.tick?.(frame);
    backend.begin();
    for (const l of this.#layers) l.painter.draw(l.index, frame);
    this.#drawMs += (this.#env.now() - started - this.#drawMs) * 0.1;
  }

  /** Draw once soon, when the loop isn't already drawing every frame. */
  #invalidate(): void {
    if (this.#running || this.#pendingDraw || this.#destroyed) return;
    this.#pendingDraw = this.#env.requestFrame(() => {
      this.#pendingDraw = 0;
      this.#draw(this.#time());
      // keep going while an option glides, so the change is seen even when nothing else moves
      if (this.effects.some((e) => (e as { gliding?: boolean }).gliding)) this.#invalidate();
    });
  }

  /** Joins or leaves the shared loop depending on whether there's anything to animate. */
  #sync(): void {
    const run =
      !this.#destroyed &&
      !this.#lost &&
      !!this.#backend &&
      this.#onscreen &&
      !this.paused &&
      !this.#still;
    if (run === this.#running) return;
    this.#running = run;
    if (run) {
      this.#pacer.reset();
      this.#lastFrame = NaN;
      this.#loop.add(this);
    } else {
      this.#loop.delete(this);
      this.#invalidate();
    }
  }

  #applySettings(next: SceneSettings): void {
    checkSettings(next);
    const before = this.#settings;
    this.#settings = next;
    if (next.quality !== before.quality)
      this.#quality.pin(next.quality === "auto" ? null : next.quality);
    if (next.avoid !== before.avoid) void this.#trackZones();
    if (next.maxPixelRatio !== before.maxPixelRatio || next.quality !== before.quality)
      this.#measure();
    if (next.motion !== before.motion) this.#sync();
  }

  /** Keeps the avoid list up to date, loading the tracker the first time there's something to avoid. */
  #trackZones(): Promise<void> {
    if (this.#zones) {
      this.#zones.set(this.#settings.avoid);
      return Promise.resolve();
    }
    if (!this.#settings.avoid.length) return Promise.resolve();
    return (this.#zonesLoading ??= import("./zones.js").then(({ ZoneTracker }) => {
      if (this.#destroyed) return;
      this.#zones = new ZoneTracker(this.canvas);
      this.#zones.set(this.#settings.avoid);
      this.#invalidate();
    }));
  }

  #describe(): void {
    const alt = this.#options.alt;
    if (alt) {
      this.canvas.setAttribute("role", "img");
      this.canvas.setAttribute("aria-label", alt);
      this.canvas.removeAttribute("aria-hidden");
    } else if (!this.canvas.hasAttribute("aria-label")) {
      this.canvas.setAttribute("aria-hidden", "true");
    }
  }

  #writeLevel(level: number): void {
    if (this.#options.cssVariable === false) return;
    if (Math.abs(level - this.#lastLevel) < 0.004) return;
    this.#lastLevel = level;
    const parent = this.canvas.parentElement;
    parent?.style.setProperty("--pierlight-level", level.toFixed(3));
  }
}
