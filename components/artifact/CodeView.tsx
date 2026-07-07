"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Copy, Download } from "lucide-react"
import type { Artifact } from "@/lib/schema"
import { cn } from "@/lib/utils"

export type CodeViewProps = {
  artifact: Partial<Artifact>
}

/**
 * Read-only source viewer for an artifact's files: a tab per file (entry file
 * first), with copy-to-clipboard and download for the active file. Streams
 * gracefully — files fill in as they arrive during generation.
 */
export function CodeView({ artifact }: CodeViewProps) {
  // Only show files that already have a path — a file object can stream in
  // before its `path` arrives, and the tab labels below call `path.split`.
  const files = useMemo(
    () => (artifact.files ?? []).filter((f) => !!f && typeof f.path === "string" && f.path.length > 0),
    [artifact.files],
  )
  const [activePath, setActivePath] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const active = useMemo(() => {
    if (files.length === 0) return undefined
    return (
      files.find((f) => f.path === activePath) ??
      files.find((f) => f.path === artifact.entryFile) ??
      files[0]
    )
  }, [files, activePath, artifact.entryFile])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])

  if (files.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        No source files yet.
      </div>
    )
  }

  async function copy() {
    if (!active) return
    try {
      await navigator.clipboard.writeText(active.content)
      setCopied(true)
    } catch {
      // Clipboard can be blocked (permissions / insecure context); ignore.
    }
  }

  function download() {
    if (!active) return
    const blob = new Blob([active.content], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = active.path.split("/").pop() || "artifact.txt"
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex h-full flex-col bg-[#0d1117] text-[#e6edf3]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1">
          {files.map((f) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setActivePath(f.path)}
              title={f.path}
              className={cn(
                "whitespace-nowrap border-b-2 px-3 py-2 text-xs transition-colors",
                active?.path === f.path
                  ? "border-primary text-white"
                  : "border-transparent text-white/50 hover:text-white/80",
              )}
            >
              {f.path.split("/").pop()}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1 pr-1.5">
          <button
            type="button"
            onClick={copy}
            title="Copy file"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-green-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={download}
            title="Download file"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto">
        <pre className="min-h-full px-4 py-3 font-mono text-[12px] leading-relaxed">
          <code>{active?.content}</code>
        </pre>
      </div>
    </div>
  )
}
