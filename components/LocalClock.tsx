"use client"

import { useEffect, useState } from "react"

export default function LocalClock({ timeZone = "Asia/Kolkata" }: { timeZone?: string }) {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  let text = " "
  if (now) {
    try {
      text = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone }).format(now)
    } catch {
      text = now.toLocaleTimeString("en-US")
    }
  }

  return (
    <time className="clock" suppressHydrationWarning aria-label={`Local time ${text}`}>
      {text}
    </time>
  )
}
