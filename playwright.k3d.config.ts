import { defineConfig, devices } from "@playwright/test";

// Recorrido de navegador contra la aplicación desplegada en k3d, sin MSW ni
// `page.route`: no arranca servidor y apunta a `K3D_URL`. Los archivos usan la
// extensión `.k3d.ts` para que ni `playwright.config.ts` ni Vitest los recojan.
export default defineConfig({
  testDir: "./e2e/k3d",
  testMatch: "**/*.k3d.ts",
  globalSetup: "./e2e/k3d/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  outputDir: "test-results/k3d",
  use: {
    baseURL: process.env.K3D_URL ?? "http://propuestas.localhost:8090",
    acceptDownloads: true,
    trace: "retain-on-failure",
    locale: "es-EC",
    actionTimeout: 30_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Si la versión de Chromium que pide Playwright no está descargada,
        // K3D_CHROMIUM permite usar otro binario ya instalado.
        launchOptions: process.env.K3D_CHROMIUM ? { executablePath: process.env.K3D_CHROMIUM } : {},
      },
    },
  ],
});
