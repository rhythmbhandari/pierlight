import { parseColor } from "../../math/color.js";
import { COMMON, ZONES, type GLSurface } from "../../render/gl/surface.js";
import type { Frame, Painter } from "../../types.js";
import { DEPTHS, MARGIN_TOP, STRIDE, STYLE, type RainField } from "./field.js";
import type { Rain } from "./index.js";

const VERTEX = /* glsl */ `
${COMMON}
in vec2 a_corner;
in vec4 a_drop;
in float a_alpha;
uniform float u_travel;
uniform float u_span;
uniform float u_wind;
uniform float u_length;
uniform float u_width;
out vec2 v_local;
out float v_length;
out float v_alpha;
void main() {
  float y = mod(a_drop.y + u_travel * a_drop.z, u_span) - ${MARGIN_TOP.toFixed(1)};
  float x = a_drop.x - (y + ${MARGIN_TOP.toFixed(1)}) * u_wind;
  vec2 dir = vec2(-u_wind, 1.0) * a_drop.w * u_length;
  float len = length(dir);
  vec2 along = dir / max(len, 1e-4);
  vec2 across = vec2(along.y, -along.x);
  float pad = max(u_width, 1.0) * 0.5 + 1.0;
  float s = mix(-pad, len + pad, a_corner.y);
  float t = (a_corner.x * 2.0 - 1.0) * pad;
  v_local = vec2(t, s);
  v_length = len;
  v_alpha = a_alpha;
  gl_Position = clipFromCss(vec2(x, y) + along * s + across * t);
}`;

const FRAGMENT = /* glsl */ `
${COMMON}
${ZONES}
in vec2 v_local;
in float v_length;
in float v_alpha;
uniform vec3 u_color;
uniform float u_opacity;
uniform float u_width;
uniform int u_avoid;
out vec4 color;
void main() {
  // distance to the streak's centre line, with round ends like a canvas lineCap
  float s = clamp(v_local.y, 0.0, v_length);
  float d = length(vec2(v_local.x, v_local.y - s));
  float px = 1.0 / u_view.z;
  float w = max(u_width, px);
  float cover = clamp((w * 0.5 - d) * u_view.z + 0.5, 0.0, 1.0) * (u_width / w);
  float a = v_alpha * u_opacity * cover;
  if (u_avoid == 1) a *= zoneMask(cssFromFrag());
  color = vec4(u_color * a, a);
}`;

interface Band {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
}

export class RainGL implements Painter<GLSurface> {
  #s!: GLSurface;
  #bands: Band[] = [];
  #field: RainField | null = null;

  constructor(readonly rain: Rain) {}

  init(surface: GLSurface): void {
    this.#s = surface;
    this.#bands = [];
    this.#field = null;
  }

  #upload(field: RainField): void {
    const { gl } = this.#s;
    const program = this.#s.program("rain", VERTEX, FRAGMENT);
    const corner = program.attrib("a_corner");
    const drop = program.attrib("a_drop");
    const alpha = program.attrib("a_alpha");
    if (!this.#bands.length) {
      for (let i = 0; i < DEPTHS.length; i++) {
        const vao = gl.createVertexArray() as WebGLVertexArrayObject;
        const buffer = gl.createBuffer() as WebGLBuffer;
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.#s.quad());
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(drop);
        gl.vertexAttribPointer(drop, 4, gl.FLOAT, false, STRIDE * 4, 0);
        gl.vertexAttribDivisor(drop, 1);
        gl.enableVertexAttribArray(alpha);
        gl.vertexAttribPointer(alpha, 1, gl.FLOAT, false, STRIDE * 4, 16);
        gl.vertexAttribDivisor(alpha, 1);
        this.#bands.push({ vao, buffer });
      }
      gl.bindVertexArray(null);
    }
    DEPTHS.forEach((name, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, (this.#bands[i] as Band).buffer);
      gl.bufferData(gl.ARRAY_BUFFER, field.bands[name].data, gl.STATIC_DRAW);
    });
    this.#field = field;
  }

  draw(index: number, frame: Frame): void {
    const field = this.rain.field;
    const name = DEPTHS[index];
    if (!field || !name) return;
    const o = this.rain.options;
    const depth = o[name];
    const count = field.count(name, o.density * frame.detail);
    if (!depth.enabled || count < 1 || o.opacity <= 0) return;
    const travel = this.rain.travel;
    if (field !== this.#field || field.rebase(travel)) this.#upload(field);

    const { gl } = this.#s;
    const p = this.#s.program("rain", VERTEX, FRAGMENT);
    gl.useProgram(p.program);
    this.#s.setCommon(p, depth.avoid ? frame.zones : undefined);
    const [r, g, b] = parseColor(o.color);
    gl.uniform1f(p.uniform("u_travel"), travel - field.folded);
    gl.uniform1f(p.uniform("u_span"), field.span);
    gl.uniform1f(p.uniform("u_wind"), o.wind);
    gl.uniform1f(p.uniform("u_length"), o.length);
    gl.uniform1f(p.uniform("u_width"), STYLE[name].width);
    gl.uniform3f(p.uniform("u_color"), r, g, b);
    gl.uniform1f(p.uniform("u_opacity"), o.opacity);
    gl.uniform1i(p.uniform("u_avoid"), depth.avoid && frame.zones.length ? 1 : 0);
    gl.bindVertexArray((this.#bands[index] as Band).vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    const { gl } = this.#s;
    for (const b of this.#bands) {
      gl.deleteVertexArray(b.vao);
      gl.deleteBuffer(b.buffer);
    }
    this.#bands = [];
  }
}
