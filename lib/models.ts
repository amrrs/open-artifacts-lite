import { NEBIUS_DEFAULTS } from "./providers/nebius"

export type ModelOption = {
  id: string
  name: string
  provider: string
}

/**
 * Models offered in the UI. GLM-5.2 on Nebius is the hardcoded default
 * (see NEBIUS_DEFAULTS.modelId in lib/providers/nebius.ts).
 * The list is intentionally short; add more Nebius-hosted ids here — the
 * chat route honours whatever id the picker sends.
 */
export const MODELS: ModelOption[] = [
  {
    id: NEBIUS_DEFAULTS.modelId,
    name: "GLM-5.2",
    provider: "Nebius Token Factory",
  },
  {
    id: "nvidia/Nemotron-3-Ultra-550b-a55b",
    name: "Nemotron 3 Ultra",
    provider: "Nebius Token Factory",
  },
  {
    id: "deepseek-ai/DeepSeek-V4-Pro",
    name: "DeepSeek V4 Pro",
    provider: "Nebius Token Factory",
  },
  {
    id: "moonshotai/Kimi-K2.7-Code",
    name: "Kimi K2.7 Code",
    provider: "Nebius Token Factory",
  },
]

export const DEFAULT_MODEL = MODELS[0]
