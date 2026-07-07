"use client"

import { useEffect, useMemo, useState } from "react"
import type { Artifact } from "@/lib/schema"

export type HyperframesPreviewProps = {
  artifact: Partial<Artifact>
}

// The <hyperframes-player> custom element isn't part of the standard JSX types,
// so teach TS about the handful of attributes we set.
declare global {
  namespace JSX {
    interface IntrinsicElements {
      "hyperframes-player": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string
          controls?: boolean
          loop?: boolean
          autoplay?: boolean
          width?: number
          height?: number
        },
        HTMLElement
      >
    }
  }
}

/**
 * Renders a HeyGen HyperFrames composition in the open-source
 * `@hyperframes/player` web component. The composition HTML is turned into a
 * blob URL and handed to the player, which loads it in a sandboxed iframe and
 * drives its registered GSAP timeline for deterministic play/scrub. Everything
 * runs in the browser — no HeyGen API key and no cloud render.
 */
export function HyperframesPreview({ artifact }: HyperframesPreviewProps) {
  const [registered, setRegistered] = useState(false)

  // Register the custom element on the client only (it touches HTMLElement).
  useEffect(() => {
    let alive = true
    import("@hyperframes/player")
      .then(() => alive && setRegistered(true))
      .catch(() => {
        /* leaves the fallback message visible */
      })
    return () => {
      alive = false
    }
  }, [])

  const entry = useMemo(() => {
    // A file object can arrive before its `path` while the artifact streams in,
    // so only consider entries that already have a string path.
    const files = (artifact.files ?? []).filter(
      (f): f is { path: string; content: string } =>
        !!f && typeof f.path === "string" && f.path.length > 0,
    )
    return (
      files.find((f) => f.path === artifact.entryFile) ??
      files.find((f) => f.path.endsWith(".html")) ??
      files[0]
    )
  }, [artifact.files, artifact.entryFile])

  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!entry?.content) {
      setSrc(null)
      return
    }
    const blob = new Blob([entry.content], { type: "text/html" })
    const url = URL.createObjectURL(blob)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [entry?.content])

  if (!entry?.content) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Waiting for composition…
      </div>
    )
  }

  return (
    <div className="flex h-full items-center justify-center bg-black p-4">
      {registered && src ? (
        <hyperframes-player
          src={src}
          controls
          loop
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <div className="text-sm text-muted-foreground">Loading player…</div>
      )}
    </div>
  )
}
