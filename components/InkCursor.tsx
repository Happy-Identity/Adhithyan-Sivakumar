"use client"

import { useEffect, useRef } from "react"

/**
 * Replaces the arrow with the page's ink "+" (same mark as the frame corners).
 * Over links and buttons a red ring grows around it and trails slightly;
 * text fields keep the normal text cursor. Touch screens are unchanged.
 */
export default function InkCursor() {
  const curRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)
  const crossRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return
    const cur = curRef.current!, ring = ringRef.current!, cross = crossRef.current!
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    document.documentElement.classList.add("has-cur")
    let mx = -100, my = -100, rx = -100, ry = -100, raf = 0

    const follow = () => {
      const k = reduce ? 1 : 0.22
      rx += (mx - rx) * k
      ry += (my - ry) * k
      ring.style.transform = `translate(${rx}px,${ry}px)`
      raf = Math.abs(mx - rx) + Math.abs(my - ry) > 0.2 ? requestAnimationFrame(follow) : 0
    }
    const onMove = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
      cross.style.transform = `translate(${mx}px,${my}px)`
      const t = e.target as Element | null
      const text = t?.closest?.("input, textarea")
      const hot = t?.closest?.("a, button, label.field, [role=button]")
      cur.classList.toggle("is-text", !!text)
      cur.classList.toggle("is-hot", !!hot && !text)
      cur.classList.toggle("on-dark", !!t?.closest?.(".submit"))
      cur.classList.add("is-visible")
      if (!raf) raf = requestAnimationFrame(follow)
    }
    const onLeave = () => cur.classList.remove("is-visible")
    const onDown = () => cur.classList.add("is-down")
    const onUp = () => cur.classList.remove("is-down")

    window.addEventListener("pointermove", onMove, { passive: true })
    document.addEventListener("pointerleave", onLeave)
    window.addEventListener("pointerdown", onDown)
    window.addEventListener("pointerup", onUp)
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.classList.remove("has-cur")
      window.removeEventListener("pointermove", onMove)
      document.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointerup", onUp)
    }
  }, [])

  return (
    <div ref={curRef} className="cur" aria-hidden="true">
      <span ref={ringRef} className="cur-ring" />
      <span ref={crossRef} className="cur-cross" />
    </div>
  )
}
