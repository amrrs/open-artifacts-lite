"use client"

import { ReactPreview } from "@/components/artifact/ReactPreview"
import type { Artifact } from "@/lib/schema"

// A canned 3D artifact using react-three-fiber. The component sets a
// data-testid once the canvas is mounted, proving the three.js stack
// bundled and rendered inside Sandpack.
const artifact: Partial<Artifact> = {
  title: "E2E 3D",
  description: "A react-three-fiber scene rendered by Sandpack.",
  type: "react",
  entryFile: "App.tsx",
  files: [
    {
      path: "App.tsx",
      content: `"use client"
import { Canvas } from '@react-three/fiber'
import { useState } from 'react'

function Box() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="hotpink" />
    </mesh>
  )
}

export default function App() {
  const [ready, setReady] = useState(false)
  return (
    <div style={{ padding: 16, fontFamily: 'system-ui' }}>
      <h1 data-testid="three-heading">Open Artifacts 3D</h1>
      <div data-testid="three-ready">{ready ? 'ready' : 'loading'}</div>
      <div style={{ height: 200, width: 200 }} data-testid="three-canvas-wrap">
        <Canvas onCreated={() => setReady(true)}>
          <ambientLight />
          <Box />
        </Canvas>
      </div>
    </div>
  )
}
`,
    },
  ],
  dependencies: ["three", "@react-three/fiber"],
}

export default function E2E3DPage() {
  return (
    <div className="h-screen">
      <ReactPreview artifact={artifact} />
    </div>
  )
}
