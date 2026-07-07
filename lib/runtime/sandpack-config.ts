import type { Artifact, ArtifactFile } from "@/lib/schema"

export const SANDPACK_TEMPLATE = "react-ts"

// The react-ts template's entry component lives at /App.tsx.
export const SANDPACK_ENTRY = "/App.tsx"

// Files the model should never need to ship (the template provides them).
const IGNORED_FILES = new Set(["package.json", "package-lock.json", "tsconfig.json"])

// Dependencies provided by the react-ts template; never re-add them.
const TEMPLATE_DEPS = new Set([
  "react",
  "react-dom",
  "@types/react",
  "@types/react-dom",
])

function sandpackPath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`
}

/** Convert artifact files into the Sandpack `files` map. */
export function toSandpackFiles(
  artifact: Pick<Artifact, "entryFile" | "files">,
): Record<string, { code: string }> {
  const out: Record<string, { code: string }> = {}
  for (const file of artifact.files ?? []) {
    // While the artifact is still streaming in, a file object may exist before
    // its `path` (or `content`) has arrived. Skip those partial entries rather
    // than crashing on `undefined.startsWith`.
    if (!file || typeof file.path !== "string" || file.path.length === 0) continue
    if (IGNORED_FILES.has(file.path)) continue
    const isEntry = file.path === artifact.entryFile
    const key = isEntry ? SANDPACK_ENTRY : sandpackPath(file.path)
    out[key] = { code: file.content ?? "" }
  }
  return out
}

/** Convert the artifact's `dependencies` into Sandpack's `dependencies` map. */
export function toSandpackDependencies(
  artifact: Pick<Artifact, "dependencies">,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const raw of artifact.dependencies ?? []) {
    const name = raw.split("@")[0] || raw
    if (TEMPLATE_DEPS.has(name)) continue
    out[name] = "latest"
  }
  return out
}

export type SandpackSetup = {
  template: typeof SANDPACK_TEMPLATE
  files: Record<string, { code: string }>
  dependencies: Record<string, string>
}

export function toSandpackSetup(artifact: Artifact): SandpackSetup {
  return {
    template: SANDPACK_TEMPLATE,
    files: toSandpackFiles(artifact),
    dependencies: toSandpackDependencies(artifact),
  }
}

export type { ArtifactFile }
