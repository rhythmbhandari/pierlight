/** One step on the quality ladder. */
export interface QualityLevel {
  /** The most device pixels per CSS pixel the canvas may use. */
  readonly maxPixelRatio: number;
  /** Share of particles drawn, 0 to 1. */
  readonly detail: number;
}

export const LADDER: readonly QualityLevel[] = [
  { maxPixelRatio: 2, detail: 1 },
  { maxPixelRatio: 1.5, detail: 1 },
  { maxPixelRatio: 1, detail: 1 },
  { maxPixelRatio: 1, detail: 0.65 },
  { maxPixelRatio: 0.75, detail: 0.45 },
];

export interface QualityOptions {
  /** Frames to watch before deciding anything. */
  readonly window?: number;
  /** Share of late frames that counts as struggling. */
  readonly stepDownAt?: number;
  /** Share of late frames under which it is safe to try one step up. */
  readonly stepUpAt?: number;
  /** Frames of calm needed before stepping up. Much longer than stepping down, so it never flickers. */
  readonly calmFrames?: number;
}

/**
 * Watches how late frames arrive and walks the quality ladder. It steps down quickly when the
 * device struggles and up slowly when it has been calm for a while (hysteresis), using an
 * exponential moving average of the late-frame rate so one hiccup never changes anything.
 */
export class QualityController {
  #level = 0;
  #lateRate = 0;
  #seen = 0;
  #calm = 0;
  #pinned = false;
  readonly #alpha: number;
  readonly #window: number;
  readonly #down: number;
  readonly #up: number;
  readonly #calmFrames: number;

  constructor(
    readonly onChange: (level: QualityLevel, index: number) => void,
    options: QualityOptions = {},
  ) {
    this.#window = options.window ?? 60;
    this.#alpha = 2 / (this.#window + 1);
    this.#down = options.stepDownAt ?? 0.25;
    this.#up = options.stepUpAt ?? 0.02;
    this.#calmFrames = options.calmFrames ?? 600;
  }

  get level(): QualityLevel {
    return LADDER[this.#level] as QualityLevel;
  }

  get index(): number {
    return this.#level;
  }

  /** Pins the level (manual quality) or releases it with `null`. */
  pin(index: number | null): void {
    this.#pinned = index !== null;
    if (index !== null) this.#go(Math.max(0, Math.min(LADDER.length - 1, Math.round(index))));
  }

  /**
   * Reports the gap since the previous frame and the gap we were aiming for. A frame is late
   * when it arrives more than 50% after its slot.
   */
  sample(gap: number, target: number): void {
    if (this.#pinned) return;
    const late = gap > target * 1.5 ? 1 : 0;
    this.#lateRate += (late - this.#lateRate) * this.#alpha;
    this.#seen++;
    if (this.#seen < this.#window) return;
    if (this.#lateRate > this.#down && this.#level < LADDER.length - 1) {
      this.#go(this.#level + 1);
    } else if (this.#lateRate < this.#up && this.#level > 0) {
      if (++this.#calm >= this.#calmFrames) this.#go(this.#level - 1);
    } else {
      this.#calm = 0;
    }
  }

  /** Forget history, for example after the tab was hidden: those gaps say nothing. */
  reset(): void {
    this.#lateRate = 0;
    this.#seen = 0;
    this.#calm = 0;
  }

  #go(index: number): void {
    if (index === this.#level) return;
    this.#level = index;
    this.reset();
    this.onChange(this.level, index);
  }
}
