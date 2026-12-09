import type { Metadata, Viewport } from "next"
import "@fontsource-variable/manrope"
import "@fontsource-variable/outfit"
import "./globals.css"
import InkCursor from "@/components/InkCursor"

export const metadata: Metadata = {
  title: "Contact — Adhithyan Sivakumar",
  description: "Get in touch with Adhithyan Sivakumar, 2D & motion animator.",
}

export const viewport: Viewport = {
  themeColor: "#D8CCB2",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <InkCursor />
      </body>
    </html>
  )
}
