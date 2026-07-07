"use client"

import { HyperframesPreview } from "@/components/artifact/HyperframesPreview"
import type { Artifact } from "@/lib/schema"

// A canned HeyGen HyperFrames composition (single self-contained index.html
// with a GSAP timeline registered on window.__timelines) previewed in the
// @hyperframes/player web component — proving the runtime plays it in-browser
// with no HeyGen API key and no cloud render.
const artifact: Partial<Artifact> = {
  title: "E2E HyperFrames",
  description: "A GSAP-timed title composition in the HyperFrames player.",
  type: "hyperframes",
  entryFile: "index.html",
  files: [
    {
      path: "index.html",
      content: `<!doctype html>
<html>
<head><meta charset="utf-8" /><style>html,body{margin:0;background:#0b0b12;font-family:system-ui}</style></head>
<body>
  <div id="root" data-composition-id="e2e" data-start="0" data-width="1280" data-height="720"
       style="position:relative;width:1280px;height:720px">
    <h1 id="title" class="clip" data-start="0" data-duration="3" data-track-index="0"
        style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:#fff;font-size:72px">
      Open Artifacts
    </h1>
  </div>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.from("#title", { opacity: 0, y: -50, duration: 1 }, 0);
    window.__timelines = window.__timelines || {};
    window.__timelines["e2e"] = tl;
  </script>
</body>
</html>
`,
    },
  ],
  dependencies: [],
}

export default function E2EHyperframesPage() {
  return (
    <div className="h-screen">
      <HyperframesPreview artifact={artifact} />
    </div>
  )
}
