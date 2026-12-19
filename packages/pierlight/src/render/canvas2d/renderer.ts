import type { View } from "../../types.js";
import type { Renderer } from "../renderer.js";
import type { Canvas2DSurface } from "./surface.js";

export class Canvas2DRenderer implements Renderer {
  readonly kind = "canvas2d" as const;
  readonly surface: Canvas2DSurface;
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #scratch = new Map<string, HTMLCanvasElement>();
  #view: View = { width: 1, height: 1, pixelRatio: 1 };

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("pierlight: this canvas can't give a 2D context");
    this.#canvas = canvas;
    this.#ctx = ctx;
    this.surface = {
      kind: "canvas2d",
      ctx,
      view: () => this.#view,
      scratch: (key, width, height) => {
        let c = this.#scratch.get(key);
        if (!c) this.#scratch.set(key, (c = document.createElement("canvas")));
        if (c.width !== width) c.width = width;
        if (c.height !== height) c.height = height;
        return c;
      },
    };
  }

  resize(view: View): void {
    this.#view = view;
    const w = Math.max(1, Math.round(view.width * view.pixelRatio));
    const h = Math.max(1, Math.round(view.height * view.pixelRatio));
    if (this.#canvas.width !== w) this.#canvas.width = w;
    if (this.#canvas.height !== h) this.#canvas.height = h;
  }

  begin(): void {
    const { pixelRatio } = this.#view;
    const ctx = this.#ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  dispose(): void {
    for (const c of this.#scratch.values()) c.width = c.height = 0;
    this.#scratch.clear();
  }
}
