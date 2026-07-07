// @vitest-environment node
//
// This module only ever runs server-side (the edge route handler). jsdom
// (the project's default test environment) defines a `window` global, which
// makes the `openai` SDK think it's running in an actual browser and refuse
// to initialize — force node here so the real client construction is exercised.
import { describe, it, expect } from "vitest"
import { createNebiusProvider, NEBIUS_DEFAULTS, resolveModelId } from "@/lib/providers/nebius"

describe("NEBIUS_DEFAULTS", () => {
  it("points at the Nebius Token Factory OpenAI-compatible endpoint", () => {
    expect(NEBIUS_DEFAULTS.baseURL).toBe("https://api.tokenfactory.nebius.com/v1")
  })

  it("defaults the model id to a GLM-5.2 identifier", () => {
    expect(NEBIUS_DEFAULTS.modelId).toMatch(/GLM-5\.2/i)
  })
})

describe("resolveModelId", () => {
  it("returns the explicit override when provided", () => {
    expect(resolveModelId("meta-llama/foo")).toBe("meta-llama/foo")
  })

  it("falls back to the default when no override is given", () => {
    expect(resolveModelId(undefined)).toBe(NEBIUS_DEFAULTS.modelId)
    expect(resolveModelId("")).toBe(NEBIUS_DEFAULTS.modelId)
  })
})

describe("createNebiusProvider", () => {
  it("builds an OpenAI client pointed at the Nebius base URL", () => {
    const client = createNebiusProvider({ apiKey: "sk-test" })
    expect(client).toBeDefined()
    expect(client.baseURL).toBe(NEBIUS_DEFAULTS.baseURL)
    expect(client.apiKey).toBe("sk-test")
  })

  it("reads the API key from env when not passed explicitly", () => {
    const previous = process.env.NEBIUS_API_KEY
    process.env.NEBIUS_API_KEY = "sk-from-env"
    try {
      expect(() => createNebiusProvider()).not.toThrow()
      expect(createNebiusProvider().apiKey).toBe("sk-from-env")
    } finally {
      if (previous === undefined) delete process.env.NEBIUS_API_KEY
      else process.env.NEBIUS_API_KEY = previous
    }
  })

  it("throws a clear error when no API key is available", () => {
    const previous = process.env.NEBIUS_API_KEY
    delete process.env.NEBIUS_API_KEY
    try {
      expect(() => createNebiusProvider()).toThrow(/NEBIUS_API_KEY/i)
    } finally {
      if (previous !== undefined) process.env.NEBIUS_API_KEY = previous
    }
  })
})
