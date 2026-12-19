import { easings, type Easing } from "../math/ease.js";
import { mixColor, parseColor, rgbaString } from "../math/color.js";
import type { DeepPartial, TweenOptions } from "../types.js";

type Plain = Record<string, unknown>;

interface Tween {
  readonly path: readonly string[];
  readonly from: number | string;
  readonly to: number | string;
  readonly start: number;
  readonly duration: number;
  readonly ease: Easing;
}

const isPlain = (v: unknown): v is Plain =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.getPrototypeOf(v) === Object.prototype;

const looksLikeColor = (v: unknown): v is string =>
  typeof v === "string" && /^(#|rgb|hsl|oklch|oklab|lab|lch|color\()/i.test(v.trim());

function getPath(obj: Plain, path: readonly string[]): unknown {
  let v: unknown = obj;
  for (const key of path) v = (v as Plain)[key];
  return v;
}

function setPath(obj: Plain, path: readonly string[], value: unknown): void {
  let v = obj;
  for (let i = 0; i < path.length - 1; i++) v = v[path[i] as string] as Plain;
  v[path[path.length - 1] as string] = value;
}

function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(clone) as T;
  if (isPlain(value)) {
    const out: Plain = {};
    for (const key in value) out[key] = clone(value[key]);
    return out as T;
  }
  return value;
}

/**
 * An effect's options, changeable at any time. Numbers and colours can glide to new values;
 * everything else switches at once. Reading is free when nothing is gliding: the same frozen
 * object comes back every time, so painters can compare by identity.
 */
export class Tunable<O extends object> {
  #target: O;
  #current: O;
  #tweens: Tween[] = [];
  readonly #check: ((options: O) => void) | undefined;

  constructor(defaults: O, patch: DeepPartial<O> | undefined, check?: (options: O) => void) {
    this.#check = check;
    this.#target = clone(defaults);
    if (patch) this.#merge(this.#target as Plain, patch as Plain, []);
    this.#check?.(this.#target);
    this.#current = this.#target;
  }

  /** The options at `now` (wall-clock ms). */
  get(now: number): O {
    if (!this.#tweens.length) return this.#current;
    const out = clone(this.#target) as Plain;
    this.#tweens = this.#tweens.filter((tw) => {
      const t = tw.duration > 0 ? Math.min(1, (now - tw.start) / tw.duration) : 1;
      setPath(out, tw.path, mix(tw.from, tw.to, tw.ease(t)));
      return t < 1;
    });
    this.#current = out as O;
    return this.#current;
  }

  get target(): O {
    return this.#target;
  }

  get gliding(): boolean {
    return this.#tweens.length > 0;
  }

  set(patch: DeepPartial<O>, now: number, tween: TweenOptions = {}): void {
    const before = this.get(now) as Plain;
    const next = clone(this.#target) as Plain;
    const changed: string[][] = [];
    this.#merge(next, patch as Plain, [], changed);
    this.#check?.(next as O);
    const duration = Math.max(0, tween.duration ?? 0);
    const ease = easings[tween.easing ?? "inOut"];
    // a new glide on a path replaces any glide already running there, starting from where it is now
    this.#tweens = this.#tweens.filter(
      (tw) => !changed.some((p) => p.join(".") === tw.path.join(".")),
    );
    if (duration > 0) {
      for (const path of changed) {
        const from = getPath(before, path);
        const to = getPath(next, path);
        if (from === to) continue;
        if (typeof from === "number" && typeof to === "number") {
          this.#tweens.push({ path, from, to, start: now, duration, ease });
        } else if (looksLikeColor(from) && looksLikeColor(to)) {
          this.#tweens.push({ path, from, to, start: now, duration, ease });
        }
      }
    }
    this.#target = next as O;
    this.#current = this.#target;
    if (this.#tweens.length) this.get(now);
  }

  #merge(into: Plain, patch: Plain, path: string[], changed?: string[][]): void {
    for (const key of Object.keys(patch)) {
      const value = patch[key];
      if (value === undefined) continue;
      const here = [...path, key];
      if (isPlain(value) && isPlain(into[key])) {
        this.#merge(into[key] as Plain, value, here, changed);
      } else {
        into[key] = clone(value);
        changed?.push(here);
      }
    }
  }
}

function mix(from: number | string, to: number | string, t: number): number | string {
  if (typeof from === "number" && typeof to === "number") return from + (to - from) * t;
  const c = mixColor(parseColor(String(from)), parseColor(String(to)), t);
  return rgbaString(c, c[3]);
}
