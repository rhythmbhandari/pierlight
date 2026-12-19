import { DEV, checkNumber, fail } from "../../core/dev.js";
import { BaseEffect } from "../base.js";
import type { Frame, LayerSpec, Painter, View } from "../../types.js";
import type { GLSurface } from "../../render/gl/surface.js";
import type { Canvas2DSurface } from "../../render/canvas2d/surface.js";
import { CustomLayerGL } from "./gl.js";

/** Draws your own picture with the Canvas2D API. The context is already scaled to CSS pixels. */
export type DrawLayer = (ctx: CanvasRenderingContext2D, view: View, frame: Frame) => void;

export interface LayerOptions {
  readonly opacity: number;
}

export interface LayerSetup {
  readonly name?: string;
  /** Where it sits among the weather. Rain's main fall is at 130 and its close drops at 400. */
  readonly depth: number;
  readonly draw: DrawLayer;
  /**
   * False (the default) draws once per resize and reuses the picture, which is free per frame.
   * True draws every frame.
   */
  readonly animated?: boolean;
  readonly opacity?: number;
}

/**
 * Your own drawing, placed between the weather's layers: a pier in front of the far rain and
 * behind the close drops, a skyline inside the fog. Works with both renderers.
 */
export class CustomLayer extends BaseEffect<LayerOptions> {
  readonly kind = "layer";
  readonly layers: readonly LayerSpec[];
  readonly draw: DrawLayer;
  readonly animated: boolean;
  /** Bumped by `redraw()`; painters repaint a still picture when it changes. */
  version = 0;

  constructor(setup: LayerSetup) {
    if (DEV && typeof setup?.draw !== "function")
      fail("layer() needs a draw(ctx, view, frame) function");
    super(
      { opacity: 1 },
      { opacity: setup.opacity ?? 1 },
      (o) => DEV && checkNumber("layer.opacity", o.opacity, 0, 1),
      setup.name,
    );
    this.layers = [{ name: "picture", depth: setup.depth }];
    this.draw = setup.draw;
    this.animated = setup.animated ?? false;
  }

  /** Paint a still layer again, for example after the things it draws have changed. */
  redraw(): void {
    this.version++;
    this.context?.invalidate();
  }

  protected glPainter(): Painter<GLSurface> {
    return new CustomLayerGL(this);
  }

  protected async canvas2dPainter(): Promise<Painter<Canvas2DSurface>> {
    const { CustomLayer2D } = await import("./canvas2d.js");
    return new CustomLayer2D(this);
  }
}

/** Your own Canvas2D drawing, at a depth among the weather's layers. */
export const layer = (setup: LayerSetup): CustomLayer => new CustomLayer(setup);
