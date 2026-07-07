"use client"

import { useCallback, useRef, useState } from "react"
import { parsePartialJson } from "@/lib/streaming/partial-json"

export type UseObjectStreamOptions = {
  /** Endpoint that streams back newline-delimited JSON frames (see StreamFrame below). */
  api: string
}

export type UseObjectStreamResult<T> = {
  /** Best-effort parse of the JSON streamed so far; fields fill in as they arrive. */
  object: Partial<T> | undefined
  /**
   * Live chain-of-thought text for reasoning models (e.g. GLM-5.2's
   * `reasoning_content`). Reasoning models spend a while "thinking" before
   * `object` gets its first field, so this is what lets the UI show progress
   * instead of looking frozen during that phase. Empty for non-reasoning
   * models / once the reasoning phase has finished.
   */
  reasoning: string
  submit: (body: unknown) => void
  isLoading: boolean
  error: Error | undefined
  stop: () => void
  /** Aborts any in-flight request and clears the object/reasoning/error back to the initial state. */
  reset: () => void
}

type StreamFrame = { type?: string; text?: string }

/**
 * Client-side counterpart to `app/api/chat/route.ts`: POSTs a body and reads
 * the response body as newline-delimited JSON frames
 * (`{"type": "reasoning" | "content", "text": "..."}`), accumulating
 * "content" frames and re-parsing them as (partial) JSON so callers can
 * render an in-progress object, while "reasoning" frames are exposed
 * verbatim for chain-of-thought progress display.
 */
export function useObjectStream<T>({ api }: UseObjectStreamOptions): UseObjectStreamResult<T> {
  const [object, setObject] = useState<Partial<T> | undefined>(undefined)
  const [reasoning, setReasoning] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | undefined>(undefined)
  const controllerRef = useRef<AbortController | null>(null)

  const stop = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setIsLoading(false)
  }, [])

  const reset = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setObject(undefined)
    setReasoning("")
    setError(undefined)
    setIsLoading(false)
  }, [])

  const submit = useCallback(
    (body: unknown) => {
      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller

      setError(undefined)
      setObject(undefined)
      setReasoning("")
      setIsLoading(true)

      void (async () => {
        try {
          const res = await fetch(api, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
          })

          if (!res.ok || !res.body) {
            const payload = await res.json().catch(() => undefined)
            throw new Error(
              (payload && typeof payload === "object" && "error" in payload
                ? String((payload as { error?: unknown }).error)
                : undefined) ?? `Request failed with status ${res.status}`,
            )
          }

          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let lineBuffer = ""
          let contentAccumulated = ""
          let reasoningAccumulated = ""

          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            lineBuffer += decoder.decode(value, { stream: true })

            let newlineIndex: number
            while ((newlineIndex = lineBuffer.indexOf("\n")) !== -1) {
              const line = lineBuffer.slice(0, newlineIndex)
              lineBuffer = lineBuffer.slice(newlineIndex + 1)
              if (!line) continue

              let parsedFrame: StreamFrame
              try {
                parsedFrame = JSON.parse(line)
              } catch {
                continue
              }

              if (parsedFrame.type === "reasoning" && typeof parsedFrame.text === "string") {
                reasoningAccumulated += parsedFrame.text
                setReasoning(reasoningAccumulated)
              } else if (parsedFrame.type === "content" && typeof parsedFrame.text === "string") {
                contentAccumulated += parsedFrame.text
                const parsed = parsePartialJson(contentAccumulated)
                if (parsed !== undefined) setObject(parsed as Partial<T>)
              }
            }
          }
        } catch (err) {
          if ((err as { name?: string }).name === "AbortError") return
          setError(err instanceof Error ? err : new Error(String(err)))
        } finally {
          if (controllerRef.current === controller) {
            controllerRef.current = null
            setIsLoading(false)
          }
        }
      })()
    },
    [api],
  )

  return { object, reasoning, submit, isLoading, error, stop, reset }
}
