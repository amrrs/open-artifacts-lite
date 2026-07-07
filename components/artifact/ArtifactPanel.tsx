"use client"

import { useState } from "react"
import { ChevronLeft, ChevronRight, Code2, Eye } from "lucide-react"
import { selectRuntime } from "@/lib/runtime/select-runtime"
import type { Artifact } from "@/lib/schema"
import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"
import { IndeterminateProgressBar } from "@/components/ui/progress-bar"
import { HtmlPreview } from "./HtmlPreview"
import { ReactPreview } from "./ReactPreview"
import { PythonPreview } from "./PythonPreview"
import { VideoPreview } from "./VideoPreview"
import { HyperframesPreview } from "./HyperframesPreview"
import { CodeView } from "./CodeView"

export type ArtifactVersionRef = {
  id: string
  title?: string
}

export type ArtifactPanelProps = {
  artifact: Partial<Artifact>
  isLoading?: boolean
  /** Ordered list of committed versions (oldest first) for the version stepper. */
  versions?: ArtifactVersionRef[]
  /** Currently displayed version id. */
  activeVersionId?: string | null
  /** Called when the user steps to another version. */
  onSelectVersion?: (id: string) => void
}

/**
 * Renders the generated artifact using the runtime matching its `type`, with a
 * Preview/Code toggle and (when there is more than one) a version stepper.
 * Per-runtime preview components are wired in their own steps; types whose
 * runtime is not yet implemented fall back to a neutral placeholder.
 */
export function ArtifactPanel({
  artifact,
  isLoading,
  versions = [],
  activeVersionId,
  onSelectVersion,
}: ArtifactPanelProps) {
  const runtime = selectRuntime(artifact)
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview")

  const activeIndex = versions.findIndex((v) => v.id === activeVersionId)
  const showStepper = versions.length > 1 && activeIndex !== -1 && !!onSelectVersion

  return (
    <section className="flex h-screen flex-col bg-secondary/30">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {artifact.title ?? "Artifact"}
          </p>
          {artifact.description ? (
            <p className="truncate text-xs text-muted-foreground">
              {artifact.description}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isLoading ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Spinner className="h-3 w-3" />
              Generating
            </span>
          ) : null}

          {showStepper ? (
            <div className="flex items-center gap-0.5 rounded-md border border-border bg-background px-0.5">
              <button
                type="button"
                title="Previous version"
                disabled={activeIndex <= 0}
                onClick={() => onSelectVersion?.(versions[activeIndex - 1].id)}
                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 text-[11px] tabular-nums text-muted-foreground">
                v{activeIndex + 1}/{versions.length}
              </span>
              <button
                type="button"
                title="Next version"
                disabled={activeIndex >= versions.length - 1}
                onClick={() => onSelectVersion?.(versions[activeIndex + 1].id)}
                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          <div className="flex items-center rounded-md border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              title="Preview"
              className={cn(
                "flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors",
                viewMode === "preview"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode("code")}
              title="Source code"
              className={cn(
                "flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors",
                viewMode === "code"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              Code
            </button>
          </div>

          {artifact.type ? (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs uppercase tracking-wide text-muted-foreground">
              {artifact.type}
            </span>
          ) : null}
        </div>
      </header>

      {isLoading ? <IndeterminateProgressBar /> : <div className="h-0.5 w-full" />}

      <div className="relative flex-1 overflow-hidden">
        {viewMode === "code" ? (
          <CodeView artifact={artifact} />
        ) : runtime === "unknown" && isLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
            <Spinner className="h-6 w-6 text-primary" />
            <span>Generating…</span>
          </div>
        ) : runtime === "iframe" ? (
          <HtmlPreview artifact={artifact} />
        ) : runtime === "sandpack" ? (
          <ReactPreview artifact={artifact} />
        ) : runtime === "pyodide" ? (
          <PythonPreview artifact={artifact} />
        ) : runtime === "ffmpeg" ? (
          <VideoPreview artifact={artifact} />
        ) : runtime === "hyperframes" ? (
          <HyperframesPreview artifact={artifact} />
        ) : runtime === "unknown" ? (
          <Placeholder text="Your generated artifact will appear here." />
        ) : (
          <Placeholder text={`Runtime for ${artifact.type} is loading…`} />
        )}
      </div>
    </section>
  )
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
      {text}
    </div>
  )
}
