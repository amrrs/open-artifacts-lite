import { test, expect } from "@playwright/test"

// Proves the Sandpack runtime bundles and runs a React component in-browser.
// Sandpack loads its bundler from CodeSandbox's CDN, so this test needs network.
test("react runtime: Sandpack renders and runs a component", async ({ page }) => {
  await page.goto("/e2e/react")
  const frame = page.frameLocator('iframe[title="Sandpack Preview"]')
  await expect(frame.getByTestId("counter-heading")).toHaveText(
    "Open Artifacts Counter",
    { timeout: 60_000 },
  )
  await expect(frame.getByTestId("counter-value")).toHaveText("0")
  // Sandpack keeps a loading overlay layered above the preview that intercepts
  // pointer events; dispatch the click directly on the button element instead.
  await frame
    .locator('[data-testid="counter-btn"]')
    .evaluate((el) => (el as HTMLElement).click())
  await expect(frame.getByTestId("counter-value")).toHaveText("1")
})
