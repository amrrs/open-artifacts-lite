import { describe, it, expect } from "vitest"
import {
  splitPackages,
  buildPyodidePrelude,
  PYODIDE_BUILTIN_PACKAGES,
} from "@/lib/runtime/pyodide-plan"

describe("PYODIDE_BUILTIN_PACKAGES", () => {
  it("includes the scientific stack", () => {
    expect(PYODIDE_BUILTIN_PACKAGES).toContain("numpy")
    expect(PYODIDE_BUILTIN_PACKAGES).toContain("pandas")
    expect(PYODIDE_BUILTIN_PACKAGES).toContain("matplotlib")
    expect(PYODIDE_BUILTIN_PACKAGES).toContain("scipy")
  })
})

describe("splitPackages", () => {
  it("routes built-in packages to loadPackages", () => {
    const plan = splitPackages(["numpy", "pandas"])
    expect(plan.loadPackages).toEqual(["numpy", "pandas"])
    expect(plan.micropipPackages).toEqual([])
  })

  it("routes unknown pure-Python packages to micropip", () => {
    const plan = splitPackages(["rich", "pydantic"])
    expect(plan.loadPackages).toEqual([])
    expect(plan.micropipPackages).toEqual(["rich", "pydantic"])
  })

  it("splits a mixed list correctly", () => {
    const plan = splitPackages(["numpy", "matplotlib", "pydantic"])
    expect(plan.loadPackages).toEqual(["numpy", "matplotlib"])
    expect(plan.micropipPackages).toEqual(["pydantic"])
  })

  it("ignores version specifiers", () => {
    const plan = splitPackages(["numpy>=2.0", "pydantic==2.0"])
    expect(plan.loadPackages).toEqual(["numpy"])
    expect(plan.micropipPackages).toEqual(["pydantic"])
  })

  it("dedupes packages", () => {
    const plan = splitPackages(["numpy", "numpy", "pandas"])
    expect(plan.loadPackages).toEqual(["numpy", "pandas"])
  })

  it("handles an empty list", () => {
    expect(splitPackages([])).toEqual({ loadPackages: [], micropipPackages: [] })
  })
})

describe("buildPyodidePrelude", () => {
  const prelude = buildPyodidePrelude()

  it("initializes a figure buffer", () => {
    expect(prelude).toContain("__figures__ = []")
  })

  it("overrides matplotlib.pyplot.show to capture figures", () => {
    expect(prelude).toContain("matplotlib.pyplot.show")
    expect(prelude).toContain("savefig")
    expect(prelude).toContain("BytesIO")
  })

  it("redirects stdout/stderr to a capture buffer", () => {
    expect(prelude).toContain("sys.stdout")
    expect(prelude).toContain("__stdout__")
  })

  it("guards the matplotlib import so non-plot scripts still run", () => {
    expect(prelude).toMatch(/try:/)
    expect(prelude).toMatch(/except/)
  })
})
