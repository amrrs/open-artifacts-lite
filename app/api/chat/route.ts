import { z } from "zod"
import { zodToJsonSchema } from "zod-to-json-schema"
import type OpenAI from "openai"
import { createNebiusProvider, resolveModelId, NEBIUS_DEFAULTS } from "@/lib/providers"
import { ArtifactSchema } from "@/lib/schema"
import { systemPrompt } from "@/lib/prompt"
import { tavilySearch, formatSearchContext, hasTavilyKey } from "@/lib/search/tavily"

export const runtime = "edge"

const ChatRequestBodySchema = z.object({
  messages: z.array(z.any()).min(1),
  modelId: z.string().optional(),
  search: z.boolean().optional(),
  // Optional per-request provider overrides (the "Advanced" settings). When
  // present they let a user point at a different OpenAI-compatible endpoint
  // and/or supply their own key instead of the server's Token Factory key.
  apiKey: z.string().optional(),
  baseURL: z.string().optional(),
})

export type ChatMessage = {
  role: "system" | "user" | "assistant"
  content: string
}

export type ChatRequestBody = {
  messages: ChatMessage[]
  modelId?: string
  /** When true, ground the generation with a Tavily web search on the latest user turn. */
  search?: boolean
  /** Override the server's API key (Advanced settings). Falls back to NEBIUS_API_KEY. */
  apiKey?: string
  /** Override the OpenAI-compatible base URL (Advanced settings). Defaults to Token Factory. */
  baseURL?: string
}

// The Zod schema encodes a cross-field refinement (entryFile must match one
// of files[].path) that JSON Schema can't express, so the model only gets
// the shape guidance below; the refinement is documented in prose in the
// system prompt instead.
const ARTIFACT_JSON_SCHEMA = zodToJsonSchema(ArtifactSchema) as Record<string, unknown>
delete ARTIFACT_JSON_SCHEMA.$schema

export async function POST(req: Request): Promise<Response> {
  let body: ChatRequestBody
  try {
    body = ChatRequestBodySchema.parse(await req.json()) as ChatRequestBody
  } catch {
    return json({ error: "Invalid request body" }, 400)
  }

  let client: OpenAI
  try {
    const apiKey = body.apiKey?.trim()
    const baseURL = body.baseURL?.trim()
    client = createNebiusProvider({
      apiKey: apiKey || undefined,
      baseURL: baseURL || undefined,
    })
  } catch (err) {
    return json({ error: (err as Error).message }, 500)
  }

  const modelId = resolveModelId(body.modelId)
  const abortController = new AbortController()

  // When search is enabled, run a Tavily web search on the latest user turn
  // and inject the findings as an extra system message so the model can ground
  // the artifact in current, real-world information. A search failure is
  // non-fatal — we just skip grounding and continue with the plain generation.
  const groundingMessages: ChatMessage[] = []
  if (body.search && hasTavilyKey()) {
    const lastUser = [...body.messages].reverse().find((m) => m.role === "user")
    const query = lastUser?.content?.trim()
    if (query) {
      try {
        const results = await tavilySearch(query, { signal: abortController.signal })
        groundingMessages.push({ role: "system", content: formatSearchContext(results) })
      } catch {
        // ignore — grounding is best-effort
      }
    }
  }

  try {
    const completion = await client.chat.completions.create(
      {
        model: modelId,
        stream: true,
        max_tokens: NEBIUS_DEFAULTS.maxTokens,
        messages: [
          { role: "system", content: systemPrompt() },
          ...groundingMessages,
          ...body.messages,
        ] as OpenAI.Chat.ChatCompletionMessageParam[],
        response_format: {
          type: "json_schema",
          json_schema: { name: "artifact", schema: ARTIFACT_JSON_SCHEMA },
        } as OpenAI.Chat.ChatCompletionCreateParams["response_format"],
      },
      { signal: abortController.signal },
    )

    const encoder = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of completion) {
            // GLM-5.2 (and other reasoning models) stream a separate
            // `reasoning_content` delta before `content`. We forward both as
            // newline-delimited JSON frames so the client can show live
            // "thinking" progress instead of looking frozen while the model
            // reasons — the actual artifact JSON only starts arriving after.
            const delta = chunk.choices[0]?.delta as
              | { content?: string | null; reasoning_content?: string | null }
              | undefined
            if (delta?.reasoning_content) {
              controller.enqueue(encoder.encode(frame("reasoning", delta.reasoning_content)))
            }
            if (delta?.content) {
              controller.enqueue(encoder.encode(frame("content", delta.content)))
            }
          }
          controller.close()
        } catch (err) {
          controller.error(err)
        }
      },
      cancel() {
        abortController.abort()
      },
    })

    return new Response(stream, {
      headers: { "content-type": "application/x-ndjson; charset=utf-8" },
    })
  } catch (err) {
    return json({ error: (err as Error).message }, 502)
  }
}

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  })
}

/** One newline-delimited JSON frame: `{"type":"reasoning"|"content","text":"..."}\n`. */
function frame(type: "reasoning" | "content", text: string): string {
  return JSON.stringify({ type, text }) + "\n"
}
