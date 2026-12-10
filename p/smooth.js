/* Smooth scrolling: Lenis, driven by GSAP's ticker so scrolling and animation share one clock (no double work,
   no jitter between them). Touch screens keep their own native momentum; text areas scroll on their own. */
(function () {
  if (!window.Lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const opts = { lerp: 0.09, smoothWheel: true, syncTouch: false, prevent: n => !!(n.closest && n.closest('textarea, [data-native-scroll], [data-lenis-prevent]')) };
  const make = (o) => {
    const l = new Lenis(Object.assign({}, opts, o));
    if (window.gsap) gsap.ticker.add(t => l.raf(t * 1000));
    else { const f = t => { l.raf(t); requestAnimationFrame(f); }; requestAnimationFrame(f); }
    return l;
  };
  if (window.gsap) gsap.ticker.lagSmoothing(0);
  window.__makeLenis = make;
  // the page itself, where it scrolls (Portfolio's wall has its own wheel motion)
  if (getComputedStyle(document.body).overflow !== 'hidden') window.__lenis = make({});
  // Portfolio's own scrolling areas: the project grid, the project media column and the side panel
  const go = () => document.querySelectorAll('.grid, .media, .panel').forEach(el => { el.__lenis = make({ wrapper: el, content: el, eventsTarget: el }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
