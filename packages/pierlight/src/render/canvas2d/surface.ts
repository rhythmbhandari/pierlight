import type { View } from "../../types.js";

export interface Canvas2DSurface {
  readonly kind: "canvas2d";
  readonly ctx: CanvasRenderingContext2D;
  /** A scratch canvas of the given size in device pixels; pass the same key to reuse one. */
  scratch(key: string, width: number, height: number): HTMLCanvasElement;
  view(): View;
}
