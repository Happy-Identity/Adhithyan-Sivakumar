import './globals.css'
import type { Metadata, Viewport } from 'next'
import Shell from '../components/Shell'

export const metadata: Metadata = {
  title: 'Adhithyan Sivakumar — 2D & motion animator',
  description: 'Adhithyan Sivakumar, 2D and motion animator.',
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b0a09' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell />
        {children}
      </body>
    </html>
  )
}
