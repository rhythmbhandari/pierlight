// A single file for <script src> without a bundler: exposes `pierlight` on window and
// registers <pier-light>. Canvas2D painters are inlined, since a classic script can't import().
import { build } from "rolldown";
import { glsl } from "./glsl.ts";

await build({
  input: "src/global.ts",
  platform: "browser",
  plugins: [glsl()],
  output: {
    file: "dist/pierlight.iife.js",
    format: "iife",
    name: "pierlight",
    minify: true,
    sourcemap: true,
    codeSplitting: false,
  },
  transform: { define: { "process.env.NODE_ENV": '"production"' } },
});
