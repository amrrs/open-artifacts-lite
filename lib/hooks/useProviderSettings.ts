"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * User-overridable provider connection. Empty strings mean "use the server
 * default" — i.e. Token Factory's base URL and the server-side NEBIUS_API_KEY.
 * These are the "Advanced" settings: the app is primarily powered by Token
 * Factory, but anyone self-hosting (or a curious user) can point it at any
 * other OpenAI-compatible endpoint and/or bring their own key.
 */
export type ProviderSettings = {
  baseURL: string
  apiKey: string
}

export const EMPTY_PROVIDER_SETTINGS: ProviderSettings = { baseURL: "", apiKey: "" }

// Kept in sync with NEBIUS_DEFAULTS.baseURL in lib/providers/nebius.ts. It's
// duplicated here (rather than imported) so this client hook doesn't pull the
// server-only `openai` SDK into the browser bundle.
/** The default base URL shown as a placeholder / hint in the settings form. */
export const DEFAULT_BASE_URL = "https://api.tokenfactory.nebius.com/v1"

const STORAGE_KEY = "open-artifacts:provider-settings"

/**
 * Persists the Advanced provider settings in localStorage so a user's custom
 * endpoint / key survives page refreshes. Nothing is sent anywhere until a
 * generation runs, at which point ChatPanel forwards the overrides to the
 * server route, which passes them to the OpenAI-compatible client.
 */
export function useProviderSettings() {
  const [settings, setSettings] = useState<ProviderSettings>(EMPTY_PROVIDER_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ProviderSettings>
        setSettings({
          baseURL: typeof parsed.baseURL === "string" ? parsed.baseURL : "",
          apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
        })
      }
    } catch {
      // Ignore malformed / unavailable storage and fall back to defaults.
    }
    setLoaded(true)
  }, [])

  const save = useCallback((next: ProviderSettings) => {
    const cleaned: ProviderSettings = {
      baseURL: next.baseURL.trim(),
      apiKey: next.apiKey.trim(),
    }
    setSettings(cleaned)
    try {
      if (!cleaned.baseURL && !cleaned.apiKey) {
        localStorage.removeItem(STORAGE_KEY)
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned))
      }
    } catch {
      // Ignore storage failures (e.g. private mode); in-memory state still works.
    }
  }, [])

  const clear = useCallback(() => save(EMPTY_PROVIDER_SETTINGS), [save])

  const isCustom = settings.baseURL.length > 0 || settings.apiKey.length > 0

  return { settings, save, clear, loaded, isCustom }
}
