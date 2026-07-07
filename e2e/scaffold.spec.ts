import { test, expect } from "@playwright/test"

// Trivial test to prove the Playwright + dev-server pipeline works.
test("scaffold: dev server responds", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveTitle(/Open Artifacts/i)
})
