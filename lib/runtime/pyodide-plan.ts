/**
 * Packages Pyodide ships as prebuilt WASM wheels (load via `loadPackage`).
 * Anything else is a pure-Python wheel installed at runtime via `micropip`.
 * https://pyodide.org/en/stable/usage/packages-in-pyodide.html
 */
export const PYODIDE_BUILTIN_PACKAGES = [
  "numpy",
  "pandas",
  "matplotlib",
  "scipy",
  "scikit-learn",
  "networkx",
  "sympy",
  "regex",
  "pyyaml",
  "lxml",
  "beautifulsoup4",
  "pillow",
  "requests",
] as const

const BUILTIN = new Set(PYODIDE_BUILTIN_PACKAGES)

export type PyodidePackagePlan = {
  loadPackages: string[]
  micropipPackages: string[]
}

function stripVersion(spec: string): string {
  return spec.split(/[<>=!~]/)[0].trim()
}

/** Split requested packages into loadPackage vs micropip.install groups. */
export function splitPackages(deps: string[]): PyodidePackagePlan {
  const load: string[] = []
  const micropip: string[] = []
  const seenLoad = new Set<string>()
  const seenMicropip = new Set<string>()
  for (const raw of deps) {
    const name = stripVersion(raw)
    if (!name) continue
    const isBuiltin = BUILTIN.has(name as (typeof PYODIDE_BUILTIN_PACKAGES)[number])
    if (isBuiltin) {
      if (!seenLoad.has(name)) {
        load.push(name)
        seenLoad.add(name)
      }
    } else {
      if (!seenMicropip.has(name)) {
        micropip.push(name)
        seenMicropip.add(name)
      }
    }
  }
  return {
    loadPackages: load,
    micropipPackages: micropip,
  }
}

/**
 * Python prelude executed before the user's script. It wires stdout/stderr to a
 * capture buffer and overrides matplotlib's `show` so figures are appended to a
 * `__figures__` list (as base64 PNG data URLs) instead of trying to open a GUI.
 * The worker reads `__figures__` and the stdout buffer after the script runs.
 */
export function buildPyodidePrelude(): string {
  return `import sys, io, base64
__stdout__ = io.StringIO()
sys.stdout = __stdout__
sys.stderr = __stdout__
__figures__ = []
try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as _plt

    def _capture_show(*_a, **_kw):
        buf = io.BytesIO()
        _plt.gcf().savefig(buf, format="png", bbox_inches="tight")
        buf.seek(0)
        __figures__.append("data:image/png;base64," + base64.b64encode(buf.read()).decode())
        _plt.close("all")

    matplotlib.pyplot.show = _capture_show
except Exception:
    pass
`
}
