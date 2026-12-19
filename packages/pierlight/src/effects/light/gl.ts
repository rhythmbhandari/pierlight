import type { RGBA } from "../../math/color.js";
import { COMMON, type GLSurface } from "../../render/gl/surface.js";
import type { Frame, Painter } from "../../types.js";
import type { Light } from "./index.js";
import { lightParts, type Glow } from "./parts.js";

const VERTEX = /* glsl */ `
${COMMON}
in vec2 a_corner;
uniform vec4 u_ellipse;   // centre x, y, radius x, y (CSS px)
uniform float u_lower;    // 1: only the half below the centre
out vec2 v_local;
void main() {
  vec2 lo = vec2(-1.0, mix(-1.0, 0.0, u_lower));
  v_local = mix(lo, vec2(1.0), a_corner) * (u_ellipse.zw + 2.0);
  gl_Position = clipFromCss(u_ellipse.xy + v_local);
}`;

const FRAGMENT = /* glsl */ `
${COMMON}
in vec2 v_local;
uniform vec4 u_ellipse;
uniform vec3 u_inner;
uniform vec3 u_outer;
uniform vec3 u_alpha;     // centre alpha, alpha at the stop, the stop
uniform float u_level;
uniform float u_wobble;
uniform float u_time;
uniform float u_lowerOn;
out vec4 color;
void main() {
  vec2 p = v_local;
  if (u_wobble > 0.0) {
    // the water breaks the reflection into moving bands, more so further from the light
    float depth = clamp(p.y / u_ellipse.w, 0.0, 1.0);
    p.x += sin(p.y * 0.21 + u_time * 0.0031) * u_wobble * (1.5 + depth * 9.0)
         + sin(p.y * 0.057 - u_time * 0.0017) * u_wobble * depth * 6.0;
  }
  float d = length(p / u_ellipse.zw);
  float stop = max(u_alpha.z, 1e-4);
  vec4 c0 = vec4(u_inner * u_alpha.x, u_alpha.x);
  vec4 c1 = vec4(u_outer * u_alpha.y, u_alpha.y);
  vec4 c = d < stop ? mix(c0, c1, d / stop) : mix(c1, vec4(0.0), clamp((d - stop) / (1.0 - stop), 0.0, 1.0));
  // a reflection starts at the waterline: fade it in over a few pixels so it has no hard top edge
  c *= mix(1.0, smoothstep(0.0, 8.0, v_local.y), u_lowerOn);
  color = c * u_level;
}`;

const DOT = /* glsl */ `
${COMMON}
in vec2 v_local;
uniform vec4 u_ellipse;
uniform vec3 u_inner;
uniform float u_level;
out vec4 color;
void main() {
  float d = length(v_local) - u_ellipse.z;
  float a = clamp(0.5 - d * u_view.z, 0.0, 1.0) * u_level;
  color = vec4(u_inner * a, a);
}`;

export class LightGL implements Painter<GLSurface> {
  #s!: GLSurface;
  readonly #vaos = new Map<string, WebGLVertexArrayObject>();
  #parts: { options: object; view: object; parts: ReturnType<typeof lightParts> } | null = null;

  constructor(readonly light: Light) {}

  init(surface: GLSurface): void {
    this.#s = surface;
    this.#vaos.clear();
    this.#parts = null;
  }

  /** Each program may put a_corner at a different location, so each gets its own VAO. */
  #bind(key: string, attrib: number): void {
    const { gl } = this.#s;
    let vao = this.#vaos.get(key);
    if (!vao) {
      vao = gl.createVertexArray() as WebGLVertexArrayObject;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.#s.quad());
      gl.enableVertexAttribArray(attrib);
      gl.vertexAttribPointer(attrib, 2, gl.FLOAT, false, 0, 0);
      this.#vaos.set(key, vao);
    }
    gl.bindVertexArray(vao);
  }

  /** Shapes are rebuilt only when the options or the view change. */
  #shapes(frame: Frame): ReturnType<typeof lightParts> {
    const options = this.light.options;
    const c = this.#parts;
    if (c && c.options === options && c.view === frame.view) return c.parts;
    const parts = lightParts(options, frame.view);
    this.#parts = { options, view: frame.view, parts };
    return parts;
  }

  #glow(g: Glow, level: number, lower = false, wobble = 0, time = 0): void {
    const { gl } = this.#s;
    const p = this.#s.program("glow", VERTEX, FRAGMENT);
    gl.useProgram(p.program);
    this.#s.setCommon(p);
    this.#bind("glow", p.attrib("a_corner"));
    gl.uniform4f(p.uniform("u_ellipse"), g.x, g.y, g.rx, g.ry);
    gl.uniform1f(p.uniform("u_lower"), lower ? 1 : 0);
    gl.uniform1f(p.uniform("u_lowerOn"), lower ? 1 : 0);
    gl.uniform3f(p.uniform("u_inner"), g.inner[0], g.inner[1], g.inner[2]);
    gl.uniform3f(p.uniform("u_outer"), g.outer[0], g.outer[1], g.outer[2]);
    gl.uniform3f(p.uniform("u_alpha"), g.a0, g.a1, g.stop);
    gl.uniform1f(p.uniform("u_level"), level);
    gl.uniform1f(p.uniform("u_wobble"), wobble);
    gl.uniform1f(p.uniform("u_time"), time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  #dot(x: number, y: number, r: number, color: RGBA, level: number): void {
    const { gl } = this.#s;
    const p = this.#s.program("glow-dot", VERTEX, DOT);
    gl.useProgram(p.program);
    this.#s.setCommon(p);
    this.#bind("dot", p.attrib("a_corner"));
    gl.uniform4f(p.uniform("u_ellipse"), x, y, r, r);
    gl.uniform1f(p.uniform("u_lower"), 0);
    gl.uniform3f(p.uniform("u_inner"), color[0], color[1], color[2]);
    gl.uniform1f(p.uniform("u_level"), level);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  draw(index: number, frame: Frame): void {
    const o = this.light.options;
    const level = this.light.state.level;
    const parts = this.#shapes(frame);
    if (index === 0) {
      const a = Math.min(1, 0.45 + 0.55 * level);
      for (const g of parts.halo) this.#glow(g, a);
    } else if (index === 1) {
      this.#glow(parts.core(o.boost), Math.min(1, level));
      this.#dot(parts.dot.x, parts.dot.y, parts.dot.r, parts.dot.color, Math.min(1, level));
    } else if (index === 2 && o.reflection.enabled) {
      const wobble = frame.still ? 0 : o.reflection.wobble;
      this.#glow(parts.reflection, Math.min(1, level), true, wobble, frame.time);
    }
    this.#s.gl.bindVertexArray(null);
  }

  dispose(): void {
    for (const vao of this.#vaos.values()) this.#s.gl.deleteVertexArray(vao);
    this.#vaos.clear();
  }
}
