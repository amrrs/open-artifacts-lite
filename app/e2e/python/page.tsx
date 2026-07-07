"use client"

import { PythonPreview } from "@/components/artifact/PythonPreview"
import type { Artifact } from "@/lib/schema"

// A canned Python artifact that prints to stdout and draws a matplotlib figure.
// The E2E test checks for the printed line and a rendered <img> figure.
const artifact: Partial<Artifact> = {
  title: "E2E Python",
  description: "Prints and plots a sine wave via Pyodide.",
  type: "python",
  entryFile: "script.py",
  files: [
    {
      path: "script.py",
      content: `import numpy as np
import matplotlib.pyplot as plt

x = np.linspace(0, 2 * np.pi, 100)
y = np.sin(x)

print("Open Artifacts Pyodide ready")
print("max(y) =", float(np.max(y)))

plt.plot(x, y)
plt.title("sine")
plt.show()
`,
    },
  ],
  dependencies: ["numpy", "matplotlib"],
}

export default function E2EPythonPage() {
  return (
    <div className="h-screen">
      <PythonPreview artifact={artifact} />
    </div>
  )
}
