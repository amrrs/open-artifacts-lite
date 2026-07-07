import type { Artifact, ArtifactType } from "@/lib/schema"

export type RuntimeId =
  | "iframe"
  | "sandpack"
  | "pyodide"
  | "ffmpeg"
  | "hyperframes"
  | "unknown"

const TYPE_TO_RUNTIME: Record<ArtifactType, RuntimeId> = {
  html: "iframe",
  markdown: "iframe",
  react: "sandpack",
  python: "pyodide",
  video: "ffmpeg",
  // Remotion is React, so it rides the same Sandpack bundler; @remotion/player
  // + remotion are pulled in via the artifact's `dependencies`.
  remotion: "sandpack",
  hyperframes: "hyperframes",
}

/**
 * Pure mapping from an artifact's type to the client-side runtime that should
 * render it. Returns "unknown" for partial artifacts (e.g. while streaming)
 * so the UI can show a placeholder.
 */
export function selectRuntime(artifact: Partial<Artifact>): RuntimeId {
  const type = artifact.type
  if (!type) return "unknown"
  return TYPE_TO_RUNTIME[type] ?? "unknown"
}
