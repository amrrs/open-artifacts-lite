import { test, expect } from "@playwright/test"

// Proves the Sandpack runtime can bundle and render a three.js / R3F scene
// (the "3D animations" artifact type), pulling three + R3F from npm client-side.
test("react runtime: renders a react-three-fiber 3D scene", async ({ page }) => {
  await page.goto("/e2e/react-3d")
  const frame = page.frameLocator('iframe[title="Sandpack Preview"]')
  await expect(frame.getByTestId("three-heading")).toHaveText(
    "Open Artifacts 3D",
    { timeout: 90_000 },
  )
  // R3F calls onCreated once the WebGL canvas is mounted.
  await expect(frame.getByTestId("three-ready")).toHaveText("ready", {
    timeout: 90_000,
  })
  // A real <canvas> should exist inside the wrapper.
  await expect(
    frame.locator('[data-testid="three-canvas-wrap"] canvas'),
  ).toBeVisible()
})
