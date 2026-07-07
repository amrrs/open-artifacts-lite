"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { Artifact } from "@/lib/schema"

export type PythonPreviewProps = {
  artifact: Partial<Artifact>
}

type RunState = {
  status: "idle" | "loading" | "running" | "done" | "error"
  stdout: string
  figures: string[]
  error: string | null
  log: string
}

const INITIAL: RunState = {
  status: "idle",
  stdout: "",
  figures: [],
  error: null,
  log: "",
}

/**
 * Runs a Python artifact in Pyodide (CPython compiled to WASM) inside a Web
 * Worker — no server, no sandbox subscription. Prints stdout and renders any
 * matplotlib figures captured from `plt.show()`.
 */
export function PythonPreview({ artifact }: PythonPreviewProps) {
  const [state, setState] = useState<RunState>(INITIAL)
  const runIdRef = useRef(0)

  const code = useMemo(() => {
    const entry = artifact.files?.find((f) => f.path === artifact.entryFile)
    return entry?.content ?? ""
  }, [artifact.files, artifact.entryFile])

  const deps = useMemo(() => artifact.dependencies ?? [], [artifact.dependencies])

  useEffect(() => {
    if (!code) return
    const runId = ++runIdRef.current
    const worker = new Worker(
      new URL("../../workers/pyodide.worker.ts", import.meta.url),
      { type: "module" },
    )

    setState({ ...INITIAL, status: "loading", log: "Starting Pyodide…" })

    worker.onmessage = (e: MessageEvent<any>) => {
      if (e.data.runId !== runId) return // ignore stale runs
      if (e.data.type === "log") {
        setState((s) => ({ ...s, status: "running", log: e.data.message }))
      } else if (e.data.type === "done") {
        setState({
          status: e.data.error ? "error" : "done",
          stdout: e.data.stdout,
          figures: e.data.figures,
          error: e.data.error,
          log: "",
        })
        worker.terminate()
      }
    }

    worker.postMessage({ type: "run", code, dependencies: deps, runId })

    return () => {
      worker.terminate()
    }
  }, [code, deps])

  return (
    <div className="flex h-full flex-col bg-white text-sm text-foreground">
      <div className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
        {state.status === "loading" || state.status === "running"
          ? state.log || "Running…"
          : state.status === "error"
            ? `Error: ${state.error}`
            : state.status === "done"
              ? "Finished."
              : "Ready."}
      </div>

      <div className="flex-1 overflow-auto p-3">
        {state.figures.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={src}
            alt={`Figure ${i + 1}`}
            className="mb-3 max-w-full border border-border"
          />
        ))}
        {state.stdout ? (
          <pre className="whitespace-pre-wrap font-mono text-xs">{state.stdout}</pre>
        ) : null}
        {state.error ? (
          <pre className="whitespace-pre-wrap font-mono text-xs text-red-600">
            {state.error}
          </pre>
        ) : null}
        {!state.stdout && !state.figures.length && !state.error ? (
          <p className="text-muted-foreground">
            {state.status === "done"
              ? "(no output)"
              : "Waiting for Pyodide…"}
          </p>
        ) : null}
      </div>
    </div>
  )
}
