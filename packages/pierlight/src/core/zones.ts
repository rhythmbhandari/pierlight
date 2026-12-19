import type { Zone } from "../math/zone.js";

/** Something the near rain should keep off: an element, a CSS selector, or either with settings. */
export type AvoidTarget = Element | string | AvoidSpec;

export interface AvoidSpec {
  readonly element: Element | string;
  /** Extra room around the element, in CSS pixels. */
  readonly padding?: number;
  readonly radius?: number;
  /** Distance over which the rain fades back in. */
  readonly feather?: number;
  /** How much rain is left inside, 0 to 1. */
  readonly keep?: number;
}

const DEFAULTS = { padding: 16, radius: 32, feather: 56, keep: 0 };
export const MAX_ZONES = 8;

/**
 * Keeps the avoid list as rectangles relative to the canvas. Layout is read only after
 * something moved (a resize or a scroll), never on every frame.
 */
export class ZoneTracker {
  #zones: Zone[] = [];
  #dirty = true;
  #specs: AvoidSpec[] = [];
  #resize: ResizeObserver | undefined;
  readonly #canvas: HTMLCanvasElement;
  readonly #markDirty = () => {
    this.#dirty = true;
  };

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    if (typeof ResizeObserver !== "undefined") this.#resize = new ResizeObserver(this.#markDirty);
    addEventListener("scroll", this.#markDirty, { passive: true, capture: true });
    addEventListener("resize", this.#markDirty, { passive: true });
  }

  set(targets: readonly AvoidTarget[]): void {
    this.#specs = targets.map((t) =>
      typeof t === "string" || t instanceof Element ? { element: t } : t,
    );
    this.#resize?.disconnect();
    for (const el of this.#elements()) this.#resize?.observe(el);
    this.#dirty = true;
  }

  /** Mark as stale, for example when fonts load and text reflows. */
  invalidate(): void {
    this.#dirty = true;
  }

  current(): readonly Zone[] {
    if (!this.#dirty) return this.#zones;
    this.#dirty = false;
    const box = this.#canvas.getBoundingClientRect();
    const zones: Zone[] = [];
    for (const spec of this.#specs) {
      for (const el of this.#resolve(spec.element)) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const pad = spec.padding ?? DEFAULTS.padding;
        zones.push({
          x: r.left - box.left - pad,
          y: r.top - box.top - pad,
          width: r.width + pad * 2,
          height: r.height + pad * 2,
          radius: spec.radius ?? DEFAULTS.radius,
          feather: spec.feather ?? DEFAULTS.feather,
          keep: spec.keep ?? DEFAULTS.keep,
        });
      }
    }
    this.#zones = zones.slice(0, MAX_ZONES);
    return this.#zones;
  }

  dispose(): void {
    this.#resize?.disconnect();
    removeEventListener("scroll", this.#markDirty, { capture: true });
    removeEventListener("resize", this.#markDirty);
  }

  #resolve(target: Element | string): Element[] {
    return typeof target === "string" ? [...document.querySelectorAll(target)] : [target];
  }

  #elements(): Element[] {
    return this.#specs.flatMap((s) => this.#resolve(s.element));
  }
}
