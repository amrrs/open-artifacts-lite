import { describe, it, expect } from "vitest"

// Trivial test to prove the Vitest pipeline is wired up before any real code.
describe("scaffold", () => {
  it("runs vitest", () => {
    expect(1 + 1).toBe(2)
  })
})
