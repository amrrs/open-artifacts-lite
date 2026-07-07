import { describe, it, expect } from "vitest"
import { buildHtmlPreviewSrcdoc, buildMarkdownSrcdoc } from "@/lib/runtime/html-preview"

describe("buildHtmlPreviewSrcdoc", () => {
  it("returns the entry file content verbatim when it is already a full HTML document", () => {
    const html = "<!doctype html><html><body><p>hi</p></body></html>"
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [{ path: "index.html", content: html }],
    })
    expect(doc).toContain("<!doctype html>")
    expect(doc).toContain("<p>hi</p>")
  })

  it("wraps a fragment in a full HTML document", () => {
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [{ path: "index.html", content: "<h1>hi</h1>" }],
    })
    expect(doc).toMatch(/^<!doctype html>/i)
    expect(doc).toContain("<h1>hi</h1>")
  })

  it("inlines supporting <style>/<script> files referenced by name", () => {
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [
        { path: "index.html", content: "<div id='app'></div>" },
        { path: "styles.css", content: "body{color:red}" },
        { path: "app.js", content: "document.getElementById('app').textContent='hi'" },
      ],
    })
    expect(doc).toContain("body{color:red}")
    expect(doc).toContain("document.getElementById('app')")
  })

  it("does not inject a <script> for non-js supporting files", () => {
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [
        { path: "index.html", content: "<p>x</p>" },
        { path: "data.txt", content: "ignored" },
      ],
    })
    expect(doc).not.toContain("ignored")
  })

  it("returns a full document verbatim when there are no supporting files", () => {
    const html = "<!doctype html><html><body><script src=\"https://cdn.example.com/x.js\"></script></body></html>"
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [{ path: "index.html", content: html }],
    })
    expect(doc).toBe(html)
  })

  it("inlines a <script src> that points at a sibling file in a full document", () => {
    const html =
      "<!doctype html><html><body><div id='app'></div><script src=\"app.js\"></script></body></html>"
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [
        { path: "index.html", content: html },
        { path: "app.js", content: "document.getElementById('app').textContent='hi'" },
      ],
    })
    expect(doc).not.toContain('src="app.js"')
    expect(doc).toContain("<script>")
    expect(doc).toContain("document.getElementById('app')")
  })

  it("inlines a stylesheet <link> that points at a sibling file in a full document", () => {
    const html =
      '<!doctype html><html><head><link rel="stylesheet" href="./styles.css"></head><body></body></html>'
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [
        { path: "index.html", content: html },
        { path: "styles.css", content: "body{color:red}" },
      ],
    })
    expect(doc).not.toContain("<link")
    expect(doc).toContain("<style>")
    expect(doc).toContain("body{color:red}")
  })

  it("appends supporting files not referenced by a tag in a full document", () => {
    const html = "<!doctype html><html><head></head><body><div id='app'></div></body></html>"
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [
        { path: "index.html", content: html },
        { path: "app.js", content: "window.__ran = true" },
        { path: "styles.css", content: "body{margin:0}" },
      ],
    })
    expect(doc).toContain("window.__ran = true")
    expect(doc).toContain("body{margin:0}")
    // Script injected before </body>, style before </head>.
    expect(doc.indexOf("window.__ran = true")).toBeLessThan(doc.indexOf("</body>"))
    expect(doc.indexOf("body{margin:0}")).toBeLessThan(doc.indexOf("</head>"))
  })

  it("leaves external (non-sibling) script/link references untouched in a full document", () => {
    const html =
      '<!doctype html><html><head><link rel="stylesheet" href="https://cdn.example.com/x.css"></head><body><script src="https://cdn.example.com/x.js"></script></body></html>'
    const doc = buildHtmlPreviewSrcdoc({
      entryFile: "index.html",
      files: [
        { path: "index.html", content: html },
        { path: "app.js", content: "1" },
      ],
    })
    expect(doc).toContain('href="https://cdn.example.com/x.css"')
    expect(doc).toContain('src="https://cdn.example.com/x.js"')
  })

  it("throws when the entry file is missing", () => {
    expect(() =>
      buildHtmlPreviewSrcdoc({
        entryFile: "missing.html",
        files: [{ path: "index.html", content: "x" }],
      }),
    ).toThrow(/entry file/i)
  })
})

describe("buildMarkdownSrcdoc", () => {
  it("renders a fenced code block as <pre>", () => {
    const doc = buildMarkdownSrcdoc({
      entryFile: "doc.md",
      files: [{ path: "doc.md", content: "```js\nconsole.log(1)\n```" }],
    })
    expect(doc).toContain("<pre")
    expect(doc).toContain("console.log(1)")
  })

  it("renders a heading", () => {
    const doc = buildMarkdownSrcdoc({
      entryFile: "doc.md",
      files: [{ path: "doc.md", content: "# Title" }],
    })
    expect(doc).toContain("<h1>Title</h1>")
  })

  it("renders a table", () => {
    const md = "| a | b |\n|---|---|\n| 1 | 2 |"
    const doc = buildMarkdownSrcdoc({
      entryFile: "doc.md",
      files: [{ path: "doc.md", content: md }],
    })
    expect(doc).toContain("<table")
    expect(doc).toContain("<th>a</th>")
  })

  it("escapes raw HTML in markdown text", () => {
    const doc = buildMarkdownSrcdoc({
      entryFile: "doc.md",
      files: [{ path: "doc.md", content: "<script>alert(1)</script>" }],
    })
    // Raw HTML is escaped, not executed.
    expect(doc).not.toMatch(/<script>alert\(1\)<\/script>/)
    expect(doc).toContain("&lt;script&gt;")
  })
})
