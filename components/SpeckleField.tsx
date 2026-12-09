"use client"

import { useEffect, useRef } from "react"

/**
 * Faint random paper speckle for the message box. Near the cursor the
 * speckle gathers and darkens slightly, then fades when the cursor leaves.
 */
export default function SpeckleField({
  color = "52, 45, 38",
  density = 0.014,
  baseAlpha = 0.16,
  haloRadius = 130,
  haloAlpha = 0.38,
}: {
  color?: string
  density?: number
  baseAlpha?: number
  haloRadius?: number
  haloAlpha?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

    let W = 0, H = 0, dpr = 1
    let xs = new Float32Array(0), ys = new Float32Array(0), ss = new Float32Array(0)
    let raf = 0
    let halo = 0
    let target = 0
    const p = { x: -999, y: -999 }

    function build() {
      const r = host!.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = Math.max(1, Math.round(r.width * dpr))
      H = Math.max(1, Math.round(r.height * dpr))
      canvas!.width = W
      canvas!.height = H
      const n = Math.round(r.width * r.height * density * 2.2)
      xs = new Float32Array(n); ys = new Float32Array(n); ss = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        xs[i] = Math.random() * W
        ys[i] = Math.random() * H
        ss[i] = Math.random()
      }
      draw()
    }

    function draw() {
      ctx!.clearRect(0, 0, W, H)
      const R = haloRadius * dpr
      const cx = p.x * dpr, cy = p.y * dpr
      const size = Math.max(1, Math.round(1.1 * dpr))
      for (let i = 0; i < xs.length; i++) {
        // the base layer uses only part of the dots; the halo reveals the rest
        const dx = xs[i] - cx, dy = ys[i] - cy
        const near = halo > 0.001 ? Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / R) : 0
        const reveal = near * near * halo
        const a = ss[i] < 0.45 ? baseAlpha * (0.5 + ss[i]) + reveal * haloAlpha : reveal * haloAlpha * ss[i]
        if (a < 0.01) continue
        ctx!.fillStyle = `rgba(${color}, ${a.toFixed(3)})`
        ctx!.fillRect(xs[i] | 0, ys[i] | 0, size, size)
      }
    }

    function tick() {
      halo += (target - halo) * 0.08
      draw()
      if (Math.abs(target - halo) > 0.002) raf = requestAnimationFrame(tick)
      else raf = 0
    }

    function kick() {
      if (!raf && !reduce) raf = requestAnimationFrame(tick)
    }

    function onMove(e: PointerEvent) {
      const r = host!.getBoundingClientRect()
      p.x = e.clientX - r.left
      p.y = e.clientY - r.top
      target = 1
      if (raf) return
      if (reduce) return
      draw()
      kick()
    }
    function onLeave() {
      target = 0
      kick()
    }

    build()
    const ro = new ResizeObserver(build)
    ro.observe(host)
    host.addEventListener("pointermove", onMove)
    host.addEventListener("pointerleave", onLeave)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      host.removeEventListener("pointermove", onMove)
      host.removeEventListener("pointerleave", onLeave)
    }
  }, [color, density, baseAlpha, haloRadius, haloAlpha])

  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
}
