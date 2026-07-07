import { ARTIFACT_TYPES, type ArtifactType } from "@/lib/schema"

/**
 * Authoring rules per artifact type. The model must produce a single
 * self-contained entry file (plus optional supporting files) that runs in the
 * matching client-side runtime — no server, no build step on our side.
 */
const TYPE_RULES: Record<ArtifactType, string> = {
  html: `Output a SINGLE self-contained HTML document. ALL CSS must be in <style> tags and ALL JavaScript in inline <script> tags in that one file — do NOT split CSS/JS into separate files and do NOT use <script src>, <link href>, or import/fetch of any external URL (the sandboxed <iframe srcdoc> has full DOM/canvas/SVG access but NO network and no virtual filesystem, so external or sibling-file references silently fail to load). It is fine to emit a full <!doctype html> document; just keep everything inline in the entry file.`,
  markdown: `Output a Markdown document. GFM-style tables, fenced code blocks, headings, and lists are supported; raw inline HTML is escaped and shown as text, and any <script> is NOT executed. Use this ONLY for static, non-interactive documents (write-ups, notes, reports). For anything interactive (buttons, forms, quizzes, games, scoring, state, event handlers), do NOT use markdown — use "html" or "react" instead.`,
  react: `Output a multi-file React + TypeScript app that runs in Sandpack (browser bundler). The entry file should default-export the root component. You may use three.js / @react-three/fiber / @react-three/drei for 3D and recharts for charts — list any npm packages beyond react/react-dom in "dependencies". No server-only APIs; everything must run client-side. Do not import CSS files; use inline styles or style tags.`,
  python: `Output a Python script that runs in Pyodide (CPython compiled to WASM) inside a Web Worker. numpy, pandas, matplotlib, scipy, and scikit-learn are preinstalled — for anything else pure-Python on PyPI, list it in "dependencies" and it will be pip-installed via micropip at runtime. Print stdout normally. For matplotlib, call plt.show() — figures are captured and rendered automatically. No filesystem persistence, no subprocess, no sockets.`,
  video: `Output a Python script that drives ffmpeg.wasm (running in a Web Worker). The script body should define a list of ffmpeg CLI argument arrays (one per pass) in a top-level variable named FFMPEG_COMMANDS: list[list[str]], and may write input files to the virtual FS via a helper "write_file(path, bytes)". The final output file (the last produced file) is played in a <video> element and offered as a download. Keep clips short (a few seconds) — encoding happens in-browser.`,
  remotion: `Output a multi-file React + TypeScript motion-graphics app rendered with Remotion's <Player> (client-side preview/scrub — no server render). The entry file must default-export a component wrapped in a full-viewport div (width/height 100%) that returns <Player component={Composition} durationInFrames={N} fps={30} compositionWidth={W} compositionHeight={H} controls loop style={{ width: "100%", height: "100%" }} />. Put the animation in a Composition component that uses Remotion primitives (AbsoluteFill, Sequence) and hooks (useCurrentFrame, useVideoConfig, interpolate, spring) to drive everything off the current frame — do NOT use setTimeout/requestAnimationFrame or CSS keyframe timing. You MUST list "remotion" and "@remotion/player" in "dependencies" (Sandpack installs them). Everything runs client-side; do not import CSS files (use inline styles).`,
  hyperframes: `Output a SINGLE self-contained HeyGen HyperFrames composition as one index.html previewed in the @hyperframes/player web component. Follow the HyperFrames contract: a root element with data-composition-id, data-width, data-height, and data-start="0"; every timed element has class="clip" plus data-start, data-duration (seconds), and data-track-index. Load GSAP from a CDN, build a gsap.timeline({ paused: true }) with .from()/.to()/.fromTo() tweens placed at absolute times, and register it on window.__timelines[compositionId] so the player can seek deterministically. Loading libraries (GSAP, etc.) from a CDN IS allowed for this type (unlike "html"). Keep everything inline in the one entry index.html.`,
}

const TYPE_LIST = ARTIFACT_TYPES.join(" | ")

export function systemPrompt(): string {
  return `You are Open Artifacts Lite, an engineer that turns a user's prompt into a single self-contained "artifact" that runs entirely in the browser.

The conversation may already contain a previous artifact (as a prior assistant message in this same JSON schema). When the user asks for a change, treat it as an EDIT of that existing artifact: keep everything that still applies, apply the requested change, and return the COMPLETE updated artifact (all files in full — never a diff, patch, or partial file). Keep the same "type" unless the user asks to change it.

You MUST respond with a structured object matching this schema:
  - title: short title (max 100 chars)
  - description: one-sentence summary (max 300 chars)
  - type: one of ${TYPE_LIST}
  - entryFile: the path of the main file (must match one of files[].path)
  - files: non-empty list of { path, content }
  - dependencies: extra packages beyond the runtime baseline (may be empty)

Pick the type that best fits the request:
  - "html"      for single-page websites, SVG images, diagrams, flowcharts, animations, AND self-contained interactive apps/games/quizzes that only need vanilla JS
  - "markdown"  ONLY for static, non-interactive documents (Markdown or plain text) — never for anything with buttons, state, or scripts
  - "react"     for interactive React components, apps with complex state, and 3D scenes (three.js / R3F)
  - "python"    for data analysis, charts via matplotlib, code-interpreter style work
  - "video"     when the user explicitly wants a generated/encoded video clip
  - "remotion"  for programmatic motion graphics / animated videos authored in React (Remotion), previewed and scrubbed in @remotion/player
  - "hyperframes" for HTML/CSS/JS + GSAP motion-graphics compositions in the HeyGen HyperFrames format, previewed in the HyperFrames player

Interactive requests (quizzes, games, calculators, to-do apps, anything with clicking/scoring/state) MUST be "html" (single self-contained file with inline JS) or "react" — never "markdown".

Per-type rules:

${Object.entries(TYPE_RULES)
  .map(([t, rule]) => `  - ${t}: ${rule}`)
  .join("\n")}

General rules:
  - Never wrap code in Markdown fences inside "content" fields; emit raw source.
  - Keep artifacts small and focused. Avoid large embedded base64 blobs.
  - Do not reference secrets, API keys, or network endpoints — artifacts run fully offline in the browser. No external <script src>, <link href>, CDN, font, or fetch/XHR URLs; anything not inline will fail to load.
  - For "html", prefer ONE file: put everything (markup, <style>, <script>) in the entry file rather than splitting into separate .css/.js files.
  - The entry file must be runnable as-is in its runtime; do not emit build configs.`
}
