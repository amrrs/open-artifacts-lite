/// <reference lib="webworker" />

import {
  buildPyodidePrelude,
  splitPackages,
} from "../lib/runtime/pyodide-plan"

// Pyodide is loaded from the versioned CDN at runtime instead of bundled
// (its npm ESM build imports `node:child_process`, which webpack can't
// compile for the browser). `webpackIgnore` tells webpack to leave this
// dynamic import alone so the browser fetches it directly. Keep this version
// in sync with the `pyodide` entry in package.json.
const PYODIDE_VERSION = "0.27.7"
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`

type RunRequest = {
  type: "run"
  code: string
  dependencies: string[]
  runId: number
}

type DoneMessage = {
  type: "done"
  runId: number
  stdout: string
  figures: string[]
  error: string | null
}

type LogMessage = {
  type: "log"
  runId: number
  level: "info" | "error"
  message: string
}

let pyodidePromise: Promise<any> | null = null
async function getPyodide() {
  if (!pyodidePromise) {
    const mod = await import(
      /* webpackIgnore: true */ /* @vite-ignore */
      `${PYODIDE_CDN}pyodide.mjs`
    )
    pyodidePromise = mod.loadPyodide({ indexURL: PYODIDE_CDN })
  }
  return pyodidePromise
}

self.onmessage = async (event: MessageEvent<RunRequest>) => {
  const { type, code, dependencies, runId } = event.data
  if (type !== "run") return

  const post = (msg: DoneMessage | LogMessage) =>
    (self as any).postMessage(msg)

  try {
    const pyodide = await getPyodide()

    const { loadPackages, micropipPackages } = splitPackages(dependencies)
    if (loadPackages.length) {
      post({ type: "log", runId, level: "info", message: `Loading packages: ${loadPackages.join(", ")}` })
      await pyodide.loadPackage(loadPackages)
    }
    if (micropipPackages.length) {
      post({ type: "log", runId, level: "info", message: `pip installing: ${micropipPackages.join(", ")}` })
      const micropip = await pyodide.pyimport("micropip")
      await micropip.install.callKwargs(micropipPackages, { keep_going: true })
    }

    // (Re)initialize the capture environment for each run.
    await pyodide.runPythonAsync(buildPyodidePrelude())

    let error: string | null = null
    try {
      await pyodide.runPythonAsync(code)
    } catch (err) {
      error = String((err as Error).message ?? err)
    }

    const stdout = String(await pyodide.runPythonAsync("__stdout__.getvalue()"))
    const figuresPy = await pyodide.runPythonAsync("__figures__ + []")
    const figures: string[] = figuresPy.toJs
      ? figuresPy.toJs({ create_proxies: false })
      : []
    figuresPy?.destroy?.()

    post({ type: "done", runId, stdout, figures, error })
  } catch (err) {
    post({
      type: "done",
      runId,
      stdout: "",
      figures: [],
      error: String((err as Error).message ?? err),
    })
  }
}
