"use client"

import { ReactPreview } from "@/components/artifact/ReactPreview"
import type { Artifact } from "@/lib/schema"

// A canned Remotion artifact: a frame-driven title animation rendered through
// @remotion/player inside Sandpack, proving the motion-graphics runtime bundles
// and plays entirely client-side.
const artifact: Partial<Artifact> = {
  title: "E2E Remotion",
  description: "A frame-driven fade-in title previewed in @remotion/player.",
  type: "remotion",
  entryFile: "App.tsx",
  files: [
    {
      path: "App.tsx",
      content: `import { Player } from '@remotion/player'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'

const Composition = () => {
  const frame = useCurrentFrame()
  const opacity = interpolate(frame, [0, 30], [0, 1], {
    extrapolateRight: 'clamp',
  })
  return (
    <AbsoluteFill style={{ background: '#0b0b12', justifyContent: 'center', alignItems: 'center' }}>
      <h1 data-testid="remotion-title" style={{ color: 'white', fontFamily: 'system-ui', fontSize: 72, opacity }}>
        Open Artifacts
      </h1>
    </AbsoluteFill>
  )
}

export default function App() {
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
`,
    },
  ],
  dependencies: ["remotion", "@remotion/player"],
}

export default function E2ERemotionPage() {
  return (
    <div className="h-screen">
      <ReactPreview artifact={artifact} />
    </div>
  )
}
