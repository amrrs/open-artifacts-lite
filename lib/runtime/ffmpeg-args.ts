/**
 * Helpers for the ffmpeg.wasm video runtime. The worker runs a Python driver
 * via Pyodide that produces `FFMPEG_COMMANDS: list[list[str]]` and may stage
 * input files; these pure helpers reason about the resulting command list.
 */

/** A non-empty string is a valid ffmpeg arg (option or positional). */
export function isFfmpegArg(s: unknown): s is string {
  return typeof s === "string" && s.length > 0
}

/**
 * The output of an ffmpeg invocation is its last positional argument (the last
 * arg that isn't an option value tied to a flag is still positional; ffmpeg
 * simply treats the final non-option token as the output). We take the last
 * token of the last command.
 */
export function finalOutputPath(commands: string[][]): string {
  const last = commands[commands.length - 1]
  if (!last || last.length === 0) {
    throw new Error("FFMPEG_COMMANDS is empty or contains an empty command")
  }
  const out = last[last.length - 1]
  if (!isFfmpegArg(out)) {
    throw new Error("Final ffmpeg command has no output path")
  }
  return out
}

const MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  ogv: "video/ogg",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  gif: "image/gif",
  apng: "image/apng",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  aac: "audio/aac",
}

export function mimeType(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? ""
  return MIME_BY_EXT[ext] ?? "application/octet-stream"
}
