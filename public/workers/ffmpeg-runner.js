/* eslint-disable */
// Classic Web Worker that runs a video artifact end-to-end in the browser:
//   1. Pyodide (CPython/WASM) runs the Python driver -> FFMPEG_COMMANDS + staged input files
//   2. ffmpeg.wasm (UMD core) executes those commands
//   3. the final encoded file is posted back as an ArrayBuffer
//
// Both heavy runtimes are pulled from CDNs via importScripts so webpack never
// tries to bundle them (their npm ESM builds pull in Node-only / nested-worker
// code that breaks browser bundling). The pure logic (Pyodide prelude, package
// split) is computed in the tested TS modules and passed in via the run message
// to keep a single source of truth.

const PYODIDE_JS = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js"
const FFMPEG_CORE_JS = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js"
const FFMPEG_CORE_WASM = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm"

let pyodidePromise = null
function getPyodide() {
  if (!pyodidePromise) {
    if (typeof loadPyodide === "undefined") {
      importScripts(PYODIDE_JS)
    }
    pyodidePromise = loadPyodide({ indexURL: PYODIDE_JS.replace(/pyodide\.js$/, "") })
  }
  return pyodidePromise
}

let ffmpegPromise = null
function getFfmpeg(onLog) {
  if (!ffmpegPromise) {
    ffmpegPromise = (async () => {
      if (typeof createFFmpegCore === "undefined") {
        importScripts(FFMPEG_CORE_JS)
      }
      // The emscripten core uses mainScriptUrlOrBlob (with wasmURL encoded in
      // the fragment) to locate the .wasm file at runtime.
      const mainScriptUrlOrBlob =
        FFMPEG_CORE_JS +
        "#" +
        btoa(JSON.stringify({ wasmURL: FFMPEG_CORE_WASM }))
      const ffmpeg = await createFFmpegCore({ mainScriptUrlOrBlob })
      ffmpeg.setLogger(function (data) {
        onLog(data.message)
      })
      return ffmpeg
    })()
  }
  return ffmpegPromise
}

function finalOutputPath(commands) {
  const last = commands[commands.length - 1]
  if (!last || last.length === 0) throw new Error("FFMPEG_COMMANDS is empty")
  return last[last.length - 1]
}

function mimeType(path) {
  const ext = (path.split(".").pop() || "").toLowerCase()
  const map = {
    mp4: "video/mp4", webm: "video/webm", ogv: "video/ogg", mov: "video/quicktime",
    mkv: "video/x-matroska", gif: "image/gif", png: "image/png", jpg: "image/jpeg",
    jpeg: "image/jpeg", webp: "image/webp", mp3: "audio/mpeg", wav: "audio/wav",
    ogg: "audio/ogg", aac: "audio/aac",
  }
  return map[ext] || "application/octet-stream"
}

self.onmessage = async function (event) {
  var data = event.data
  if (data.type !== "run") return
  var runId = data.runId
  var code = data.code
  var prelude = data.prelude
  var loadPackages = data.loadPackages || []
  var micropipPackages = data.micropipPackages || []
  var logBuf = []
  function pushLog(s) {
    logBuf.push(s)
    self.postMessage({ type: "log", runId: runId, level: "info", message: s })
  }

  try {
    // 1) Pyodide: run the Python driver.
    var pyodide = await getPyodide()
    if (loadPackages.length) await pyodide.loadPackage(loadPackages)
    if (micropipPackages.length) {
      var micropip = await pyodide.pyimport("micropip")
      await micropip.install.callKwargs(micropipPackages, { keep_going: true })
    }
    await pyodide.runPythonAsync(prelude)

    var staged = new Map()
    pyodide.globals.set("write_file", function (path, bytes) {
      var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
      staged.set(path, u8)
    })
    await pyodide.runPythonAsync(code)

    var cmdsProxy = await pyodide.runPythonAsync("[list(c) for c in FFMPEG_COMMANDS]")
    var commands = cmdsProxy.toJs({ create_proxies: false })
    if (cmdsProxy.destroy) cmdsProxy.destroy()
    if (!commands.length) throw new Error("FFMPEG_COMMANDS is empty")

    // 2) ffmpeg.wasm: stage inputs and run each pass. The emscripten core
    //    exposes file I/O via ffmpeg.FS (the writeFile/readFile shortcuts only
    //    exist on the @ffmpeg/ffmpeg JS class wrapper, not the raw core).
    var ffmpeg = await getFfmpeg(pushLog)
    staged.forEach(function (bytes, path) {
      ffmpeg.FS.writeFile(path, bytes)
      pushLog("staged " + path + " (" + bytes.length + " bytes)")
    })
    for (var i = 0; i < commands.length; i++) {
      var cmd = commands[i]
      pushLog("$ ffmpeg " + cmd.join(" "))
      ffmpeg.exec.apply(ffmpeg, cmd)
      var ret = ffmpeg.ret
      if (ret !== 0) throw new Error("ffmpeg exited with code " + ret)
    }

    // 3) Read the final output and ship it to the main thread.
    var outPath = finalOutputPath(commands)
    var fileData = ffmpeg.FS.readFile(outPath)
    var u8 = fileData instanceof Uint8Array ? fileData : new Uint8Array(fileData)
    var buffer = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)
    self.postMessage(
      { type: "done", runId: runId, buffer: buffer, mime: mimeType(outPath), name: outPath, log: logBuf.join("\n"), error: null },
      [buffer]
    )
  } catch (err) {
    self.postMessage({
      type: "done", runId: runId, buffer: null, mime: "", name: "",
      log: logBuf.join("\n"), error: String((err && err.message) || err),
    })
  }
}
