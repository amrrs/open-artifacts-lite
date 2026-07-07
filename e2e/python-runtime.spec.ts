import { test, expect } from "@playwright/test"

// Proves the Pyodide runtime runs Python in a Web Worker and captures stdout
// plus a matplotlib figure. Pyodide's wasm is fetched from a CDN at runtime,
// so this test needs network access.
test("python runtime: runs Python in Pyodide and renders a figure", async ({ page }) => {
  await page.goto("/e2e/python")
  // stdout line printed by the script.
  await expect(page.getByText("Open Artifacts Pyodide ready")).toBeVisible({
    timeout: 120_000,
  })
  // A matplotlib figure captured from plt.show() is rendered as an <img>.
  await expect(page.locator("img").first()).toBeVisible({ timeout: 30_000 })
})
