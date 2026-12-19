import type { GLSurface } from "../../render/gl/surface.js";
import type { Frame, Painter } from "../../types.js";
import type { CustomLayer } from "./index.js";
import { Picture } from "./picture.js";

const VERTEX = /* glsl */ `
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
in vec2 v_uv;
uniform sampler2D u_picture;
uniform float u_opacity;
out vec4 color;
void main() { color = texture(u_picture, v_uv) * u_opacity; }`;

/** Paints the layer with Canvas2D and uploads it as a texture when it changes. */
export class CustomLayerGL implements Painter<GLSurface> {
  #s!: GLSurface;
  #texture: WebGLTexture | null = null;
  #picture: Picture;

  constructor(readonly layer: CustomLayer) {
    this.#picture = new Picture(layer);
  }

  init(surface: GLSurface): void {
    this.#s = surface;
    this.#texture = null;
    this.#picture = new Picture(this.layer);
  }

  draw(_index: number, frame: Frame): void {
    const opacity = this.layer.options.opacity;
    if (opacity <= 0) return;
    const { gl } = this.#s;
    const changed = this.#picture.update(frame);
    if (!this.#texture) {
      this.#texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.#texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.#texture);
    if (changed) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.#picture.canvas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    const p = this.#s.program("picture", VERTEX, FRAGMENT);
    gl.useProgram(p.program);
    gl.uniform1i(p.uniform("u_picture"), 0);
    gl.uniform1f(p.uniform("u_opacity"), opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose(): void {
    this.#s.gl.deleteTexture(this.#texture);
    this.#picture.dispose();
  }
}
