import type { Metadata } from "next"
import { Inter, Space_Grotesk } from "next/font/google"
import "./globals.css"

// Inter carries body/UI text; Space Grotesk gives headings and the brand
// wordmark a bit more geometric character. Both are self-hosted by Next at
// build time (no runtime requests to Google Fonts) and exposed as CSS
// variables so Tailwind's `font-sans` / `font-display` utilities can use them.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
})

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Open Artifacts Lite",
  description:
    "An open-source, self-hostable AI app generator and artifact runner powered by open models via Nebius Token Factory.",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body>{children}</body>
    </html>
  )
}
