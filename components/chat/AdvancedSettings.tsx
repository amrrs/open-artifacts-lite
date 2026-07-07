"use client"

import { useEffect, useState } from "react"
import { Eye, EyeOff, KeyRound, RotateCcw, Server, X } from "lucide-react"
import {
  DEFAULT_BASE_URL,
  type ProviderSettings,
} from "@/lib/hooks/useProviderSettings"
import { cn } from "@/lib/utils"

type AdvancedSettingsProps = {
  open: boolean
  onClose: () => void
  settings: ProviderSettings
  onSave: (next: ProviderSettings) => void
  onReset: () => void
}

/**
 * "Advanced" provider settings modal. The app is powered by Nebius Token
 * Factory by default; this lets anyone override the OpenAI-compatible base URL
 * and swap in their own API key without touching env vars or code. Values are
 * persisted client-side (localStorage) and forwarded per request.
 */
export function AdvancedSettings({
  open,
  onClose,
  settings,
  onSave,
  onReset,
}: AdvancedSettingsProps) {
  const [baseURL, setBaseURL] = useState(settings.baseURL)
  const [apiKey, setApiKey] = useState(settings.apiKey)
  const [showKey, setShowKey] = useState(false)

  // Re-hydrate the form from the saved settings each time the modal opens so a
  // cancelled edit doesn't leak into the next open.
  useEffect(() => {
    if (open) {
      setBaseURL(settings.baseURL)
      setApiKey(settings.apiKey)
      setShowKey(false)
    }
  }, [open, settings])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  function handleSave() {
    onSave({ baseURL, apiKey })
    onClose()
  }

  function handleReset() {
    setBaseURL("")
    setApiKey("")
    onReset()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Advanced provider settings"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-base font-semibold tracking-tight">
              Advanced provider settings
            </h2>
            <p className="text-xs text-muted-foreground">
              Powered by Nebius Token Factory by default. Override the endpoint
              or bring your own key for any OpenAI-compatible API.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-5 px-5 py-5">
          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Server className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2.25} />
              Base URL
            </span>
            <input
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={baseURL}
              onChange={(e) => setBaseURL(e.target.value)}
              placeholder={DEFAULT_BASE_URL}
              className="w-full rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm outline-none transition-shadow placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-ring/40"
            />
            <span className="text-[11px] text-muted-foreground">
              Leave blank to use Token Factory ({DEFAULT_BASE_URL}).
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
              <KeyRound className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2.25} />
              API key
            </span>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Use the server's key"
                className="w-full rounded-lg border border-border bg-secondary/30 px-3 py-2 pr-10 text-sm outline-none transition-shadow placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-ring/40"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                title={showKey ? "Hide key" : "Show key"}
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Stored only in this browser and sent with your requests. Leave
              blank to use the server key.
            </span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.25} />
            Reset to default
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Small gear-ish trigger button that opens the Advanced settings modal. */
export function AdvancedSettingsButton({
  onClick,
  active,
  className,
}: {
  onClick: () => void
  active?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={active ? "Advanced: using a custom provider" : "Advanced provider settings"}
      aria-label="Advanced provider settings"
      className={cn(
        "relative flex h-8 w-8 items-center justify-center rounded-md border transition-colors",
        active
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
        className,
      )}
    >
      <Server className="h-3.5 w-3.5" strokeWidth={2.25} />
      {active ? (
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
      ) : null}
    </button>
  )
}
