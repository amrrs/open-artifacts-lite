/**
 * Best-effort parser for a JSON document that is still being streamed in
 * token-by-token (e.g. the raw text of a single JSON object emitted by an
 * LLM as it generates). At any point the accumulated text is very likely a
 * *prefix* of valid JSON — an open string, a dangling comma, unbalanced
 * brackets — rather than arbitrarily malformed JSON. This repairs exactly
 * that class of truncation and re-parses, so a client can render an
 * artifact's fields as they arrive instead of waiting for the whole object.
 *
 * Returns `undefined` if the text is empty or can't be repaired into valid
 * JSON (the caller should keep showing the last successfully parsed value).
 */
export function parsePartialJson(text: string): unknown {
  const trimmed = text.trim()
  if (!trimmed) return undefined

  try {
    return JSON.parse(trimmed)
  } catch {
    // Fall through to repair below.
  }

  const repaired = closeTruncatedJson(trimmed)
  if (repaired === undefined) return undefined

  try {
    return JSON.parse(repaired)
  } catch {
    return undefined
  }
}

function closeTruncatedJson(text: string): string | undefined {
  const stack: Array<"{" | "["> = []
  let inString = false
  let escaped = false
  /** Index of the `\` that starts an in-progress `\uXXXX` escape, or -1. */
  let unicodeEscapeStart = -1
  let unicodeDigitsLeft = 0

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]

    if (inString) {
      if (unicodeDigitsLeft > 0) {
        unicodeDigitsLeft--
        continue
      }
      if (escaped) {
        escaped = false
        if (ch === "u") {
          unicodeEscapeStart = i - 1
          unicodeDigitsLeft = 4
        }
        continue
      }
      if (ch === "\\") {
        escaped = true
        continue
      }
      if (ch === '"') {
        inString = false
      }
      continue
    }

    if (ch === '"') {
      inString = true
      escaped = false
      unicodeEscapeStart = -1
      unicodeDigitsLeft = 0
    } else if (ch === "{" || ch === "[") {
      stack.push(ch)
    } else if (ch === "}" || ch === "]") {
      stack.pop()
    }
  }

  let out = text

  if (inString) {
    // An unfinished `\uXXXX` escape can't be closed — drop back to just
    // before the backslash that started it.
    if (unicodeDigitsLeft > 0 && unicodeEscapeStart >= 0) {
      out = out.slice(0, unicodeEscapeStart)
    } else if (escaped) {
      // Trailing lone backslash (unfinished escape of any other kind).
      out = out.slice(0, -1)
    }
    out += '"'
  } else {
    // A key that's finished streaming (a complete quoted string) but whose
    // value hasn't started yet — optionally preceded by the comma that
    // separated it from the previous member — isn't valid once we close the
    // surrounding brackets, so drop the whole dangling "key":  suffix.
    out = out.replace(/,?\s*"(?:[^"\\]|\\.)*"\s*:\s*$/, "")
    // A dangling trailing comma (e.g. between array elements) with nothing
    // after it yet.
    out = out.replace(/,\s*$/, "")
  }

  for (let i = stack.length - 1; i >= 0; i--) {
    out += stack[i] === "{" ? "}" : "]"
  }

  return out
}
