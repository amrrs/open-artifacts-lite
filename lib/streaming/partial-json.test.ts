import { describe, it, expect } from "vitest"
import { parsePartialJson } from "./partial-json"

describe("parsePartialJson", () => {
  it("returns undefined for empty input", () => {
    expect(parsePartialJson("")).toBeUndefined()
    expect(parsePartialJson("   ")).toBeUndefined()
  })

  it("parses already-complete JSON directly", () => {
    expect(parsePartialJson('{"a":1,"b":[1,2]}')).toEqual({ a: 1, b: [1, 2] })
  })

  it("closes a truncated top-level object", () => {
    expect(parsePartialJson('{"title":"Hello"')).toEqual({ title: "Hello" })
  })

  it("closes an object truncated mid-string", () => {
    expect(parsePartialJson('{"title":"Hel')).toEqual({ title: "Hel" })
  })

  it("closes an object truncated right after a key's colon", () => {
    expect(parsePartialJson('{"title":"Hello","description":')).toEqual({
      title: "Hello",
    })
  })

  it("drops a dangling trailing comma before closing", () => {
    expect(parsePartialJson('{"files":[{"path":"a.html"},')).toEqual({
      files: [{ path: "a.html" }],
    })
  })

  it("closes nested arrays and objects several levels deep", () => {
    expect(
      parsePartialJson('{"type":"html","files":[{"path":"index.html","content":"<div'),
    ).toEqual({
      type: "html",
      files: [{ path: "index.html", content: "<div" }],
    })
  })

  it("drops an unfinished escape on a lone trailing backslash", () => {
    expect(parsePartialJson('{"content":"line one\\')).toEqual({
      content: "line one",
    })
  })

  it("drops an incomplete unicode escape sequence", () => {
    expect(parsePartialJson('{"title":"caf\\u00')).toEqual({ title: "caf" })
  })

  it("keeps a completed unicode escape sequence", () => {
    expect(parsePartialJson('{"title":"caf\\u00e9"}')).toEqual({ title: "café" })
  })

  it("returns undefined when the text can't be repaired into valid JSON", () => {
    expect(parsePartialJson("not json at all }}}")).toBeUndefined()
  })

  it("returns an empty object while only the opening brace has streamed in", () => {
    expect(parsePartialJson("{")).toEqual({})
  })
})
