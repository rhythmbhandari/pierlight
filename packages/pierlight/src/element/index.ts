import { createScene, type Motion, type Scene, type SceneOptions } from "../core/scene.js";
import { presets, type PresetName } from "../presets/index.js";
import type { RendererKind } from "../types.js";

const STYLE = ":host{display:block;position:relative;overflow:hidden}:host([hidden]){display:none}";
const NUMBER_ATTRS = {
  fps: "fps",
  "idle-fps": "idleFps",
  quality: "quality",
  "max-pixel-ratio": "maxPixelRatio",
} as const;

/**
 * `<pier-light preset="green-light">`: weather with no build step. Give it a size with CSS.
 *
 * Attributes: preset, seed, renderer, motion, alt, avoid (a selector), fps, idle-fps,
 * quality, max-pixel-ratio. Set `element.options` to pass full scene options instead of a preset.
 * The light's level is written to `--pierlight-level` on the element.
 */
export class PierLightElement extends HTMLElement {
  static readonly observedAttributes = [
    "preset",
    "seed",
    "renderer",
    "motion",
    "alt",
    "avoid",
    ...Object.keys(NUMBER_ATTRS),
  ];

  #scene: Scene | null = null;
  #options: SceneOptions | null = null;
  readonly #root: ShadowRoot;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    this.#root.append(style);
  }

  /** The running scene, or null while disconnected. */
  get scene(): Scene | null {
    return this.#scene;
  }

  /** Full scene options. Setting them replaces the preset and restarts the scene. */
  get options(): SceneOptions | null {
    return this.#options;
  }
  set options(value: SceneOptions | null) {
    this.#options = value;
    this.#restart();
  }

  connectedCallback(): void {
    this.#start();
  }

  disconnectedCallback(): void {
    this.#scene?.destroy();
    this.#scene = null;
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (!this.#scene || before === after) return;
    if (name in NUMBER_ATTRS) {
      const key = NUMBER_ATTRS[name as keyof typeof NUMBER_ATTRS];
      this.#scene.set({
        [key]:
          after === null
            ? undefined
            : key === "quality" && after === "auto"
              ? "auto"
              : Number(after),
      });
    } else if (name === "motion") {
      this.#scene.set({ motion: (after ?? "auto") as Motion });
    } else if (name === "avoid") {
      this.#scene.set({ avoid: after ? [after] : [] });
    } else {
      this.#restart();
    }
  }

  #restart(): void {
    if (!this.isConnected) return;
    this.#scene?.destroy();
    this.#start();
  }

  #start(): void {
    const preset = (this.getAttribute("preset") ?? "green-light") as PresetName;
    const base = this.#options ?? (presets[preset] ?? presets["green-light"])();
    const num = (name: string) => {
      const v = this.getAttribute(name);
      return v === null || v === "" ? undefined : Number(v);
    };
    const quality = this.getAttribute("quality");
    const options: SceneOptions = {
      ...base,
      ...(num("seed") !== undefined && { seed: num("seed") }),
      ...(this.getAttribute("renderer") && {
        renderer: this.getAttribute("renderer") as RendererKind,
      }),
      ...(this.getAttribute("motion") && { motion: this.getAttribute("motion") as Motion }),
      ...(this.getAttribute("alt") && { alt: this.getAttribute("alt") as string }),
      ...(this.getAttribute("avoid") && { avoid: [this.getAttribute("avoid") as string] }),
      ...(num("fps") !== undefined && { fps: num("fps") }),
      ...(num("idle-fps") !== undefined && { idleFps: num("idle-fps") }),
      ...(quality && { quality: quality === "auto" ? "auto" : Number(quality) }),
      ...(num("max-pixel-ratio") !== undefined && { maxPixelRatio: num("max-pixel-ratio") }),
      cssVariable: false,
    } as SceneOptions;
    const holder = document.createElement("div");
    holder.style.cssText = "position:absolute;inset:0";
    this.#root.querySelector("div")?.remove();
    this.#root.append(holder);
    const scene = createScene(holder, options);
    scene.on("light", ({ level }) => this.style.setProperty("--pierlight-level", level.toFixed(3)));
    scene.ready.then(
      () => this.dispatchEvent(new CustomEvent("ready", { detail: { scene } })),
      () => {},
    );
    this.#scene = scene;
  }
}

if (typeof customElements !== "undefined" && !customElements.get("pier-light")) {
  customElements.define("pier-light", PierLightElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "pier-light": PierLightElement;
  }
}
