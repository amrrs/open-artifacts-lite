"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { buildPyodidePrelude, splitPackages } from "@/lib/runtime/pyodide-plan"
import type { Artifact } from "@/lib/schema"

export type VideoPreviewProps = {
  artifact: Partial<Artifact>
}

type VideoState = {
  status: "idle" | "loading" | "running" | "done" | "error"
  url: string | null
  mime: string
  name: string
  log: string
  error: string | null
}

const INITIAL: VideoState = {
  status: "idle",
  url: null,
  mime: "",
  name: "",
  log: "",
  error: null,
}

/**
 * Runs a video artifact: a Python driver (Pyodide) builds `FFMPEG_COMMANDS` and
 * stages input files, then ffmpeg.wasm executes them in-browser. Both runtimes
 * live in a classic worker (`/workers/ffmpeg-runner.js`) that loads them from
 * CDNs via importScripts; the pure planning logic (prelude, package split) is
 * computed here from the tested TS modules and passed to the worker.
 */
export function VideoPreview({ artifact }: VideoPreviewProps) {
  const [state, setState] = useState<VideoState>(INITIAL)
  const runIdRef = useRef(0)
  const urlRef = useRef<string | null>(null)

  const code = useMemo(() => {
    const entry = artifact.files?.find((f) => f.path === artifact.entryFile)
    return entry?.content ?? ""
  }, [artifact.files, artifact.entryFile])

  const deps = useMemo(() => artifact.dependencies ?? [], [artifact.dependencies])

  useEffect(() => {
    if (!code) return
    const runId = ++runIdRef.current
    const worker = new Worker("/workers/ffmpeg-runner.js")

    setState({ ...INITIAL, status: "loading", log: "Loading Pyodide + ffmpeg…" })

    worker.onmessage = (e: MessageEvent<any>) => {
      if (e.data.runId !== runId) return
      if (e.data.type === "log") {
        setState((s) => ({ ...s, status: "running", log: s.log ? s.log + "\n" + e.data.message : e.data.message }))
      } else if (e.data.type === "done") {
        if (urlRef.current) {
          URL.revokeObjectURL(urlRef.current)
          urlRef.current = null
        }
        let url: string | null = null
        if (e.data.buffer) {
          url = URL.createObjectURL(new Blob([e.data.buffer], { type: e.data.mime }))
          urlRef.current = url
        }
        setState({
          status: e.data.error ? "error" : "done",
          url,
          mime: e.data.mime,
          name: e.data.name,
          log: e.data.log,
          error: e.data.error,
        })
        worker.terminate()
      }
    }

    const { loadPackages, micropipPackages } = splitPackages(deps)
    worker.postMessage({
      type: "run",
      code,
      prelude: buildPyodidePrelude(),
      loadPackages,
      micropipPackages,
      runId,
    })

    return () => {
      worker.terminate()
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = null
      }
    }
  }, [code, deps])

  return (
    <div className="flex h-full flex-col bg-white text-sm">
      <div className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
        {state.status === "error"
          ? `Error: ${state.error}`
          : state.status === "done"
            ? `Encoded ${state.name} (${state.mime || "video"})`
            : state.status === "running"
              ? "Encoding…"
              : "Loading ffmpeg.wasm…"}
      </div>

      <div className="flex-1 overflow-auto p-3">
        {state.url ? (
          <div className="space-y-2">
            <video
              data-testid="video-result"
              src={state.url}
              controls
              className="max-w-full rounded border border-border"
            />
            <a
              data-testid="video-download"
              href={state.url}
              download={state.name || "artifact.mp4"}
              className="inline-block rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
            >
              Download {state.name}
            </a>
          </div>
        ) : null}

        {state.log ? (
          <pre className="mt-3 whitespace-pre-wrap font-mono text-xs text-muted-foreground">
            {state.log}
          </pre>
        ) : null}

        {state.error ? (
          <pre className="mt-3 whitespace-pre-wrap font-mono text-xs text-red-600">
            {state.error}
          </pre>
        ) : null}

        {!state.url && !state.error ? (
          <p className="text-muted-foreground">
            {state.status === "done" ? "(no output produced)" : "Encoding your video in-browser…"}
          </p>
        ) : null}
      </div>
    </div>
  )
}
