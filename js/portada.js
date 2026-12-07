/* ================================================================
   PORTADA · CALIGRAFÍA VIVA (2026-12)
   洪家拳 se escribe trazo a trazo en oro (~2 s) al terminar el loader
   y después se estampa el sello rojo. Hanzi Writer se comparte con
   linaje.js y movimiento.js (misma id de script y window.__hanziWriterReady).
   Sin JS o con movimiento reducido: caracteres y sello estáticos (CSS).
   Si Hanzi Writer o sus datos fallan: los caracteres de texto vuelven con fundido.
   ================================================================ */
(function () {
  'use strict';

  const box = document.querySelector('#hero .hero-callig');
  if (!box) return;
  const ink = document.querySelector('#hero .hero-ink');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const loaded = new Promise((resolve) => {
    if (window.__ardoiLoaded) resolve();
    else document.addEventListener('ardoi:loaded', resolve, { once: true });
    // Si el loader no avisa nunca (error de otro script), no esperar eternamente.
    setTimeout(resolve, 7000);
  });
  loaded.then(() => { if (ink) ink.classList.add('is-in'); });
  if (reduce) return; // estado estático: lo resuelve el CSS

  const HW_SRC = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7/dist/hanzi-writer.min.js';
  const DATA_URL = (c) => 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/' + encodeURIComponent(c) + '.json';
  const TOTAL_MS = 2000;   // escritura completa de los tres caracteres
  const CHAR_GAP = 70;     // pausa entre caracteres
  const STROKE_GAP = 10;   // pausa entre trazos

  const cells = Array.from(box.querySelectorAll('.hz-cell'));
  const chars = cells.map((c) => c.textContent.trim());
  box.classList.add('hz-on');

  let started = false;
  let settled = false;
  let holders = [];

  function stamp() {
    box.classList.add('is-sealed', 'is-stamping');
  }

  // Camino estático: caracteres de texto con fundido y sello. También rescata la
  // animación si se queda a medias (pestaña en segundo plano: rAF pausado, error del lector).
  function showStatic() {
    if (settled) return;
    settled = true;
    holders.forEach((h) => { h.style.display = 'none'; });
    box.classList.add('hz-static');
    box.classList.remove('hz-on');
    setTimeout(stamp, 700);
  }

  /* Carga compartida de Hanzi Writer (mismo patrón que movimiento.js) */
  function loadHanziWriter() {
    if (window.__hanziWriterReady) return window.__hanziWriterReady;
    window.__hanziWriterReady = new Promise((resolve, reject) => {
      if (window.HanziWriter) { resolve(window.HanziWriter); return; }
      let s = document.getElementById('hanzi-writer-cdn');
      const done = () => (window.HanziWriter ? resolve(window.HanziWriter) : reject(new Error('HanziWriter no disponible')));
      if (!s) {
        s = document.createElement('script');
        s.id = 'hanzi-writer-cdn';
        s.src = HW_SRC;
        s.async = true;
        s.crossOrigin = 'anonymous';
        document.head.appendChild(s);
      }
      s.addEventListener('load', done, { once: true });
      s.addEventListener('error', () => reject(new Error('No se pudo cargar Hanzi Writer')), { once: true });
      setTimeout(() => { if (window.HanziWriter) resolve(window.HanziWriter); }, 0);
    });
    window.__hanziWriterReady.catch(() => {});
    return window.__hanziWriterReady;
  }

  function fetchData(c) {
    return fetch(DATA_URL(c), { mode: 'cors' }).then((r) => {
      if (!r.ok) throw new Error('Sin datos de trazo: ' + c);
      return r.json();
    });
  }

  // Longitud de cada trazo + 600: la misma medida con la que Hanzi Writer calcula su duración.
  function strokeUnits(data) {
    let u = 0;
    data.medians.forEach((m) => {
      for (let k = 1; k < m.length; k++) u += Math.hypot(m[k][0] - m[k - 1][0], m[k][1] - m[k - 1][1]);
      u += 600;
    });
    return u;
  }

  function write(HW, datas) {
    if (settled) return;
    started = true;
    let size = Math.round(cells[0].getBoundingClientRect().width) || 80;
    const strokes = datas.reduce((s, d) => s + d.strokes.length, 0);
    const units = datas.reduce((s, d) => s + strokeUnits(d), 0);
    const budget = Math.max(900, TOTAL_MS - strokes * STROKE_GAP - (datas.length - 1) * CHAR_GAP);
    const speed = Math.min(20, Math.max(1, units / (3 * budget)));

    const writers = cells.map((cell, k) => {
      const holder = document.createElement('span');
      holder.className = 'hz-ink';
      cell.appendChild(holder);
      holders.push(holder);
      return HW.create(holder, chars[k], {
        width: size, height: size, padding: 0,
        renderer: 'svg',
        showOutline: true, outlineColor: 'rgba(201,168,76,0.07)',
        showCharacter: false,
        strokeColor: '#d4b25a', radicalColor: null,
        strokeAnimationSpeed: speed, delayBetweenStrokes: STROKE_GAP, strokeFadeDuration: 0,
        charDataLoader: (ch, onLoad) => { onLoad(datas[k]); }
      });
    });

    let k = 0;
    const next = () => {
      if (k >= writers.length) {
        settled = true;
        box.classList.add('is-written');
        setTimeout(stamp, 140);
        return;
      }
      writers[k++].animateCharacter({ onComplete: () => setTimeout(next, CHAR_GAP) });
    };
    next();
    // Red de seguridad por reloj (no depende de rAF): si a los TOTAL_MS + 4 s no ha terminado, caracteres estáticos y sello.
    setTimeout(showStatic, TOTAL_MS + 4000);

    // Mantener el tamaño si cambia la ventana (giro del móvil, barra del navegador)
    let t = 0;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const s = Math.round(cells[0].getBoundingClientRect().width);
        if (s && s !== size) { size = s; writers.forEach((w) => w.updateDimensions({ width: s, height: s, padding: 0 })); }
      }, 150);
    }, { passive: true });
  }

  const ready = Promise.all([loadHanziWriter(), Promise.all(chars.map(fetchData))]);
  Promise.all([ready, loaded])
    .then(([[HW, datas]]) => write(HW, datas))
    .catch(showStatic);
  // Si la red tarda: a los 3 s del fin del loader se muestran los caracteres estáticos.
  loaded.then(() => setTimeout(() => { if (!started) showStatic(); }, 3000));
})();
