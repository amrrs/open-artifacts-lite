import OpenAI from "openai"

/**
 * Nebius Token Factory exposes an OpenAI-compatible chat completions API.
 * Docs: https://docs.tokenfactory.nebius.com/api-reference/introduction
 *
 * The model id for GLM-5.2 on Nebius is referenced in Nebius's own cookbook
 * and SiliconFlow's docs as `zai-org/GLM-5.2`. We hardcode it here as the
 * default (rather than an env var) since the id is also part of the model
 * picker list in lib/models.ts; resolveModelId lets a per-request id from
 * the picker override it.
 */
export const NEBIUS_DEFAULTS = {
  baseURL: "https://api.tokenfactory.nebius.com/v1",
  modelId: "zai-org/GLM-5.2",
  // GLM-5.2 is a reasoning model: it spends tokens on hidden
  // `reasoning_content` before writing the actual answer. With a small
  // max_tokens budget it can burn the whole thing on reasoning and return
  // empty content (finish_reason: "length"). The model supports up to a
  // 1M-token context / 131K-token output, so give it plenty of room —
  // especially for verbose artifact types like multi-file "video" scripts.
  maxTokens: 32768,
} as const

export function resolveModelId(override?: string): string {
  const trimmed = (override ?? "").trim()
  return trimmed.length > 0 ? trimmed : NEBIUS_DEFAULTS.modelId
}

export type NebiusProviderOptions = {
  apiKey?: string
  baseURL?: string
}

/**
 * Returns an `openai` client (the official OpenAI SDK, which Nebius's
 * OpenAI-compatible API works with out of the box via `baseURL`) bound to
 * Nebius Token Factory. Pass a model id per-request to
 * `client.chat.completions.create({ model, ... })`.
 */
export function createNebiusProvider(opts: NebiusProviderOptions = {}): OpenAI {
  const apiKey = (opts.apiKey ?? process.env.NEBIUS_API_KEY ?? "").trim()
  if (!apiKey) {
    throw new Error(
      "NEBIUS_API_KEY is not set. Create one at https://tokenfactory.nebius.com and add it to .env.",
    )
  }
  const baseURL = opts.baseURL ?? NEBIUS_DEFAULTS.baseURL
  return new OpenAI({ apiKey, baseURL, maxRetries: 0 })
}
