/* ================================================================
   KUNG FU ARDOI · LINAJE DINÁMICO (2026-12)
   - Pergamino que se desenrolla con el scroll (ScrollTrigger scrub, sin pin).
   - Hilo de hierro (Tit Sin): tramos tigre (pincel cargado) y grulla
     (trazo fino y afilado); un aro recorre el hilo y chispea en cada maestro.
   - Manos puente (kiu sau) en el punto medio de cada transmisión.
   - Nombres escritos trazo a trazo con Hanzi Writer (carga diferida) y sello.
   Sin JS: todo visible. prefers-reduced-motion: todo estático y completo.
   ================================================================ */
(function () {
  'use strict';

  const scroll = document.querySelector('[data-lj-scroll]');
  if (!scroll) return;
  const section = document.getElementById('linaje') || scroll;
  const reveal = scroll.querySelector('.lj-reveal');
  const sheet = scroll.querySelector('.lj-sheet');
  const rollerBottom = scroll.querySelector('.lj-roller--bottom');
  const line = scroll.querySelector('.lj-line');
  const list = scroll.querySelector('.linaje-list');
  const items = Array.from(scroll.querySelectorAll('.linaje-item'));
  if (!reveal || !sheet || !line || !list || items.length < 2) return;

  const SVGNS = 'http://www.w3.org/2000/svg';
  const HW_SRC = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7/dist/hanzi-writer.min.js';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const animated = !reduceMotion && !!gsap && !!ScrollTrigger;
  const canWrite = !reduceMotion;

  scroll.classList.add('lj-ready');
  scroll.classList.add(animated ? 'lj-on' : 'lj-static');
  if (!animated && canWrite) scroll.classList.add('lj-on'); // sin GSAP: sin desenrollar, pero con escritura

  /* ── Utilidades ── */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function rng(seed) { // mulberry32: formas estables entre recálculos
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const f1 = (n) => Math.round(n * 10) / 10;
  function cssPx(name) { return parseFloat(getComputedStyle(section).getPropertyValue(name)) || 0; }

  /* ── Estado por maestro ── */
  const names = items.map((item, i) => {
    const han = item.querySelector('.linaje-han');
    const row = item.querySelector('.lj-name-row');
    const sealFace = item.querySelector('.lj-seal > span');
    const chars = han ? Array.from(han.textContent.trim()) : [];
    if (sealFace && chars.length) sealFace.textContent = chars[0]; // sello = apellido
    return {
      item, han, row, i,
      node: item.querySelector('.lj-node'),
      text: han ? han.textContent.trim() : '',
      mode: 'hw', writers: null, boxes: null, state: 'idle', inView: false, lit: false
    };
  });

  /* Chispa dentro de cada nodo */
  names.forEach(n => {
    if (!n.node) return;
    let rays = '';
    for (let k = 0; k < 8; k++) {
      const a = (k * 45 + 22.5) * Math.PI / 180;
      rays += `<line x1="${f1(Math.cos(a) * 13)}" y1="${f1(Math.sin(a) * 13)}" x2="${f1(Math.cos(a) * 23)}" y2="${f1(Math.sin(a) * 23)}"/>`;
    }
    n.node.insertAdjacentHTML('beforeend',
      `<svg class="lj-spark" viewBox="-32 -32 64 64" aria-hidden="true" focusable="false"><circle r="9"/>${rays}</svg>`);
    n.node.addEventListener('animationend', () => n.item.classList.remove('is-spark'));
  });

  /* ── Estático (movimiento reducido): todo completo ── */
  if (reduceMotion) {
    names.forEach(n => n.item.classList.add('is-lit', 'is-sealed', 'is-written'));
  }

  /* ================================================================
     GEOMETRÍA: hilo, tramos tigre/grulla, manos puente, aro
     ================================================================ */
  const wire = document.createElementNS(SVGNS, 'svg');
  wire.setAttribute('class', 'lj-wire');
  wire.setAttribute('aria-hidden', 'true');
  wire.setAttribute('focusable', 'false');
  line.insertBefore(wire, line.firstChild);

  const RING = '<svg viewBox="0 0 46 20" focusable="false"><defs>' +
    '<linearGradient id="lj-ring-g" x1="0" y1="0" x2="1" y2="0">' +
    '<stop offset="0" stop-color="#5b4a24"/><stop offset=".22" stop-color="#f3dfa0"/>' +
    '<stop offset=".5" stop-color="#9a7b34"/><stop offset=".78" stop-color="#ead18a"/>' +
    '<stop offset="1" stop-color="#4c3c18"/></linearGradient></defs>';
  let ringBack = null, ringFront = null;
  if (animated) {
    ringBack = document.createElement('span');
    ringBack.className = 'lj-ring lj-ring--back';
    ringBack.setAttribute('aria-hidden', 'true');
    ringBack.innerHTML = RING + '<path d="M4 10 A19 6.5 0 0 1 42 10" fill="none" stroke="url(#lj-ring-g)" stroke-width="3.2" opacity=".7"/></svg>';
    ringFront = document.createElement('span');
    ringFront.className = 'lj-ring lj-ring--front';
    ringFront.setAttribute('aria-hidden', 'true');
    ringFront.innerHTML = RING.replace('id="lj-ring-g"', 'id="lj-ring-g2"') +
      '<path d="M4 10 A19 6.5 0 0 0 42 10" fill="none" stroke="url(#lj-ring-g2)" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M9 13.2 A15 4.2 0 0 0 30 15.6" fill="none" stroke="#fff4cf" stroke-width=".8" stroke-linecap="round" opacity=".75"/></svg>';
    line.appendChild(ringBack);
    line.appendChild(ringFront);
  }

  // Antebrazo que sube desde abajo a la izquierda; la muñeca toca la del compañero en el centro (kiu sau)
  const BRIDGE_ARM = 'M2.7 41.1 C9 33.6 17 25.6 23 20.3 C24.5 17 27 11 29.5 7.5 C30.6 5.9 32.6 6.2 33 7.8 C33.6 10.5 32 14.5 31 17.5 C33.5 17 35.5 18 34.6 19.8 C33.5 21.5 30 22.4 27 23.7 C21 30.5 14 39 9.3 46.9';
  const BRIDGE_DETAIL = 'M23 20.3 C24.4 21.3 25.7 22.4 27 23.7 M29.6 10.6 C29.3 12.6 28.6 14.6 27.8 16.3';
  function bridgeArm(cls, mirror) {
    return `<g class="${cls}"${mirror ? ' transform="matrix(-1 0 0 1 48 0)"' : ''}>` +
      `<path class="lj-br-fill" d="${BRIDGE_ARM} Z"/>` +
      `<path class="lj-br-line" pathLength="1" d="${BRIDGE_ARM}"/>` +
      `<path class="lj-br-line" pathLength="1" d="${BRIDGE_DETAIL}"/></g>`;
  }

  const geo = { w: 0, h: 0, ys: [], mids: [], cx: [], y0: 0, yN: 0, len: 0, maskPath: null, bridges: [] };

  function centerX(seg, t, wx, amp) {
    if (seg.type === 'crane') return wx + amp * Math.sin(2 * Math.PI * t) * 0.9;
    return wx + seg.jit(t);
  }

  function build() {
    const W = line.clientWidth, H = line.offsetHeight;
    const wx = cssPx('--lj-wx') || 20;
    const desk = window.matchMedia('(min-width: 1000px)').matches;
    const ys = names.map(n => n.item.offsetTop + list.offsetTop + n.node.offsetTop + n.node.offsetHeight / 2);
    const key = [W, H, wx].concat(ys.map(Math.round)).join('|');
    if (key === geo.key) return;
    geo.key = key; geo.w = W; geo.h = H; geo.ys = ys; geo.y0 = ys[0]; geo.yN = ys[ys.length - 1];
    geo.len = geo.yN - geo.y0; geo.wx = wx;
    geo.mids = []; geo.segs = [];

    const tigerW = desk ? 2.5 : 2.0, craneW = desk ? 1.35 : 1.1, amp = desk ? 6 : 4.2;
    let ink = '', track = '', hairs = '', bridges = '';
    for (let i = 0; i < ys.length - 1; i++) {
      const type = names[i].item.dataset.mark === 'crane' ? 'crane' : 'tiger';
      const a = ys[i], b = ys[i + 1], L = b - a;
      const r = rng(97 + i * 31);
      const ph = r() * 6.28, ph2 = r() * 6.28;
      const seg = { type, a, b, jit: (t) => 0.9 * Math.sin(t * 9.4 + ph) * Math.sin(t * Math.PI) + 0.45 * Math.sin(t * 23 + ph2) * Math.sin(t * Math.PI) };
      geo.segs.push(seg);
      const N = Math.max(28, Math.round(L / 5));
      const left = [], right = [], cl = [];
      for (let k = 0; k <= N; k++) {
        const t = k / N, y = a + t * L, x = centerX(seg, t, wx, amp);
        let hw;
        if (type === 'tiger') {
          const load = 1 + 0.55 * Math.exp(-t * 10);
          const tail = 1 - 0.4 * clamp((t - 0.84) / 0.16, 0, 1);
          hw = tigerW * load * tail * (0.82 + 0.36 * r());
        } else {
          hw = 0.12 + craneW * Math.pow(Math.sin(Math.PI * t), 0.85);
        }
        left.push(`${f1(x - hw)} ${f1(y)}`);
        right.push(`${f1(x + hw)} ${f1(y)}`);
        cl.push([x, y, hw]);
      }
      const d = 'M' + left.join(' L') + ' L' + right.reverse().join(' L') + ' Z';
      ink += `<path d="${d}"/>`;
      track += `<path d="${d}"/>`;
      if (type === 'tiger') { // pelos secos del pincel
        [-0.78, 0.82].forEach((side, hi) => {
          const pts = cl.map(([x, y, w]) => `${f1(x + side * w)} ${f1(y)}`).join(' L');
          const dash = [];
          for (let q = 0; q < 8; q++) dash.push(Math.round(6 + r() * 34), Math.round(2 + r() * 7));
          hairs += `<path class="lj-hair" d="M${pts}" stroke-dasharray="${dash.join(' ')}" stroke-dashoffset="${hi * 9}"/>`;
        });
      }
      const ym = a + L / 2;
      geo.mids.push(ym);
      const S = desk ? 50 : 42, xm = centerX(seg, 0.5, wx, amp);
      bridges += `<g class="lj-bridge" transform="translate(${f1(xm - S / 2)} ${f1(ym - S / 2)}) scale(${f1(S / 48 * 100) / 100})">` +
        `<circle class="lj-br-halo" cx="24" cy="26" r="15"/>` +
        bridgeArm('lj-br-b', true) + bridgeArm('lj-br-a', false) + '</g>';
    }
    const gx = wx;
    wire.setAttribute('width', W);
    wire.setAttribute('height', H);
    wire.setAttribute('viewBox', `0 0 ${W} ${H}`);
    wire.innerHTML =
      '<defs>' +
      `<linearGradient id="lj-wire-g" gradientUnits="userSpaceOnUse" x1="${gx - 4}" y1="0" x2="${gx + 4}" y2="0">` +
      '<stop offset="0" stop-color="#8a6a26"/><stop offset=".45" stop-color="#f1d98f"/><stop offset="1" stop-color="#a07d32"/></linearGradient>' +
      `<mask id="lj-wire-m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="${W + 80}" height="${H + 80}">` +
      `<path class="lj-mask-path" d="M${gx} ${f1(geo.y0)} L${gx} ${f1(geo.yN)}" stroke="#fff" stroke-width="44" fill="none" stroke-dasharray="${f1(geo.len)} ${f1(geo.len + 10)}" stroke-dashoffset="${animated ? f1(geo.len) : 0}"/>` +
      '</mask></defs>' +
      `<g class="lj-wire-track" fill="var(--gold)">${track}</g>` +
      `<g class="lj-wire-ink" mask="url(#lj-wire-m)" fill="url(#lj-wire-g)">${ink}${hairs}</g>` +
      `<g class="lj-bridges">${bridges}</g>`;
    geo.maskPath = wire.querySelector('.lj-mask-path');
    geo.bridges = Array.from(wire.querySelectorAll('.lj-bridge'));
    geo.amp = amp;
    if (!animated) geo.bridges.forEach(b => b.classList.add('is-drawn'));
    else geo.bridges.forEach((b, i) => { if (geo.drawn && geo.drawn[i]) b.classList.add('is-drawn'); });
    resizeWriters();
  }

  function ringXAt(y) {
    for (let i = 0; i < geo.segs.length; i++) {
      const s = geo.segs[i];
      if (y <= s.b || i === geo.segs.length - 1) return centerX(s, clamp((y - s.a) / (s.b - s.a), 0, 1), geo.wx, geo.amp);
    }
    return geo.wx;
  }

  /* ================================================================
     ESCRITURA DE NOMBRES (Hanzi Writer, carga diferida y compartida)
     ================================================================ */
  function loadHanziWriter() {
    if (window.HanziWriter) return Promise.resolve(window.HanziWriter);
    if (!window.__hanziWriterReady) {
      window.__hanziWriterReady = new Promise((resolve, reject) => {
        let s = document.getElementById('hanzi-writer-cdn');
        const ok = () => (window.HanziWriter ? resolve(window.HanziWriter) : reject(new Error('HanziWriter no disponible')));
        if (!s) {
          s = document.createElement('script');
          s.id = 'hanzi-writer-cdn';
          s.src = HW_SRC;
          s.async = true;
          s.crossOrigin = 'anonymous';
          document.head.appendChild(s);
        }
        s.addEventListener('load', ok, { once: true });
        s.addEventListener('error', () => reject(new Error('Hanzi Writer no cargó')), { once: true });
        setTimeout(() => (window.HanziWriter ? resolve(window.HanziWriter) : reject(new Error('Hanzi Writer: tiempo agotado'))), 9000);
      });
    }
    return window.__hanziWriterReady.then(() => {
      if (!window.HanziWriter) throw new Error('HanziWriter no disponible');
      return window.HanziWriter;
    });
  }

  const charData = {};
  let writersReady = null;

  function strokeUnits(data) {
    let u = 0;
    data.medians.forEach(m => {
      for (let k = 1; k < m.length; k++) u += Math.hypot(m[k][0] - m[k - 1][0], m[k][1] - m[k - 1][1]);
      u += 600;
    });
    return u;
  }

  function useBrush(n) {
    if (n.mode === 'brush') return;
    n.mode = 'brush';
    n.item.classList.remove('lj-hw');
    if (n.boxes) { n.boxes.remove(); n.boxes = null; }
    if (n.han && !n.han.querySelector('.lj-ch')) {
      const chars = Array.from(n.text);
      n.han.textContent = '';
      chars.forEach((c, k) => {
        const sp = document.createElement('span');
        sp.className = 'lj-ch';
        sp.style.setProperty('--i', k);
        sp.textContent = c;
        n.han.appendChild(sp);
      });
    }
    n.item.classList.add('lj-brush');
  }

  function prepareWriters() {
    if (writersReady) return writersReady;
    writersReady = loadHanziWriter().then(HW => {
      const all = Array.from(new Set(names.map(n => n.text).join('')));
      return Promise.all(all.map(c => HW.loadCharacterData(c).then(d => { if (d && d.strokes) charData[c] = d; }).catch(() => {})))
        .then(() => {
          const size = cssPx('--lj-han') || 40;
          names.forEach(n => {
            const chars = Array.from(n.text);
            if (n.mode !== 'hw' || !chars.length || chars.some(c => !charData[c])) { useBrush(n); return; }
            const strokes = chars.reduce((s, c) => s + charData[c].strokes.length, 0);
            const units = chars.reduce((s, c) => s + strokeUnits(charData[c]), 0);
            const budget = Math.max(700, 1500 - strokes * 8 - (chars.length - 1) * 60);
            const speed = clamp(units / (3 * budget), 2, 14);
            n.writers = chars.map((c, k) => HW.create(n.boxes.children[k], c, {
              width: size, height: size, padding: 1,
              showOutline: false, showCharacter: false,
              strokeColor: '#d9b961', radicalColor: null,
              strokeAnimationSpeed: speed, delayBetweenStrokes: 8, strokeFadeDuration: 0,
              charDataLoader: (ch, onLoad) => { setTimeout(() => onLoad(charData[ch]), 0); },
              renderer: 'svg'
            }));
            n.size = size;
          });
        });
    }).catch(() => {
      names.forEach(useBrush);
      if (ScrollTrigger) ScrollTrigger.refresh();
    });
    return writersReady;
  }

  function resizeWriters() {
    const size = cssPx('--lj-han') || 40;
    names.forEach(n => {
      if (n.writers && n.size !== size) {
        n.writers.forEach(w => w.updateDimensions({ width: size, height: size, padding: 1 }));
        n.size = size;
      }
    });
  }

  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  function stamp(n) {
    n.item.classList.add('is-written', 'is-sealed', 'is-stamping');
  }

  async function writeName(n, animate) {
    await prepareWriters();
    if (n.mode === 'hw' && n.writers) {
      if (animate) {
        for (let k = 0; k < n.writers.length; k++) {
          await n.writers[k].animateCharacter();
          if (k < n.writers.length - 1) await wait(60);
        }
      } else {
        n.writers.forEach(w => w.showCharacter({ duration: 0 }));
      }
    } else {
      n.item.classList.add('is-written');
      if (animate) await wait(320 + n.text.length * 160);
    }
    if (animate) { stamp(n); await wait(260); }
    else n.item.classList.add('is-written', 'is-sealed');
  }

  const queue = [];
  let busy = false;
  function requestWrite(n) {
    if (!canWrite || n.state !== 'idle') return;
    n.state = 'queued';
    queue.push(n);
    pump();
  }
  async function pump() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      const n = queue.shift();
      try { await writeName(n, n.inView); } catch (e) { n.item.classList.add('is-written', 'is-sealed'); }
      n.state = 'done';
    }
    busy = false;
  }

  if (canWrite) {
    // Cajas para los trazos; el texto original queda para lectores de pantalla
    names.forEach(n => {
      if (!n.han || !n.row) return;
      const boxes = document.createElement('span');
      boxes.className = 'lj-hanzi';
      boxes.setAttribute('aria-hidden', 'true');
      Array.from(n.text).forEach(() => boxes.appendChild(document.createElement('span')));
      n.row.insertBefore(boxes, n.han);
      n.boxes = boxes;
      n.item.classList.add('lj-hw');
    });

    if ('IntersectionObserver' in window) {
      const near = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) { near.disconnect(); prepareWriters(); }
      }, { rootMargin: '900px 0px 900px 0px' });
      near.observe(section);

      const vis = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          const n = names.find(x => x.row === e.target);
          if (!n) return;
          n.inView = e.isIntersecting;
          if (!animated && e.isIntersecting && e.intersectionRatio >= 0.6) requestWrite(n);
        });
      }, { threshold: [0, 0.6] });
      names.forEach(n => n.row && vis.observe(n.row));
    } else {
      prepareWriters().then(() => names.forEach(n => writeName(n, false)));
    }
  }

  /* ================================================================
     MOVIMIENTO CON SCROLL
     ================================================================ */
  if (!animated) {
    build();
    if (!reduceMotion) names.forEach(n => n.item.classList.add('is-lit'));
    window.addEventListener('resize', () => { geo.key = ''; build(); });
    window.addEventListener('load', build);
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  geo.drawn = [];
  const metrics = { lineOff: 0 };

  function measure() {
    // Posición de la línea respecto al contenedor (sin transform): no depende del scroll
    metrics.lineOff = line.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  }

  function render() {
    // Geometría en vivo: el contenido de arriba (CMS, imágenes) puede cambiar de alto
    const vh = window.innerHeight;
    const top = scroll.getBoundingClientRect().top;
    const H = reveal.offsetHeight;
    const E = clamp(vh * 0.9 - (top + reveal.offsetTop), 14, H);
    const d = H - E;
    reveal.style.transform = `translate3d(0, ${-d}px, 0)`;
    sheet.style.transform = `translate3d(0, ${d}px, 0)`;
    rollerBottom.style.transform = `translate3d(0, ${-d}px, 0)`;

    const lineY = vh * 0.6 - (top + metrics.lineOff);
    const ry = clamp(lineY, geo.y0, geo.yN);
    const rx = ringXAt(ry);
    const tf = `translate3d(${rx}px, ${ry}px, 0)`;
    ringBack.style.transform = tf;
    ringFront.style.transform = tf;
    if (geo.maskPath) geo.maskPath.style.strokeDashoffset = geo.len - (ry - geo.y0);

  names.forEach((n, i) => {
      const lit = lineY >= geo.ys[i] - 0.5;
      if (lit !== n.lit) {
        n.lit = lit;
        n.item.classList.toggle('is-lit', lit);
        if (lit) {
          n.item.classList.remove('is-spark');
          void n.node.offsetWidth; // reinicia la chispa (solo al cruzar)
          n.item.classList.add('is-spark');
          requestWrite(n);
        }
      }
    });
    geo.mids.forEach((m, i) => {
      if (!geo.drawn[i] && lineY >= m) {
        geo.drawn[i] = true;
        if (geo.bridges[i]) geo.bridges[i].classList.add('is-drawn');
      }
    });
  }

  ScrollTrigger.create({
    trigger: scroll,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: schedule,
    onRefresh: () => { measure(); build(); schedule(); }
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  measure();
  build();
  render();
})();
