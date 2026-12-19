import { parseColor } from "../../math/color.js";
import { COMMON, type GLSurface } from "../../render/gl/surface.js";
import type { Frame, Painter } from "../../types.js";
import { STRIDE, type RippleField } from "./field.js";
import type { Ripples } from "./index.js";

const VERTEX = /* glsl */ `
${COMMON}
in vec2 a_corner;
in vec3 a_ring;   // x, y, nearness
in vec2 a_time;   // phase, period
uniform float u_clock;
uniform float u_size;
uniform float u_squash;
uniform float u_opacity;
out vec2 v_local;
out vec2 v_radii;
out float v_alpha;
void main() {
  float q = mod(u_clock + a_time.x, a_time.y) / a_time.y;
  float near = a_ring.z;
  float r = (1.0 + q * 8.0) * (0.4 + near * 1.5) * u_size;
  v_radii = vec2(r, r * u_squash);
  v_alpha = (1.0 - q) * (0.12 + near * 0.14) * u_opacity;
  vec2 half_ = v_radii + 1.5;
  v_local = (a_corner * 2.0 - 1.0) * half_;
  gl_Position = clipFromCss(a_ring.xy + v_local);
}`;

const FRAGMENT = /* glsl */ `
${COMMON}
in vec2 v_local;
in vec2 v_radii;
in float v_alpha;
uniform vec3 u_color;
out vec4 color;
void main() {
  // distance to the ellipse outline, first order: f / |grad f| (stays thin all the way round)
  vec2 k = v_local / v_radii;
  float f = length(k) - 1.0;
  vec2 grad = k / (v_radii * max(length(k), 1e-4));
  float d = abs(f) / max(length(grad), 1e-4);
  float cover = clamp((0.4 - d) * u_view.z + 0.5, 0.0, 1.0) * 0.8;
  float a = v_alpha * cover;
  color = vec4(u_color * a, a);
}`;

export class RipplesGL implements Painter<GLSurface> {
  #s!: GLSurface;
  #vao: WebGLVertexArrayObject | null = null;
  #buffer: WebGLBuffer | null = null;
  #field: RippleField | null = null;

  constructor(readonly ripples: Ripples) {}

  init(surface: GLSurface): void {
    this.#s = surface;
    this.#vao = null;
    this.#buffer = null;
    this.#field = null;
  }

  #upload(field: RippleField): void {
    const { gl } = this.#s;
    const p = this.#s.program("ripples", VERTEX, FRAGMENT);
    if (!this.#vao) {
      this.#vao = gl.createVertexArray();
      this.#buffer = gl.createBuffer();
      gl.bindVertexArray(this.#vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.#s.quad());
      const corner = p.attrib("a_corner");
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
      const ring = p.attrib("a_ring");
      const time = p.attrib("a_time");
      gl.enableVertexAttribArray(ring);
      gl.vertexAttribPointer(ring, 3, gl.FLOAT, false, STRIDE * 4, 0);
      gl.vertexAttribDivisor(ring, 1);
      gl.enableVertexAttribArray(time);
      gl.vertexAttribPointer(time, 2, gl.FLOAT, false, STRIDE * 4, 12);
      gl.vertexAttribDivisor(time, 1);
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
    gl.bufferData(gl.ARRAY_BUFFER, field.data, gl.STATIC_DRAW);
    this.#field = field;
  }

  draw(_index: number, frame: Frame): void {
    const field = this.ripples.field;
    const o = this.ripples.options;
    if (!field || o.opacity <= 0) return;
    const count = field.count(o.density * frame.detail);
    if (count < 1) return;
    const clock = this.ripples.clock;
    if (field !== this.#field || field.rebase(clock)) this.#upload(field);
    const { gl } = this.#s;
    const p = this.#s.program("ripples", VERTEX, FRAGMENT);
    gl.useProgram(p.program);
    this.#s.setCommon(p);
    const [r, g, b] = parseColor(o.color);
    gl.uniform1f(p.uniform("u_clock"), clock - field.folded);
    gl.uniform1f(p.uniform("u_size"), o.size);
    gl.uniform1f(p.uniform("u_squash"), o.squash);
    gl.uniform1f(p.uniform("u_opacity"), o.opacity);
    gl.uniform3f(p.uniform("u_color"), r, g, b);
    gl.bindVertexArray(this.#vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    const { gl } = this.#s;
    gl.deleteVertexArray(this.#vao);
    gl.deleteBuffer(this.#buffer);
  }
}
