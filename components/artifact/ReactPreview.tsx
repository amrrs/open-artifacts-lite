"use client"

import { useMemo } from "react"
import {
  SandpackProvider,
  SandpackPreview,
  SandpackCodeViewer,
} from "@codesandbox/sandpack-react"
import {
  toSandpackFiles,
  toSandpackDependencies,
  SANDPACK_TEMPLATE,
} from "@/lib/runtime/sandpack-config"
import { enhanceRemotionSandpackFiles } from "@/lib/runtime/remotion-sandpack"
import type { Artifact } from "@/lib/schema"

export type ReactPreviewProps = {
  artifact: Partial<Artifact>
  showCode?: boolean
}

/**
 * Renders a React/3D artifact in Sandpack, which bundles and runs the code
 * entirely client-side in an iframe using CodeSandbox's free public bundler.
 * No API key or server sandbox is required.
 */
export function ReactPreview({ artifact, showCode = false }: ReactPreviewProps) {
  const isRemotion = artifact.type === "remotion"

  const files = useMemo(() => {
    if (!artifact.files?.length) return {}
    const base = toSandpackFiles(artifact as any)
    return isRemotion ? enhanceRemotionSandpackFiles(base) : base
  }, [artifact.files, isRemotion])
  const dependencies = useMemo(
    () => toSandpackDependencies(artifact as any),
    [artifact.dependencies],
  )

  if (!artifact.files?.length) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Waiting for code…
      </div>
    )
  }

  return (
    <SandpackProvider
      template={SANDPACK_TEMPLATE}
      files={files}
      customSetup={{ dependencies }}
      theme="dark"
    >
      <div className={isRemotion ? "remotion-preview flex h-full flex-col" : "flex h-full flex-col"}>
        <div className="min-h-0 flex-1 overflow-hidden">
          <SandpackPreview
            showOpenInCodeSandbox={false}
            showRefreshButton={!isRemotion}
            showNavigator={false}
            style={{ height: "100%", width: "100%" }}
          />
        </div>
        {showCode ? (
          <div className="h-2/5 overflow-auto border-t border-border">
            <SandpackCodeViewer />
          </div>
        ) : null}
      </div>
    </SandpackProvider>
  )
}
