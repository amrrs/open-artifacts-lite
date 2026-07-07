import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { ArtifactPanel } from "@/components/artifact/ArtifactPanel"
import type { Artifact } from "@/lib/schema"

// Mock the four runtime preview components so the routing test stays fast and
// jsdom-safe (no Sandpack/Pyodide/ffmpeg loading in unit tests).
vi.mock("@/components/artifact/HtmlPreview", () => ({
  HtmlPreview: () => <div data-testid="html-runtime" />,
}))
vi.mock("@/components/artifact/ReactPreview", () => ({
  ReactPreview: () => <div data-testid="sandpack-runtime" />,
}))
vi.mock("@/components/artifact/PythonPreview", () => ({
  PythonPreview: () => <div data-testid="pyodide-runtime" />,
}))
vi.mock("@/components/artifact/VideoPreview", () => ({
  VideoPreview: () => <div data-testid="ffmpeg-runtime" />,
}))
vi.mock("@/components/artifact/HyperframesPreview", () => ({
  HyperframesPreview: () => <div data-testid="hyperframes-runtime" />,
}))

function artifact(type: Artifact["type"]): Partial<Artifact> {
  return {
    title: "t",
    description: "d",
    type,
    entryFile: "x",
    files: [{ path: "x", content: "y" }],
    dependencies: [],
  }
}

describe("ArtifactPanel routing", () => {
  it("renders the HTML iframe runtime for type=html", () => {
    render(<ArtifactPanel artifact={artifact("html")} />)
    expect(screen.getByTestId("html-runtime")).toBeInTheDocument()
  })
  it("renders the HTML iframe runtime for type=markdown", () => {
    render(<ArtifactPanel artifact={artifact("markdown")} />)
    expect(screen.getByTestId("html-runtime")).toBeInTheDocument()
  })
  it("renders the Sandpack runtime for type=react", () => {
    render(<ArtifactPanel artifact={artifact("react")} />)
    expect(screen.getByTestId("sandpack-runtime")).toBeInTheDocument()
  })
  it("renders the Pyodide runtime for type=python", () => {
    render(<ArtifactPanel artifact={artifact("python")} />)
    expect(screen.getByTestId("pyodide-runtime")).toBeInTheDocument()
  })
  it("renders the ffmpeg runtime for type=video", () => {
    render(<ArtifactPanel artifact={artifact("video")} />)
    expect(screen.getByTestId("ffmpeg-runtime")).toBeInTheDocument()
  })
  it("renders the Sandpack runtime for type=remotion", () => {
    render(<ArtifactPanel artifact={artifact("remotion")} />)
    expect(screen.getByTestId("sandpack-runtime")).toBeInTheDocument()
  })
  it("renders the HyperFrames runtime for type=hyperframes", () => {
    render(<ArtifactPanel artifact={artifact("hyperframes")} />)
    expect(screen.getByTestId("hyperframes-runtime")).toBeInTheDocument()
  })
  it("shows a placeholder while streaming with no type yet", () => {
    render(<ArtifactPanel artifact={{}} isLoading />)
    // Shown both as a persistent header badge and as the centered
    // placeholder body, so there are two matches while loading.
    expect(screen.getAllByText(/generating/i).length).toBeGreaterThan(0)
  })
  it("shows a placeholder for a finished artifact with no type", () => {
    render(<ArtifactPanel artifact={{}} />)
    expect(screen.getByText(/will appear here/i)).toBeInTheDocument()
  })
})

describe("ArtifactPanel controls", () => {
  it("toggles from the runtime preview to the source code view", () => {
    render(<ArtifactPanel artifact={artifact("html")} />)
    expect(screen.getByTestId("html-runtime")).toBeInTheDocument()

    fireEvent.click(screen.getByTitle("Source code"))
    // The runtime preview is replaced by the CodeView (which shows the file).
    expect(screen.queryByTestId("html-runtime")).not.toBeInTheDocument()
    expect(screen.getByText("x")).toBeInTheDocument() // file tab name

    fireEvent.click(screen.getByTitle("Preview"))
    expect(screen.getByTestId("html-runtime")).toBeInTheDocument()
  })

  it("does not render a version stepper for a single version", () => {
    render(
      <ArtifactPanel
        artifact={artifact("html")}
        versions={[{ id: "a", title: "A" }]}
        activeVersionId="a"
        onSelectVersion={() => {}}
      />,
    )
    expect(screen.queryByTitle("Previous version")).not.toBeInTheDocument()
  })

  it("steps between versions via the stepper", () => {
    const onSelect = vi.fn()
    render(
      <ArtifactPanel
        artifact={artifact("html")}
        versions={[
          { id: "a", title: "A" },
          { id: "b", title: "B" },
        ]}
        activeVersionId="b"
        onSelectVersion={onSelect}
      />,
    )
    expect(screen.getByText("v2/2")).toBeInTheDocument()
    fireEvent.click(screen.getByTitle("Previous version"))
    expect(onSelect).toHaveBeenCalledWith("a")
  })
})
