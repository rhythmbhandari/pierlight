import type { RendererKind, Surface, View } from "../types.js";

/** A drawing backend. The scene talks to this, never to WebGL or Canvas2D directly. */
export interface Renderer {
  readonly kind: RendererKind;
  readonly surface: Surface;
  resize(view: View): void;
  /** Clears the canvas for a new frame. */
  begin(): void;
  dispose(): void;
}
