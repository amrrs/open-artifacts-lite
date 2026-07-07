import { test, expect } from "@playwright/test"

// Proves the sandboxed iframe HTML runtime actually executes inline scripts and
// mutates the DOM. Playwright reaches into the (opaque-origin) sandboxed frame
// via CDP to read the element the script populated.
test("html runtime: executes inline script in sandboxed iframe", async ({ page }) => {
  await page.goto("/e2e/html")
  const frame = page.frameLocator("iframe")
  await expect(frame.locator("#out")).toHaveText("Hello from iframe", {
    timeout: 15_000,
  })
})
