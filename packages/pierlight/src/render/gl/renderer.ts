import type { View, Zone } from "../../types.js";
import type { Renderer } from "../renderer.js";
import type { GLProgram, GLSurface, RenderTarget } from "./surface.js";

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type) as WebGLShader;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`pierlight: shader failed to compile\n${log}`);
  }
  return shader;
}

export class GLRenderer implements Renderer {
  readonly kind = "webgl2" as const;
  readonly surface: GLSurface;
  readonly gl: WebGL2RenderingContext;
  readonly #canvas: HTMLCanvasElement;
  #programs = new Map<string, GLProgram>();
  #targets = new Map<string, RenderTarget>();
  #quad: WebGLBuffer | null = null;
  #view: View = { width: 1, height: 1, pixelRatio: 1 };
  readonly #zoneRect = new Float32Array(32);
  readonly #zoneShape = new Float32Array(24);

  /** Returns null when WebGL2 isn't available, so the caller can fall back. */
  static create(canvas: HTMLCanvasElement): GLRenderer | null {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
    return gl ? new GLRenderer(canvas, gl) : null;
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.#canvas = canvas;
    this.gl = gl;
    this.surface = {
      kind: "webgl2",
      gl,
      view: () => this.#view,
      program: (key, vs, fs) => this.#program(key, vs, fs),
      quad: () => this.#quadBuffer(),
      target: (key, w, h) => this.#target(key, w, h),
      bindScreen: () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.#canvas.width, this.#canvas.height);
      },
      setCommon: (p, zones) => this.#setCommon(p, zones),
    };
    this.#setup();
  }

  /** After a lost context comes back every GL object is gone; start clean. */
  restore(): void {
    this.#programs.clear();
    this.#targets.clear();
    this.#quad = null;
    this.#setup();
  }

  resize(view: View): void {
    this.#view = view;
    const w = Math.max(1, Math.round(view.width * view.pixelRatio));
    const h = Math.max(1, Math.round(view.height * view.pixelRatio));
    if (this.#canvas.width !== w) this.#canvas.width = w;
    if (this.#canvas.height !== h) this.#canvas.height = h;
  }

  begin(): void {
    const gl = this.gl;
    this.surface.bindScreen();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  dispose(): void {
    const gl = this.gl;
    for (const p of this.#programs.values()) gl.deleteProgram(p.program);
    for (const t of this.#targets.values()) {
      gl.deleteFramebuffer(t.framebuffer);
      gl.deleteTexture(t.texture);
    }
    if (this.#quad) gl.deleteBuffer(this.#quad);
    this.#programs.clear();
    this.#targets.clear();
  }

  #setup(): void {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    // everything is premultiplied: colour already scaled by alpha, then drawn "over"
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  #program(key: string, vs: string, fs: string): GLProgram {
    const hit = this.#programs.get(key);
    if (hit) return hit;
    const gl = this.gl;
    const header = "#version 300 es\nprecision highp float;\n";
    const program = gl.createProgram() as WebGLProgram;
    const v = compile(gl, gl.VERTEX_SHADER, header + vs);
    const f = compile(gl, gl.FRAGMENT_SHADER, header + fs);
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(
        `pierlight: program "${key}" failed to link\n${gl.getProgramInfoLog(program)}`,
      );
    }
    const uniforms = new Map<string, WebGLUniformLocation | null>();
    const attribs = new Map<string, number>();
    const wrapped: GLProgram = {
      program,
      uniform: (name) => {
        if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
        return uniforms.get(name) ?? null;
      },
      attrib: (name) => {
        let a = attribs.get(name);
        if (a === undefined) attribs.set(name, (a = gl.getAttribLocation(program, name)));
        return a;
      },
    };
    this.#programs.set(key, wrapped);
    return wrapped;
  }

  #quadBuffer(): WebGLBuffer {
    if (this.#quad) return this.#quad;
    const gl = this.gl;
    this.#quad = gl.createBuffer() as WebGLBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    return this.#quad;
  }

  #target(key: string, width: number, height: number): RenderTarget {
    const gl = this.gl;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const old = this.#targets.get(key);
    if (old && old.width === w && old.height === h) return old;
    if (old) {
      gl.deleteFramebuffer(old.framebuffer);
      gl.deleteTexture(old.texture);
    }
    const texture = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const framebuffer = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const target = { framebuffer, texture, width: w, height: h };
    this.#targets.set(key, target);
    return target;
  }

  #setCommon(p: GLProgram, zones?: readonly Zone[]): void {
    const gl = this.gl;
    const v = this.#view;
    gl.uniform3f(p.uniform("u_view"), v.width, v.height, v.pixelRatio);
    if (!zones) return;
    const n = Math.min(8, zones.length);
    for (let i = 0; i < n; i++) {
      const z = zones[i] as Zone;
      this.#zoneRect.set([z.x, z.y, z.width, z.height], i * 4);
      this.#zoneShape.set([z.radius, z.feather, z.keep], i * 3);
    }
    gl.uniform1i(p.uniform("u_zoneCount"), n);
    if (n) {
      gl.uniform4fv(p.uniform("u_zoneRect[0]"), this.#zoneRect);
      gl.uniform3fv(p.uniform("u_zoneShape[0]"), this.#zoneShape);
    }
  }
}
