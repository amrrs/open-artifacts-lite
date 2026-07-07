import { describe, it, expect } from "vitest"
import {
  toSandpackFiles,
  toSandpackDependencies,
  SANDPACK_TEMPLATE,
} from "@/lib/runtime/sandpack-config"
import type { Artifact } from "@/lib/schema"

function artifact(over: Partial<Artifact>): Artifact {
  return {
    title: "t",
    description: "d",
    type: "react",
    entryFile: "App.tsx",
    files: [{ path: "App.tsx", content: "export default function App(){return <p>hi</p>}" }],
    dependencies: [],
    ...over,
  }
}

describe("SANDPACK_TEMPLATE", () => {
  it("uses the react-ts template", () => {
    expect(SANDPACK_TEMPLATE).toBe("react-ts")
  })
})

describe("toSandpackFiles", () => {
  it("maps the entry file to the react-ts entry path /App.tsx", () => {
    const files = toSandpackFiles(artifact({ entryFile: "App.tsx" }))
    expect(files["/App.tsx"]).toBeDefined()
    expect(files["/App.tsx"].code).toContain("hi")
  })

  it("remaps an oddly-named entry file to /App.tsx", () => {
    const files = toSandpackFiles(
      artifact({
        entryFile: "pages/index.tsx",
        files: [
          { path: "pages/index.tsx", content: "export default function App(){return <p>x</p>}" },
        ],
      }),
    )
    expect(files["/App.tsx"].code).toContain("x")
    // The original path should NOT also be present (avoid duplicate entries).
    expect(files["/pages/index.tsx"]).toBeUndefined()
  })

  it("prefixes supporting files with a leading slash", () => {
    const files = toSandpackFiles(
      artifact({
        entryFile: "App.tsx",
        files: [
          { path: "App.tsx", content: "export default function App(){return <Ball/>}" },
          { path: "components/Ball.tsx", content: "export const Ball=()=><div/>" },
        ],
      }),
    )
    expect(files["/components/Ball.tsx"]).toBeDefined()
  })

  it("skips streaming-incomplete files with no path yet (no crash)", () => {
    const files = toSandpackFiles({
      entryFile: "App.tsx",
      // Mimics a partial artifact mid-stream: one complete file plus an entry
      // whose `path`/`content` haven't arrived yet.
      files: [
        { path: "App.tsx", content: "x" },
        { content: "half-streamed" } as unknown as Artifact["files"][number],
        {} as unknown as Artifact["files"][number],
      ],
    })
    expect(files["/App.tsx"]).toBeDefined()
    expect(Object.keys(files)).toHaveLength(1)
  })

  it("ignores non-tsx supporting files like package.json", () => {
    const files = toSandpackFiles(
      artifact({
        entryFile: "App.tsx",
        files: [
          { path: "App.tsx", content: "x" },
          { path: "package.json", content: "{}" },
        ],
      }),
    )
    expect(files["/package.json"]).toBeUndefined()
  })
})

describe("toSandpackDependencies", () => {
  it("returns an empty object when there are no extra dependencies", () => {
    expect(toSandpackDependencies(artifact({ dependencies: [] }))).toEqual({})
  })

  it("maps each dependency to { name: 'latest' }", () => {
    const deps = toSandpackDependencies(
      artifact({ dependencies: ["three", "@react-three/fiber"] }),
    )
    expect(deps).toEqual({
      three: "latest",
      "@react-three/fiber": "latest",
    })
  })

  it("strips a version suffix if the model included one", () => {
    const deps = toSandpackDependencies(
      artifact({ dependencies: ["recharts@2.12.0"] }),
    )
    expect(deps).toEqual({ recharts: "latest" })
  })

  it("does not include react or react-dom (provided by the template)", () => {
    const deps = toSandpackDependencies(
      artifact({ dependencies: ["react", "react-dom", "recharts"] }),
    )
    expect(deps).toEqual({ recharts: "latest" })
  })
})
