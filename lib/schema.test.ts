import { describe, it, expect } from "vitest"
import { ArtifactSchema, ArtifactFileSchema, ARTIFACT_TYPES } from "@/lib/schema"

describe("ArtifactFileSchema", () => {
  it("accepts a valid file", () => {
    const file = { path: "index.html", content: "<h1>hi</h1>" }
    expect(ArtifactFileSchema.parse(file)).toEqual(file)
  })

  it("rejects a file without a path", () => {
    expect(() => ArtifactFileSchema.parse({ content: "x" })).toThrow()
  })

  it("rejects a file with an empty path", () => {
    expect(() =>
      ArtifactFileSchema.parse({ path: "", content: "x" }),
    ).toThrow()
  })

  it("rejects a file without content", () => {
    expect(() => ArtifactFileSchema.parse({ path: "a.py" })).toThrow()
  })
})

describe("ArtifactSchema", () => {
  const valid = {
    title: "Bouncing ball",
    description: "A simple bouncing ball animation.",
    type: "html",
    entryFile: "index.html",
    files: [{ path: "index.html", content: "<p>hi</p>" }],
    dependencies: [],
  }

  it("accepts a valid artifact", () => {
    expect(ArtifactSchema.parse(valid)).toEqual(valid)
  })

  it.each(ARTIFACT_TYPES)("accepts type %s", (type) => {
    expect(
      ArtifactSchema.parse({ ...valid, type, entryFile: "x", files: [{ path: "x", content: "y" }] }),
    ).toBeTruthy()
  })

  it("rejects an unknown type", () => {
    expect(() => ArtifactSchema.parse({ ...valid, type: "rust" })).toThrow()
  })

  it("rejects a title longer than 100 chars", () => {
    expect(() => ArtifactSchema.parse({ ...valid, title: "x".repeat(101) })).toThrow()
  })

  it("rejects an empty files array", () => {
    expect(() => ArtifactSchema.parse({ ...valid, files: [] })).toThrow()
  })

  it("requires entryFile to be one of the file paths", () => {
    expect(() =>
      ArtifactSchema.parse({
        ...valid,
        entryFile: "missing.html",
        files: [{ path: "index.html", content: "x" }],
      }),
    ).toThrow()
  })

  it("dependencies default to an empty array", () => {
    const { dependencies, ...rest } = valid
    const parsed = ArtifactSchema.parse(rest)
    expect(parsed.dependencies).toEqual([])
  })
})
