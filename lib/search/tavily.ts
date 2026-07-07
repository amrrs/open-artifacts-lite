/**
 * Tavily web search — used to "ground" a generation in fresh, real-world
 * information. Tavily exposes a simple JSON search API that returns an
 * optional LLM-ready `answer` plus a list of source results. We call it from
 * the edge chat route (plain `fetch`, no SDK) when the user enables search,
 * then feed the results to the model as extra context.
 *
 * To keep grounding trustworthy rather than picking up random low-quality
 * pages, we:
 *   - use `search_depth: "advanced"` so Tavily reranks and extracts better
 *     content (each result gets a relevance `score` between 0 and 1);
 *   - drop results below a relevance threshold and sort the rest by score;
 *   - optionally restrict to / exclude specific domains (a trusted-source
 *     allowlist), configurable per-call or via env.
 *
 * Docs: https://docs.tavily.com/documentation/api-reference/endpoint/search
 */

const TAVILY_ENDPOINT = "https://api.tavily.com/search"

/**
 * Minimum Tavily relevance score (0–1) a result must have to be used for
 * grounding. Below this, results tend to be off-topic or low quality.
 */
const DEFAULT_MIN_SCORE = 0.5

export type TavilyResult = {
  title: string
  url: string
  content: string
  /** Tavily relevance score (0–1); higher is more relevant. */
  score: number
}

export type TavilySearchResponse = {
  query: string
  answer?: string
  results: TavilyResult[]
}

export type TavilySearchOptions = {
  apiKey?: string
  /** How many source results to return (Tavily default is 5). */
  maxResults?: number
  /** Drop results whose relevance score is below this (0–1). Defaults to 0.5. */
  minScore?: number
  /** Only include results from these domains (trusted-source allowlist). */
  includeDomains?: string[]
  /** Never include results from these domains. */
  excludeDomains?: string[]
  signal?: AbortSignal
}

export function hasTavilyKey(apiKey?: string): boolean {
  return (apiKey ?? process.env.TAVILY_API_KEY ?? "").trim().length > 0
}

/** Parses a comma/space separated env var into a clean list of domains. */
function parseDomainsEnv(value?: string): string[] {
  return (value ?? "")
    .split(/[\s,]+/)
    .map((d) => d.trim())
    .filter(Boolean)
}

export async function tavilySearch(
  query: string,
  opts: TavilySearchOptions = {},
): Promise<TavilySearchResponse> {
  const apiKey = (opts.apiKey ?? process.env.TAVILY_API_KEY ?? "").trim()
  if (!apiKey) {
    throw new Error(
      "TAVILY_API_KEY is not set. Create one at https://tavily.com and add it to .env.",
    )
  }

  const includeDomains =
    opts.includeDomains ?? parseDomainsEnv(process.env.TAVILY_INCLUDE_DOMAINS)
  const excludeDomains =
    opts.excludeDomains ?? parseDomainsEnv(process.env.TAVILY_EXCLUDE_DOMAINS)
  const minScore = opts.minScore ?? DEFAULT_MIN_SCORE

  const res = await fetch(TAVILY_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      // "advanced" reranks results and extracts higher-quality content, which
      // is what keeps grounding on-topic instead of random pages.
      search_depth: "advanced",
      include_answer: "advanced",
      max_results: opts.maxResults ?? 5,
      ...(includeDomains.length > 0 ? { include_domains: includeDomains } : {}),
      ...(excludeDomains.length > 0 ? { exclude_domains: excludeDomains } : {}),
    }),
    signal: opts.signal,
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => "")
    throw new Error(
      `Tavily search failed (${res.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`,
    )
  }

  const data = (await res.json()) as {
    answer?: string
    results?: Array<{ title?: string; url?: string; content?: string; score?: number }>
  }

  const results = (data.results ?? [])
    .map((r) => ({
      title: r.title ?? "",
      url: r.url ?? "",
      content: r.content ?? "",
      score: typeof r.score === "number" ? r.score : 0,
    }))
    // Keep only sufficiently relevant results, best-first. If everything is
    // below threshold (rare), fall back to the single best hit so grounding
    // isn't left empty.
    .sort((a, b) => b.score - a.score)

  const filtered = results.filter((r) => r.score >= minScore)

  return {
    query,
    answer: typeof data.answer === "string" ? data.answer : undefined,
    results: filtered.length > 0 ? filtered : results.slice(0, 1),
  }
}

/**
 * Renders a Tavily search result into a compact context block suitable for
 * injecting as a system message ahead of the user's request.
 */
export function formatSearchContext(search: TavilySearchResponse): string {
  const lines: string[] = [
    "Web search results (use these to ground your answer in current, factual information; prefer higher-relevance sources and cite them by URL where relevant):",
    "",
    `Query: ${search.query}`,
  ]

  if (search.answer) {
    lines.push("", `Summary: ${search.answer}`)
  }

  if (search.results.length > 0) {
    lines.push("", "Sources:")
    search.results.forEach((r, i) => {
      lines.push(`[${i + 1}] (relevance ${r.score.toFixed(2)}) ${r.title} — ${r.url}`)
      if (r.content) lines.push(r.content.slice(0, 500))
    })
  }

  return lines.join("\n")
}
