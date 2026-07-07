import { test, expect } from "@playwright/test"

// Proves the ffmpeg.wasm video runtime runs the Python driver via Pyodide and
// encodes a real MP4 in-browser. Both Pyodide and the ffmpeg core are fetched
// from CDNs, so this test needs network access and is slower than the others.
test("video runtime: encodes an MP4 with ffmpeg.wasm in-browser", async ({ page }) => {
  await page.goto("/e2e/video")
  await expect(page.getByTestId("video-result")).toBeVisible({
    timeout: 180_000,
  })
  // The encoded clip should have a non-empty src blob URL.
  const src = await page.getByTestId("video-result").getAttribute("src")
  expect(src).toBeTruthy()
  expect(src!.startsWith("blob:")).toBe(true)
})
