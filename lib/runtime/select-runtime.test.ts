import { describe, it, expect } from "vitest"
import { selectRuntime, type RuntimeId } from "@/lib/runtime/select-runtime"
import type { Artifact, ArtifactType } from "@/lib/schema"

function artifact(type: ArtifactType): Artifact {
  return {
    title: "t",
    description: "d",
    type,
    entryFile: "x",
    files: [{ path: "x", content: "y" }],
    dependencies: [],
  }
}

describe("selectRuntime", () => {
  it("maps html -> iframe", () => {
    expect(selectRuntime(artifact("html"))).toBe<RuntimeId>("iframe")
  })
  it("maps markdown -> iframe", () => {
    expect(selectRuntime(artifact("markdown"))).toBe<RuntimeId>("iframe")
  })
  it("maps react -> sandpack", () => {
    expect(selectRuntime(artifact("react"))).toBe<RuntimeId>("sandpack")
  })
  it("maps python -> pyodide", () => {
    expect(selectRuntime(artifact("python"))).toBe<RuntimeId>("pyodide")
  })
  it("maps video -> ffmpeg", () => {
    expect(selectRuntime(artifact("video"))).toBe<RuntimeId>("ffmpeg")
  })
  it("maps remotion -> sandpack", () => {
    expect(selectRuntime(artifact("remotion"))).toBe<RuntimeId>("sandpack")
  })
  it("maps hyperframes -> hyperframes", () => {
    expect(selectRuntime(artifact("hyperframes"))).toBe<RuntimeId>("hyperframes")
  })
  it("returns 'unknown' for a partial artifact with no type", () => {
    expect(selectRuntime({} as Partial<Artifact>)).toBe<RuntimeId>("unknown")
  })
})
