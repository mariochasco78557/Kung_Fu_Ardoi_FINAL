/* ================================================================
   KUNG FU ARDOI · MOVIMIENTO (2026-12)
   1. Glosario: trazos de los caracteres (Hanzi Writer, carga diferida)
   2. Cintas: el cinturón cambia de color con el scroll y se anuda
   3. Cinco elementos: la rueda gira, el ciclo fluye, el control late
   4. Títulos: barrido de pincel y sello rojo, una sola vez
   5. Horarios: hoy y próxima clase (hora de Madrid)
   6. Hero: humo de incienso muy suave, tras la carga
   Sin JS no cambia nada; con prefers-reduced-motion, estados al instante.
   ================================================================ */
(function () {
  'use strict';

  const root = document.documentElement;
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => RM.matches;
  const hasIO = 'IntersectionObserver' in window;
  root.classList.add('mv');

  function safe(name, fn) {
    try { fn(); } catch (err) { if (window.console) console.warn('[movimiento] ' + name, err); }
  }
  const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 400));

  /* ── Carga compartida de Hanzi Writer (misma id y promesa que linaje.js) ── */
  function loadHanziWriter() {
    if (window.__hanziWriterReady) return window.__hanziWriterReady;
    window.__hanziWriterReady = new Promise((resolve, reject) => {
      if (window.HanziWriter) { resolve(window.HanziWriter); return; }
      let s = document.getElementById('hanzi-writer-cdn');
      const done = () => (window.HanziWriter ? resolve(window.HanziWriter) : reject(new Error('HanziWriter no disponible')));
      if (!s) {
        s = document.createElement('script');
        s.id = 'hanzi-writer-cdn';
        s.src = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7/dist/hanzi-writer.min.js';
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

  /* ════════════ 1. GLOSARIO ════════════ */
  safe('glosario', () => {
    const section = document.getElementById('glosario');
    const terms = section ? Array.from(section.querySelectorAll('.term')) : [];
    if (!terms.length) return;

    const pad = document.createElement('div');
    pad.className = 'mv-pad';
    pad.setAttribute('aria-live', 'polite');
    let token = 0;
    let writers = [];
    let current = null;

    terms.forEach((term, i) => {
      const dt = term.querySelector('dt');
      const han = term.querySelector('.term-han');
      const name = term.querySelector('.term-name');
      if (!dt || !han) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mv-term-btn';
      btn.setAttribute('aria-expanded', 'false');
      btn.id = 'mv-term-' + i;
      while (dt.firstChild) btn.appendChild(dt.firstChild);
      dt.appendChild(btn);
      btn.title = 'Ver cómo se escribe ' + (name ? name.textContent : han.textContent);
      btn.addEventListener('click', () => write(term, btn, han.textContent.trim(), name ? name.textContent.trim() : ''));
    });

    function stopWriters() {
      writers.forEach(w => { try { w.pauseAnimation(); } catch (e) { /* nada */ } });
      writers = [];
    }

    function write(term, btn, chars, label) {
      const my = ++token;
      stopWriters();
      if (current && current !== term) {
        current.classList.remove('mv-writing');
        const old = current.querySelector('.mv-term-btn');
        if (old) old.setAttribute('aria-expanded', 'false');
      }
      current = term;
      term.classList.add('mv-writing');
      btn.setAttribute('aria-expanded', 'true');
      pad.id = 'mv-pad';
      btn.setAttribute('aria-controls', 'mv-pad');
      pad.classList.remove('is-open');
      pad.innerHTML = '';
      const size = window.matchMedia('(min-width: 900px)').matches ? 72 : 64;
      const glyphs = Array.from(chars);
      const cells = glyphs.map(ch => {
        const cell = document.createElement('span');
        cell.className = 'mv-pad-cell';
        cell.setAttribute('aria-hidden', 'true');
        cell.dataset.char = ch;
        pad.appendChild(cell);
        return cell;
      });
      const note = document.createElement('span');
      note.className = 'mv-pad-note';
      note.textContent = 'Trazo a trazo: ' + chars + (label ? ' (' + label + ')' : '');
      pad.appendChild(note);
      term.appendChild(pad);
      requestAnimationFrame(() => requestAnimationFrame(() => pad.classList.add('is-open')));

      const fallback = (cell) => {
        cell.innerHTML = '';
        const f = document.createElement('span');
        f.className = 'mv-pad-fallback';
        f.lang = 'zh-Hant';
        f.textContent = cell.dataset.char;
        cell.appendChild(f);
      };

      loadHanziWriter().then(HW => {
        if (my !== token) return;
        const rm = reduce();
        const ws = cells.map(cell => {
          let failed = false;
          const w = HW.create(cell, cell.dataset.char, {
            width: size, height: size, padding: 6, renderer: 'svg',
            showCharacter: rm, showOutline: true,
            strokeColor: '#c9a84c', outlineColor: 'rgba(201,168,76,0.16)',
            strokeAnimationSpeed: 2, delayBetweenStrokes: 40,
            onLoadCharDataError: () => { failed = true; fallback(cell); }
          });
          return { w, isFailed: () => failed };
        });
        writers = ws.map(x => x.w);
        if (rm) return;
        // Escribe los caracteres uno detrás de otro.
        let k = 0;
        const next = () => {
          if (my !== token || k >= ws.length) return;
          const item = ws[k++];
          if (item.isFailed()) { next(); return; }
          item.w.animateCharacter({ onComplete: () => setTimeout(next, 90) });
        };
        setTimeout(next, 280);
      }).catch(() => { if (my === token) cells.forEach(fallback); });
    }

    // Carga diferida: al acercarse al glosario o al primer toque.
    if (hasIO) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) { io.disconnect(); idle(() => loadHanziWriter()); }
      }, { rootMargin: '600px 0px' });
      io.observe(section);
    }
    section.addEventListener('pointerdown', () => loadHanziWriter(), { once: true, passive: true });
  });

  /* ════════════ 2. CINTAS ════════════ */
  safe('cintas', () => {
    const list = document.querySelector('#cintas .cintas-path');
    if (!list) return;
    const items = Array.from(list.querySelectorAll('.cinta'));
    if (items.length < 2) return;
    const colors = items.map(li => (li.style.getPropertyValue('--belt') || '#c9a84c').trim());
    const NS = 'http://www.w3.org/2000/svg';
    const last = items.length - 1;

    const layers = colors.map((c, i) => {
      const dark = i === last;
      const stitch = dark ? 'rgba(201,168,76,0.55)' : 'rgba(0,0,0,0.28)';
      const edge = dark ? ' stroke="#c9a84c" stroke-opacity="0.75" stroke-width="1.2"' : '';
      return '<g class="mv-belt-layer' + (i === 0 ? ' is-on' : '') + '">' +
        '<rect x="8" y="24" width="304" height="18" rx="3" fill="' + c + '"' + edge + '/>' +
        '<path class="mv-belt-stitch" stroke="' + stitch + '" d="M14 28.5 H306 M14 37.5 H306"/></g>';
    }).join('');

    const wrap = document.createElement('div');
    wrap.className = 'mv-belt';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML =
      '<svg viewBox="0 0 320 96" xmlns="' + NS + '" focusable="false">' + layers +
      '<g class="mv-knot">' +
        '<path class="mv-knot-fill" d="M150 44 L164 44 L141 90 L127 86 Z"/>' +
        '<path class="mv-knot-fill" d="M158 44 L172 42 L195 86 L181 90 Z"/>' +
        '<path class="mv-knot-line mv-knot-tail-line" pathLength="1" d="M150 44 L164 44 L141 90 L127 86 Z"/>' +
        '<path class="mv-knot-line mv-knot-tail-line" pathLength="1" d="M158 44 L172 42 L195 86 L181 90 Z"/>' +
        '<path class="mv-knot-fill" d="M145 21 L174 18 L177 45 L147 48 Z"/>' +
        '<path class="mv-knot-line" pathLength="1" d="M145 21 L174 18 L177 45 L147 48 Z"/>' +
        '<path class="mv-knot-line" pathLength="1" d="M149 23 L172 44"/>' +
      '</g></svg>';
    list.parentNode.insertBefore(wrap, list);
    const layerEls = Array.from(wrap.querySelectorAll('.mv-belt-layer'));

    let idx = -1;
    function setIndex(n) {
      if (n === idx) return;
      idx = n;
      layerEls.forEach((l, i) => l.classList.toggle('is-on', i === n));
      items.forEach((li, i) => {
        li.classList.toggle('mv-current', i === n);
        li.classList.toggle('mv-ahead', i > n);
      });
      wrap.classList.toggle('is-tied', n === last);
    }

    let ticking = false;
    function measure() {
      ticking = false;
      const r = list.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Recorrido: desde que la lista entra (85 % de la pantalla) hasta que su final sube al 50 %.
      const start = vh * 0.85;
      const end = vh * 0.5;
      const total = (r.height + start - end) || 1;
      const p = Math.min(1, Math.max(0, (start - r.top) / total));
      setIndex(Math.min(last, Math.floor(p * items.length * 0.999)));
    }
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(measure); } };
    let active = false;
    if (hasIO) {
      new IntersectionObserver((entries) => {
        const on = entries[0].isIntersecting;
        if (on && !active) { window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll); }
        if (!on && active) { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); }
        active = on;
        measure();
      }, { rootMargin: '200px 0px' }).observe(list);
    } else {
      setIndex(last);
    }
    measure();
  });

  /* ════════════ 3. CINCO ELEMENTOS ════════════ */
  safe('elementos', () => {
    const fig = document.querySelector('#panel-elementos .elementos-wheel');
    const svg = fig && fig.querySelector('svg');
    if (!svg) return;
    const ctlG = svg.querySelector('.wheel-control');
    const genG = svg.querySelector('.wheel-gen');
    const nodes = Array.from(svg.querySelectorAll('.wheel-nodes > g'));
    if (!ctlG || !genG || nodes.length !== 5) return;
    const NS = 'http://www.w3.org/2000/svg';
    fig.classList.add('mv-wheel');

    // Orden de los nodos en el SVG (de arriba, en sentido horario).
    const EL = [
      { key: 'madera', han: '木', name: 'La madera', obj: 'la madera' },
      { key: 'fuego', han: '火', name: 'El fuego', obj: 'el fuego' },
      { key: 'tierra', han: '土', name: 'La tierra', obj: 'la tierra' },
      { key: 'metal', han: '金', name: 'El metal', obj: 'el metal' },
      { key: 'agua', han: '水', name: 'El agua', obj: 'el agua' }
    ];
    const CX = 200, CY = 200, R = 138;
    const ctlLines = Array.from(ctlG.querySelectorAll('line')); // línea i: el elemento i controla al (i+2)%5

    // Flujo del ciclo de generación: un destello que recorre cada flecha.
    const flow = document.createElementNS(NS, 'g');
    flow.setAttribute('class', 'mv-flow');
    flow.setAttribute('aria-hidden', 'true');
    genG.querySelectorAll('path').forEach(p => {
      const c = document.createElementNS(NS, 'path');
      c.setAttribute('d', p.getAttribute('d'));
      c.setAttribute('pathLength', '100');
      flow.appendChild(c);
    });

    // Grupo que gira con las flechas; los nodos se mueven por el círculo sin girar el texto.
    const rot = document.createElementNS(NS, 'g');
    rot.setAttribute('class', 'mv-wheel-rot');
    ctlG.parentNode.insertBefore(rot, ctlG);
    rot.appendChild(ctlG);
    rot.appendChild(genG);
    rot.appendChild(flow);

    nodes.forEach((g, i) => {
      const ring = document.createElementNS(NS, 'circle');
      ring.setAttribute('r', '40');
      ring.setAttribute('class', 'mv-node-ring');
      g.insertBefore(ring, g.firstChild.nextSibling);
      g.addEventListener('click', () => select(i));
    });

    const caption = document.createElement('p');
    caption.className = 'mv-wheel-caption';
    caption.setAttribute('aria-live', 'polite');
    fig.appendChild(caption);

    // Filas de la lista: botones accesibles.
    const rows = Array.from(document.querySelectorAll('#panel-elementos .elementos-list > div'));
    const rowFor = {};
    rows.forEach(row => {
      const dt = row.querySelector('dt');
      const han = dt && dt.querySelector('span');
      const idxEl = han ? EL.findIndex(e => e.han === han.textContent.trim()) : -1;
      if (idxEl < 0) return;
      rowFor[idxEl] = row;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mv-el-btn';
      btn.setAttribute('aria-pressed', 'false');
      while (dt.firstChild) btn.appendChild(dt.firstChild);
      dt.appendChild(btn);
      row.addEventListener('click', () => select(idxEl));
    });

    let theta = 0;
    let anim = 0;
    function place(t) {
      rot.setAttribute('transform', 'rotate(' + t.toFixed(2) + ' ' + CX + ' ' + CY + ')');
      nodes.forEach((g, i) => {
        const a = (-90 + 72 * i + t) * Math.PI / 180;
        g.setAttribute('transform', 'translate(' + (CX + R * Math.cos(a)).toFixed(2) + ' ' + (CY + R * Math.sin(a)).toFixed(2) + ')');
      });
    }
    function rotateTo(target) {
      cancelAnimationFrame(anim);
      let delta = ((target - theta) % 360 + 540) % 360 - 180; // camino más corto
      const from = theta;
      const to = theta + delta;
      if (reduce() || Math.abs(delta) < 0.5) { theta = to; place(theta); return; }
      const dur = 650 + Math.abs(delta) * 2.2;
      const t0 = performance.now();
      const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        theta = from + (to - from) * ease(k);
        place(theta);
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }

    let sel = -1;
    function select(i) {
      sel = i;
      const ctl = (i + 2) % 5;
      const gen = (i + 1) % 5;
      nodes.forEach((g, k) => {
        g.classList.toggle('mv-on', k === i);
        g.classList.toggle('mv-ctl', k === ctl);
      });
      ctlLines.forEach((l, k) => l.classList.toggle('mv-pulse', k === i));
      rows.forEach(r => { r.classList.remove('mv-on', 'mv-ctl-row'); const b = r.querySelector('.mv-el-btn'); if (b) b.setAttribute('aria-pressed', 'false'); });
      if (rowFor[i]) { rowFor[i].classList.add('mv-on'); const b = rowFor[i].querySelector('.mv-el-btn'); if (b) b.setAttribute('aria-pressed', 'true'); }
      if (rowFor[ctl]) rowFor[ctl].classList.add('mv-ctl-row');
      caption.textContent = EL[i].name + ' genera ' + EL[gen].obj + ' y controla ' + EL[ctl].obj + '.';
      rotateTo(-72 * i);
    }
    place(0);

    // El flujo solo corre con la rueda en pantalla (y la pestaña visible).
    if (hasIO) {
      new IntersectionObserver((entries) => {
        fig.classList.toggle('mv-flow-on', entries[0].isIntersecting && !reduce());
      }).observe(svg);
    }
    window.__mvSelectElemento = select; // ayuda para pruebas
    return sel;
  });

  /* ════════════ 4. TÍTULOS: PINCEL + SELLO ════════════ */
  safe('titulos', () => {
    if (!hasIO) return;
    const heads = Array.from(document.querySelectorAll('main section h2[id$="-heading"], section h2[id$="-heading"]'))
      .filter((h, i, arr) => arr.indexOf(h) === i)
      .filter(h => !h.closest('#linaje, #inicio'));
    if (!heads.length) return;
    const pairs = heads.map(h => {
      // El recorte va en un envoltorio interno: el h2 sigue visible para IntersectionObserver.
      const inner = document.createElement('span');
      inner.className = 'mv-wipe';
      while (h.firstChild) inner.appendChild(h.firstChild);
      h.appendChild(inner);
      let label = h.previousElementSibling;
      if (!label || !label.classList.contains('section-label')) label = null;
      if (label && !label.querySelector('.mv-seal')) {
        const seal = document.createElement('span');
        seal.className = 'mv-seal';
        seal.setAttribute('aria-hidden', 'true');
        seal.lang = 'zh-Hant';
        seal.textContent = '洪';
        label.insertBefore(seal, label.firstChild);
      }
      return { h, inner, label };
    });
    root.classList.add('mv-wipe-ready', 'mv-seal-ready');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const h = entry.target;
        io.unobserve(h);
        const pair = pairs.find(p => p.h === h);
        if (!pair) return;
        const inner = pair.inner;
        inner.classList.add('mv-inked');
        if (pair.label) pair.label.classList.add('mv-stamped');
        const finish = () => inner.classList.add('mv-done');
        if (reduce()) finish();
        else setTimeout(finish, 1700);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.2 });
    heads.forEach(h => io.observe(h));
  });

  /* ════════════ 5. HORARIOS ════════════ */
  safe('horarios', () => {
    const cards = Array.from(document.querySelectorAll('#horarios .horario-card'));
    if (!cards.length) return;
    const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const KEYS = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

    const classes = cards.map(card => {
      const dayEl = card.querySelector('.horario-day');
      const timeEl = card.querySelector('.horario-time');
      if (!dayEl || !timeEl) return null;
      const days = norm(dayEl.textContent).split(/[^a-z]+/).filter(Boolean)
        .map(w => KEYS.indexOf(w.slice(0, 3))).filter(d => d >= 0);
      const times = timeEl.textContent.match(/(\d{1,2}:\d{2})/g) || [];
      if (!days.length || !times.length) return null;
      return { card, days, start: toMin(times[0]), end: times[1] ? toMin(times[1]) : toMin(times[0]) + 60, label: times[0] };
    }).filter(Boolean);
    if (!classes.length) return;

    /* Festivos en Zizur Mayor (Navarra). No se muestran en la web: solo evitan anunciar clase esos días.
       2026: Resolución 390/2025, BON 2-7-2025 (incluye los nacionales) + local de Zizur Mayor.
       2027: Resolución 232/2026, BON 28-5-2026. Falta el festivo local de Zizur Mayor 2027 (aún sin publicar;
       las fiestas pasan a ser el último miércoles de agosto): añadirlo cuando se conozca. */
    const HOLIDAYS = {
      2026: ['2026-01-01', '2026-01-06', '2026-03-19', '2026-04-02', '2026-04-03', '2026-04-06', '2026-05-01',
        '2026-08-15', '2026-10-12', '2026-11-02', '2026-12-03', '2026-12-08', '2026-12-25',
        '2026-08-26' /* fiestas de Zizur Mayor (26-30 ago), primer día; confirmar */],
      2027: ['2027-01-01', '2027-01-06', '2027-03-19', '2027-03-25', '2027-03-26', '2027-03-29', '2027-05-01',
        '2027-10-12', '2027-11-01', '2027-12-03', '2027-12-06', '2027-12-08', '2027-12-25']
    };
    const pad = (n) => String(n).padStart(2, '0');
    const iso = (dt) => dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
    // Año sin lista explícita: fechas fijas + Jueves Santo, Viernes Santo y Lunes de Pascua (algoritmo gregoriano anónimo).
    function fallbackHolidays(y) {
      const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
      const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
      const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
      const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
      const easter = Date.UTC(y, month - 1, day);
      const fixed = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-03', '12-06', '12-08', '12-25'].map(x => y + '-' + x);
      return fixed.concat([-3, -2, 1].map(o => iso(new Date(easter + o * 864e5))));
    }
    const holidayCache = {};
    function isHoliday(isoDate) {
      const y = Number(isoDate.slice(0, 4));
      const set = holidayCache[y] || (holidayCache[y] = new Set(HOLIDAYS[y] || fallbackHolidays(y)));
      return set.has(isoDate);
    }

    function madridNow() {
      // Para pruebas: ?hoy=YYYY-MM-DDTHH:MM se usa como hora de Madrid.
      const t = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(new URLSearchParams(location.search).get('hoy') || '');
      if (t) {
        const [y, m, d, hh, mm] = t.slice(1).map(Number);
        return { day: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), min: hh * 60 + mm, y, m, d };
      }
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Madrid', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }).formatToParts(new Date());
      const get = (t) => (parts.find(p => p.type === t) || {}).value;
      const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
      return { day: wd, min: Number(get('hour')) * 60 + Number(get('minute')), y: Number(get('year')), m: Number(get('month')), d: Number(get('day')) };
    }

    function badge(card, text, live, past) {
      let b = card.querySelector('.mv-badge');
      if (!b) {
        b = document.createElement('span');
        b.className = 'mv-badge';
        b.innerHTML = '<span class="mv-badge-dot" aria-hidden="true"></span><span class="mv-badge-text"></span>';
        card.insertBefore(b, card.querySelector('.horario-card-top'));
      }
      b.querySelector('.mv-badge-text').textContent = text;
      b.classList.toggle('is-live', !!live);
      b.classList.toggle('is-past', !!past);
    }

    function update() {
      const now = madridNow();
      if (now.day < 0) return;
      // Próxima clase que aún no ha empezado (hoy o en los 21 días siguientes), saltando festivos.
      let next = null;
      const todayHoliday = isHoliday(iso(new Date(Date.UTC(now.y, now.m - 1, now.d))));
      for (let off = 0; off <= 21 && !next; off++) {
        const dt = new Date(Date.UTC(now.y, now.m - 1, now.d + off));
        if (isHoliday(iso(dt))) continue;
        const d = dt.getUTCDay();
        const cands = classes.filter(c => c.days.includes(d) && (off > 0 || c.start > now.min))
          .sort((a, b) => a.start - b.start);
        if (cands.length) next = { c: cands[0], off, d, num: dt.getUTCDate() };
      }
      classes.forEach(c => {
        const card = c.card;
        const today = c.days.includes(now.day);
        const isNext = next && next.c === c;
        card.classList.toggle('mv-is-today', today && !todayHoliday);
        card.classList.toggle('mv-is-next', !!isNext);
        if (isNext) {
          const when = next.off === 0 ? 'hoy' : next.off === 1 ? 'mañana'
            : next.off <= 6 ? DAYS[next.d] : DAYS[next.d] + ' ' + next.num;
          badge(card, 'Próxima clase · ' + when + ', ' + c.label, true, false);
        } else if (today && todayHoliday) {
          badge(card, 'Hoy · festivo, no hay clase', false, true);
        } else if (today && now.min >= c.start && now.min < c.end) {
          badge(card, 'Hoy · en curso', true, false);
        } else if (today && now.min >= c.end) {
          badge(card, 'Hoy · terminada', false, true);
        } else if (today) {
          badge(card, 'Hoy', true, false);
        } else {
          const b = card.querySelector('.mv-badge');
          if (b) b.remove();
        }
      });
    }
    update();
    setInterval(() => { if (!document.hidden) update(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  });

  /* ════════════ 6. HERO: HUMO ════════════ */
  safe('humo', () => {
    const hero = document.getElementById('hero');
    const bg = hero && hero.querySelector('.hero-bg');
    if (!bg) return;
    function start() {
      if (reduce() || bg.querySelector('.mv-smoke')) return;
      const smoke = document.createElement('div');
      smoke.className = 'mv-smoke';
      smoke.setAttribute('aria-hidden', 'true');
      smoke.innerHTML = '<i></i><i></i><i></i>';
      bg.appendChild(smoke);
      requestAnimationFrame(() => requestAnimationFrame(() => smoke.classList.add('is-on')));
      if (hasIO) {
        new IntersectionObserver((entries) => {
          smoke.classList.toggle('is-paused', !entries[0].isIntersecting);
        }).observe(hero);
      }
    }
    const go = () => idle(start);
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
  });
})();
