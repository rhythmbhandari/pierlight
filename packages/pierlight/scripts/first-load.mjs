// What a visitor downloads before the first frame on a browser with WebGL2: the entry chunk and
// the chunks it imports statically, minified and brotli-compressed, as a production build sees
// them. Chunks loaded on demand (the Canvas2D fallback, the avoid-zone tracker) are left out;
// `pnpm size` (size-limit) counts those too.
import { rolldown } from "rolldown";
import { brotliCompressSync } from "node:zlib";
import { join } from "node:path";
import { glsl } from "./glsl.ts";

const src = join(import.meta.dirname, "../src/");
const checks = [
  {
    name: "createScene + rain",
    code: `export { createScene } from "${src}index.ts"; export { rain } from "${src}rain.ts";`,
    limit: 9,
  },
  {
    name: "green light preset",
    code: `export { createScene } from "${src}index.ts"; export { greenLight } from "${src}presets.ts";`,
    limit: 13.5,
  },
];

let failed = false;
for (const { name, code, limit } of checks) {
  const bundle = await rolldown({
    input: "entry",
    platform: "browser",
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
    plugins: [
      {
        name: "entry",
        resolveId: (id) => (id === "entry" ? id : null),
        load: (id) => (id === "entry" ? code : null),
      },
      glsl(),
    ],
  });
  const { output } = await bundle.generate({ format: "esm", minify: true });
  const entry = output.find((c) => c.type === "chunk" && c.isEntry);
  const initial = output.filter(
    (c) => c.type === "chunk" && (c === entry || entry.imports.includes(c.fileName)),
  );
  const kb = initial.reduce((n, c) => n + brotliCompressSync(c.code).length, 0) / 1000;
  const ok = kb <= limit;
  failed ||= !ok;
  console.log(`${ok ? "✓" : "✗"} ${name}: ${kb.toFixed(2)} kB first load (limit ${limit} kB)`);
}
process.exit(failed ? 1 : 0);
