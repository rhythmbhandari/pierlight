import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

// Served from GitHub Pages at /pierlight/; set SITE_BASE=/ to serve from a root domain.
const base = process.env.SITE_BASE ?? "/pierlight/";

export default defineConfig({
  site: "https://rhythmbhandari.github.io",
  base,
  integrations: [
    starlight({
      title: "pierlight",
      description:
        "Rain, fog, a blinking light and ripples on water for any web page. WebGL2 with a Canvas2D fallback.",
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/rhythmbhandari/pierlight" },
      ],
      customCss: ["./src/styles/docs.css"],
      sidebar: [
        { label: "Start", items: ["getting-started", "playground-guide"] },
        {
          label: "Effects",
          items: [
            "effects/rain",
            "effects/fog",
            "effects/light",
            "effects/ripples",
            "effects/layer",
          ],
        },
        {
          label: "Guides",
          items: [
            "guides/presets",
            "guides/live-changes",
            "guides/following-the-light",
            "guides/keeping-text-readable",
            "guides/react",
            "guides/web-component",
            "guides/custom-effects",
            "guides/accessibility",
            "guides/performance",
          ],
        },
        { label: "Reference", items: ["reference/scene", "reference/how-it-works"] },
      ],
    }),
  ],
});
