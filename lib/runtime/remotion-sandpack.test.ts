import { describe, it, expect } from "vitest"
import {
  REMOTION_SANDBOX_STYLES,
  ensurePlayerFillsViewport,
  wrapRemotionAppShell,
  enhanceRemotionSandpackFiles,
} from "@/lib/runtime/remotion-sandpack"

const APP = `export default function App() {
  return (
    <Player
      component={Composition}
      durationInFrames={90}
      fps={30}
      compositionWidth={1280}
      compositionHeight={720}
      controls
      loop
      style={{ width: '100%' }}
    />
  )
}
`

describe("ensurePlayerFillsViewport", () => {
  it("adds height: 100% when the Player only sets width", () => {
    const out = ensurePlayerFillsViewport(APP)
    expect(out).toContain('height: "100%"')
    expect(out).toContain("width: '100%'")
  })

  it("leaves an existing height style alone", () => {
    const withHeight = APP.replace(
      "style={{ width: '100%' }}",
      'style={{ width: "100%", height: "100%" }}',
    )
    expect(ensurePlayerFillsViewport(withHeight)).toBe(withHeight)
  })
})

describe("wrapRemotionAppShell", () => {
  it("wraps the App return in a full-height flex shell", () => {
    const out = wrapRemotionAppShell(ensurePlayerFillsViewport(APP))
    expect(out).toContain('display: "flex"')
    expect(out).toContain('height: "100%"')
    expect(out).toContain("</div>")
  })
})

describe("enhanceRemotionSandpackFiles", () => {
  it("injects sandbox CSS and patches the entry file", () => {
    const out = enhanceRemotionSandpackFiles({
      "/App.tsx": { code: APP },
    })
    expect(out["/styles.css"].code).toBe(REMOTION_SANDBOX_STYLES)
    expect(out["/App.tsx"].code).toContain('height: "100%"')
    expect(out["/App.tsx"].code).toContain("</div>")
  })
})
