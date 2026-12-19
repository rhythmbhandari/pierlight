import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";

const chrome = process.env.CHROME_PATH;

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["test/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright({
              launchOptions: {
                ...(chrome && { executablePath: chrome }),
                // a software GPU, so WebGL renders the same on every machine
                args: [
                  "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader",
                  "--ignore-gpu-blocklist",
                ],
              },
            }),
            instances: [{ browser: "chromium" }],
            viewport: { width: 640, height: 400 },
          },
        },
      },
    ],
  },
});
