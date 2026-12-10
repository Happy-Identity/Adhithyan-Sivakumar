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

  // the styles live in transitions.css, linked in each page's <head> (the opt-in must be there from the start)

  // arriving on Contacts after the About morph: the portrait is already in place; its frame draws in,
  // then the links ink in and the rest of the page fades up (as in the reference)
  let arrive = null;
  try { arrive = sessionStorage.getItem('pt-arrive'); sessionStorage.removeItem('pt-arrive'); } catch (e) {}
  if (arrive === 'from-contact' && here === 'about.html' && !reduce) {
    try { window.__ptBox = JSON.parse(sessionStorage.getItem('pt-box')); } catch (e) {}
    if (window.__ptBox) { window.__ptArriveFrom = 'contact'; document.documentElement.classList.add('pt-from-contact'); }
  }
  if (arrive === 'from-about' && here === 'index.html' && !reduce) {
    document.documentElement.classList.add('pt-arrive');
    const start = () => {
      const de = document.documentElement;
      setTimeout(() => de.classList.add('pt-arrive-frame'), 60);
      setTimeout(() => document.querySelectorAll('.social a').forEach((el, i) => { el.style.opacity = '0'; de.classList.add('pt-arrive-links'); inkOut(el, i * 60, 520, true); }), 260);
      setTimeout(() => de.classList.add('pt-arrive-rest'), 420);
      setTimeout(() => de.classList.remove('pt-arrive', 'pt-arrive-frame', 'pt-arrive-links', 'pt-arrive-rest'), 1600);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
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

  // run the leaving animation, then change page
  let leaving = false;
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.hash && page(url.href) === here) return;
    const to = page(url.href);
    if (!/^(index|about|portfolio|privacy)\.html$/.test(to) || to === here) return;
    if (!document.startViewTransition && !('onpagereveal' in window)) return;   // no transitions here: plain link
    e.preventDefault();
    if (leaving) return; leaving = true;
    const go = () => { location.href = url.href; };
    if (reduce) return go();
    const els = textToDissolve();
    if (here === 'about.html' && to === 'index.html' && window.__morphToContact) {
      els.forEach((el, i) => inkOut(el, i * 15, 240));          // the reference blobs the text away first (~0.25 s)
      setTimeout(() => window.__morphToContact().then(ok => {
        if (ok) { try { sessionStorage.setItem('pt-arrive', 'from-about'); } catch (e) {} go(); }
        else setTimeout(go, 120);
      }), 230);
      return;
    }
    if (here === 'index.html' && to === 'about.html') {      // Contacts -> About: links blob away, the frame and form fade, then About grows the strip back
      const pr = document.getElementById('portrait'), sp = document.getElementById('stipple');
      if (pr) {
        const r = pr.getBoundingClientRect(), m = sp ? new DOMMatrixReadOnly(getComputedStyle(sp).transform) : null;
        try {
          sessionStorage.setItem('pt-box', JSON.stringify({ L: r.left, T: r.top, W: r.width, H: r.height, s: m && m.a > 0 ? m.a : 1, vw: innerWidth, vh: innerHeight }));
          if (r.bottom > 0 && r.top < innerHeight) sessionStorage.setItem('pt-arrive', 'from-contact');
        } catch (e) {}
      }
      document.documentElement.classList.add('pt-leave');
      els.forEach((el, i) => inkOut(el, i * 25, 230));
      setTimeout(go, 280);
      return;
    }
    els.forEach((el, i) => inkOut(el, i * 40, 380));
    setTimeout(go, els.length ? 380 + Math.min(els.length, 6) * 40 : 0);
  });
  // coming back with the browser's Back button: put everything as it was
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    leaving = false;
    touched.splice(0).forEach(el => { el.style.filter = ''; el.style.opacity = ''; });
    document.documentElement.classList.remove('pt-leave');
    if (window.__restoreMorph) window.__restoreMorph();
  });
})();
