import type { Environment } from "../../src/core/env.js";
import { browserEnvironment } from "../../src/core/env.js";

/** A host element of a fixed size, removed after each test by `cleanup`. */
export function host(width = 320, height = 200): HTMLDivElement {
  const el = document.createElement("div");
  el.style.cssText = `position:relative;width:${width}px;height:${height}px;background:#031012`;
  el.dataset.testid = "host";
  document.body.append(el);
  return el;
}

export function cleanup(): void {
  document.body.replaceChildren();
}

/** The real browser, with reduced motion forced on or off and frame requests counted. */
export function environment(reducedMotion: boolean): Environment & { frames: number } {
  const real = browserEnvironment();
  const env = {
    ...real,
    frames: 0,
    prefersReducedMotion: () => reducedMotion,
    onReducedMotionChange: () => () => {},
    requestFrame: (cb: (t: number) => void) => {
      env.frames++;
      return real.requestFrame(cb);
    },
  };
  return env;
}

/** Alpha of every pixel in a rectangle of the canvas (device pixels), right after drawing. */
export function alphaIn(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
): number {
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(canvas, 0, 0);
  const data = ctx.getImageData(x, y, w, h).data;
  let sum = 0;
  for (let i = 3; i < data.length; i += 4) sum += data[i] as number;
  return sum / (w * h * 255);
}

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
