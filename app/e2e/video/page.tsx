"use client"

import { VideoPreview } from "@/components/artifact/VideoPreview"
import type { Artifact } from "@/lib/schema"

// A canned video artifact: a Python driver that asks ffmpeg.wasm to generate a
// one-second test-pattern clip via the lavfi source (no input file needed) and
// encode it to MP4. The E2E test checks that a <video> element appears.
const artifact: Partial<Artifact> = {
  title: "E2E Video",
  description: "ffmpeg.wasm encodes a 1s test pattern to MP4 in-browser.",
  type: "video",
  entryFile: "make_video.py",
  files: [
    {
      path: "make_video.py",
      content: `# Drives ffmpeg.wasm: build a synthetic 1s test pattern and encode to MP4.
FFMPEG_COMMANDS = [
    [
        "-f", "lavfi",
        "-i", "testsrc=duration=1:size=160x120:rate=10",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "out.mp4",
    ]
]
`,
    },
  ],
  dependencies: [],
}

export default function E2EVideoPage() {
  return (
    <div className="h-screen">
      <VideoPreview artifact={artifact} />
    </div>
  )
}
