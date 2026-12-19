import { defineConfig } from "tsdown";
import { glsl } from "./scripts/glsl.ts";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    rain: "src/rain.ts",
    fog: "src/fog.ts",
    light: "src/light.ts",
    ripples: "src/ripples.ts",
    layer: "src/layer.ts",
    presets: "src/presets.ts",
    element: "src/element/index.ts",
    react: "src/react/index.ts",
  },
  format: "esm",
  platform: "browser",
  target: "es2022",
  dts: true,
  sourcemap: true,
  clean: true,
  minify: false,
  treeshake: true,
  deps: { neverBundle: ["react"] },
  plugins: [glsl()],
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
});
