/* ============================================================
   CLUB DEPORTIVO KUNG FU ARDOI — JAVASCRIPT PREMIUM
   ============================================================ */

'use strict';

/* ── LOADER: como mucho ~1.5 s, se puede saltar con clic, toque o tecla ── */
(function initLoader() {
  const loader = document.getElementById('page-loader');
  let done = false;
  function hideLoader() {
    if (done) return;
    done = true;
    if (loader) {
      loader.classList.add('hidden');
      // Tras el fundido, fuera del render: si no, sus animaciones infinitas (una anima `left`)
      // siguen recalculando estilo y layout en cada fotograma con el loader ya invisible.
      setTimeout(() => { loader.style.display = 'none'; }, 800);
    }
    window.__ardoiLoaded = true;
    document.dispatchEvent(new CustomEvent('ardoi:loaded'));
  }
  window.addEventListener('load', () => setTimeout(hideLoader, 250));
  setTimeout(hideLoader, Math.max(0, 1500 - performance.now()));
  if (loader) loader.addEventListener('pointerdown', hideLoader);
  document.addEventListener('keydown', hideLoader, { once: true });
})();

/* ── NAVBAR ── */
const navbar = document.getElementById('navbar');
const hamburger = document.getElementById('hamburger');
const mobileNav = document.getElementById('mobile-nav');
const mobileNavClose = document.getElementById('mobile-nav-close');

function setMobileNav(open) {
  if (!mobileNav || !hamburger) return;
  const wasOpen = mobileNav.classList.contains('open');

  mobileNav.classList.toggle('open', open);
  hamburger.classList.toggle('active', open);
  hamburger.setAttribute('aria-expanded', String(open));
  hamburger.setAttribute('aria-label', 'Abrir menú');
  document.body.style.overflow = open ? 'hidden' : '';
  if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
  if (open) { mobileNavClose?.focus(); }
  else if (wasOpen) { setTimeout(() => hamburger.focus(), 0); }
}

window.addEventListener('scroll', () => {
  if (window.scrollY > 60) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

if (hamburger) {
  hamburger.addEventListener('click', () => {
    setMobileNav(!mobileNav?.classList.contains('open'));
  });
}

if (mobileNavClose) {
  mobileNavClose.addEventListener('click', () => {
    setMobileNav(false);
  });
}

// Cerrar menú móvil al hacer clic en enlace
document.querySelectorAll('.nav-mobile a').forEach(link => {
  link.addEventListener('click', () => {
    setMobileNav(false);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobileNav?.classList.contains('open')) {
    setMobileNav(false);
  }
});

/* ── SCROLL REVEAL ── */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, {
  // threshold 0: también aparecen los bloques más altos que la pantalla (p. ej. la galería
  // con cientos de fotos, que nunca llega a tener un 10 % visible y se quedaba en negro).
  threshold: 0,
  rootMargin: '0px 0px -60px 0px'
});

document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach(el => {
  revealObserver.observe(el);
});

/* ── CONTADORES ANIMADOS ── */
function animateCounter(el, target, duration = 2000) {
  const start = performance.now();
  const startVal = 0;

  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 4);
    const current = Math.round(startVal + (target - startVal) * eased);
    el.textContent = current;
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting && !entry.target.dataset.counted) {
      entry.target.dataset.counted = 'true';
      const target = parseInt(entry.target.dataset.target, 10);
      animateCounter(entry.target, target);
    }
  });
}, { threshold: 0.5 });

document.querySelectorAll('[data-counter]').forEach(el => {
  counterObserver.observe(el);
});

/* ── GALERÍA FILTROS ── */
const filterBtns = document.querySelectorAll('.filter-btn');
const galeriaItems = document.querySelectorAll('.galeria-item');

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const filter = btn.dataset.filter;

    galeriaItems.forEach(item => {
      if (filter === 'todo' || item.dataset.cat === filter) {
        item.style.opacity = '1';
        item.style.transform = 'scale(1)';
        item.style.display = '';
      } else {
        item.style.opacity = '0.3';
        item.style.transform = 'scale(0.97)';
      }
    });
  });
});

/* ── FORMULARIO DE CONTACTO ── */
const contactForm = document.getElementById('contact-form');

if (contactForm) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const btn = contactForm.querySelector('.btn-submit');
    const originalText = btn.innerHTML;

    btn.innerHTML = '✓ &nbsp; MENSAJE ENVIADO';
    btn.style.background = '#2a5a2a';
    btn.style.color = '#7fbb7f';
    btn.disabled = true;

    // Simular envío (aquí se conectaría con backend / formspree)
    setTimeout(() => {
      btn.innerHTML = originalText;
      btn.style.background = '';
      btn.style.color = '';
      btn.disabled = false;
      contactForm.reset();
    }, 4000);
  });
}

/* ── SMOOTH SCROLL PARA ANCLAS ── */
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', (e) => {
    const href = anchor.getAttribute('href');
    if (!href || href.length < 2) return; // enlaces "#" vacíos: no hacer nada especial
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    e.preventDefault();
    const smt = parseFloat(getComputedStyle(target).scrollMarginTop);
    const offset = Number.isFinite(smt) && smt > 0 ? smt : 88;
    if (window.__lenis) {
      window.__lenis.scrollTo(target, { offset: -offset });
    } else {
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    }
  });
});

/* ── AKTIVER NAV LINK SEGÚN SECCIÓN ── */
const sections = document.querySelectorAll('section[id]');
const navItems = document.querySelectorAll('.nav-links a');

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      navItems.forEach(a => a.classList.remove('active-nav'));
      const activeLink = document.querySelector(`.nav-links a[href="#${entry.target.id}"]`);
      if (activeLink) activeLink.classList.add('active-nav');
    }
  });
}, { threshold: 0, rootMargin: '-45% 0px -50% 0px' }); // franja central: vale también para secciones muy altas o fijadas

sections.forEach(s => sectionObserver.observe(s));

/* ── EFECTO TILT EN CARDS ── */
document.querySelectorAll('.pillar-card, .disciplina-card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cx = rect.width  / 2;
    const cy = rect.height / 2;
    const rotX = (y - cy) / cy * -4;
    const rotY = (x - cx) / cx *  4;
    card.style.transform = `perspective(600px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateY(-4px)`;
  });

  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
  });
});

/* ── MARQUEE DUPLICACIÓN ── */
const marqueeTrack = document.querySelector('.marquee-track');
if (marqueeTrack) {
  marqueeTrack.innerHTML += marqueeTrack.innerHTML;
}

/* ── LIGHTBOX GALERÍA (simple) ── */
const galItems = document.querySelectorAll('.galeria-item');
galItems.forEach(item => {
  item.addEventListener('click', () => {
    const label = item.querySelector('.galeria-item-label');
    if (!label) return;
    // En una implementación real aquí abriría el lightbox
    // Por ahora solo muestra efecto visual
    item.style.outline = '2px solid var(--gold)';
    setTimeout(() => { item.style.outline = ''; }, 600);
  });
});

/* ── INICIALIZACIÓN ── */
document.addEventListener('DOMContentLoaded', () => {
  // Añadir clase 'active-nav' al estilo activo
  const styleNav = document.createElement('style');
  styleNav.textContent = `.active-nav { color: var(--gold) !important; }
  .active-nav::after { width: 100% !important; }`;
  document.head.appendChild(styleNav);

  console.log('%c⚡ KUNG FU ARDOI — Disciplina. Respeto. Superación.',
    'color: #c9a84c; font-size: 14px; font-weight: bold; font-family: serif;');
});

/* ── PROGRESO DE LECTURA DEL SIFU (solo escritorio, sin reduced-motion) ── */
(function initShifuProgress() {
  const content = document.querySelector('.shifu-content');
  const bar = document.querySelector('.shifu-progress');
  if (!content || !bar) return;
  const mq = window.matchMedia('(min-width: 1101px)');
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let ticking = false;
  function update() {
    ticking = false;
    if (!mq.matches || rm.matches) return;
    const r = content.getBoundingClientRect();
    const start = window.innerHeight * 0.35;
    const p = Math.min(1, Math.max(0, (start - r.top) / Math.max(1, r.height - window.innerHeight * 0.3)));
    bar.style.setProperty('--shifu-progress', p.toFixed(3));
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
})();
