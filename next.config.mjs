/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Optional: COOP/COEP enable SharedArrayBuffer for the multi-threaded
  // ffmpeg.wasm core (~2-4x faster encoding). Not required for correctness;
  // the single-threaded core works without these headers. We keep them off
  // by default so the app runs anywhere (including hosts that don't allow
  // custom headers). Toggle via ENABLE_CROSS_ORIGIN_ISOLATION=true.
  async headers() {
    if (process.env.ENABLE_CROSS_ORIGIN_ISOLATION !== "true") return []
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ]
  },
}

export default nextConfig
