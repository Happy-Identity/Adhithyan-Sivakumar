/* Page-to-page transitions, matched to the reference recording:
   - to or from Portfolio: the old page flies toward you (zooms in, blurs, fades) and the new one lands from close up
   - About <-> Contacts: the text dissolves into ink blobs, the colour half turns to dots, and the face itself
     shrinks into the contact page's portrait strip (and grows back the other way)
   Uses cross-document View Transitions (Chrome, Edge, Safari 18.2+); other browsers simply change page. */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = u => {
    const p = new URL(u, location.href).pathname.split('/').pop() || 'index.html';
    return p === '' ? 'index.html' : p;
  };
  const here = page(location.href);

  /* Inside the Next.js app (one page that never reloads), each screen lives in its own frame and the app
     hands over from one to the next. A waiting frame sleeps: its animation loops are held until it is shown. */
  const qs = new URLSearchParams(location.search);
  let shell = null;
  try { if (qs.has('shell') && window.parent !== window && window.parent.__shell) shell = window.parent.__shell; } catch (e) {}
  if (shell) {
    document.documentElement.classList.add('pt-shell');
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    let held = new Map(), hid = -1;
    window.__shellHidden = qs.has('hidden');
    window.requestAnimationFrame = cb => { if (window.__shellHidden) { const id = hid--; held.set(id, cb); return id; } return raf(cb); };
    window.cancelAnimationFrame = id => { if (id < 0) held.delete(id); else caf(id); };
    window.__shellWake = () => { if (!window.__shellHidden) return; window.__shellHidden = false; const h = [...held.values()]; held = new Map(); h.forEach(cb => raf(cb)); };
    window.__shellSleep = () => { window.__shellHidden = true; };
    window.__shellActivate = () => { window.__shellWake(); window.__ptEmbed = false; document.documentElement.classList.remove('pt-embed'); };
    addEventListener('pointermove', e => { shell.pointer = { x: e.clientX, y: e.clientY, type: e.pointerType }; }, { passive: true });
  }

  // the styles live in transitions.css, linked in each page's <head> (the opt-in must be there from the start)

  /* Smoothness: About and Contacts each keep the other page ready in a hidden frame. A click animates straight
     into that ready page (nothing reloads mid-move); only when the move has finished does the address change,
     and the browser swaps two identical pictures. */
  const embed = new URLSearchParams(location.search).has('embed');
  if (embed) {
    window.__ptEmbed = true;
    document.documentElement.classList.add('pt-embed');
    if (here === 'about.html') window.__ptArriveFrom = 'contact';          // text waits for the grow-back
    if (here === 'index.html') document.documentElement.classList.add('pt-arrive');   // frame and links wait for the morph
  }
  let settled = null;
  try { settled = sessionStorage.getItem('pt-settled'); sessionStorage.removeItem('pt-settled'); } catch (e) {}
  if (settled === here) { window.__ptSettled = true; document.documentElement.classList.add('pt-settled'); }

  // arriving on Contacts after the About morph: the portrait is already in place; its frame draws in,
  // then the links ink in and the rest of the page fades up (as in the reference)
  let arrive = null;
  try { arrive = sessionStorage.getItem('pt-arrive'); sessionStorage.removeItem('pt-arrive'); } catch (e) {}
  if (arrive === 'from-contact' && here === 'about.html' && !reduce) {
    try { window.__ptBox = JSON.parse(sessionStorage.getItem('pt-box')); } catch (e) {}
    if (window.__ptBox) { window.__ptArriveFrom = 'contact'; document.documentElement.classList.add('pt-from-contact'); }
  }
  const arriveContact = () => {
    const de = document.documentElement;
      setTimeout(() => de.classList.add('pt-arrive-frame'), 60);
      setTimeout(() => document.querySelectorAll('.social a').forEach((el, i) => { el.style.opacity = '0'; de.classList.add('pt-arrive-links'); inkOut(el, i * 60, 520, true); }), 260);
      setTimeout(() => de.classList.add('pt-arrive-rest'), 420);
      setTimeout(() => de.classList.remove('pt-arrive', 'pt-arrive-frame', 'pt-arrive-links', 'pt-arrive-rest'), 1600);
  };
  if ((embed || shell) && here === 'index.html') window.__ptArrive = () => { document.documentElement.classList.add('pt-arrive'); arriveContact(); };
  if (arrive === 'from-about' && here === 'index.html' && !reduce) {
    document.documentElement.classList.add('pt-arrive');
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arriveContact); else arriveContact();
  }

  // which kind of transition: set on the arriving page (it owns the animation) and on the leaving one
  const kind = (from, to) => {
    const pair = [from, to].sort().join('|');
    if (pair === 'about.html|index.html') return ['pt-morph', to === 'index.html' ? 'pt-to-contact' : 'pt-to-about'];
    return [];
  };
  const mark = (vt, cls) => {
    if (!vt || !cls.length) return;
    document.documentElement.classList.add(...cls);
    vt.finished.finally(() => document.documentElement.classList.remove(...cls));
  };
  addEventListener('pagereveal', e => {
    if (!e.viewTransition) return;
    const from = navigation && navigation.activation && navigation.activation.from ? page(navigation.activation.from.url) : null;
    if (from) mark(e.viewTransition, kind(from, here));
  });
  addEventListener('pageswap', e => {
    if (!e.viewTransition || !e.activation || !e.activation.entry) return;
    mark(e.viewTransition, kind(here, page(e.activation.entry.url)));
  });

  // text dissolving into ink blobs (the reverse of the arrival reveal)
  const svgNS = 'http://www.w3.org/2000/svg';
  let defs = null, fid = 0;
  const touched = [];
  function inkOut(el, delay, dur, back) {
    if (!defs) {
      defs = document.createElementNS(svgNS, 'svg');
      defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.style.position = 'absolute';
      document.body.appendChild(defs);
    }
    const f = document.createElementNS(svgNS, 'filter'); f.id = 'ptout' + (fid++);
    f.setAttribute('x', '-10%'); f.setAttribute('y', '-60%'); f.setAttribute('width', '120%'); f.setAttribute('height', '220%');
    f.innerHTML = '<feGaussianBlur in="SourceGraphic" stdDeviation="0"/><feComponentTransfer><feFuncA type="linear" slope="1" intercept="0"/></feComponentTransfer>';
    defs.appendChild(f);
    const blur = f.firstChild, fa = f.lastChild.firstChild, big = el.matches('h1, h2, .social a') ? 1.6 : 1;
    el.style.filter = 'url(#' + f.id + ')'; touched.push(el);
    const t0 = performance.now() + delay;
    const step = t => {
      let p = Math.min(1, Math.max(0, (t - t0) / dur)); const done = p >= 1; if (back) p = 1 - p;
      const q = back ? Math.pow(p, 2.2) : Math.pow(p, 1.4), k = 15 * q;
      blur.setAttribute('stdDeviation', (8 * big * q).toFixed(2) + ' ' + (2 * big * q).toFixed(2));
      fa.setAttribute('slope', (1 + k).toFixed(3)); fa.setAttribute('intercept', (-0.38 * k).toFixed(3));
      el.style.opacity = (p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1).toFixed(3);
      if (!done) requestAnimationFrame(step); else if (back) { el.style.filter = ''; el.style.opacity = ''; f.remove(); }
    };
    requestAnimationFrame(step);
  }
  const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
  const textToDissolve = () => {
    if (here === 'about.html') return [...document.querySelectorAll('main h1, main h2, main h3, main p, .hero h1, .hero p, .figure, .industries, .sec-head')].filter(visible);
    if (here === 'index.html' || here === '') return [...document.querySelectorAll('.social a, .meta')].filter(visible);
    return [];
  };

  // the other page, ready and waiting
  let ready = null, readyFor = null;
  function preload() {
    if (shell || embed || reduce || !('onpagereveal' in window)) return;
    const target = here === 'about.html' ? 'index.html' : here === 'index.html' ? 'about.html' : null;
    if (!target) return;
    if (ready) ready.remove();
    const f = document.createElement('iframe');
    f.className = 'pt-ready'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.src = target + '?embed=1';
    f.onload = () => setTimeout(() => {
      readyFor = target; window.__ptReady = f;
      if (here === 'about.html' && window.__setContactBox) {       // where the Contacts strip sits, for the morph
        try {
          const d = f.contentDocument, el = d.getElementById('portrait'), st = d.getElementById('stipple');
          const r = el.getBoundingClientRect(), m = st ? new DOMMatrixReadOnly(f.contentWindow.getComputedStyle(st).transform) : null;
          window.__setContactBox({ L: r.left, T: r.top, W: r.width, H: r.height, s: m && m.a > 0 ? m.a : 1, vw: innerWidth, vh: innerHeight });
        } catch (e) {}
      }
    }, 900);
    document.body.appendChild(f); ready = f; readyFor = null;
  }
  if (!embed && !shell) {
    const kick = () => setTimeout(preload, 1200);
    if (document.readyState === 'complete') kick(); else addEventListener('load', kick);
    let rt; addEventListener('resize', () => { clearTimeout(rt); readyFor = null; rt = setTimeout(preload, 900); });
  }
  const showReady = () => { ready.classList.add('is-on'); document.documentElement.classList.add('pt-showing'); };
  const settleAndGo = (to, href) => {
    try { sessionStorage.setItem('pt-settled', to); } catch (e) {}
    location.href = href;
  };
  const nextFrames = (w, n, cb) => n ? w.requestAnimationFrame(() => nextFrames(w, n - 1, cb)) : cb();

  // run the leaving animation, then change page (or, inside the app, hand over to the next screen)
  let leaving = false;
  window.__ptLeft = () => { leaving = false; };   // Home and Portfolio stay alive between moves: ready to leave again
  /* Inside the app the About and Contacts screens are kept (never reloaded), so they are ready the instant you
     click back. After you leave one, put it back in the state the next move starts from. */
  window.__ptReset = () => {
    leaving = false;
    document.documentElement.classList.remove('pt-leave', 'pt-showing', 'pt-arrive', 'pt-arrive-frame', 'pt-arrive-links', 'pt-arrive-rest');
    const gone = touched.splice(0).filter((el, i, a) => a.indexOf(el) === i);
    if (here === 'about.html') {            // the text waits for the grow-back, then inks in again
      gone.forEach(el => { el.style.opacity = '0'; });
      window.__ptAfterMorph = () => gone.forEach((el, i) => inkOut(el, i * 40, 520, true));
    } else {                                // Contacts: everything but the portrait waits, exactly as on the first visit
      document.documentElement.classList.add('pt-arrive');
      gone.forEach(el => { el.style.filter = ''; el.style.opacity = ''; });
    }
  };
  const keyOf = p => p.replace(/\.html$/, '');
  const boxIn = w => {                     // where the Contacts portrait strip sits in that window
    try {
      const d = w.document, el = d.getElementById('portrait'), st = d.getElementById('stipple');
      const r = el.getBoundingClientRect(), m = st ? new DOMMatrixReadOnly(w.getComputedStyle(st).transform) : null;
      return { L: r.left, T: r.top, W: r.width, H: r.height, s: m && m.a > 0 ? m.a : 1, vw: innerWidth, vh: innerHeight };
    } catch (e) { return null; }
  };
  function leave(to, href, hash) {
    if (leaving) return; leaving = true;
    const go = shell ? () => shell.fly(keyOf(to), hash) : () => { location.href = href; };
    if (reduce) return go();
    const els = textToDissolve();

    if (shell) {
      const fw = shell.win(keyOf(to), 'embed');
      if ((here === 'home.html' && to === 'portfolio.html') || (here === 'portfolio.html' && to === 'home.html')) return go();   // reference: no text melt, one camera move
      if (here === 'about.html' && to === 'index.html' && window.__morphToContact && fw && fw.__ptArrive && scrollY < innerHeight * 0.5) {
        setTimeout(() => shell.wake('index'), 760);             // Contacts starts drawing near the end of the move, not during it
        if (window.__ptSmooth) window.__ptSmooth(true, 0.18);   // reference: the dots first smooth out into a grey photo
        els.forEach((el, i) => inkOut(el, 120 + i * 8, 200));   // then the text blobs away (~0.2 s)
        setTimeout(() => window.__morphToContact({ box: boxIn(fw) || undefined }).then(ok => {
          if (!ok) { leaving = false; return go(); }
          fw.__ptArrive();                                      // the strip is now exactly where Contacts has it
          shell.show('index');
        }), 330);
        return;
      }
      if (here === 'index.html' && to === 'about.html' && fw && fw.__ptEnter) {
        const box = boxIn(window);
        if (box && box.T + box.H > 0 && box.T < innerHeight) {
          shell.wake('about');
          document.documentElement.classList.add('pt-leave');
          els.forEach((el, i) => inkOut(el, i * 25, 300));
          setTimeout(() => {
            fw.__ptEnter(box);                                  // About takes the strip's place…
            nextFrames(fw, 2, () => shell.show('about'));       // …and grows from it, on top
          }, 300);
          return;
        }
      }
      els.forEach((el, i) => inkOut(el, i * 40, 380));
      setTimeout(go, els.length ? 380 + Math.min(els.length, 6) * 40 : 0);
      return;
    }

    const fw = ready && readyFor === to ? ready.contentWindow : null;
    if (here === 'about.html' && to === 'index.html' && window.__morphToContact && fw && fw.__ptArrive && scrollY < innerHeight * 0.5) {
      els.forEach((el, i) => inkOut(el, i * 20, 300));
      setTimeout(() => window.__morphToContact().then(ok => {
        if (!ok) return go();
        showReady(); fw.__ptArrive();
        setTimeout(() => settleAndGo(to, href), 1700);
      }), 260);
      return;
    }
    if (here === 'index.html' && to === 'about.html' && fw && fw.__ptEnter) {
      const box = boxIn(window);
      if (box && box.T + box.H > 0 && box.T < innerHeight) {
        document.documentElement.classList.add('pt-leave');
        els.forEach((el, i) => inkOut(el, i * 25, 300));
        setTimeout(() => {
          fw.__ptEnter(box);
          nextFrames(fw, 2, () => { showReady(); setTimeout(() => settleAndGo(to, href), 2400); });
        }, 300);
        return;
      }
    }
    if (here === 'about.html' && to === 'index.html' && window.__morphToContact) {
      els.forEach((el, i) => inkOut(el, i * 15, 240));
      setTimeout(() => window.__morphToContact().then(ok => {
        if (ok) { try { sessionStorage.setItem('pt-arrive', 'from-about'); } catch (e) {} go(); }
        else setTimeout(go, 120);
      }), 230);
      return;
    }
    if (here === 'index.html' && to === 'about.html') {
      const box = boxIn(window);
      if (box) try {
        sessionStorage.setItem('pt-box', JSON.stringify(box));
        if (box.T + box.H > 0 && box.T < innerHeight) sessionStorage.setItem('pt-arrive', 'from-contact');
      } catch (e) {}
      document.documentElement.classList.add('pt-leave');
      els.forEach((el, i) => inkOut(el, i * 25, 230));
      setTimeout(go, 280);
      return;
    }
    els.forEach((el, i) => inkOut(el, i * 40, 380));
    setTimeout(go, els.length ? 380 + Math.min(els.length, 6) * 40 : 0);
  }
  window.__ptGo = (k, hash) => leave(k + '.html', k + '.html' + (hash || ''), hash || '');   // Back / Forward in the app

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.hash && page(url.href) === here) return;
    const to = page(url.href);
    if (!/^(home|index|about|portfolio|privacy)\.html$/.test(to) || to === here) return;
    if (!shell && !document.startViewTransition && !('onpagereveal' in window)) return;   // no transitions here: plain link
    e.preventDefault();
    leave(to, url.href, url.hash);
  });
  // coming back with the browser's Back button: put everything as it was
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    leaving = false;
    touched.splice(0).forEach(el => { el.style.filter = ''; el.style.opacity = ''; });
    document.documentElement.classList.remove('pt-leave', 'pt-showing');
    if (ready) ready.classList.remove('is-on');
    if (window.__restoreMorph) window.__restoreMorph();
  });
})();
