import {
  createElement,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactElement,
  type RefObject,
} from "react";
import { createScene, type Scene, type SceneOptions, type ScenePatch } from "../core/scene.js";
import type { LightState } from "../effects/light/index.js";
import type { TweenOptions } from "../types.js";

export interface PierLightProps {
  /**
   * Scene options, read once when the component mounts, so effect instances aren't rebuilt on
   * every render. Pass a function to build them lazily. Use `settings` for live changes.
   */
  readonly options: SceneOptions | (() => SceneOptions);
  /** Applied with `scene.set` whenever it changes (compared by value). */
  readonly settings?: ScenePatch;
  /** How `settings` changes glide. */
  readonly tween?: TweenOptions;
  readonly onReady?: (scene: Scene) => void;
  readonly onLight?: (state: LightState) => void;
  readonly className?: string;
  readonly style?: CSSProperties;
}

/**
 * Runs a scene in `ref`'s element for as long as the component is mounted.
 * Returns a ref to the scene, filled once it exists.
 */
export function usePierLight(
  ref: RefObject<HTMLElement | null>,
  options: SceneOptions | (() => SceneOptions),
): RefObject<Scene | null> {
  const scene = useRef<Scene | null>(null);
  const initial = useRef(options);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = initial.current;
    const s = createScene(el, typeof o === "function" ? o() : o);
    scene.current = s;
    return () => {
      s.destroy();
      scene.current = null;
    };
  }, [ref]);
  return scene;
}

/** A div that fills with weather. Size it with `className` or `style`. */
export function PierLight(props: PierLightProps): ReactElement {
  const { options, settings, tween, onReady, onLight, className, style } = props;
  const host = useRef<HTMLDivElement>(null);
  const scene = usePierLight(host, options);
  const callbacks = useRef({ onReady, onLight });
  callbacks.current = { onReady, onLight };

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    const offLight = s.on("light", (state) => callbacks.current.onLight?.(state));
    void s.ready.then(
      (r) => callbacks.current.onReady?.(r),
      () => {},
    );
    return offLight;
  }, [scene]);

  const key = settings ? JSON.stringify(settings) : "";
  useEffect(() => {
    if (settings) scene.current?.set(settings, tween);
    // compared by value through `key`, so a new object with the same contents does nothing
  }, [key]);

  return createElement("div", { ref: host, className, style: { position: "relative", ...style } });
}
