import { z } from "zod"

/**
 * The artifact "types" the model can emit. Each maps to a client-side runtime:
 *   html       -> sandboxed <iframe srcdoc>
 *   markdown   -> rendered markdown inside a sandboxed iframe
 *   react      -> @codesandbox/sandpack-react (also covers 3D via three/R3F)
 *   python     -> Pyodide in a Web Worker (numpy/pandas/matplotlib available)
 *   video      -> ffmpeg.wasm in a Web Worker
 *   remotion   -> React motion graphics previewed in @remotion/player (Sandpack)
 *   hyperframes-> HeyGen HyperFrames composition in the @hyperframes/player web component
 */
export const ARTIFACT_TYPES = [
  "html",
  "markdown",
  "react",
  "python",
  "video",
  "remotion",
  "hyperframes",
] as const

export type ArtifactType = (typeof ARTIFACT_TYPES)[number]

export const ArtifactFileSchema = z.object({
  /** Relative path including filename, e.g. "pages/index.tsx" or "script.py". */
  path: z.string().min(1),
  /** Full file contents. */
  content: z.string(),
})

export type ArtifactFile = z.infer<typeof ArtifactFileSchema>

export const ArtifactSchema = z
  .object({
    title: z.string().min(1).max(100),
    description: z.string().min(1).max(300),
    type: z.enum(ARTIFACT_TYPES),
    /** Path of the entry file; must match one of `files[].path`. */
    entryFile: z.string().min(1),
    files: z.array(ArtifactFileSchema).min(1),
    /** Extra npm/pip packages the artifact needs beyond the runtime baseline. */
    dependencies: z.array(z.string()).default([]),
  })
  .superRefine((val, ctx) => {
    if (!val.files.some((f) => f.path === val.entryFile)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["entryFile"],
        message: `entryFile "${val.entryFile}" must match one of files[].path`,
      })
    }
  })

export type Artifact = z.infer<typeof ArtifactSchema>
