import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// Mock the official OpenAI SDK before importing the route (createNebiusProvider
// constructs `new OpenAI(...)` under the hood).
const createMock = vi.fn()
vi.mock("openai", () => {
  class MockOpenAI {
    apiKey: string
    baseURL: string
    chat = { completions: { create: createMock } }
    constructor(opts: { apiKey: string; baseURL?: string }) {
      this.apiKey = opts.apiKey
      this.baseURL = opts.baseURL ?? ""
    }
  }
  return { default: MockOpenAI }
})

import { POST } from "@/app/api/chat/route"

function makeReq(body: unknown): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

function fakeCompletionStream(contentChunks: string[]) {
  return {
    async *[Symbol.asyncIterator]() {
      for (const content of contentChunks) {
        yield { choices: [{ delta: { content } }] }
      }
    },
  }
}

function fakeReasoningAndContentStream(reasoningChunks: string[], contentChunks: string[]) {
  return {
    async *[Symbol.asyncIterator]() {
      for (const reasoning_content of reasoningChunks) {
        yield { choices: [{ delta: { reasoning_content } }] }
      }
      for (const content of contentChunks) {
        yield { choices: [{ delta: { content } }] }
      }
    },
  }
}

/** Parses the route's newline-delimited JSON frame stream back into a plain array. */
function parseFrames(text: string): Array<{ type: string; text: string }> {
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.NEBIUS_API_KEY = "sk-test"
    createMock.mockResolvedValue(fakeCompletionStream(['{"title":"ok"}']))
  })
  afterEach(() => {
    delete process.env.NEBIUS_API_KEY
  })

  it("returns 400 for an invalid body", async () => {
    const res = await POST(makeReq({ messages: [] }))
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toMatch(/invalid/i)
  })

  it("returns 500 when no Nebius API key is configured", async () => {
    delete process.env.NEBIUS_API_KEY
    const res = await POST(makeReq({ messages: [{ role: "user", content: "hi" }] }))
    expect(res.status).toBe(500)
    const json = await res.json()
    expect(json.error).toMatch(/NEBIUS_API_KEY/i)
  })

  it("calls chat.completions.create with the Nebius model, schema and system prompt, streaming NDJSON content frames back", async () => {
    const res = await POST(
      makeReq({
        messages: [{ role: "user", content: "build a bouncing ball" }],
        modelId: "zai-org/GLM-5.2",
      }),
    )
    expect(res.status).toBe(200)
    expect(createMock).toHaveBeenCalledOnce()

    const [args] = createMock.mock.calls[0] as [any]
    expect(args.model).toBe("zai-org/GLM-5.2")
    expect(args.stream).toBe(true)
    expect(args.max_tokens).toBeGreaterThan(0)
    expect(args.messages[0]).toMatchObject({ role: "system" })
    expect(args.messages[0].content).toMatch(/Open Artifacts/i)
    expect(args.messages[1]).toMatchObject({ role: "user", content: "build a bouncing ball" })
    expect(args.response_format.type).toBe("json_schema")
    expect(args.response_format.json_schema.schema).toBeDefined()

    const frames = parseFrames(await res.text())
    expect(frames).toEqual([{ type: "content", text: '{"title":"ok"}' }])
  })

  it("forwards reasoning_content deltas as separate 'reasoning' frames before the content frames", async () => {
    createMock.mockResolvedValueOnce(
      fakeReasoningAndContentStream(["1. think", " it through"], ['{"title":"ok"}']),
    )
    const res = await POST(makeReq({ messages: [{ role: "user", content: "hi" }] }))
    expect(res.status).toBe(200)

    const frames = parseFrames(await res.text())
    expect(frames).toEqual([
      { type: "reasoning", text: "1. think" },
      { type: "reasoning", text: " it through" },
      { type: "content", text: '{"title":"ok"}' },
    ])
  })

  it("returns 502 when chat.completions.create throws", async () => {
    createMock.mockRejectedValueOnce(new Error("upstream down"))
    const res = await POST(makeReq({ messages: [{ role: "user", content: "hi" }] }))
    expect(res.status).toBe(502)
    const json = await res.json()
    expect(json.error).toMatch(/upstream down/)
  })
})
