"use client"

import { useEffect, useRef, useState } from "react"

type Props = {
  src: string
  alt?: string
  /** Dot colour (any CSS colour) */
  dotColor?: string
  /** Dots per CSS pixel² */
  density?: number
  /** Dot size in CSS px */
  dotSize?: number
  contrast?: number
  brightness?: number
  /** Horizontal / vertical crop focus, 0–100 */
  focusX?: number
  focusY?: number
  /** Extra vertical shift as % of the box height */
  offsetY?: number
  zoom?: number
  /** Width of the fade-out at the left/right edges, % of width */
  edgeFade?: number
  /** Radius of the cursor ink, CSS px */
  inkRadius?: number
  inkStrength?: number
  /** Seconds for the ink to fade back */
  inkFade?: number
  /** Dot drift in CSS px */
  shimmer?: number
}

function parseColor(c: string): [number, number, number] {
  try {
    const cv = document.createElement("canvas")
    cv.width = cv.height = 1
    const x = cv.getContext("2d")!
    x.fillStyle = "#000"
    x.fillStyle = c
    x.fillRect(0, 0, 1, 1)
    const d = x.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2]]
  } catch {
    return [52, 45, 38]
  }
}

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

/**
 * Renders an image as thousands of ink dots. The dots drift slightly all the
 * time, and darken/thicken like spreading ink around the cursor, then fade back.
 */
export default function StippleImage({
  src,
  alt = "",
  dotColor = "#342D26",
  density = 0.22,
  dotSize = 1,
  contrast = 1.15,
  brightness = 1.25,
  focusX = 50,
  focusY = 0,
  offsetY = 0,
  zoom = 1.1,
  edgeFade = 12,
  inkRadius = 170,
  inkStrength = 0.75,
  inkFade = 2.2,
  shimmer = 0.35,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const [cr, cg, cb] = parseColor(dotColor)
    const colorBits = (cb << 16) | (cg << 8) | cr

    let W = 0, H = 0, dpr = 1
    let buf: ImageData | null = null
    let data32: Uint32Array | null = null
    let px = new Float32Array(0), py = new Float32Array(0), pd = new Float32Array(0), pph = new Float32Array(0)
    let n = 0
    let field = new Float32Array(0), FW = 0, FH = 0, cell = 16
    let raf = 0, alive = true, visible = true, ready = false
    const pointer = { x: 0, y: 0, lx: null as number | null, ly: null as number | null, energy: 0 }
    const img = new Image()
    img.crossOrigin = "anonymous"

    function build(): boolean {
      const r = wrap!.getBoundingClientRect()
      if (!r.width || !r.height || !img.naturalWidth) return false
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = Math.max(1, Math.round(r.width * dpr))
      H = Math.max(1, Math.round(r.height * dpr))
      canvas!.width = W
      canvas!.height = H
      buf = ctx!.createImageData(W, H)
      data32 = new Uint32Array(buf.data.buffer)

      // Sample the image (cover-fit) into a luminance map
      const s = 2
      const SW = Math.ceil(W / s), SH = Math.ceil(H / s)
      const off = document.createElement("canvas")
      off.width = SW
      off.height = SH
      const o = off.getContext("2d", { willReadFrequently: true })!
      const ir = img.naturalWidth / img.naturalHeight
      const fr = SW / SH
      let dw: number, dh: number
      if (ir > fr) { dh = SH * zoom; dw = dh * ir } else { dw = SW * zoom; dh = dw / ir }
      const dx = (SW - dw) * (focusX / 100)
      const dy = (SH - dh) * (focusY / 100) + SH * (offsetY / 100)
      o.fillStyle = "#fff"
      o.fillRect(0, 0, SW, SH)
      o.drawImage(img, dx, dy, dw, dh)
      let pix: Uint8ClampedArray
      try {
        pix = o.getImageData(0, 0, SW, SH).data
      } catch {
        setFallback(true)
        return false
      }
      const lum = new Float32Array(SW * SH)
      for (let i = 0; i < SW * SH; i++) {
        let l = (0.299 * pix[i * 4] + 0.587 * pix[i * 4 + 1] + 0.114 * pix[i * 4 + 2]) / 255
        l = (l - 0.5) * contrast + 0.5 + (brightness - 1) * 0.5
        lum[i] = l < 0 ? 0 : l > 1 ? 1 : l
      }

      // Place dots: dense where dark, sparse scatter where light
      const max = Math.round((W / dpr) * (H / dpr) * density)
      px = new Float32Array(max); py = new Float32Array(max)
      pd = new Float32Array(max); pph = new Float32Array(max)
      n = 0
      let tries = 0
      while (n < max && tries < max * 10) {
        tries++
        const x = Math.random() * W
        const y = Math.random() * H
        const si = Math.min(SH - 1, (y / s) | 0) * SW + Math.min(SW - 1, (x / s) | 0)
        const ex = x / W
        const fade = edgeFade > 0 ? smooth(Math.min(ex, 1 - ex) / (edgeFade / 100)) : 1
        const d = (1 - lum[si]) * fade
        if (Math.random() < d * d * 1.2 + 0.006 * fade) {
          px[n] = x; py[n] = y; pd[n] = d; pph[n] = Math.random() * 6.2832
          n++
        }
      }
      cell = 12 * dpr
      FW = Math.ceil(W / cell)
      FH = Math.ceil(H / cell)
      field = new Float32Array(FW * FH)
      ready = true
      return true
    }

    function splat() {
      if (pointer.lx === null) return
      const amt = Math.min(1, pointer.energy) * 0.22
      pointer.energy *= 0.6
      if (amt < 0.002) return
      const R = inkRadius * dpr
      const r2 = 2 * R * R
      const cx = pointer.x * dpr, cy = pointer.y * dpr
      const x0 = Math.max(0, Math.floor((cx - R * 2) / cell)), x1 = Math.min(FW - 1, Math.ceil((cx + R * 2) / cell))
      const y0 = Math.max(0, Math.floor((cy - R * 2) / cell)), y1 = Math.min(FH - 1, Math.ceil((cy + R * 2) / cell))
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const ddx = (gx + 0.5) * cell - cx, ddy = (gy + 0.5) * cell - cy
          const i = gy * FW + gx
          const nv = field[i] + Math.exp(-(ddx * ddx + ddy * ddy) / r2) * amt
          field[i] = nv > 1 ? 1 : nv
        }
      }
    }

    function draw(time: number) {
      if (!ready || !buf || !data32) return
      data32.fill(0)
      const decay = Math.pow(0.01, 1 / Math.max(0.2, inkFade) / 60)
      for (let i = 0; i < field.length; i++) field[i] *= decay
      splat()
      const sz = Math.max(1, Math.round(dotSize * dpr))
      const jit = shimmer * dpr
      const t = time * 0.001
      for (let i = 0; i < n; i++) {
        const d = pd[i]
        const fx = Math.min(FW - 1, (px[i] / cell) | 0)
        const fy = Math.min(FH - 1, (py[i] / cell) | 0)
        const k = field[fy * FW + fx]
        let x = px[i], y = py[i]
        if (jit > 0) {
          x += Math.sin(t * 2.3 + pph[i]) * jit
          y += Math.cos(t * 1.9 + pph[i] * 1.7) * jit
        }
        let a = 0.22 + 0.5 * d + k * inkStrength * (0.25 + d)
        if (a > 1) a = 1
        const a8 = (a * 255) | 0
        const s2 = k * d > 0.3 ? sz + 1 : sz
        const xi = x | 0, yi = y | 0
        for (let oy = 0; oy < s2; oy++) {
          const yy = yi + oy
          if (yy < 0 || yy >= H) continue
          const row = yy * W
          for (let ox = 0; ox < s2; ox++) {
            const xx = xi + ox
            if (xx < 0 || xx >= W) continue
            const idx = row + xx
            const ea = data32[idx] >>> 24
            const na = ea + ((a8 * (255 - ea)) >> 8)
            data32[idx] = ((na & 255) << 24) | colorBits
          }
        }
      }
      ctx!.putImageData(buf, 0, 0)
    }

    function loop(time: number) {
      if (!alive) return
      if (visible) draw(time)
      raf = requestAnimationFrame(loop)
    }

    function onMove(e: PointerEvent) {
      const r = wrap!.getBoundingClientRect()
      const x = e.clientX - r.left, y = e.clientY - r.top
      if (pointer.lx !== null && pointer.ly !== null) {
        pointer.energy = Math.min(1.5, pointer.energy + Math.hypot(x - pointer.lx, y - pointer.ly) / 60)
      }
      pointer.x = x; pointer.y = y; pointer.lx = x; pointer.ly = y
    }

    img.onload = () => {
      if (!alive || !build()) return
      if (reduce) { draw(0); return }
      raf = requestAnimationFrame(loop)
    }
    img.onerror = () => setFallback(true)
    img.src = src

    let rt: ReturnType<typeof setTimeout> | undefined
    const ro = new ResizeObserver(() => {
      clearTimeout(rt)
      rt = setTimeout(() => { if (build() && reduce) draw(0) }, 120)
    })
    ro.observe(wrap)
    const io = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true })
    io.observe(wrap)
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true })

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      clearTimeout(rt)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener("pointermove", onMove)
    }
  }, [src, dotColor, density, dotSize, contrast, brightness, focusX, focusY, offsetY, zoom, edgeFade, inkRadius, inkStrength, inkFade, shimmer])

  return (
    <div ref={wrapRef} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {fallback ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${focusX}% ${focusY}%`, filter: "grayscale(1) contrast(1.3)", mixBlendMode: "multiply", opacity: 0.6 }}
        />
      ) : (
        <canvas ref={canvasRef} role="img" aria-label={alt} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      )}
    </div>
  )
}
