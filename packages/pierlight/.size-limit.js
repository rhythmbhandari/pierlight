// Sizes as a user's production build sees them, development checks stripped. The lazy Canvas2D
// fallback chunks are counted too, so these are the worst case.
const production = (config) => ({
  ...config,
  transform: { ...config.transform, define: { "process.env.NODE_ENV": '"production"' } },
});

const check = (name, imports, limit, extra = {}) => ({
  name,
  path: Object.keys(imports),
  import: imports,
  limit,
  modifyRolldownConfig: production,
  ...extra,
});

export default [
  check(
    "createScene + rain",
    { "dist/index.js": "{ createScene }", "dist/rain.js": "{ rain }" },
    "10.5 kB",
  ),
  check(
    "green light preset, every effect",
    { "dist/index.js": "{ createScene }", "dist/presets.js": "{ greenLight }" },
    "17 kB",
  ),
  check("web component with every preset", { "dist/element.js": "*" }, "18 kB"),
  { name: "script tag build, Canvas2D included", path: "dist/pierlight.iife.js", limit: "17 kB" },
];
