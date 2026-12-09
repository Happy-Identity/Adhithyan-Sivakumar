"use client"

import { useEffect } from "react"

/** TV scroll: the content glides behind the fixed frame with momentum. Off on touch screens and with reduced motion. */
export default function SmoothScroll() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!fine || reduce) return
    const EASE = 0.085
    let target = window.scrollY, current = window.scrollY, raf = 0, animating = false
    const max = () => document.documentElement.scrollHeight - window.innerHeight
    const tick = () => {
      current += (target - current) * EASE
      if (Math.abs(target - current) < 0.4) current = target
      animating = true
      window.scrollTo(0, current)
      animating = false
      raf = current !== target ? requestAnimationFrame(tick) : 0
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return
      const t = (e.target as Element | null)?.closest?.("textarea, [data-native-scroll]") as HTMLElement | null
      if (t && t.scrollHeight > t.clientHeight) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1
      target = Math.max(0, Math.min(max(), target + e.deltaY * unit))
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onScroll = () => { if (!animating && !raf) target = current = window.scrollY }
    const onResize = () => { target = Math.min(target, max()) }
    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
    }
  }, [])
  return null
}
