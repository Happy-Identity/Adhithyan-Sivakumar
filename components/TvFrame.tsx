"use client"

import { useEffect, useRef } from "react"

/** CRT TV frame: crisp rounded screen corners, soft dark edges that bow in toward the corners, corner shading. */
export default function TvFrame() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current as HTMLCanvasElement
    if (!c) return
    const ctx = c.getContext('2d') as CanvasRenderingContext2D
    if (!ctx) return
    function draw() {
      const vw = innerWidth, vh = innerHeight;
      const q = 1 / Math.min(2, window.devicePixelRatio || 1);   // full resolution, so the corner curve is crisp
      const W = Math.ceil(vw / q), H = Math.ceil(vh / q);
      c.width = W; c.height = H;
      const phone = vw < 810;
      const s = Math.max(0.5, Math.min(1, vw / 1920));
      const R = (phone ? 30 : 40) * s;                 // screen corner radius
      const SOFT = 2.2;                                // just enough to anti-alias the curve
      const BOW_TOP = 9 * s, BOW_SIDE = 5 * s;         // CRT curvature: edges pull in toward the corners
      const A_SIDE = 0.33, T_SIDE = 8 * s;             // side edges: strength, falloff
      const A_TOP = phone ? 0.85 : 0.5, T_TOP = (phone ? 40 : 13) * s;  // top/bottom edges
      const CR = 150 * s;                              // corner shading reach
      const hw = vw / 2, hh = vh / 2;
      const img = ctx.createImageData(W, H), d = img.data;
      for (let j = 0; j < H; j++) {
        const y = (j + 0.5) * q, v = (y - hh) / hh, qy0 = Math.abs(y - hh) - (hh - R);
        for (let i = 0; i < W; i++) {
          const x = (i + 0.5) * q, u = (x - hw) / hw;
          const qx = Math.abs(x - hw) - (hw - R) + BOW_SIDE * v * v, qy = qy0 + BOW_TOP * u * u;
          // signed distance to the rounded screen edge (positive = inside the screen)
          const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
          const din = R - (Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0));
          // how much the nearest edge is a top/bottom edge (1) or a side edge (0)
          let wy: number;
          if (qx > 0 && qy > 0) wy = qy / (qx + qy); else wy = qy > qx ? 1 : 0;
          const A = A_SIDE + (A_TOP - A_SIDE) * wy, T = T_SIDE + (T_TOP - T_SIDE) * wy;
          const edge = din >= 0 ? A * Math.exp(-din / T) : A + (1 - A) * Math.min(1, -din / SOFT);
          const dx = Math.min(x, vw - x), dy = Math.min(y, vh - y);
          const corner = 0.5 * Math.exp(-Math.pow(Math.hypot(dx, dy) / CR, 1.6));
          const a = 1 - (1 - edge) * (1 - corner);
          d[(j * W + i) * 4 + 3] = a * 255 | 0;
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    let t: ReturnType<typeof setTimeout> | undefined
    draw()
    const onResize = () => { clearTimeout(t); t = setTimeout(draw, 120) }
    window.addEventListener('resize', onResize)
    return () => { clearTimeout(t); window.removeEventListener('resize', onResize) }
  }, [])
  return <canvas ref={ref} className="tv" aria-hidden="true" />
}
