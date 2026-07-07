/**
 * Sandpack tweaks for Remotion artifacts. Remotion's <Player> only scales to
 * fill the preview when both width and height are set; generated code often
 * ships `width: "100%"` alone, which overflows a fixed-height Sandpack iframe
 * and looks "cut off". We inject full-viewport sandbox CSS and patch the entry
 * file so the player fits the artifact panel.
 */

/** Injected into Sandpack's `/styles.css` for type=remotion artifacts. */
export const REMOTION_SANDBOX_STYLES = `html,
body,
#root {
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  overflow: hidden;
  box-sizing: border-box;
}

*,
*::before,
*::after {
  box-sizing: inherit;
}

body {
  font-family: system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  background: #000;
}

#root {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
`

/** Ensure <Player> gets height: "100%" when the model only set width. */
export function ensurePlayerFillsViewport(code: string): string {
  // Player with an existing style={{ ... }} block — append height when missing.
  let next = code.replace(
    /<Player\b([\s\S]*?)style=\{\{([^}]*)\}\}([\s\S]*?)(\/?>)/g,
    (match, before, styles, after, close) => {
      if (/height\s*:/.test(styles)) return match
      const trimmed = styles.trim().replace(/,\s*$/, "")
      const merged =
        trimmed.length > 0 ? `${trimmed}, height: "100%"` : `width: "100%", height: "100%"`
      return `<Player${before}style={{ ${merged} }}${after}${close}`
    },
  )

  // Player without any style prop — add a full-bleed one.
  next = next.replace(
    /<Player\b((?![^>]*\bstyle=)[^>]*?)(\/?>)/g,
    '<Player$1 style={{ width: "100%", height: "100%" }} $2',
  )

  return next
}

/** Wrap the App return in a full-height flex shell when it isn't already. */
export function wrapRemotionAppShell(code: string): string {
  if (/height:\s*["']100%["']/.test(code) && /display:\s*["']flex["']/.test(code)) {
    return code
  }
  if (!/<Player\b/.test(code)) return code

  return code.replace(
    /export default function App\(\)\s*\{\s*return\s*\(/,
    `export default function App() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>`,
  ).replace(
    /(\s*)\)\s*\n\}/,
    `$1</div>
  )
}`,
  )
}

export function enhanceRemotionSandpackFiles(
  files: Record<string, { code: string }>,
): Record<string, { code: string }> {
  const out: Record<string, { code: string }> = {
    ...files,
    "/styles.css": { code: REMOTION_SANDBOX_STYLES },
  }
  const app = out["/App.tsx"]
  if (!app) return out

  let code = app.code
  code = ensurePlayerFillsViewport(code)
  code = wrapRemotionAppShell(code)
  out["/App.tsx"] = { code }
  return out
}
