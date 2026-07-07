"use client"

import { HtmlPreview } from "@/components/artifact/HtmlPreview"
import type { Artifact } from "@/lib/schema"

// A canned HTML artifact whose inline script populates #out. The E2E test
// reads #out through Playwright's frame locator to prove scripts execute.
const artifact: Partial<Artifact> = {
  title: "E2E HTML",
  description: "Inline script populates #out.",
  type: "html",
  entryFile: "index.html",
  files: [
    {
      path: "index.html",
      content: `<!doctype html><html><body>
<div id="out"></div>
<script>
  document.getElementById('out').textContent = 'Hello from iframe';
</script>
</body></html>`,
    },
  ],
}

export default function E2EHtmlPage() {
  return (
    <div className="h-screen">
      <HtmlPreview artifact={artifact} />
    </div>
  )
}
