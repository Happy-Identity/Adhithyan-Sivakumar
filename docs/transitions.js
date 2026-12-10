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
  function inkOut(el, delay, dur) {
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
      const p = Math.min(1, Math.max(0, (t - t0) / dur)), q = Math.pow(p, 1.4), k = 15 * q;
      blur.setAttribute('stdDeviation', (8 * big * q).toFixed(2) + ' ' + (2 * big * q).toFixed(2));
      fa.setAttribute('slope', (1 + k).toFixed(3)); fa.setAttribute('intercept', (-0.38 * k).toFixed(3));
      el.style.opacity = (p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1).toFixed(3);
      if (p < 1) requestAnimationFrame(step);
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
    let wait = 0;
    if (!reduce) {
      const els = textToDissolve();
      els.forEach((el, i) => inkOut(el, i * 40, 380));
      if (els.length) wait = 380 + Math.min(els.length, 6) * 40;
      if (here === 'about.html' && to === 'index.html' && window.__spreadDots) { window.__spreadDots(450); wait = Math.max(wait, 470); }
    }
    setTimeout(() => { location.href = url.href; }, wait);
  });
  // coming back with the browser's Back button: put everything as it was
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    leaving = false;
    touched.splice(0).forEach(el => { el.style.filter = ''; el.style.opacity = ''; });
    if (window.__restoreDots) window.__restoreDots();
  });
})();
