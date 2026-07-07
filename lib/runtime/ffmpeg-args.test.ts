import { describe, it, expect } from "vitest"
import {
  finalOutputPath,
  mimeType,
  isFfmpegArg,
} from "@/lib/runtime/ffmpeg-args"

describe("finalOutputPath", () => {
  it("returns the last positional arg of the last command (the output file)", () => {
    const cmds = [
      ["-i", "in.png", "-vf", "scale=160:120", "frame_%03d.png"],
      ["-framerate", "10", "-i", "frame_%03d.png", "-c:v", "libx264", "out.mp4"],
    ]
    expect(finalOutputPath(cmds)).toBe("out.mp4")
  })

  it("handles a single command", () => {
    expect(
      finalOutputPath([["-f", "lavfi", "-i", "testsrc=duration=1", "out.mp4"]]),
    ).toBe("out.mp4")
  })

  it("throws on an empty command list", () => {
    expect(() => finalOutputPath([])).toThrow(/empty/i)
  })

  it("throws on a command with no args", () => {
    expect(() => finalOutputPath([[]])).toThrow(/empty/i)
  })
})

describe("mimeType", () => {
  it.each([
    ["out.mp4", "video/mp4"],
    ["clip.webm", "video/webm"],
    ["anim.gif", "image/gif"],
    ["frame.png", "image/png"],
    ["audio.mp3", "audio/mpeg"],
    ["unknown.xyz", "application/octet-stream"],
  ])("maps %s to %s", (path, expected) => {
    expect(mimeType(path)).toBe(expected)
  })
})

describe("isFfmpegArg", () => {
  it("flags args starting with '-' as options (not positional)", () => {
    expect(isFfmpegArg("-i")).toBe(true)
    expect(isFfmpegArg("--foo")).toBe(true)
  })

  it("treats plain values as positional", () => {
    expect(isFfmpegArg("out.mp4")).toBe(true)
  })

  it("rejects empty strings", () => {
    expect(isFfmpegArg("")).toBe(false)
  })
})
