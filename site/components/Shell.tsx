'use client'
/* The whole site is this one page. Each screen (Contacts, About, Portfolio, Privacy) is kept live in its own
   frame; moving between them is an animation from one live screen into the next, so nothing ever reloads.
   The screens' own code (public/p/*.html) runs as it always has; transitions.js inside each one talks to this
   shell through window.__shell. */
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

type Key = 'home' | 'index' | 'about' | 'portfolio' | 'privacy'
type Mode = 'normal' | 'embed'
type Frame = { el: HTMLIFrameElement; mode: Mode; loaded: boolean; dirty: boolean; waiters: (() => void)[] }
type W = Window & Record<string, any>

const KEYS: Key[] = ['home', 'index', 'about', 'portfolio', 'privacy']
const ROUTE: Record<Key, string> = { home: '/', index: '/contacts/', about: '/about/', portfolio: '/portfolio/', privacy: '/privacy/' }   // 'index' is the Contacts screen
const BASE = process.env.NEXT_PUBLIC_BASE || ''
const keyOf = (path: string): Key => {
  const seg = path.replace(/\/+$/, '').split('/').pop() || ''
  if (seg === 'contacts') return 'index'
  return (['about', 'portfolio', 'privacy'] as string[]).includes(seg) ? (seg as Key) : 'home'
}

export default function Shell() {
  const pathname = usePathname()
  const router = useRouter()
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<{ navigate: (k: Key, hash?: string) => void; active: () => Key } | null>(null)

  useEffect(() => {
    const root = host.current!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const frames: Partial<Record<Key, Frame>> = {}
    let active: Key = keyOf(pathname || '/')
    let busy = false, prepT: number | undefined, n = 0
    const pointer = (window as W).__shell?.pointer

    // the other half of the About <-> Contacts pair waits in the state the morph needs; the rest wait normally
    const want = (k: Key): Mode => (active === 'about' && k === 'index') || (active === 'index' && k === 'about') ? 'embed' : 'normal'
    const url = (k: Key, mode: Mode, hidden: boolean, hash = '') =>
      `${BASE}/p/${k}.html?v=${process.env.NEXT_PUBLIC_BUILD || ''}&shell=1${mode === 'embed' ? '&embed=1' : ''}${hidden ? '&hidden=1' : ''}&n=${++n}${hash}`
    const place = (el: HTMLIFrameElement, on: boolean, z = on ? 2 : 1) => {
      el.style.zIndex = String(z); el.style.opacity = on ? '1' : '0'
      el.style.pointerEvents = on ? 'auto' : 'none'; el.setAttribute('aria-hidden', on ? 'false' : 'true')
      el.tabIndex = on ? 0 : -1
    }
    // a fresh frame each time (never re-navigating an old one): the browser's Back button then has no old
    // frame states to bring back, and no extra history steps appear
    function load(k: Key, mode: Mode, hidden: boolean, hash = '') {
      const old = frames[k]
      const el = document.createElement('iframe')
      el.className = 'screen'; el.name = `screen-${k}-${++n}-${Date.now().toString(36)}`
      el.title = k === 'index' ? 'Contacts' : k[0].toUpperCase() + k.slice(1)
      el.setAttribute('allow', 'autoplay; fullscreen; microphone; camera')
      const f: Frame = frames[k] = { el, mode, loaded: false, dirty: false, waiters: [] }
      el.addEventListener('load', () => { if (f.loaded) return; f.loaded = true; f.waiters.splice(0).forEach(w => w()) })
      place(el, !hidden)
      el.src = url(k, mode, hidden, hash)
      root.appendChild(el)
      if (old) { old.waiters.splice(0).forEach(w => w()); old.el.remove() }
      return f
    }
    const ready = (f: Frame) => new Promise<void>(res => f.loaded ? res() : f.waiters.push(res))
    const win = (k: Key) => frames[k]?.el.contentWindow as W | null | undefined

    // get every other screen ready, one at a time, so loading never competes with an animation
    function prepare() {
      clearTimeout(prepT)
      const order = KEYS.filter(k => k !== active).sort((a, b) => (want(b) === 'embed' ? 1 : 0) - (want(a) === 'embed' ? 1 : 0))
      const next = () => {
        if (busy) { prepT = window.setTimeout(next, 600); return }
        const k = order.shift(); if (!k) return
        const f = frames[k]
        if (f && !f.dirty && f.mode === want(k)) return next()
        ready(load(k, want(k), true)).then(() => { prepT = window.setTimeout(next, 700) })
      }
      next()
    }

    // put screen k in front: it is already showing exactly what the old one ended on
    function show(k: Key, opt: { hash?: string; holdOld?: number } = {}) {
      const t = frames[k]; if (!t) return
      const from = active, o = frames[from]
      active = k
      place(t.el, true, 3)
      const w = win(k)
      w?.__shellActivate?.()
      const p = (window as W).__shell.pointer
      if (p && w) try {          // the cursor carries on from where it was
        const ev = new (w as any).PointerEvent('pointermove', { clientX: p.x, clientY: p.y, pointerType: p.type || 'mouse', bubbles: true })
        w.document.dispatchEvent(ev)
      } catch {}
      try { document.title = t.el.contentDocument!.title } catch {}
      try { w?.focus() } catch {}
      router.push(ROUTE[k] + (opt.hash || ''), { scroll: false })
      const retire = () => {
        if (o && from !== k) {
          place(o.el, false); o.el.getAnimations().forEach(a => a.cancel())
          const ow = win(from)
          ow?.__shellSleep?.()
          // About <-> Contacts: keep the screen we left and reset it, so the move back is ready at once
          const pair = (from === 'about' && k === 'index') || (from === 'index' && k === 'about')
          const hp = (from === 'home' && k === 'portfolio') || (from === 'portfolio' && k === 'home')
          if (pair && ow?.__ptReset) { ow.__ptReset(); o.mode = 'embed'; o.dirty = false } else if (hp) { ow?.__ptLeft?.(); o.dirty = false } else o.dirty = true
        }
        place(t.el, true, 2); t.el.getAnimations().forEach(a => a.cancel())
        busy = false
        prepT = window.setTimeout(prepare, 1200)
      }
      if (opt.holdOld) setTimeout(retire, opt.holdOld)
      else requestAnimationFrame(() => requestAnimationFrame(retire))
    }

    // the landing: scale from ~2x to 1, blur and colour fringes fall away (an SVG filter on the frame)
    function caFilter() {
      if (document.getElementById('pt-ca')) return
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg')
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute'
      svg.innerHTML = `<filter id="pt-ca" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceGraphic" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
        <feOffset id="pt-ca-r" in="r" dx="0" dy="0" result="ro"/>
        <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
        <feOffset id="pt-ca-g" in="g" dx="0" dy="0" result="go"/>
        <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
        <feOffset id="pt-ca-b" in="b" dx="0" dy="0" result="bo"/>
        <feComposite in="ro" in2="go" operator="arithmetic" k2="1" k3="1" result="rg"/>
        <feComposite in="rg" in2="bo" operator="arithmetic" k2="1" k3="1"/>
      </filter>`
      document.body.appendChild(svg)
    }
    function land(el: HTMLIFrameElement, delay: number) {
      caFilter()
      const R = document.getElementById('pt-ca-r'), G = document.getElementById('pt-ca-g'), B = document.getElementById('pt-ca-b')
      const off = (n: Element | null, d: number) => { n?.setAttribute('dx', String(d)); n?.setAttribute('dy', String(d * .55)) }
      const D = 820, t0 = performance.now() + delay
      const step = (now: number) => {
        const t = Math.max(0, now - t0), p = Math.min(1, t / D), e = 1 - Math.pow(1 - p, 4), q = 1 - e
        const ca = 20 * q * Math.min(1, t / 120)
        off(R, ca); off(G, -ca * .35); off(B, -ca)
        el.style.transform = `scale(${1 + 1.1 * q})`
        el.style.opacity = String(Math.min(1, t / 140))
        el.style.filter = p < 1 ? `blur(${(10 * Math.pow(q, 1.5)).toFixed(2)}px)` : ''   // the SVG colour-split filter made this stutter: plain blur only
        if (p < 1) requestAnimationFrame(step); else { el.style.transform = ''; el.style.opacity = '1' }
      }
      el.style.opacity = '0'
      requestAnimationFrame(step)
    }

    // any other change of screen: the old one flies toward you, the new one lands from close up
    async function fly(k: Key, hash = '') {
      if (k === active) return
      busy = true
      let f = frames[k]
      if (!f || f.dirty || f.mode !== 'normal') f = load(k, 'normal', true, hash)
      await ready(f)
      const w = win(k)
      w?.__shellWake?.()
      if (hash && w) try { w.location.replace(w.location.pathname + w.location.search + hash) } catch {}
      if (reduce) return show(k, { hash })
      const o = frames[active], from = active
      if ((from === 'home' && k === 'about') || (from === 'about' && k === 'home')) {
        // reference (00-31 video): the camera pulls back a touch, then flies into his face and lands on the About
        // close-up; back from About it flies out of his face to the whole room and the words blob in again
        const fwd = from === 'home', oe = o?.el, ne = f.el
        const hw = (fwd ? win('home') : w) as any
        const face: number[] = hw?.__homeFace?.() || [.6, .4]
        const io = (x: number) => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
        const cl = (x: number) => Math.min(1, Math.max(0, x))
        const t0 = performance.now(), END = fwd ? 1950 : 1700
        ne.style.opacity = '0'
        if (!fwd) hw?.__homeWords?.(false)
        let wordsIn = false
        const step = (now: number) => {
          const t = now - t0
          if (fwd) {
            const z = t < 650 ? 1 - .1 * io(cl(t / 650)) : .9 + 2.5 * Math.pow(cl((t - 650) / 700), 3)
            hw?.__homeZoom?.(z, face)
            if (oe) oe.style.filter = `blur(${(10 * cl((t - 1050) / 300)).toFixed(2)}px)`
            const q = cl((t - 1050) / 900), e = 1 - Math.pow(1 - q, 3)
            ne.style.opacity = String(cl((t - 1050) / 250))
            ne.style.transform = q < 1 ? `scale(${(1.3 - .3 * e).toFixed(4)})` : ''
            ne.style.filter = q < 1 ? `blur(${(10 * Math.pow(1 - e, 1.5)).toFixed(2)}px)` : ''
          } else {
            const z = t < 900 ? 3.4 - 2.5 * (1 - Math.pow(1 - cl(t / 900), 3)) : .9 + .1 * io(cl((t - 900) / 600))
            hw?.__homeZoom?.(z, face)
            ne.style.opacity = String(cl(t / 250))
            ne.style.filter = t < 500 ? `blur(${(10 * (1 - t / 500)).toFixed(2)}px)` : ''
            if (oe) { oe.style.transform = `scale(${(1 + .15 * cl(t / 300)).toFixed(4)})`; oe.style.filter = `blur(${(10 * cl(t / 300)).toFixed(2)}px)` }
            if (!wordsIn && t > 1250) { wordsIn = true; hw?.__homeWords?.(true) }
          }
          if (t < END) requestAnimationFrame(step)
          else {
            hw?.__homeZoom?.(1); if (!wordsIn && !fwd) hw?.__homeWords?.(true)
            ne.style.transform = ''; ne.style.filter = ''; ne.style.opacity = '1'
            if (oe) { oe.style.transform = ''; oe.style.filter = '' }
          }
        }
        requestAnimationFrame(step)
        show(k, { hash, holdOld: END + 40 })
        return
      }
      if ((from === 'home' && k === 'portfolio') || (from === 'portfolio' && k === 'home')) {
        // reference (23-42 video): one camera move between two layers. Forward, Home pulls back a little and
        // blurs, then Portfolio arrives from very close and settles; back to Home (the name, top left) is the
        // same move in reverse: Portfolio rushes toward you, Home comes in slightly small and grows to fit.
        const fwd = from === 'home'
        const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
        const out = fwd ? { s: .92, b: 7, d: 380 } : { s: 2.1, b: 16, d: 560 }
        const inn = fwd ? { s: 1.9, b: 14, d: 640, at: 300 } : { s: .86, b: 10, d: 720, at: 430 }
        const t0 = performance.now(), oe = o?.el, ne = f.el
        const hw = (fwd ? win('home') : w) as any          // Home zooms itself from the inside: no iframe edge ever shows
        const pw = (fwd ? w : win('portfolio')) as any     // Portfolio zooms its own wall (sharp cards, bend, colour split)
        const scaleEl = (el: HTMLIFrameElement, isHome: boolean, z: number) => {
          if (isHome && hw?.__homeZoom) { hw.__homeZoom(z); return }
          if (!isHome && pw?.__wallZoom && pw.__wallZoom(z)) { el.style.transform = ''; return }
          el.style.transform = z === 1 ? '' : `scale(${z})`
        }
        ne.style.opacity = '0'
        const step = (now: number) => {
          const t = now - t0
          if (oe) {   // the screen we leave: eases in, keeps going under the new one
            const p = Math.min(1, t / out.d), e = fwd ? ease(p * .5) * 2 : p * p * (1.6 - .6 * p)   // back: the cards visibly rush at you
            scaleEl(oe, fwd, 1 + (out.s - 1) * e); oe.style.filter = `blur(${(out.b * e).toFixed(2)}px)`
          }
          const q = Math.max(0, t - inn.at), p2 = Math.min(1, q / inn.d), e2 = 1 - Math.pow(1 - p2, 3.2)
          ne.style.opacity = String(Math.min(1, q / (fwd ? 110 : 170)))
          scaleEl(ne, !fwd, p2 < 1 ? inn.s + (1 - inn.s) * e2 : 1)
          ne.style.filter = p2 < 1 ? `blur(${(inn.b * Math.pow(1 - e2, 1.4)).toFixed(2)}px)` : ''
          if (p2 < 1) requestAnimationFrame(step)
          else { scaleEl(ne, !fwd, 1); ne.style.filter = ''; ne.style.opacity = '1'; if (oe) { scaleEl(oe, fwd, 1); oe.style.filter = '' } }
        }
        requestAnimationFrame(step)
        show(k, { hash, holdOld: inn.at + inn.d + 40 })
        return
      }
      o?.el.animate([{ transform: 'none', filter: 'none', opacity: 1 }, { transform: 'scale(1.45)', filter: 'blur(18px) saturate(1.25)', opacity: 0 }],
        { duration: 550, easing: 'cubic-bezier(.55,0,.75,.25)', fill: 'forwards' })
      land(f.el, 100)
      show(k, { hash, holdOld: 960 })
    }

    ;(window as W).__shell = {
      pointer,
      win: (k: Key, mode?: Mode) => { const f = frames[k]; return f && f.loaded && !f.dirty && (!mode || f.mode === mode) ? win(k) : null },
      wake: (k: Key) => { busy = true; win(k)?.__shellWake?.() },
      show: (k: Key) => show(k),
      fly: (k: Key, hash?: string) => { fly(k, hash) },
    }
    api.current = {
      active: () => active,
      navigate: (k, hash) => {     // Back / Forward: run the same leaving animation as a click
        const w = win(active)
        if (w?.__ptGo) w.__ptGo(k, hash); else fly(k, hash)
      },
    }

    const first = load(active, 'normal', false, location.hash)
    ready(first).then(() => { prepT = window.setTimeout(prepare, 1500) })
    return () => { clearTimeout(prepT); root.innerHTML = '' }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // the address changed without us (Back / Forward buttons)
  useEffect(() => {
    const a = api.current; if (!a) return
    const k = keyOf(pathname || '/')
    if (k !== a.active()) a.navigate(k, location.hash)
  }, [pathname])

  return <div ref={host} className="shell" />
}
