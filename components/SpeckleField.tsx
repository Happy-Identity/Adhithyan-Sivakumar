"use client"

import { useEffect, useRef } from "react"

/**
 * Faint, even paper speckle for the message box. The dots within ~58px of the
 * cursor darken in a short trail that fades back in about 0.7 s.
 */
export default function SpeckleField({ density = 0.012, radius = 58, strength = 0.68, fade = 0.7 }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

    let W = 0, H = 0, dpr = 1, FW = 0, FH = 0, cell = 8, raf = 0
    let xs = new Float32Array(0), ys = new Float32Array(0), as = new Float32Array(0), field = new Float32Array(0)
    let last: { x: number; y: number } | null = null

    function build() {
      const r = host!.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = Math.max(1, Math.round(r.width * dpr))
      H = Math.max(1, Math.round(r.height * dpr))
      canvas!.width = W
      canvas!.height = H
      const n = Math.round(r.width * r.height * density)
      xs = new Float32Array(n); ys = new Float32Array(n); as = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        xs[i] = Math.random() * W
        ys[i] = Math.random() * H
        as[i] = 0.07 + Math.random() * 0.12
      }
      cell = 8 * dpr
      FW = Math.ceil(W / cell)
      FH = Math.ceil(H / cell)
      field = new Float32Array(FW * FH)
      draw()
    }

    function splat(x: number, y: number, amt: number) {
      const R = radius * dpr, r2 = (R * R) / 2, cx = x * dpr, cy = y * dpr
      const x0 = Math.max(0, Math.floor((cx - R * 1.5) / cell)), x1 = Math.min(FW - 1, Math.ceil((cx + R * 1.5) / cell))
      const y0 = Math.max(0, Math.floor((cy - R * 1.5) / cell)), y1 = Math.min(FH - 1, Math.ceil((cy + R * 1.5) / cell))
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const dx = (gx + 0.5) * cell - cx, dy = (gy + 0.5) * cell - cy, i = gy * FW + gx
          const v = field[i] + Math.exp(-(dx * dx + dy * dy) / r2) * amt
          field[i] = v > 1 ? 1 : v
        }
      }
    }

    function draw() {
      ctx!.clearRect(0, 0, W, H)
      const base = Math.max(1, Math.round(1.1 * dpr))
      for (let i = 0; i < xs.length; i++) {
        const k = field[Math.min(FH - 1, (ys[i] / cell) | 0) * FW + Math.min(FW - 1, (xs[i] / cell) | 0)]
        const a = Math.min(0.85, as[i] + k * strength)
        ctx!.fillStyle = `rgba(52,45,38,${a.toFixed(3)})`
        const z = k > 0.35 ? base + 1 : base
        ctx!.fillRect(xs[i] | 0, ys[i] | 0, z, z)
      }
    }

    function loop() {
      const decay = Math.pow(0.02, 1 / (fade * 60))
      let max = 0
      for (let i = 0; i < field.length; i++) {
        field[i] *= decay
        if (field[i] > max) max = field[i]
      }
      draw()
      raf = max > 0.004 ? requestAnimationFrame(loop) : 0
    }

    function onMove(e: PointerEvent) {
      if (reduce) return
      const r = host!.getBoundingClientRect()
      const x = e.clientX - r.left, y = e.clientY - r.top
      if (last) {
        const d = Math.hypot(x - last.x, y - last.y), steps = Math.min(12, Math.ceil(d / 10))
        for (let i = 1; i <= steps; i++) splat(last.x + ((x - last.x) * i) / steps, last.y + ((y - last.y) * i) / steps, 0.22)
      } else splat(x, y, 0.3)
      last = { x, y }
      if (!raf) raf = requestAnimationFrame(loop)
    }
    const onLeave = () => { last = null }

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
  }, [density, radius, strength, fade])

  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
}
