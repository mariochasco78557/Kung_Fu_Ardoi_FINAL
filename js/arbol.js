/* ================================================================
   ÁRBOL DEL INSTITUTO DE WUSHU · 50 AÑOS (2026-12)
   Lee las listas de #arbol y dibuja el árbol (SVG decorativo, aria-hidden).
   · Escritorio (≥1000 px): escenario fijado; con el scroll crecen raíces,
     tronco y ramas; Navarra la última, con brillo. Panel de alumnos anclado.
   · Móvil: raíces → tronco → columna vertical; acordeón de alumnos.
   · prefers-reduced-motion o impresión: todo dibujado, sin animación.
   Sin librerías. En movimiento solo stroke-dashoffset, opacity y transform.
   ================================================================ */
(() => {
  'use strict';
  const root = document.querySelector('[data-arbol]');
  if (!root) return;
  const stage = root.querySelector('.arbol-stage');
  const svg = stage.querySelector('.arbol-art');
  const NS = 'http://www.w3.org/2000/svg';
  const PRINT = root.hasAttribute('data-arbol-print');
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqTree = window.matchMedia('(min-width: 1000px)');
  const ramas = [...stage.querySelectorAll('.arbol-rama')];
  const raices = [...stage.querySelectorAll('.arbol-raiz')];
  const placa = stage.querySelector('.arbol-placa');
  const grupos = [...stage.querySelectorAll('.arbol-grupo')];

  let mode = '';          // 'tree' | 'spine'
  let reduce = true;
  let pinned = false;
  let navH = 72;
  let frameH = 0;
  let paths = [];         // { el, s, e } (tree: ventana de progreso; spine: rango vertical)
  let items = [];         // { el, at, cls }
  let branchG = new Map();
  let cur = 0, target = 0, raf = 0, playing = false;
  let geomW = 0, geomH = 0;

  root.classList.add('arbol-on');

  /* ── utilidades ── */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const cssNum = (name, def) => { const v = parseFloat(getComputedStyle(root).getPropertyValue(name)); return Number.isFinite(v) ? v : def; };
  const r2 = (v) => Math.round(v * 10) / 10;
  function rng(seed) { // mulberry32
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rel(el) {
    let x = 0, y = 0, n = el;
    while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  function ctr(el) { const r = rel(el); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
  function mk(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function cubic(p0, c1, c2, p1) {
    return `M${r2(p0.x)} ${r2(p0.y)}C${r2(c1.x)} ${r2(c1.y)} ${r2(c2.x)} ${r2(c2.y)} ${r2(p1.x)} ${r2(p1.y)}`;
  }
  function bez(p0, c1, c2, p1, t) {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
      y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y
    };
  }
  function hilo(parent, d, w, cls, s, e, extra) {
    const el = mk('path', Object.assign({ d, class: 'ab-hilo' + (cls ? ' ' + cls : ''), 'stroke-width': w, pathLength: 1 }, extra || {}), parent);
    paths.push({ el, s, e, last: -1 });
    return el;
  }
  function nudo(parent, p, r, extraCls) {
    const g = mk('g', { class: 'ab-nudo' + (extraCls ? ' ' + extraCls : '') }, parent);
    mk('circle', { cx: r2(p.x), cy: r2(p.y), r: r + 3.5, class: 'ab-nudo-halo', fill: 'var(--ab-ink)' }, g);
    mk('circle', { cx: r2(p.x), cy: r2(p.y), r, class: 'ab-nudo-aro' }, g);
    mk('circle', { cx: r2(p.x), cy: r2(p.y), r: r * 0.42, class: 'ab-nudo-pt' }, g);
    return g;
  }
  /* trazo de pincel relleno y afilado a lo largo de una curva (lavado de tinta) */
  function pincel(p0, c1, c2, p1, w0, w1, seed) {
    const rnd = rng(seed), N = 28, L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = bez(p0, c1, c2, p1, t), b = bez(p0, c1, c2, p1, Math.min(1, t + 0.01));
      let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2 * (0.86 + rnd() * 0.28);
      L.push(`${r2(a.x - dy * w)} ${r2(a.y + dx * w)}`);
      R.push(`${r2(a.x + dy * w)} ${r2(a.y - dx * w)}`);
    }
    return 'M' + L.join('L') + 'L' + R.reverse().join('L') + 'Z';
  }

  /* ── abrir / cerrar alumnos ── */
  function openOnes() { return ramas.filter(r => r.classList.contains('is-open')); }
  function setOpen(r, open) {
    const btn = r.querySelector('.arbol-toggle');
    if (open && mode === 'tree') openOnes().forEach(o => o !== r && setOpen(o, false));
    r.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && mode === 'tree') placePanel(r);
    stage.classList.toggle('has-open', mode === 'tree' && openOnes().length > 0);
  }
  function placePanel(r) {
    const panel = r.querySelector('.arbol-alumnos');
    panel.style.top = '';
    const h = panel.offsetHeight, top0 = panel.offsetTop, rTop = r.offsetTop;
    const H = stage.offsetHeight;
    let top = top0;
    if (rTop + top + h > H - 8) top = H - 8 - h - rTop;
    if (rTop + top < 4) top = 4 - rTop;
    panel.style.top = top + 'px';
    const n = r.querySelector(':scope > .arbol-nudo');
    const ny = n.offsetTop + n.offsetHeight / 2;
    panel.style.setProperty('--ab-conector', Math.round(clamp(ny - top, 24, h - 24)) + 'px');
  }
  ramas.forEach(r => {
    const btn = r.querySelector('.arbol-toggle');
    const panel = r.querySelector('.arbol-alumnos');
    const nombre = r.querySelector('.arbol-region-nombre').textContent.trim();
    panel.querySelectorAll('.arbol-alumnos-lista li').forEach((li, i) => li.style.setProperty('--i', Math.min(i, 32)));
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'arbol-cerrar';
    x.setAttribute('aria-label', 'Cerrar alumnos de ' + nombre);
    panel.querySelector('.arbol-alumnos-in').prepend(x);
    btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(r, !r.classList.contains('is-open')); });
    x.addEventListener('click', (e) => { e.stopPropagation(); setOpen(r, false); btn.focus(); });
    r.addEventListener('click', (e) => {
      if (mode !== 'tree' || e.target.closest('.arbol-alumnos')) return;
      setOpen(r, !r.classList.contains('is-open'));
    });
    r.addEventListener('mouseenter', () => highlight(r));
    r.addEventListener('mouseleave', () => highlight(null));
    btn.addEventListener('focus', () => highlight(r));
    btn.addEventListener('blur', () => highlight(null));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || mode !== 'tree') return;
    const o = openOnes()[0];
    if (o) { setOpen(o, false); o.querySelector('.arbol-toggle').focus(); }
  });
  document.addEventListener('click', (e) => {
    if (mode !== 'tree') return;
    openOnes().forEach(o => { if (!o.contains(e.target)) setOpen(o, false); });
  });

  function highlight(r) {
    if (mode !== 'tree') return;
    stage.classList.toggle('has-hl', !!r);
    ramas.forEach(x => x.classList.toggle('is-hl', x === r));
    branchG.forEach((g, el) => g.classList.toggle('is-hl', el === r));
  }

  /* ── modo escritorio: colocar tarjetas y escalar ── */
  function layoutTree() {
    const cs = getComputedStyle(root);
    const W = stage.offsetWidth, H = stage.offsetHeight;
    if (!PRINT) {
      const nav = document.getElementById('navbar');
      navH = nav ? nav.offsetHeight - (nav.classList.contains('scrolled') ? 0 : 12) : 72;
      const vh = window.innerHeight, vw = document.documentElement.clientWidth;
      frameH = vh - navH;
      let s = Math.min((vw - 40) / W, (frameH - 44) / H, 1.12);
      pinned = !reduce && s >= 0.72;
      if (!pinned) { s = Math.min((vw - 40) / W, 1); frameH = Math.ceil(H * s) + 24; }
      root.style.setProperty('--ab-s', s.toFixed(4));
      root.style.setProperty('--ab-frame-h', frameH + 'px');
      root.style.setProperty('--ab-top', navH + 'px');
      root.style.height = pinned ? Math.round(frameH + vh * 1.5) + 'px' : '';
      root.classList.toggle('is-pinned', pinned);
    }
    // columnas de la copa: izquierda y derecha, repartidas en vertical
    const margin = cssNum('--ab-margen', 64);
    const top0 = cssNum('--ab-copa-top', 24);
    const cb = cssNum('--ab-copa-bottom', 0);
    const bottom0 = cb ? H - cb : rel(placa).y + cssNum('--ab-copa-extra', 0);
    for (const lado of ['izq', 'der']) {
      const col = ramas.filter(r => r.dataset.lado === lado).sort((a, b) => a.dataset.fila - b.dataset.fila);
      const hs = col.map(r => r.offsetHeight);
      const sum = hs.reduce((a, b) => a + b, 0);
      const gap = clamp((bottom0 - top0 - sum) / Math.max(1, col.length - 1), 18, 90);
      let y = top0 + Math.max(0, (bottom0 - top0 - sum - gap * (col.length - 1)) / 2);
      col.forEach((r, i) => {
        const t = col.length > 1 ? i / (col.length - 1) : 0.5;
        const inset = Math.abs(t - 0.5) * 2 * cssNum('--ab-arco', 34);
        const w = r.offsetWidth;
        r.style.top = Math.round(y) + 'px';
        r.style.left = Math.round(lado === 'izq' ? margin + inset : W - margin - inset - w) + 'px';
        y += hs[i] + gap;
      });
    }
  }
  function clearTree() {
    ramas.forEach(r => { r.style.top = ''; r.style.left = ''; r.querySelector('.arbol-alumnos').style.top = ''; });
    root.style.height = '';
    root.classList.remove('is-pinned');
    stage.classList.remove('has-hl', 'has-open');
  }

  /* ── dibujo: árbol (escritorio y PDF) ── */
  function buildTree() {
    const W = stage.offsetWidth, H = stage.offsetHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    const rnd = rng(1976);
    const pl = rel(placa);
    const tx = W / 2;
    const crownTop = cssNum('--ab-copa-top', 24);
    const trunkBase = { x: tx, y: pl.y + 24 };
    const apex = { x: tx + 8, y: crownTop + 84 };
    const tc1 = { x: tx - 56, y: trunkBase.y - (trunkBase.y - apex.y) * 0.36 };
    const tc2 = { x: tx + 50, y: trunkBase.y - (trunkBase.y - apex.y) * 0.7 };
    const defs = mk('defs', {}, svg);
    const sg = mk('radialGradient', { id: 'abSolG', cx: '46%', cy: '40%', r: '62%' }, defs);
    mk('stop', { offset: '0', 'stop-color': '#b4301f', 'stop-opacity': '0.62' }, sg);
    mk('stop', { offset: '0.7', 'stop-color': '#8e1e15', 'stop-opacity': '0.5' }, sg);
    mk('stop', { offset: '1', 'stop-color': '#6b130e', 'stop-opacity': '0.46' }, sg);
    const hg = mk('radialGradient', { id: 'abHaloG' }, defs);
    mk('stop', { offset: '0.55', 'stop-color': '#9b1b1b', 'stop-opacity': '0.16' }, hg);
    mk('stop', { offset: '1', 'stop-color': '#9b1b1b', 'stop-opacity': '0' }, hg);
    const blur = mk('filter', { id: 'abBlur', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    mk('feGaussianBlur', { stdDeviation: '5' }, blur);
    const nb = mk('filter', { id: 'abNiebla', x: '-10%', y: '-200%', width: '120%', height: '500%' }, defs);
    mk('feGaussianBlur', { stdDeviation: '1.6 2.4' }, nb);
    const glow = mk('filter', { id: 'abGlow', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    mk('feGaussianBlur', { stdDeviation: '3.2' }, glow);

    // sol rojo detrás de la copa
    const sr = Math.min(cssNum('--ab-sol-max', 236), (pl.y - crownTop) * 0.43);
    const sc = { x: tx, y: apex.y + (pl.y - apex.y) * 0.4 };
    const sol = mk('g', { class: 'ab-sol' }, svg);
    mk('circle', { cx: sc.x, cy: sc.y, r: r2(sr * 1.5), fill: 'url(#abHaloG)' }, sol);
    mk('circle', { cx: sc.x, cy: sc.y, r: r2(sr), fill: 'url(#abSolG)' }, sol);
    // bandas de niebla (pincel del color del fondo) sobre el sol
    [[0.34, 1.25, 9, 0.55], [0.52, 0.95, 5, 0.6], [0.66, 1.4, 12, 0.5]].forEach(([fy, fw, th, op], i) => {
      const y = sc.y + sr * fy, half = sr * fw;
      const x0 = sc.x - half * (i === 1 ? 0.6 : 1), x1 = sc.x + half * (i === 1 ? 1 : 0.7);
      mk('path', {
        d: pincel({ x: x0, y }, { x: x0 + (x1 - x0) * 0.3, y: y - 3 }, { x: x0 + (x1 - x0) * 0.7, y: y + 3 }, { x: x1, y }, th, th * 0.2, 40 + i),
        fill: 'var(--ab-ink)', opacity: PRINT ? op * 0.5 : op * 0.8, filter: PRINT ? 'none' : 'url(#abNiebla)'
      }, sol);
    });
    const aro = mk('g', {}, svg);
    hilo(aro, `M${r2(sc.x)} ${r2(sc.y - sr - 16)}a${r2(sr + 16)} ${r2(sr + 16)} 0 1 1 -0.1 0`, 0.7, 'ab-hilo--eco ab-aro', 0.3, 0.62, { opacity: 0.45 });

    // tronco nudoso: hebras trenzadas a lo largo de una línea central en S
    const L = trunkBase.y - apex.y;
    const tAt = (t) => bez(trunkBase, tc1, tc2, apex, t);
    const nAt = (t) => { const a = tAt(Math.max(0, t - 0.01)), b = tAt(Math.min(1, t + 0.01)); const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; };
    const lav = mk('g', { class: 'ab-lavado-g' }, svg);
    mk('path', { class: 'ab-lavado', d: pincel(trunkBase, tc1, tc2, apex, 70, 6, 7), opacity: 0.075 }, lav);
    if (!PRINT) mk('path', { class: 'ab-lavado', d: pincel(trunkBase, tc1, tc2, apex, 30, 3, 9), opacity: 0.06, filter: 'url(#abBlur)' }, lav);
    const tg = mk('g', { class: 'ab-tronco-g' }, svg);
    const ends = [0.62, 0.84, 1, 1, 1, 0.9, 0.7];
    for (let k = 0; k < 7; k++) {
      const off0 = (k - 3) * 6.2, off1 = (k - 3) * 1.2, ph = rnd() * 6.28, amp = 3 + rnd() * 4;
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const t = (i / 44) * ends[k], q = tAt(t), n = nAt(t);
        const o = off0 + (off1 - off0) * t + amp * Math.sin(t * 9 + ph) * (1 - t * 0.6);
        pts.push(`${r2(q.x + n.x * o)} ${r2(q.y + n.y * o)}`);
      }
      const w = k === 3 ? 2.4 : (k === 2 || k === 4) ? 1.6 : 1;
      hilo(tg, 'M' + pts.join('L'), w, (k === 0 || k === 6) ? 'ab-hilo--eco' : '', 0.19 + Math.abs(k - 3) * 0.01, 0.39 + (ends[k] - 0.6) * 0.05);
    }
    // ápice: dos ramitas finales
    [-1, 1].forEach((sd, i) => {
      const q = apex;
      hilo(tg, cubic(q, { x: q.x + sd * 10, y: q.y - 16 }, { x: q.x + sd * 22, y: q.y - 22 }, { x: q.x + sd * 30, y: q.y - 34 - i * 6 }), 0.8, 'ab-hilo--eco', 0.38, 0.44);
    });
    items.push({ el: placa, at: 0.16 });
    items.push({ el: placa, at: 0.3, cls: 'is-sealed' });

    // raíces: de cada maestro hasta la base, bajo la placa
    const rg = mk('g', { class: 'ab-raiz-g' }, svg);
    const pb = pl.y + pl.h;
    hilo(rg, cubic({ x: tx - 330, y: pb + 2 }, { x: tx - 140, y: pb - 2 }, { x: tx + 140, y: pb - 2 }, { x: tx + 330, y: pb + 2 }), 0.6, 'ab-hilo--eco', 0.0, 0.12, { opacity: 0.5 });
    raices.forEach((li, i) => {
      const R = ctr(li.querySelector('.arbol-nudo'));
      const side = Math.sign(Math.round(R.x - tx));
      const s = 0.02 + i * 0.035, e = s + 0.13;
      for (let k = 0; k < 3; k++) {
        const S = { x: tx + side * (34 + k * 16) + (side === 0 ? (k - 1) * 8 : 0), y: pb - 8 };
        let c1, c2;
        if (side === 0) { c1 = { x: R.x + (k - 1) * 6, y: R.y - 22 }; c2 = { x: S.x - (k - 1) * 4, y: S.y + 26 }; }
        else { c1 = { x: R.x + (S.x - R.x) * 0.12, y: R.y - 20 - k * 4 }; c2 = { x: S.x + (R.x - S.x) * (0.36 + k * 0.08), y: S.y + 8 + k * 5 }; }
        hilo(rg, cubic(R, c1, c2, S), k === 0 ? 1.8 : k === 1 ? 1 : 0.6, k ? 'ab-hilo--eco' : '', s + k * 0.015, e + k * 0.015);
      }
      if (side !== 0) {
        for (let k = 0; k < 2; k++) {
          const t = 0.3 + k * 0.3;
          const S = { x: tx + side * 34, y: pb - 8 };
          const q = bez(R, { x: R.x + (S.x - R.x) * 0.12, y: R.y - 20 }, { x: S.x + (R.x - S.x) * 0.36, y: S.y + 8 }, S, t);
          const len = 18 + rnd() * 14;
          hilo(rg, cubic(q, { x: q.x - side * 4, y: q.y + len * 0.4 }, { x: q.x - side * len * 0.4, y: q.y + len * 0.7 }, { x: q.x - side * len * 0.6, y: q.y + len }), 0.6, 'ab-hilo--eco', e - 0.05, e + 0.03, { opacity: 0.55 });
        }
      }
      items.push({ el: li, at: s + 0.03 });
      nudo(rg, R, 6.5, 'ab-nudo-raiz').dataset.at = s;
    });

    // ramas: salen del tronco a distinta altura (pisos de pino) y llegan a cada delegación
    const sorted = [...ramas].sort((a, b) => a.dataset.orden - b.dataset.orden);
    const As = new Map(sorted.map(li => [li, ctr(li.querySelector(':scope > .arbol-nudo'))]));
    const ys = [...As.values()].map(p => p.y);
    const aMin = Math.min(...ys), aMax = Math.max(...ys);
    branchG = new Map();
    const nN = sorted.length;
    sorted.forEach((li, idx) => {
      const nuestra = li.classList.contains('arbol-rama--nuestra');
      const A = As.get(li);
      const side = A.x < tx ? -1 : 1;
      const oy = apex.y + 96 + (pl.y - 40 - apex.y - 96) * ((A.y - aMin) / Math.max(1, aMax - aMin));
      const O0 = (() => { let best = apex, bd = 1e9; for (let i = 0; i <= 80; i++) { const q = tAt(i / 80); const d = Math.abs(q.y - oy); if (d < bd) { bd = d; best = q; } } return best; })();
      const O = { x: O0.x + side * 2, y: O0.y };
      const dx = Math.abs(A.x - O.x), rise = O.y - A.y;
      const c1 = { x: O.x + side * dx * 0.26, y: O.y - 24 - Math.max(0, rise) * 0.78 };
      const c2 = { x: A.x - side * dx * 0.36, y: A.y + (rise > 0 ? 2 : -30) };
      const s = nuestra ? 0.8 : 0.4 + idx * ((0.8 - 0.4 - 0.15) / Math.max(1, nN - 2));
      const e = nuestra ? 0.95 : s + 0.15;
      const g = mk('g', { class: 'ab-rama-g' + (nuestra ? ' ab-rama--nuestra' : '') }, svg);
      branchG.set(li, g);
      if (nuestra) mk('path', { d: cubic(O, c1, c2, A), class: 'ab-brillo', 'stroke-width': PRINT ? 4 : 5, filter: PRINT ? 'none' : 'url(#abGlow)', opacity: PRINT ? 0.35 : null }, g);
      for (let k = 0; k < 3; k++) {
        const j = k - 1;
        const o = { x: O.x - side * Math.abs(j) * 2, y: O.y + j * 6 };
        const a1 = { x: c1.x + (rnd() - 0.5) * 10, y: c1.y + j * 9 };
        const a2 = { x: c2.x + (rnd() - 0.5) * 12, y: c2.y + j * 7 };
        hilo(g, cubic(o, a1, a2, A), k === 1 ? (nuestra ? 2.1 : 1.8) : (k === 0 ? 1 : 0.7), k === 1 ? '' : 'ab-hilo--eco', s + k * 0.01, e + k * 0.01);
      }
      // dos brotes finos hacia arriba
      [0.34, 0.63].forEach((t0, n) => {
        const B = bez(O, c1, c2, A, t0);
        const len = (n ? 26 : 36) + rnd() * 16;
        const T = { x: B.x + side * len * 0.55, y: B.y - len };
        hilo(g, cubic(B, { x: B.x + side * len * 0.1, y: B.y - len * 0.45 }, { x: T.x - side * len * 0.25, y: T.y + len * 0.2 }, T), 0.75, 'ab-hilo--eco', s + (e - s) * t0, s + (e - s) * t0 + 0.05, { opacity: 0.8 });
      });
      const nd = nudo(g, A, nuestra ? 8 : 6.5);
      nd.dataset.at = e - 0.02;
      if (nuestra) mk('circle', { cx: r2(A.x), cy: r2(A.y), r: 8, class: 'ab-pulso' }, g);
      items.push({ el: li, at: e - 0.03 });
      if (nuestra) {
        items.push({ el: li, at: 0.955, cls: 'is-glow' });
        items.push({ el: svg, at: 0.955, cls: 'is-nuestra-on' });
      }
    });
    svg._sol = { el: sol, s: 0, e: 0.14 };
  }

  /* ── dibujo: columna (móvil) ── */
  function buildSpine() {
    const W = stage.offsetWidth, H = stage.offsetHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    const rnd = rng(1987);
    const pl = rel(placa);
    const cx = pl.x + pl.w / 2;
    const rN = raices.map(li => ctr(li.querySelector('.arbol-nudo')));
    const T0 = { x: cx, y: Math.max(...rN.map(p => p.y)) + 44 };
    // sol rojo que asoma detrás de la placa
    const defs = mk('defs', {}, svg);
    const sgr = mk('radialGradient', { id: 'abSolM', cx: '46%', cy: '40%', r: '62%' }, defs);
    mk('stop', { offset: '0', 'stop-color': '#b4301f', 'stop-opacity': '0.5' }, sgr);
    mk('stop', { offset: '1', 'stop-color': '#6b130e', 'stop-opacity': '0.36' }, sgr);
    const msr = Math.min(150, W * 0.36);
    const sol = mk('circle', { cx: r2(cx), cy: r2(pl.y + 10), r: r2(msr), fill: 'url(#abSolM)', class: 'ab-sol' }, svg);
    items.push({ el: sol, at: pl.y - msr * 0.6 });
    const rg = mk('g', { class: 'ab-raiz-g' }, svg);
    rN.forEach((R, i) => {
      for (let k = 0; k < 2; k++) {
        const E = { x: T0.x + (k ? 3 : -3) * (i - 1 || 1), y: T0.y };
        hilo(rg, cubic(R, { x: R.x + (k ? 4 : -4), y: R.y + 26 }, { x: E.x + (R.x - E.x) * 0.25, y: E.y - 18 }, E), k ? 0.8 : 1.6, k ? 'ab-hilo--eco' : '', R.y, E.y);
      }
      nudo(rg, R, 6, 'ab-nudo-raiz').dataset.y = R.y;
    });
    const tg = mk('g', { class: 'ab-tronco-g' }, svg);
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) * 4, tw = (k % 2 ? 1 : -1) * (6 + rnd() * 5);
      const p0 = { x: T0.x + off * 0.5, y: T0.y }, p1 = { x: cx + off * 1.4, y: pl.y + 8 };
      hilo(tg, cubic(p0, { x: p0.x + tw, y: p0.y + (p1.y - p0.y) * 0.35 }, { x: p1.x - tw, y: p0.y + (p1.y - p0.y) * 0.7 }, p1), k % 2 ? 0.9 : 1.6, k % 2 ? 'ab-hilo--eco' : '', p0.y, p1.y);
    }
    // espina: de la placa a la columna de la izquierda y abajo hasta la última rama
    const ns = ramas.map(li => ctr(li.querySelector(':scope > .arbol-nudo')));
    const sx = ns[0].x, pb = pl.y + pl.h;
    const yEnd = ns[ns.length - 1].y;
    const sg = mk('g', { class: 'ab-espina-g' }, svg);
    for (let k = 0; k < 2; k++) {
      const o = k ? 3 : 0;
      const d = `M${r2(cx + o)} ${r2(pb - 6)}C${r2(cx + o)} ${r2(pb + 40)} ${r2(sx + o)} ${r2(pb + 18)} ${r2(sx + o)} ${r2(Math.min(ns[0].y, pb + 70))}L${r2(sx + o)} ${r2(yEnd)}`;
      hilo(sg, d, k ? 0.7 : 1.5, k ? 'ab-hilo--eco' : '', pb - 6, yEnd);
    }
    for (let i = 0; i < ns.length - 1; i++) {
      const y0 = ns[i].y + (ns[i + 1].y - ns[i].y) * (0.55 + rnd() * 0.15);
      const len = 14 + rnd() * 8;
      hilo(sg, cubic({ x: sx, y: y0 }, { x: sx + 2, y: y0 - len * 0.5 }, { x: sx + len * 0.4, y: y0 - len * 0.8 }, { x: sx + len * 0.7, y: y0 - len }), 0.7, 'ab-hilo--eco', y0 - len, y0 + 4, { opacity: 0.8 });
    }
    ramas.forEach((li, i) => {
      const nuestra = li.classList.contains('arbol-rama--nuestra');
      const g = mk('g', { class: 'ab-rama-g' + (nuestra ? ' ab-rama--nuestra' : '') }, svg);
      const nd = nudo(g, ns[i], nuestra ? 7.5 : 6);
      nd.dataset.y = ns[i].y;
      if (nuestra) mk('circle', { cx: r2(ns[i].x), cy: r2(ns[i].y), r: 7.5, class: 'ab-pulso' }, g);
    });
  }

  /* ── estado según progreso ── */
  function setPath(p, local) {
    const v = Math.round(local * 1000) / 1000;
    if (v === p.last) return;
    p.last = v;
    p.el.style.visibility = v <= 0 ? 'hidden' : '';
    p.el.style.strokeDashoffset = String(1 - v);
  }
  function renderTree(prog) {
    for (const p of paths) setPath(p, clamp((prog - p.s) / (p.e - p.s)));
    for (const it of items) it.el.classList.toggle(it.cls || 'is-in', prog >= it.at);
    svg.querySelectorAll('.ab-nudo').forEach(n => { n.style.opacity = prog >= parseFloat(n.dataset.at || 0) ? '1' : '0'; });
    const sol = svg._sol;
    if (sol) {
      const l = clamp((prog - sol.s) / (sol.e - sol.s));
      sol.el.style.opacity = String(0.15 + l * 0.85);
      sol.el.style.transform = `scale(${(0.9 + l * 0.1).toFixed(4)})`;
    }
  }
  function renderSpine(penY) {
    for (const p of paths) setPath(p, clamp((penY - p.s) / Math.max(1, p.e - p.s)));
    svg.querySelectorAll('.ab-nudo').forEach(n => { n.style.opacity = penY >= parseFloat(n.dataset.y) - 4 ? '1' : '0'; });
    for (const it of items) it.el.classList.toggle('is-in', penY >= it.at);
    const last = ramas[ramas.length - 1];
    svg.classList.toggle('is-nuestra-on', penY >= rel(last).y + 30);
  }
  function scrollProgress() {
    const r = root.getBoundingClientRect();
    if (mode === 'tree') {
      const vh = window.innerHeight;
      const lead = vh * 0.4;
      const span = root.offsetHeight - frameH + lead;
      return clamp((navH + lead - r.top) / span);
    }
    return window.innerHeight * 0.84 - stage.getBoundingClientRect().top;
  }
  function tick() {
    raf = 0;
    if (mode === 'tree') {
      if (pinned) target = scrollProgress();
      const d = target - cur;
      cur = Math.abs(d) < 0.0008 ? target : cur + d * (playing ? 0.045 : 0.16);
      renderTree(cur);
      if (cur !== target) raf = requestAnimationFrame(tick);
    } else {
      renderSpine(scrollProgress());
    }
  }
  function onScroll() { if (!raf && !reduce) raf = requestAnimationFrame(tick); }

  /* ── montaje ── */
  let io = null;
  function build() {
    svg.textContent = '';
    paths = []; items = []; branchG = new Map();
    delete svg._sol;
    root.classList.add('arbol-svg-on');
    if (mode === 'tree') {
      buildTree();
      svg.classList.add('ab-anim');
      if (reduce) { cur = target = 1; renderTree(1); }
      else if (pinned) { cur = target = scrollProgress(); renderTree(cur); }
      else { renderTree(cur); }
    } else {
      buildSpine();
      svg.classList.add('ab-anim');
      raices.forEach(li => items.push({ el: li, at: rel(li).y + 10 }));
      items.push({ el: placa, at: rel(placa).y + 20 });
      ramas.forEach(li => items.push({ el: li, at: rel(li).y + 12 }));
      grupos.forEach(g => items.push({ el: g, at: rel(g).y + 6 }));
      renderSpine(reduce ? 1e9 : scrollProgress());
    }
    geomW = stage.offsetWidth; geomH = stage.offsetHeight;
  }
  function setup() {
    reduce = PRINT || mqReduce.matches;
    const want = PRINT || mqTree.matches ? 'tree' : 'spine';
    if (want !== mode) {
      ramas.forEach(r => r.classList.contains('is-open') && setOpen(r, false));
      highlight(null);
      mode = want;
      cur = target = 0;
    }
    root.classList.toggle('arbol-tree', mode === 'tree');
    root.classList.toggle('arbol-spine', mode === 'spine');
    root.classList.toggle('arbol-anim', !reduce);
    if (mode === 'tree') layoutTree(); else clearTree();
    build();
    if (io) { io.disconnect(); io = null; }
    if (mode === 'tree' && !pinned && !reduce && 'IntersectionObserver' in window) {
      // pantalla baja: el árbol crece solo al entrar en vista
      io = new IntersectionObserver((es) => {
        if (es.some(e => e.isIntersecting)) {
          io.disconnect(); io = null; playing = true; target = 1;
          if (!raf) raf = requestAnimationFrame(tick);
        }
      }, { threshold: 0.35 });
      io.observe(stage);
    }
    ramas.filter(r => r.classList.contains('is-open')).forEach(r => mode === 'tree' && placePanel(r));
  }

  let rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(setup, 150); }
  setup();
  if (!PRINT) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    mqReduce.addEventListener && mqReduce.addEventListener('change', setup);
  }
  if ('ResizeObserver' in window) {
    let pend = 0;
    new ResizeObserver(() => {
      if (pend) return;
      pend = requestAnimationFrame(() => {
        pend = 0;
        if (Math.abs(stage.offsetWidth - geomW) < 1 && Math.abs(stage.offsetHeight - geomH) < 1) return;
        if (mode === 'tree') setup(); else build();
      });
    }).observe(stage);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setup);
  window.__arbolReady = true;
  root.dispatchEvent(new CustomEvent('arbol:ready'));
})();
