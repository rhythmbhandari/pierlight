import { mixColor, parseColor, type RGBA } from "../../math/color.js";
import type { View } from "../../types.js";
import type { LightOptions } from "./index.js";

const WHITE: RGBA = [1, 1, 1, 1];

/** One soft ellipse: colour and alpha at the centre, at `stop`, and nothing at the rim. */
export interface Glow {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
  readonly inner: RGBA;
  readonly outer: RGBA;
  /** Alphas at the centre and at `stop`; both scale with the light's level. */
  readonly a0: number;
  readonly a1: number;
  readonly stop: number;
}

/**
 * The light's shapes for a view, shared by both renderers so they can't drift apart. Alphas are
 * for a level of 1; painters multiply by the level each frame.
 */
export function lightParts(o: LightOptions, view: View) {
  const x = o.x * view.width;
  const y = o.y * view.height;
  const color = parseColor(o.color);
  const haloColor = parseColor(o.halo.color);
  // the halo reaches a little past the edges, so its falloff never shows a rim
  const U = Math.max(view.width + 160, view.height) * (o.halo.radius / 0.75);
  const k = o.halo.opacity / 0.3;
  const halo: Glow[] = [
    {
      x,
      y,
      rx: U * 0.75,
      ry: U * 0.5,
      inner: haloColor,
      outer: haloColor,
      a0: 0.26 * k,
      a1: 0.26 * k,
      stop: 0,
    },
    {
      x,
      y,
      rx: U * 0.3,
      ry: U * 0.24,
      inner: mixColor(haloColor, color, 0.5),
      outer: mixColor(haloColor, color, 0.5),
      a0: 0.32 * k,
      a1: 0.32 * k,
      stop: 0,
    },
    {
      x,
      y,
      rx: U * 0.12,
      ry: U * 0.1,
      inner: mixColor(color, WHITE, 0.45),
      outer: mixColor(color, WHITE, 0.45),
      a0: 0.3 * k,
      a1: 0.3 * k,
      stop: 0,
    },
  ];
  const core = (boost: number): Glow => {
    const r = o.size * (1.4 + 0.5 * boost);
    return {
      x,
      y,
      rx: r,
      ry: r,
      inner: mixColor(color, WHITE, 0.6),
      outer: color,
      a0: 0.95,
      a1: 0.5,
      stop: 0.15,
    };
  };
  const dot = { x, y, r: Math.max(1.6, o.size * 0.09), color: mixColor(color, WHITE, 0.85) };
  const waterY = o.reflection.y * view.height;
  const reach = Math.max(0, view.height - waterY) * o.reflection.length;
  const reflection: Glow = {
    x,
    y: waterY,
    rx: (reach / 3.2) * o.reflection.width,
    ry: reach,
    inner: mixColor(color, WHITE, 0.2),
    outer: color,
    a0: o.reflection.opacity,
    a1: o.reflection.opacity,
    stop: 0,
  };
  return { halo, core, dot, reflection };
}
