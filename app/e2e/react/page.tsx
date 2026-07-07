"use client"

import { ReactPreview } from "@/components/artifact/ReactPreview"
import type { Artifact } from "@/lib/schema"

// A canned React artifact that renders a visible heading via state, proving
// the Sandpack bundler actually executes the component client-side.
const artifact: Partial<Artifact> = {
  title: "E2E React",
  description: "A counter component rendered by Sandpack.",
  type: "react",
  entryFile: "App.tsx",
  files: [
    {
      path: "App.tsx",
      content: `import { useState } from 'react'

export default function App() {
  const [n, setN] = useState(0)
  return (
    <div style={{ padding: 24, fontFamily: 'system-ui' }}>
      <h1 data-testid="counter-heading">Open Artifacts Counter</h1>
      <p data-testid="counter-value">{n}</p>
      <button data-testid="counter-btn" onClick={() => setN(n + 1)}>
        Increment
      </button>
    </div>
  )
}
`,
    },
  ],
  dependencies: [],
}

export default function E2EReactPage() {
  return (
    <div className="h-screen">
      <ReactPreview artifact={artifact} />
    </div>
  )
}
