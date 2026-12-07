/* ================================================================
   KUNG FU ARDOI · CAPA PREMIUM (2026-12)
   - Funciona sin librerías (pestañas, glosario, tarjetas de formas).
   - Con GSAP + ScrollTrigger + SplitText (CDN): entrada del hero,
     línea del linaje y escenario fijado de las formas (solo escritorio).
   - Lenis solo con ratón/trackpad y sin prefers-reduced-motion.
   ================================================================ */
(function () {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ── 1. PESTAÑAS DE CONCEPTOS (accesibles con teclado) ── */
  const tabs = Array.from(document.querySelectorAll('#conceptos [role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: rm ? 'auto' : 'smooth' });
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab, false));
    tab.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === 'Home') next = tabs[0];
      if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

  /* ── 1b. Carruseles horizontales: desvanecido en el borde derecho mientras haya más ── */
  const scrollers = Array.from(document.querySelectorAll('.tabs-list, .formas-track, .animales'));
  scrollers.forEach(el => {
    const update = () => {
      const more = el.scrollWidth > el.clientWidth + 2 && el.scrollLeft + el.clientWidth < el.scrollWidth - 8;
      const less = el.scrollLeft > 8;
      el.classList.toggle('has-more', more);
      el.classList.toggle('has-less', less);
    };
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(el);
    update();
  });

  /* ── 2. GLOSARIO: en móvil se muestran 8 y se despliega el resto ── */
  const gGrid = document.getElementById('glosario-grid');
  const gToggle = document.querySelector('.glosario-toggle');
  if (gGrid && gToggle) {
    const total = gGrid.querySelectorAll('.term').length;
    gToggle.textContent = `Ver las ${total} palabras`;
    gToggle.addEventListener('click', () => {
      const open = gGrid.classList.toggle('is-open');
      gToggle.setAttribute('aria-expanded', String(open));
      gToggle.textContent = open ? 'Ver menos' : `Ver las ${total} palabras`;
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  }

  /* ── 3. FORMAS: trazo que se rellena al verse + puntos de las tarjetas ── */
  const formas = Array.from(document.querySelectorAll('#formas .forma'));
  const dots = Array.from(document.querySelectorAll('#formas .formas-dots span'));
  function setDot(i) { dots.forEach((d, k) => d.classList.toggle('is-active', k === i)); }

  if ('IntersectionObserver' in window) {
    const inkObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('is-inked'); inkObs.unobserve(entry.target); }
      });
    }, { threshold: 0.45 });
    formas.forEach(f => inkObs.observe(f));
  } else {
    formas.forEach(f => f.classList.add('is-inked'));
  }

  const track = document.querySelector('#formas .formas-track');
  if (track && formas.length) {
    let ticking = false;
    track.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const step = formas[0].getBoundingClientRect().width + 14;
        setDot(Math.max(0, Math.min(formas.length - 1, Math.round(track.scrollLeft / step))));
        ticking = false;
      });
    }, { passive: true });
  }

  /* ── 4. LENIS (scroll suave) ── */
  let lenis = null;
  if (window.Lenis && !reduceMotion && finePointer) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    window.__lenis = lenis;
    if (!window.gsap) {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  /* ── 5. GSAP ── */
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) return;
  const SplitText = window.SplitText;
  gsap.registerPlugin(ScrollTrigger);
  if (SplitText) gsap.registerPlugin(SplitText);
  root.classList.add('has-gsap');

  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* 5a. Entrada del hero: un solo momento orquestado tras el loader */
  const hero = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
  if (reduceMotion) {
    hero.from('.hero-content, .hero-stats', { opacity: 0, duration: 0.6, ease: 'power1.out' });
  } else {
    let chars = '.hero-title-line2, .hero-title-line3';
    if (SplitText) {
      const split = SplitText.create('.hero-title-line2, .hero-title-line3', { type: 'chars' });
      chars = split.chars;
    }
    hero
      .from('.hero-kanji', { opacity: 0, duration: 1.6, ease: 'power2.out' }, 0)
      .from('.hero-eyebrow', { y: 14, opacity: 0, duration: 0.8 }, 0.05)
      .from('.hero-title-line1', { y: 18, opacity: 0, duration: 0.9 }, 0.12)
      .from(chars, { yPercent: 35, opacity: 0, duration: 1, stagger: 0.04 }, 0.2)
      .from('.hero-tagline', { y: 16, opacity: 0, duration: 0.9 }, 0.55)
      .from('.hero-actions', { y: 16, opacity: 0, duration: 0.9 }, 0.68)
      .from('.hero-stats', { opacity: 0, duration: 0.9 }, 0.8);
  }
  if (window.__ardoiLoaded) hero.play();
  else document.addEventListener('ardoi:loaded', () => hero.play(), { once: true });

  const mm = gsap.matchMedia();

  /* 5b. Parallax suave del hero (solo escritorio, sin reduced-motion) */
  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    const st = { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to('.hero-content', { yPercent: 10, opacity: 0.25, ease: 'none', scrollTrigger: st });
    gsap.to('.hero-kanji', { yPercent: -14, ease: 'none', scrollTrigger: { ...st } });
  });

  /* 5c. Linaje: la línea dorada se dibuja con el scroll (escritorio) */
  mm.add('(min-width: 1000px) and (prefers-reduced-motion: no-preference)', () => {
    root.classList.add('linaje-scrub');
    gsap.fromTo('.linaje-progress', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: '.linaje-list', start: 'top 65%', end: 'bottom 65%', scrub: 0.4 }
    });
    const items = gsap.utils.toArray('.linaje-item');
    items.forEach(item => ScrollTrigger.create({
      trigger: item, start: 'top 66%',
      onEnter: () => item.classList.add('is-lit'),
      onLeaveBack: () => item.classList.remove('is-lit')
    }));
    return () => { root.classList.remove('linaje-scrub'); items.forEach(i => i.classList.remove('is-lit')); };
  });

  /* 5d. LAS FORMAS: el momento principal. Escenario fijado solo en escritorio. */
  mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
    const section = document.getElementById('formas');
    if (!section || formas.length < 2) return;
    section.classList.add('is-pinned');
    const fills = formas.map(f => f.querySelector('.forma-glyph-fill'));
    formas.forEach(f => f.classList.add('is-inked'));
    gsap.set(formas, { autoAlpha: 0 });
    gsap.set(formas[0], { autoAlpha: 1 });
    gsap.set(fills, { clipPath: 'inset(0% 0% 100% 0%)' });

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '#formas .formas-stage',
        start: 'top top',
        end: () => '+=' + Math.round(window.innerHeight * formas.length * 1.1),
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => setDot(Math.min(formas.length - 1, Math.floor(self.progress * formas.length * 0.9999)))
      }
    });
    formas.forEach((forma, i) => {
      const text = forma.querySelector('.forma-text');
      if (i > 0) {
        tl.to(formas[i - 1], { autoAlpha: 0, duration: 0.25 });
        tl.to(forma, { autoAlpha: 1, duration: 0.25 }, '<');
      }
      tl.to(fills[i], { clipPath: 'inset(0% 0% 0% 0%)', duration: 1 }, i > 0 ? '<0.1' : 0);
      tl.from(text.children, { y: 22, opacity: 0, duration: 0.35, stagger: 0.07, ease: 'power2.out' }, '<0.1');
      tl.to({}, { duration: 0.45 });
    });

    return () => {
      section.classList.remove('is-pinned');
      gsap.set(formas, { clearProps: 'all' });
      gsap.set(fills, { clearProps: 'clipPath' });
      setDot(0);
    };
  });

  /* Recalcular disparadores cuando la galería del CMS u otras imágenes cambian la altura */
  if ('ResizeObserver' in window) {
    let lastH = document.body.offsetHeight;
    let timer = null;
    new ResizeObserver(() => {
      const h = document.body.offsetHeight;
      if (Math.abs(h - lastH) < 2) return;
      lastH = h;
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(), 250);
    }).observe(document.body);
  }
})();
