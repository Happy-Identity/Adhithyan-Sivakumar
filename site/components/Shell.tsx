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
          if (pair && ow?.__ptReset) { ow.__ptReset(); o.mode = 'embed'; o.dirty = false } else o.dirty = true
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
      const o = frames[active], fromHome = active === 'home'
      // reference: the old screen leans in a touch and is gone in a blink; the new one lands from very close,
      // out of focus and split into red / yellow fringes, and settles in under a second
      if (fromHome) o?.el.animate([{ transform: 'none' }, { transform: 'scale(1.08)' }],   // stays under the new one as it fades in
        { duration: 420, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' })
      else o?.el.animate([{ transform: 'none', filter: 'none', opacity: 1 }, { transform: 'scale(1.45)', filter: 'blur(18px) saturate(1.25)', opacity: 0 }],
        { duration: 550, easing: 'cubic-bezier(.55,0,.75,.25)', fill: 'forwards' })
      land(f.el, fromHome ? 130 : 100)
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
