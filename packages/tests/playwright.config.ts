import { defineConfig, devices } from "@playwright/test";

// vscode / blender / photocraft / gridcraft / vectorcraft / lightcraft / filmcraft / cadcraft / wordcraft / pdfcraft / deckcraft / soundcraft / materialcraft / texturecraft / figcraft / designcraft / anicraft / effectcraft 各自是独立 app，分别起 dev server。
const VSCODE_URL = process.env.LITEGUI_VSCODE_URL ?? "http://127.0.0.1:5173/";
const BLENDER_URL = process.env.LITEGUI_BLENDER_URL ?? "http://127.0.0.1:5175/";
const PHOTOCRAFT_URL = process.env.LITEGUI_PHOTOCRAFT_URL ?? "http://127.0.0.1:5176/";
const GRIDCRAFT_URL = process.env.LITEGUI_GRIDCRAFT_URL ?? "http://127.0.0.1:5184/";
const FILMCRAFT_URL = process.env.LITEGUI_FILMCRAFT_URL ?? "http://127.0.0.1:5177/";
const DESIGNCRAFT_URL = process.env.LITEGUI_DESIGNCRAFT_URL ?? "http://127.0.0.1:5191/";
const VECTORCRAFT_URL = process.env.LITEGUI_VECTORCRAFT_URL ?? "http://127.0.0.1:5179/";
const LIGHTCRAFT_URL = process.env.LITEGUI_LIGHTCRAFT_URL ?? "http://127.0.0.1:5181/";
const CADCRAFT_URL = process.env.LITEGUI_CADCRAFT_URL ?? "http://127.0.0.1:5180/";
const WORDCRAFT_URL = process.env.LITEGUI_WORDCRAFT_URL ?? "http://127.0.0.1:5183/";
const PDFCRAFT_URL = process.env.LITEGUI_PDFCRAFT_URL ?? "http://127.0.0.1:5182/";
const DECKCRAFT_URL = process.env.LITEGUI_DECKCRAFT_URL ?? "http://127.0.0.1:5193/";
const SOUNDCRAFT_URL = process.env.LITEGUI_SOUNDCRAFT_URL ?? "http://127.0.0.1:5186/";
const MATERIALCRAFT_URL = process.env.LITEGUI_MATERIALCRAFT_URL ?? "http://127.0.0.1:5192/";
const TEXTURECRAFT_URL = process.env.LITEGUI_TEXTURECRAFT_URL ?? "http://127.0.0.1:5185/";
const FIGCRAFT_URL = process.env.LITEGUI_FIGCRAFT_URL ?? "http://127.0.0.1:5194/";
const ANICRAFT_URL = process.env.LITEGUI_ANICRAFT_URL ?? "http://127.0.0.1:5187/";
const EFFECTCRAFT_URL = process.env.LITEGUI_EFFECTCRAFT_URL ?? "http://127.0.0.1:5190/";
const DOCS_URL = process.env.LITEGUI_DOCS_URL ?? "http://127.0.0.1:5178/litegui/docs/";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  webServer: [
    {
      command: "pnpm --filter @gausszhou/litegui-vscode dev",
      url: VSCODE_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-blender dev",
      url: BLENDER_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-photocraft dev",
      url: PHOTOCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-filmcraft dev",
      url: FILMCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-vectorcraft dev",
      url: VECTORCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-lightcraft dev",
      url: LIGHTCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-cadcraft dev",
      url: CADCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-gridcraft dev",
      url: GRIDCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-wordcraft dev",
      url: WORDCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-pdfcraft dev",
      url: PDFCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-deckcraft dev",
      url: DECKCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-soundcraft dev",
      url: SOUNDCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-materialcraft dev",
      url: MATERIALCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-texturecraft dev",
      url: TEXTURECRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-figcraft dev",
      url: FIGCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-designcraft dev",
      url: DESIGNCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-anicraft dev",
      url: ANICRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm --filter @gausszhou/litegui-effectcraft dev",
      url: EFFECTCRAFT_URL,
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "pnpm -w docs:dev",
      url: DOCS_URL,
      reuseExistingServer: true,
      timeout: 180_000
    }
  ],
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" }
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] }
    }
  ]
});
