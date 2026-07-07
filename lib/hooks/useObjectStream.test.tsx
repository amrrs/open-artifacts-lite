import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"
import { useObjectStream } from "./useObjectStream"

type Artifact = { title?: string; description?: string }

function streamResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { status, headers: { "content-type": "text/plain" } })
}

/** Wraps raw content text chunks as the route's NDJSON `{"type":"content",...}` frames. */
function contentFrames(chunks: string[]): string[] {
  return chunks.map((text) => JSON.stringify({ type: "content", text }) + "\n")
}

function reasoningFrame(text: string): string {
  return JSON.stringify({ type: "reasoning", text }) + "\n"
}

describe("useObjectStream", () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    global.fetch = vi.fn()
  })

  afterEach(() => {
    global.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it("builds up the object as content frames stream in", async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse(contentFrames(['{"title":"Hel', 'lo","description":"world"}'])),
    )

    const { result } = renderHook(() => useObjectStream<Artifact>({ api: "/api/chat" }))

    act(() => {
      result.current.submit({ messages: [{ role: "user", content: "hi" }] })
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.object).toEqual({ title: "Hello", description: "world" })
    expect(result.current.error).toBeUndefined()
  })

  it("shows partial fields before the stream completes", async () => {
    let releaseSecondChunk: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      releaseSecondChunk = resolve
    })
    const encoder = new TextEncoder()
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(JSON.stringify({ type: "content", text: '{"title":"Hel' }) + "\n"))
        await gate
        controller.enqueue(encoder.encode(JSON.stringify({ type: "content", text: 'lo"}' }) + "\n"))
        controller.close()
      },
    })
    vi.mocked(global.fetch).mockResolvedValue(
      new Response(body, { status: 200, headers: { "content-type": "text/plain" } }),
    )

    const { result } = renderHook(() => useObjectStream<Artifact>({ api: "/api/chat" }))
    act(() => {
      result.current.submit({ messages: [{ role: "user", content: "hi" }] })
    })

    await waitFor(() => expect(result.current.object).toEqual({ title: "Hel" }))
    expect(result.current.isLoading).toBe(true)

    releaseSecondChunk()
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.object).toEqual({ title: "Hello" })
  })

  it("exposes reasoning frames separately from the object being built", async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse([
        reasoningFrame("Let me "),
        reasoningFrame("think about this."),
        ...contentFrames(['{"title":"Hello"}']),
      ]),
    )

    const { result } = renderHook(() => useObjectStream<Artifact>({ api: "/api/chat" }))
    act(() => {
      result.current.submit({ messages: [{ role: "user", content: "hi" }] })
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.reasoning).toBe("Let me think about this.")
    expect(result.current.object).toEqual({ title: "Hello" })
  })

  it("surfaces a JSON error payload for a non-OK response", async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      new Response(JSON.stringify({ error: "NEBIUS_API_KEY is not set" }), { status: 500 }),
    )

    const { result } = renderHook(() => useObjectStream<Artifact>({ api: "/api/chat" }))
    act(() => {
      result.current.submit({ messages: [{ role: "user", content: "hi" }] })
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error?.message).toMatch(/NEBIUS_API_KEY/i)
  })

  it("stop() aborts the in-flight request without setting an error", async () => {
    const abortError = new Error("aborted")
    abortError.name = "AbortError"
    vi.mocked(global.fetch).mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          ;(init as RequestInit)?.signal?.addEventListener("abort", () => reject(abortError))
        }),
    )

    const { result } = renderHook(() => useObjectStream<Artifact>({ api: "/api/chat" }))
    act(() => {
      result.current.submit({ messages: [{ role: "user", content: "hi" }] })
    })
    expect(result.current.isLoading).toBe(true)

    act(() => {
      result.current.stop()
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error).toBeUndefined()
  })

  it("reset() aborts the in-flight request and clears object/error", async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse(contentFrames(['{"title":"Hello"}'])),
    )

    const { result } = renderHook(() => useObjectStream<Artifact>({ api: "/api/chat" }))
    act(() => {
      result.current.submit({ messages: [{ role: "user", content: "hi" }] })
    })
    await waitFor(() => expect(result.current.object).toEqual({ title: "Hello" }))

    act(() => {
      result.current.reset()
    })

    expect(result.current.object).toBeUndefined()
    expect(result.current.error).toBeUndefined()
    expect(result.current.isLoading).toBe(false)
  })
})
