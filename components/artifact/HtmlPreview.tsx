"use client"

import { useMemo, useRef } from "react"
import {
  buildHtmlPreviewSrcdoc,
  buildMarkdownSrcdoc,
} from "@/lib/runtime/html-preview"
import type { Artifact } from "@/lib/schema"

export type HtmlPreviewProps = {
  artifact: Partial<Artifact>
}

/**
 * Renders an html/markdown artifact inside a sandboxed <iframe> via srcdoc.
 * The iframe is allowed to run scripts but is denied same-origin access and
 * top navigation: a static, self-contained page with no network and no backend.
 */
export function HtmlPreview({ artifact }: HtmlPreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const srcdoc = useMemo(() => {
    if (!artifact.entryFile || !artifact.files?.length) return ""
    try {
      return artifact.type === "markdown"
        ? buildMarkdownSrcdoc({
            entryFile: artifact.entryFile,
            files: artifact.files as any,
          })
        : buildHtmlPreviewSrcdoc({
            entryFile: artifact.entryFile,
            files: artifact.files as any,
          })
    } catch {
      return ""
    }
  }, [artifact.type, artifact.entryFile, artifact.files])

  return (
    <iframe
      ref={iframeRef}
      title={artifact.title ?? "Artifact preview"}
      srcDoc={srcdoc}
      sandbox="allow-scripts"
      className="h-full w-full border-0 bg-white"
    />
  )
}
