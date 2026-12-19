import type { View, Zone } from "../../types.js";

export interface GLProgram {
  readonly program: WebGLProgram;
  uniform(name: string): WebGLUniformLocation | null;
  attrib(name: string): number;
}

/** An offscreen texture to draw into, for work done at lower resolution. */
export interface RenderTarget {
  readonly framebuffer: WebGLFramebuffer;
  readonly texture: WebGLTexture;
  readonly width: number;
  readonly height: number;
}

export interface GLSurface {
  readonly kind: "webgl2";
  readonly gl: WebGL2RenderingContext;
  view(): View;
  /** Compiles once per key and reuses the program after. */
  program(key: string, vertex: string, fragment: string): GLProgram;
  /** A unit quad, corners at (0,0) to (1,1), drawn as a 4-vertex triangle strip. */
  quad(): WebGLBuffer;
  /** A texture-backed framebuffer of the given size in pixels, reused by key. */
  target(key: string, width: number, height: number): RenderTarget;
  /** Binds the canvas as the draw target again, with the right viewport. */
  bindScreen(): void;
  /** Sets the shared view and zone uniforms declared by `COMMON` and `ZONES`. */
  setCommon(program: GLProgram, zones?: readonly Zone[]): void;
}

/** Uniforms every program can use: the view in CSS pixels and the pixel ratio. */
export const COMMON = /* glsl */ `
uniform vec3 u_view;
vec4 clipFromCss(vec2 p) { return vec4(p.x / u_view.x * 2.0 - 1.0, 1.0 - p.y / u_view.y * 2.0, 0.0, 1.0); }
`;

/**
 * Fragment chunk: how much near rain survives at a pixel. Same formula as `zoneMask` in
 * math/zone.ts: a rounded-rectangle distance field, faded with smoothstep.
 */
export const ZONES = /* glsl */ `
uniform vec4 u_zoneRect[8];
uniform vec3 u_zoneShape[8];
uniform int u_zoneCount;
float zoneMask(vec2 p) {
  float m = 1.0;
  for (int i = 0; i < 8; i++) {
    if (i >= u_zoneCount) break;
    vec4 r = u_zoneRect[i];
    vec3 s = u_zoneShape[i];
    vec2 h = r.zw * 0.5;
    float rad = min(s.x, min(h.x, h.y));
    vec2 q = abs(p - (r.xy + h)) - h + rad;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
    m = min(m, mix(s.z, 1.0, smoothstep(-s.y * 0.5, s.y, d)));
  }
  return m;
}
vec2 cssFromFrag() { return vec2(gl_FragCoord.x, u_view.y * u_view.z - gl_FragCoord.y) / u_view.z; }
`;
