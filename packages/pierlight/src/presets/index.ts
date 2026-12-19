import type { SceneOptions } from "../core/scene.js";
import { fog, type FogOptions } from "../effects/fog/index.js";
import { light, type LightOptions } from "../effects/light/index.js";
import { rain, type RainOptions } from "../effects/rain/index.js";
import { ripples, type RippleOptions } from "../effects/ripples/index.js";
import type { DeepPartial } from "../types.js";

/** Scene options plus a patch for each of the preset's effects, by name. */
export interface PresetOverrides extends Omit<SceneOptions, "effects"> {
  readonly rain?: DeepPartial<RainOptions>;
  readonly fog?: DeepPartial<FogOptions>;
  readonly lowFog?: DeepPartial<FogOptions>;
  readonly light?: DeepPartial<LightOptions>;
  readonly ripples?: DeepPartial<RippleOptions>;
}

const split = (o: PresetOverrides = {}) => {
  const { rain: r, fog: f, lowFog: lf, light: l, ripples: rp, ...scene } = o;
  return { r, f, lf, l, rp, scene };
};

/**
 * Night, heavy rain and fog over water, and a green light blinking slowly across it.
 * The weather of rhyb.dev/gatsby/.
 */
export function greenLight(overrides?: PresetOverrides): SceneOptions {
  const { r, f, lf, l, rp, scene } = split(overrides);
  return {
    ...scene,
    effects: [
      fog({ y: 0.47, height: 0.5, opacity: 0.17, speed: 9, depth: 100, ...f }),
      light({ x: 0.62, y: 0.41, ...l }),
      rain(r),
      ripples({ top: 0.47, ...rp }),
      fog({
        name: "lowFog",
        y: 0.78,
        height: 0.5,
        color: "rgb(110, 175, 172)",
        opacity: 0.11,
        speed: 16,
        breathe: 0.2,
        depth: 300,
        ...lf,
      }),
    ],
  };
}

/** Light, slow rain and a thin mist. */
export function drizzle(overrides?: PresetOverrides): SceneOptions {
  const { r, f, rp, scene } = split(overrides);
  return {
    ...scene,
    effects: [
      fog({ y: 0.5, height: 0.8, opacity: 0.1, speed: 6, ...f }),
      rain({
        density: 0.35,
        speed: 0.75,
        length: 0.7,
        wind: 0.06,
        close: { enabled: false, avoid: true },
        ...r,
      }),
      ripples({ top: 0.55, density: 0.4, ...rp }),
    ],
  };
}

/** A storm: dense, fast, slanted rain. */
export function downpour(overrides?: PresetOverrides): SceneOptions {
  const { r, f, rp, scene } = split(overrides);
  return {
    ...scene,
    effects: [
      fog({ y: 0.45, height: 0.6, opacity: 0.2, speed: 22, ...f }),
      rain({ density: 1.8, speed: 1.35, wind: 0.24, length: 1.2, ...r }),
      ripples({ top: 0.5, density: 1.6, speed: 1.3, ...rp }),
    ],
  };
}

/** Fog alone, in two banks. */
export function mist(overrides?: PresetOverrides): SceneOptions {
  const { f, lf, scene } = split(overrides);
  return {
    ...scene,
    effects: [
      fog({ y: 0.4, height: 0.6, opacity: 0.22, speed: 7, ...f }),
      fog({
        name: "lowFog",
        y: 0.8,
        height: 0.5,
        opacity: 0.16,
        speed: 13,
        breathe: 0.25,
        depth: 300,
        ...lf,
      }),
    ],
  };
}

export const presets = {
  "green-light": greenLight,
  drizzle,
  downpour,
  mist,
} as const;

export type PresetName = keyof typeof presets;
