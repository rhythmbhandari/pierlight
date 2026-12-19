import { parseColor } from "../../math/color.js";
import type { GLSurface } from "../../render/gl/surface.js";
import type { Frame, Painter } from "../../types.js";
import type { Fog } from "./index.js";

/** Fog is computed at a quarter of the canvas size and stretched: it has no fine detail. */
const SCALE = 4;
/** The size of the fog's larger shapes, in CSS pixels, at scale 1. */
const FEATURE = 300;

const FULLSCREEN = /* glsl */ `
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Gradient noise with an integer hash (no sin(), which loses precision on mobile GPUs far from
 * the origin), summed over four octaves (fBm) and domain-warped (Inigo Quilez's technique) so
 * the fog folds and stretches instead of just scrolling.
 */
const NOISE = /* glsl */ `
uint hash(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return v.x ^ v.y;
}
vec2 gradient(vec2 cell) {
  float a = float(hash(uvec2(ivec2(cell)))) * (6.2831853 / 4294967296.0);
  return vec2(cos(a), sin(a));
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(gradient(i), f);
  float b = dot(gradient(i + vec2(1, 0)), f - vec2(1, 0));
  float c = dot(gradient(i + vec2(0, 1)), f - vec2(0, 1));
  float d = dot(gradient(i + 1.0), f - 1.0);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5;
  mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { sum += amp * noise(p); p = turn * p; amp *= 0.5; }
  return sum;
}`;

const FOG = /* glsl */ `
${NOISE}
in vec2 v_uv;
uniform vec2 u_size;      // canvas in CSS px
uniform vec2 u_band;      // centre and height, CSS px
uniform vec2 u_offset;
uniform float u_drift;    // CSS px
uniform float u_morph;
uniform float u_feature;
out vec4 color;
void main() {
  vec2 css = vec2(v_uv.x, 1.0 - v_uv.y) * u_size;
  // shapes are wider than tall, as fog lies flat
  vec2 p = (css + vec2(u_drift, 0.0)) / (u_feature * vec2(1.0, 0.32)) + u_offset;
  vec2 warp = vec2(fbm(p + vec2(0.0, u_morph)), fbm(p + vec2(5.2, 1.3 - u_morph)));
  float n = fbm(p + 1.4 * warp);
  float dy = (css.y - u_band.x) / max(u_band.y * 0.5, 1.0);
  float band = exp(-dy * dy * 1.8);
  float density = smoothstep(-0.25, 0.45, n) * band;
  color = vec4(density);
}`;

const BLIT = /* glsl */ `
in vec2 v_uv;
uniform sampler2D u_fog;
uniform vec3 u_color;
uniform float u_strength;
out vec4 color;
void main() {
  float a = texture(u_fog, v_uv).r * u_strength;
  color = vec4(u_color * a, a);
}`;

export class FogGL implements Painter<GLSurface> {
  #s!: GLSurface;
  readonly #id = Math.random().toString(36).slice(2);

  constructor(readonly fog: Fog) {}

  init(surface: GLSurface): void {
    this.#s = surface;
  }

  draw(_index: number, frame: Frame): void {
    const strength = this.fog.strength;
    if (strength <= 0) return;
    const s = this.#s;
    const { gl } = s;
    const o = this.fog.options;
    const { width, height } = frame.view;

    const target = s.target(`fog-${this.#id}`, width / SCALE, height / SCALE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.disable(gl.BLEND);
    const p = s.program("fog", FULLSCREEN, FOG);
    gl.useProgram(p.program);
    gl.uniform2f(p.uniform("u_size"), width, height);
    gl.uniform2f(p.uniform("u_band"), o.y * height, o.height * height);
    gl.uniform2f(p.uniform("u_offset"), this.fog.offset[0], this.fog.offset[1]);
    gl.uniform1f(p.uniform("u_drift"), this.fog.drift);
    gl.uniform1f(p.uniform("u_morph"), frame.time * 0.00003);
    gl.uniform1f(p.uniform("u_feature"), FEATURE * o.scale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);

    s.bindScreen();
    const b = s.program("fog-blit", FULLSCREEN, BLIT);
    gl.useProgram(b.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.uniform1i(b.uniform("u_fog"), 0);
    const [r, g, bl] = parseColor(o.color);
    gl.uniform3f(b.uniform("u_color"), r, g, bl);
    gl.uniform1f(b.uniform("u_strength"), Math.min(1, strength));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
