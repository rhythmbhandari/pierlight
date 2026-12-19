import type { Environment } from "./env.js";

export interface LoopClient {
  /** Called on every animation frame while the client is running. */
  onFrame(time: number): void;
  /** Called when the page comes back after being hidden, so gaps aren't mistaken for lag. */
  onResume?(): void;
}

/**
 * One requestAnimationFrame for the whole page, however many scenes there are. It runs only
 * while some scene needs it and the page is visible, and keeps the time of the last sign of
 * life so each scene can slow down when nobody is around.
 */
export class FrameLoop {
  readonly #clients = new Set<LoopClient>();
  readonly #env: Environment;
  #handle = 0;
  #lastActivity: number;
  #unlisten: (() => void)[] = [];

  constructor(env: Environment) {
    this.#env = env;
    this.#lastActivity = env.now();
  }

  /** Milliseconds since the last pointer, key or touch. */
  idleFor(now: number): number {
    return now - this.#lastActivity;
  }

  add(client: LoopClient): void {
    if (!this.#clients.size) this.#listen();
    this.#clients.add(client);
    this.#start();
  }

  delete(client: LoopClient): void {
    this.#clients.delete(client);
    if (!this.#clients.size) {
      this.#stop();
      for (const off of this.#unlisten) off();
      this.#unlisten = [];
    }
  }

  #listen(): void {
    this.#unlisten.push(
      this.#env.onActivity(() => {
        this.#lastActivity = this.#env.now();
      }),
      this.#env.onVisibilityChange(() => {
        if (this.#env.hidden()) return this.#stop();
        this.#lastActivity = this.#env.now();
        for (const c of this.#clients) c.onResume?.();
        this.#start();
      }),
    );
  }

  #start(): void {
    if (this.#handle || this.#env.hidden() || !this.#clients.size) return;
    const tick = (time: number) => {
      this.#handle = this.#env.requestFrame(tick);
      for (const c of this.#clients) c.onFrame(time);
    };
    this.#handle = this.#env.requestFrame(tick);
  }

  #stop(): void {
    if (this.#handle) this.#env.cancelFrame(this.#handle);
    this.#handle = 0;
  }
}

const loops = new WeakMap<Environment, FrameLoop>();
export const sharedLoop = (env: Environment): FrameLoop => {
  let loop = loops.get(env);
  if (!loop) loops.set(env, (loop = new FrameLoop(env)));
  return loop;
};

/**
 * Decides which animation frames to draw so a scene keeps a steady rate under the display's.
 * Slots advance by whole intervals, so the rate doesn't drift, and a long stall skips ahead
 * instead of trying to catch up.
 */
export class Pacer {
  #next = -Infinity;

  /** True if a frame should be drawn at `time` for a target of `fps` frames per second. */
  due(time: number, fps: number): boolean {
    const interval = 1000 / fps;
    // a frame up to a quarter interval early still counts: rAF times jitter around the vsync
    if (time < this.#next - interval * 0.25) return false;
    this.#next += interval;
    if (this.#next < time) this.#next = time + interval; // first frame, or after a stall
    return true;
  }

  reset(): void {
    this.#next = -Infinity;
  }
}
