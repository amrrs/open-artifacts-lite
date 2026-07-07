import { defineConfig, devices } from "@playwright/test"

const hasNebiusKey = !!process.env.NEBIUS_API_KEY

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NEBIUS_API_KEY: process.env.NEBIUS_API_KEY ?? "",
      // Skip live/E2E tests that need a real key when one isn't present.
      NEBIUS_API_KEY_PRESENT: hasNebiusKey ? "true" : "false",
    },
  },
})
