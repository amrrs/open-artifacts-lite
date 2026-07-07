import type { Artifact, ArtifactFile } from "@/lib/schema"

export type HtmlPreviewInput = Pick<Artifact, "entryFile" | "files">

function findFile(files: ArtifactFile[], path: string): ArtifactFile | undefined {
  return files.find((f) => f.path === path)
}

/** Normalize an href/src or file path for matching: drop leading `./` and `/`. */
function normalizeRef(ref: string): string {
  return ref.trim().replace(/^(?:\.\/|\/)+/, "")
}

/**
 * Resolve a `<script src>` / `<link href>` reference to one of the artifact's
 * supporting files. Matches on the normalized path first, then falls back to a
 * basename match (the sandboxed iframe has no filesystem, so relative dirs are
 * meaningless — a bare filename is enough to identify the intended file).
 */
function resolveSupportingFile(
  ref: string,
  supporting: ArtifactFile[],
): ArtifactFile | undefined {
  const wanted = normalizeRef(ref)
  if (!wanted) return undefined
  const byPath = supporting.find((f) => normalizeRef(f.path) === wanted)
  if (byPath) return byPath
  const base = wanted.split("/").pop()
  return supporting.find((f) => normalizeRef(f.path).split("/").pop() === base)
}

/**
 * Rewrites a full HTML document so that `<script src="...">` / stylesheet
 * `<link href="...">` tags pointing at the artifact's own supporting files are
 * replaced with inline `<script>` / `<style>` blocks. Because the iframe has no
 * network and no virtual filesystem, those external references would otherwise
 * silently fail (a common cause of "the page renders but nothing works"). Any
 * supporting files that weren't referenced by a tag are appended before
 * `</body>` (scripts) / `</head>` (styles) so their code still runs.
 */
function inlineSupportingFiles(doc: string, supporting: ArtifactFile[]): string {
  if (supporting.length === 0) return doc

  const used = new Set<string>()
  let out = doc

  out = out.replace(
    /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (match, src: string) => {
      const file = resolveSupportingFile(src, supporting)
      if (!file || !file.path.endsWith(".js")) return match
      used.add(file.path)
      return `<script>\n${file.content}\n</script>`
    },
  )

  out = out.replace(/<link\b[^>]*>/gi, (match) => {
    if (!/\brel\s*=\s*["']?stylesheet\b/i.test(match)) return match
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(match)?.[1]
    if (!href) return match
    const file = resolveSupportingFile(href, supporting)
    if (!file || !file.path.endsWith(".css")) return match
    used.add(file.path)
    return `<style>\n${file.content}\n</style>`
  })

  const leftoverStyles = supporting
    .filter((f) => f.path.endsWith(".css") && !used.has(f.path))
    .map((f) => `<style>\n${f.content}\n</style>`)
    .join("\n")
  const leftoverScripts = supporting
    .filter((f) => f.path.endsWith(".js") && !used.has(f.path))
    .map((f) => `<script>\n${f.content}\n</script>`)
    .join("\n")

  if (leftoverStyles) {
    out = /<\/head>/i.test(out)
      ? out.replace(/<\/head>/i, `${leftoverStyles}\n</head>`)
      : `${leftoverStyles}\n${out}`
  }
  if (leftoverScripts) {
    out = /<\/body>/i.test(out)
      ? out.replace(/<\/body>/i, `${leftoverScripts}\n</body>`)
      : `${out}\n${leftoverScripts}`
  }

  return out
}

/**
 * Builds the `srcdoc` for the sandboxed <iframe> that renders an HTML artifact.
 *
 * - If the entry file already looks like a full HTML document, it is used as-is,
 *   except that references to the artifact's own supporting *.js / *.css files
 *   are inlined (the iframe has no network/virtual FS, so `<script src>` /
 *   `<link href>` to sibling files would otherwise silently fail).
 * - Otherwise the fragment is wrapped in a minimal HTML document.
 * - Supporting files named *.css are inlined as <style>, *.js as <script>.
 *   Other supporting files are ignored (the iframe has no network/virtual FS).
 */
export function buildHtmlPreviewSrcdoc(input: HtmlPreviewInput): string {
  const entry = findFile(input.files, input.entryFile)
  if (!entry) {
    throw new Error(`Artifact entry file "${input.entryFile}" not found in files`)
  }

  const supporting = input.files.filter(
    (f) => f.path !== input.entryFile && (f.path.endsWith(".css") || f.path.endsWith(".js")),
  )

  const isFullDoc = /<!doctype html>|<html[\s>]/i.test(entry.content)
  if (isFullDoc) return inlineSupportingFiles(entry.content, supporting)

  const styles = input.files
    .filter((f) => f.path !== input.entryFile && f.path.endsWith(".css"))
    .map((f) => `<style>\n${f.content}\n</style>`)
    .join("\n")

  const scripts = input.files
    .filter((f) => f.path !== input.entryFile && f.path.endsWith(".js"))
    .map((f) => `<script>\n${f.content}\n</script>`)
    .join("\n")

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html,body{margin:0;font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:16px}
</style>
${styles}
</head>
<body>
${entry.content}
${scripts}
</body>
</html>`
}

/**
 * Builds the `srcdoc` for a Markdown artifact using a tiny dependency-free
 * GFM-ish renderer (headings, fenced code, tables, bold/italic, inline code,
 * links, lists, paragraphs). Raw inline HTML is escaped, never executed.
 */
export function buildMarkdownSrcdoc(input: HtmlPreviewInput): string {
  const entry = findFile(input.files, input.entryFile)
  if (!entry) {
    throw new Error(`Artifact entry file "${input.entryFile}" not found in files`)
  }
  const body = renderMarkdown(entry.content)
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  body{font:15px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px;max-width:760px;margin:0 auto;color:#1a1a1a}
  pre{background:#f6f8fa;padding:12px;border-radius:6px;overflow:auto}
  code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
  table{border-collapse:collapse;width:100%}
  th,td{border:1px solid #d0d7de;padding:6px 10px;text-align:left}
  th{background:#f6f8fa}
  a{color:#0969da}
</style>
</head>
<body>
${body}
</body>
</html>`
}

/** Minimal, dependency-free GFM-ish markdown -> HTML. */
export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n")
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    const fence = /^```(\w+)?\s*$/.exec(line)
    if (fence) {
      const lang = fence[1] ?? ""
      const buf: string[] = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i])
        i++
      }
      i++ // consume closing fence
      out.push(
        `<pre><code class="language-${escapeAttr(lang)}">${escapeHtml(buf.join("\n"))}</code></pre>`,
      )
      continue
    }

    // Table (GFM): header row + separator row
    const tableMatch = isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])
    if (tableMatch) {
      const header = splitRow(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitRow(lines[i]))
        i++
      }
      out.push(
        `<table><thead><tr>${header.map((c) => `<th>${inlineMd(c)}</th>`).join("")}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`,
      )
      continue
    }

    // Headings
    const h = /^(#{1,6})\s+(.*)$/.exec(line)
    if (h) {
      const level = h[1].length
      out.push(`<h${level}>${inlineMd(h[2])}</h${level}>`)
      i++
      continue
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ""))
        i++
      }
      out.push(`<ul>${items.map((it) => `<li>${inlineMd(it)}</li>`).join("")}</ul>`)
      continue
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""))
        i++
      }
      out.push(`<ol>${items.map((it) => `<li>${inlineMd(it)}</li>`).join("")}</ol>`)
      continue
    }

    // Blank line
    if (/^\s*$/.test(line)) {
      i++
      continue
    }

    // Paragraph (gather consecutive non-blank, non-block lines)
    const para: string[] = []
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(isTableRow(lines[i]) && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      para.push(lines[i])
      i++
    }
    out.push(`<p>${inlineMd(para.join(" "))}</p>`)
  }

  return out.join("\n")
}

function isTableRow(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line) || /^\|.*\|/.test(line)
}
function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes("-") && line.includes("|")
}
function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim())
}

/** Inline markdown: bold, italic, inline code, links. Escapes raw HTML. */
function inlineMd(text: string): string {
  let s = escapeHtml(text)
  // inline code
  s = s.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
  // bold
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  // italic
  s = s.replace(/(^|[^*])\*([^*]+)\*([^*]|$)/g, "$1<em>$2</em>$3")
  // links [text](url) — url was escaped, so unescape quotes back
  s = s.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_, t, url) => `<a href="${escapeAttr(unescapeQuotes(url))}">${t}</a>`,
  )
  return s
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}
function unescapeQuotes(s: string): string {
  return s.replace(/&quot;/g, '"')
}
function escapeAttr(s: string): string {
  return s.replace(/"/g, "&quot;")
}
