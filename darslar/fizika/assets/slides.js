/* ===== Fizika videodars prezentatsiyalari — dvigatel =====
 * .s          — klavish bosilganda chiqadigan element (DOM tartibida)
 * .s.w        — oldingi element bilan birga chiqadi
 * .a          — slayd ochilishi bilan o'zi chiqadi (sarlavhalar)
 * data-a      — effekt: up|down|left|right|zoom|pop|blur|fade|grow|draw|mark|none
 * data-d      — kechikish (ms), data-dur — davomiyligi (ms)
 * data-run    — shu qadamda ACT[nom] harakatini ishga tushiradi: ACT.nom = {dur, ease, f(t, el, slide)}
 *               f(0) — harakatdan oldingi holat, f(1) — oxirgi holat (orqaga qaytishda ishlatiladi)
 */
(() => {
  'use strict';
  const W = 1920, H = 1080, NS = 'http://www.w3.org/2000/svg';
  const stage = document.getElementById('stage');

  /* ---- yordamchilar ---- */
  const E = {
    lin: t => t,
    io: t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
  };
  const P = window.P = {
    E,
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
    rad: d => d * Math.PI / 180,
    $: (root, sel) => root.querySelector(sel),
    $$: (root, sel) => [...root.querySelectorAll(sel)],
    set(el, attrs) { for (const k in attrs) el.setAttribute(k, attrs[k]); return el; },
    line(el, x1, y1, x2, y2) { el.setAttribute('x1', x1); el.setAttribute('y1', y1); el.setAttribute('x2', x2); el.setAttribute('y2', y2); },
    tr(el, x, y, r = 0, s = 1) { el.setAttribute('transform', `translate(${x} ${y}) rotate(${r}) scale(${s})`); },
    txt(el, s) { if (el.textContent !== s) el.textContent = s; },
    /* o'nli kasr vergul bilan, haqiqiy minus belgisi bilan */
    fmt(x, d = 1) {
      let s = (+x).toFixed(d);
      if (/^-0(\.0+)?$/.test(s)) s = s.slice(1);
      return s.replace('-', '−').replace('.', ',');
    },
    /* markazi (cx,cy), radius r, a1→a2 (gradus, soat strelkasiga teskari) yoy */
    arc(cx, cy, r, a1, a2) {
      const p = a => [cx + r * Math.cos(P.rad(a)), cy - r * Math.sin(P.rad(a))];
      const [x1, y1] = p(a1), [x2, y2] = p(a2);
      const large = Math.abs(a2 - a1) > 180 ? 1 : 0, sweep = a2 > a1 ? 0 : 1;
      return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${large} ${sweep} ${x2.toFixed(1)},${y2.toFixed(1)}`;
    },
  };

  /* ---- strelka uchlari (marker) ---- */
  /* ranglar CSS o'zgaruvchilaridan olinadi (to'q va oq mavzu uchun bir xil kod) */
  const CS = getComputedStyle(document.documentElement), cv = (n, d) => (CS.getPropertyValue(n).trim() || d);
  const COLORS = { o: cv('--o', '#fb923c'), g: cv('--g', '#34d399'), p: cv('--p', '#f472b6'), c: cv('--c', '#22d3ee'), y: cv('--y', '#facc15'),
    w: cv('--tx', '#eef2ff'), v: cv('--v', '#a78bfa'), r: cv('--r', '#f87171'), m: cv('--ax', '#c7d0f0'), b: cv('--b', '#60a5fa') };
  const defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.style.position = 'absolute';
  defs.innerHTML = '<defs>' + Object.entries(COLORS).map(([k, c]) =>
    `<marker id="ah-${k}" viewBox="0 0 10 10" refX="6.5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0.8 L10,5 L0,9.2 z" fill="${c}"/></marker>`).join('') + '</defs>';
  document.body.prepend(defs);

  /* ---- HUD ---- */
  const hud = document.createElement('div');
  hud.id = 'hud';
  /* logotip belgisi slides.js turgan papkadan olinadi */
  const BASE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
  hud.innerHTML = `<div class="l"><img class="lg" src="${BASE}logo-mark.svg" alt="">@fizika_ms_testlar</div><div class="r"></div><div id="bar"></div>`;
  stage.appendChild(hud);
  const black = document.createElement('div'); black.id = 'black'; document.body.appendChild(black);
  const help = document.createElement('div'); help.id = 'help';
  help.innerHTML = '<kbd>→</kbd><kbd>Probel</kbd><kbd>PgDn</kbd> keyingi qadam<br><kbd>←</kbd><kbd>PgUp</kbd> oldingi qadam<br>' +
    '<kbd>F</kbd> to‘liq ekran · <kbd>B</kbd> ekranni yashirish<br><kbd>R</kbd> slaydni boshidan · <kbd>H</kbd> pastki yozuvlar<br><kbd>Home</kbd>/<kbd>End</kbd> boshi/oxiri · <kbd>?</kbd> yordam<br>' +
    '<hr><kbd>D</kbd> ruchka · <kbd>M</kbd> marker · <kbd>E</kbd> o‘chirg‘ich<br><kbd>L</kbd> lazer ko‘rsatkich · <kbd>Esc</kbd> oddiy rejim<br>' +
    '<kbd>1</kbd>…<kbd>6</kbd> rang · <kbd>C</kbd> slaydni tozalash · <kbd>Ctrl</kbd>+<kbd>Z</kbd> bekor qilish<br>' +
    '<span style="opacity:.7">Asboblar paneli — sichqonchani ekranning chap chetiga olib boring</span>';
  document.body.appendChild(help);

  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = `translate(-50%,-50%) scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  /* ---- tween va taymerlar ---- */
  let tweens = new Set(), timers = [];
  function tween(dur, fn, ease = 'lin') {
    const o = { stop: false }, t0 = performance.now(), e = E[ease] || E.lin;
    tweens.add(o);
    const fr = now => {
      if (o.stop) return;
      const t = Math.min(1, (now - t0) / dur);
      fn(e(t));
      if (t < 1) requestAnimationFrame(fr); else tweens.delete(o);
    };
    fn(0);
    requestAnimationFrame(fr);
    return o;
  }
  function killAll() {
    tweens.forEach(o => (o.stop = true)); tweens.clear();
    timers.forEach(clearTimeout); timers = [];
  }

  /* ---- slaydlarni tayyorlash ---- */
  const slides = [...stage.querySelectorAll('.slide')];
  const GEOM = ['path', 'line', 'polyline', 'polygon', 'circle', 'rect', 'ellipse'];
  /* SVG matnida «a⃗» (U+20D7) — harf ustiga strelka chizamiz */
  function svgVectors() {
    stage.querySelectorAll('svg text').forEach(t => {
      const s = t.textContent;
      if (!s.includes('⃗') || t.children.length) return;
      const fs = parseFloat(getComputedStyle(t).fontSize) || 38;
      t.textContent = '';
      let buf = '', dyBack = 0;
      const add = (txt, attrs) => {
        const ts = document.createElementNS(NS, 'tspan');
        ts.textContent = txt;
        for (const k in attrs) ts.setAttribute(k, attrs[k]);
        t.appendChild(ts);
      };
      const flush = () => { if (buf) { add(buf, dyBack ? { dy: dyBack, dx: fs * .06 } : {}); dyBack = 0; buf = ''; } };
      for (let i = 0; i < s.length; i++) {
        if (s[i + 1] === '⃗') {
          flush();
          add(s[i], dyBack ? { dy: dyBack, dx: fs * .06 } : {}); dyBack = 0;
          add('→', { dx: -fs * .56, dy: -fs * .64, 'font-size': fs * .6, 'font-style': 'normal' });
          dyBack = fs * .64; i++;
        } else buf += s[i];
      }
      flush();
    });
  }

  function prep() {
    svgVectors();
    slides.forEach(sl => {
      let steps = [];
      const all = [...sl.querySelectorAll('.s')];
      if (all.some(el => el.dataset.o)) {
        /* data-o="N" — aniq tartib raqami (bir xil N — birga chiqadi) */
        const m = new Map();
        all.forEach(el => { const o = +el.dataset.o || 0; if (!m.has(o)) m.set(o, []); m.get(o).push(el); });
        steps = [...m.keys()].sort((a, b) => a - b).map(o => m.get(o));
      } else {
        all.forEach(el => {
          if (el.classList.contains('w') && steps.length) steps[steps.length - 1].push(el);
          else steps.push([el]);
        });
      }
      sl._steps = steps;
      sl._autos = [...sl.querySelectorAll('.a')];
    });
    stage.querySelectorAll('[data-a=grow]').forEach(el => {
      el._end = { x2: +el.getAttribute('x2'), y2: +el.getAttribute('y2') };
    });
    stage.querySelectorAll('[data-a=draw]').forEach(el => {
      const ts = GEOM.includes(el.tagName) ? [el] : [...el.querySelectorAll(GEOM.join(','))];
      el._dt = ts.map(t => { const L = Math.ceil(t.getTotalLength()) + 2; return [t, L]; });
    });
  }

  const ACT = () => window.ACT || {};
  function act(el) {
    const a = ACT()[el.dataset.run] || (window.BASEACT || {})[el.dataset.run];
    if (!a) console.warn('Harakat topilmadi:', el.dataset.run);
    return a;
  }
  function setGrow(el, t) {
    const x1 = +el.getAttribute('x1'), y1 = +el.getAttribute('y1');
    el.setAttribute('x2', x1 + (el._end.x2 - x1) * t);
    el.setAttribute('y2', y1 + (el._end.y2 - y1) * t);
  }
  function reveal(el, anim) {
    el.classList.add('on');
    const a = el.dataset.a, dur = +el.dataset.dur;
    if (a === 'grow') {
      if (anim) tween(dur || 750, t => setGrow(el, t), 'out'); else setGrow(el, 1);
    } else if (a === 'draw') {
      el._dt.forEach(([t, L]) => {
        t.style.strokeDasharray = `${L} ${L}`;
        t.style.transition = anim ? `stroke-dashoffset ${dur || 1300}ms ease-in-out` : 'none';
        t.getBoundingClientRect();
        t.style.strokeDashoffset = 0;
      });
    }
    if (el.dataset.run) {
      const A = act(el);
      if (A) {
        const sl = el.closest('.slide');
        if (anim) tween(A.dur || 1500, t => A.f(t, el, sl), A.ease || 'lin');
        else A.f(1, el, sl);
      }
    }
  }
  function hide(el) {
    el.classList.remove('on');
    if (el.dataset.run) { const A = act(el); if (A) A.f(0, el, el.closest('.slide')); }
    if (el.dataset.a === 'grow') setGrow(el, 0);
    else if (el.dataset.a === 'draw') el._dt.forEach(([t, L]) => {
      t.style.transition = 'none'; t.style.strokeDasharray = `${L} ${L}`; t.style.strokeDashoffset = L;
    });
  }

  /* slaydni k-qadam holatiga darhol keltirish */
  function render(sl, k, autosOn) {
    killAll();
    sl.classList.add('instant');
    const flat = sl._steps.flat();
    for (let i = flat.length - 1; i >= 0; i--) hide(flat[i]);
    sl._autos.forEach(el => (autosOn ? reveal(el, false) : hide(el)));
    for (let j = 0; j < k; j++) sl._steps[j].forEach(el => reveal(el, false));
    void sl.offsetWidth;
    sl.classList.remove('instant');
  }
  function revealStep(sl, j) {
    sl._steps[j].forEach(el => {
      const d = +el.dataset.d || 0;
      if (d) timers.push(setTimeout(() => reveal(el, true), d)); else reveal(el, true);
    });
  }

  /* ---- navigatsiya ---- */
  let cur = -1, k = 0;
  function enter(i) {
    const sl = slides[i];
    render(sl, 0, false);
    sl._autos.forEach(el => timers.push(setTimeout(() => reveal(el, true), 200 + (+el.dataset.d || 0))));
  }
  function goto(i, step, anim) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    const sl = slides[i];
    slides.forEach((s, n) => { s.classList.toggle('active', n === i); s.classList.toggle('past', n < i); });
    const entering = i !== cur;
    cur = i;
    k = Math.max(0, Math.min(sl._steps.length, step));
    if (entering && anim && k === 0) enter(i); else render(sl, k, true);
    if (entering) INK.slide();
    update();
  }
  function next() {
    const sl = slides[cur];
    if (k < sl._steps.length) { revealStep(sl, k); k++; update(); }
    else if (cur < slides.length - 1) goto(cur + 1, 0, true);
  }
  function prev() {
    const sl = slides[cur];
    if (k > 0) { k--; render(sl, k, true); update(); }
    else if (cur > 0) goto(cur - 1, 1e9, false);
  }
  function update() {
    const sl = slides[cur], n = slides.length, tot = sl._steps.length;
    hud.querySelector('.r').textContent = `${document.body.dataset.lesson || ''}   ${cur + 1} / ${n}`;
    document.getElementById('bar').style.width = ((cur + (tot ? k / tot : 1)) / n * 100) + '%';
    history.replaceState(null, '', `#${cur + 1}.${k}`);
  }


  /* ===== Ruchka (chizish), lazer ko'rsatkich va to'liq ekran paneli =====
   * D — ruchka · M — marker · E — o'chirg'ich · L — lazer · C — slaydni tozalash
   * 1…6 — rang · Ctrl+Z — bekor qilish · Esc — oddiy rejim
   * Panel ekranning chap chetiga sichqoncha olib borilganda chiqadi.
   * Chizilganlar har bir slayd uchun alohida saqlanadi. */
  const INK = (() => {
    const css = document.createElement('style');
    css.textContent = `
#ink{position:absolute;left:0;top:0;width:${W}px;height:${H}px;z-index:40;pointer-events:none;touch-action:none}
body.ink-pen #ink,body.ink-hl #ink,body.ink-er #ink{pointer-events:auto}
#laser{position:absolute;z-index:41;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;pointer-events:none;display:none;
  background:radial-gradient(circle,#fff 0 18%,#ff2d2d 34%,rgba(255,45,45,.35) 62%,rgba(255,45,45,0) 72%);box-shadow:0 0 18px 6px rgba(255,40,40,.45)}
body.ink-laser #laser.in{display:block}
body.ink-laser,body.ink-laser *{cursor:none!important}
body.idle,body.idle *{cursor:none!important}
#tools{position:fixed;left:10px;top:50%;z-index:70;transform:translate(-130%,-50%);transition:transform .22s ease,opacity .22s;opacity:0;
  display:grid;grid-template-columns:repeat(2,42px);gap:5px;padding:9px;border-radius:16px;background:rgba(255,255,255,.97);
  border:1px solid #cbd5e1;box-shadow:0 10px 30px rgba(15,23,42,.18);font:14px/1 "Segoe UI",Roboto,sans-serif;user-select:none}
#tools.show{transform:translate(0,-50%);opacity:1}
#tools button{all:unset;box-sizing:border-box;width:42px;height:42px;border-radius:10px;display:grid;place-items:center;cursor:pointer;color:#334155}
#tools button:hover{background:#f1f5f9}
#tools button.on{background:#e0f2fe;color:#0369a1;box-shadow:inset 0 0 0 2px #38bdf8}
#tools svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#tools .sep{grid-column:1/-1;height:1px;background:#e2e8f0;margin:3px 2px}
#tools .col i{width:22px;height:22px;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px #fff,0 0 0 3px rgba(0,0,0,.12)}
#tools .col.on{background:none;box-shadow:none}
#tools .col.on i{box-shadow:0 0 0 3px #fff,0 0 0 5px var(--c)}
#tools .sz i{border-radius:50%;background:#334155}
#tools .sz.on{background:#f1f5f9;box-shadow:inset 0 0 0 2px #94a3b8}
#help hr{border:0;border-top:1px solid rgba(128,128,128,.35);margin:10px 0}
#hud .l .lg{height:32px;width:32px;vertical-align:-9px;margin-right:12px}`;
    document.head.appendChild(css);

    const cv = document.createElement('canvas'); cv.id = 'ink';
    const laser = document.createElement('div'); laser.id = 'laser';
    stage.insertBefore(cv, hud); stage.insertBefore(laser, hud);
    const ctx = cv.getContext('2d');

    const COLS = ['#dc2626', '#2563eb', '#16a34a', '#1e293b', '#ea580c', '#facc15'];
    const COLN = ['qizil', 'ko‘k', 'yashil', 'qora', 'to‘q sariq', 'sariq'];
    const SIZES = [3, 5, 8, 13];
    let mode = 'none', color = COLS[0], size = SIZES[1];
    let live = null, erasing = false, pid = null;
    const store = new Map();               // slayd raqami → {strokes, undo}
    const page = () => { if (!store.has(cur)) store.set(cur, { strokes: [], undo: [] }); return store.get(cur); };
    const snap = () => { const p = page(); p.undo.push(p.strokes.slice()); if (p.undo.length > 60) p.undo.shift(); };
    const hlW = () => size * 4 + 12;

    /* ---- chizish ---- */
    function resize() {
      const s = Math.min(innerWidth / W, innerHeight / H), d = Math.min(2.5, (devicePixelRatio || 1) * s);
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      redraw();
    }
    function drawStroke(st) {
      const p = st.pts;
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = ctx.fillStyle = st.c;
      if (st.hl) { ctx.globalAlpha = .32; ctx.globalCompositeOperation = 'multiply'; }
      ctx.lineWidth = st.w;
      ctx.beginPath();
      const dot = p.length === 1 || (p.length === 2 && Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) < .5);
      if (dot) { ctx.arc(p[0][0], p[0][1], st.w / 2, 0, 7); ctx.fill(); ctx.restore(); return; }
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) {
        const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
        ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
      }
      const L = p[p.length - 1]; ctx.lineTo(L[0], L[1]);
      ctx.stroke();
      ctx.restore();
    }
    function redraw() {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
      const p = store.get(cur);
      if (p) p.strokes.forEach(drawStroke);
      if (live) drawStroke(live);
    }
    let raf = 0;
    const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; redraw(); }); };

    /* ekran koordinatasi → slayd koordinatasi (1920×1080) */
    function pos(e) {
      const r = stage.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
    }
    /* nuqtadan kesmagacha masofa */
    function dseg(q, a, b) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      let t = L ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
      return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
    }
    function erase(q) {
      const p = page(), R = 16;
      const keep = p.strokes.filter(st => {
        const pts = st.pts, r = R + st.w / 2;
        if (pts.length === 1) return Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) > r;
        for (let i = 1; i < pts.length; i++) if (dseg(q, pts[i - 1], pts[i]) <= r) return false;
        return true;
      });
      if (keep.length !== p.strokes.length) { if (!erasing) { snap(); erasing = true; } p.strokes = keep; later(); }
    }

    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (_) {}
      tools.classList.remove('show');
      const q = pos(e);
      if (mode === 'er') { erasing = false; erase(q); return; }
      live = { c: color, w: mode === 'hl' ? hlW() : size, hl: mode === 'hl', pts: [q] };
      later();
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!evs.length) evs = [e];
      if (mode === 'er') { evs.forEach(ev => erase(pos(ev))); return; }
      if (!live) return;
      evs.forEach(ev => {
        const q = pos(ev), L = live.pts[live.pts.length - 1];
        if (Math.hypot(q[0] - L[0], q[1] - L[1]) > 1.2) live.pts.push(q);
      });
      later();
    });
    const up = e => {
      if (e.pointerId !== pid) return;
      pid = null;
      if (mode === 'er') { erasing = false; return; }
      if (live) { snap(); page().strokes.push(live); live = null; later(); }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    /* sichqonchaning o'ng tugmasi chizish rejimida slaydni orqaga qaytarmasin */
    cv.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); });

    /* ---- lazer ---- */
    addEventListener('pointermove', e => {
      if (mode !== 'laser') return;
      const [x, y] = pos(e);
      laser.style.left = x + 'px'; laser.style.top = y + 'px';
      laser.classList.toggle('in', x >= 0 && y >= 0 && x <= W && y <= H);
    });

    /* ---- panel ---- */
    const ic = {
      fs: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
      fsx: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
      laser: '<circle cx="12" cy="12" r="3.2" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
      pen: '<path d="M4 20l1.2-4.6L16.5 4.1a2.1 2.1 0 013 3L8.2 18.4z"/><path d="M14.5 6.1l3 3"/>',
      hl: '<path d="M8.5 14.5l7.8-9.3a2 2 0 012.8-.2l.6.5a2 2 0 01.2 2.8l-7.8 9.3z"/><path d="M8.5 14.5l-1.6 3.6 1.4 1.2 3.8-1.2"/><path d="M3 21h8"/>',
      er: '<path d="M7.5 20h12"/><path d="M4.6 14.6l8.8-8.8a2 2 0 012.8 0l3 3a2 2 0 010 2.8L11.4 19.4a2 2 0 01-1.4.6H7.8a2 2 0 01-1.4-.6l-1.8-1.8a2 2 0 010-2.8z"/><path d="M9 10.2l5.8 5.8"/>',
      undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>',
      clear: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
      help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 014.9.7c0 1.7-2.5 2.3-2.5 3.8"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
    };
    const svg = k => `<svg viewBox="0 0 24 24">${ic[k]}</svg>`;
    const tools = document.createElement('div'); tools.id = 'tools';
    tools.innerHTML =
      `<button data-t="fs" title="To‘liq ekran (F)">${svg('fs')}</button>` +
      `<button data-t="laser" title="Lazer ko‘rsatkich (L)">${svg('laser')}</button>` +
      `<button data-t="pen" title="Ruchka (D)">${svg('pen')}</button>` +
      `<button data-t="hl" title="Marker (M)">${svg('hl')}</button>` +
      `<button data-t="er" title="O‘chirg‘ich (E)">${svg('er')}</button>` +
      `<button data-t="undo" title="Bekor qilish (Ctrl+Z)">${svg('undo')}</button>` +
      `<button data-t="clear" title="Slaydni tozalash (C)">${svg('clear')}</button>` +
      `<button data-t="help" title="Yordam (?)">${svg('help')}</button>` +
      '<i class="sep"></i>' +
      COLS.map((c, i) => `<button class="col" data-c="${i}" title="${COLN[i]} (${i + 1})" style="--c:${c}"><i></i></button>`).join('') +
      '<i class="sep"></i>' +
      SIZES.map((s, i) => `<button class="sz" data-s="${i}" title="Qalinlik ${i + 1}"><i style="width:${s + 3}px;height:${s + 3}px"></i></button>`).join('');
    document.body.appendChild(tools);

    function setMode(m) {
      mode = mode === m ? 'none' : m;
      document.body.classList.remove('ink-pen', 'ink-hl', 'ink-er', 'ink-laser', 'idle');
      if (mode !== 'none') document.body.classList.add('ink-' + mode);
      if (mode !== 'laser') laser.classList.remove('in');
      cursor(); sync();
    }
    const ensurePen = () => { if (mode !== 'pen' && mode !== 'hl') { mode = 'none'; setMode('pen'); } else { cursor(); sync(); } };
    function setColor(i) { color = COLS[i]; ensurePen(); }
    function setSize(i) { size = SIZES[i]; ensurePen(); }
    function cursor() {
      /* kursor — tanlangan rang va qalinlikdagi doiracha */
      let c = '';
      if (mode === 'pen' || mode === 'hl') {
        const sc = Math.min(innerWidth / W, innerHeight / H);
        const r = Math.max(3, Math.min(14, (mode === 'hl' ? hlW() : size) * sc / 2)), S = Math.ceil(r * 2 + 4);
        const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><circle cx="${S / 2}" cy="${S / 2}" r="${r}" fill="${color}" fill-opacity="${mode === 'hl' ? .45 : 1}" stroke="#fff" stroke-width="1.2"/></svg>`;
        c = `url("data:image/svg+xml,${encodeURIComponent(s)}") ${S / 2} ${S / 2}, crosshair`;
      } else if (mode === 'er') {
        const s = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><circle cx="18" cy="18" r="15" fill="rgba(255,255,255,.6)" stroke="#475569" stroke-width="2" stroke-dasharray="4 3"/></svg>';
        c = `url("data:image/svg+xml,${encodeURIComponent(s)}") 18 18, cell`;
      }
      cv.style.cursor = c;
    }
    function sync() {
      tools.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === mode));
      tools.querySelectorAll('.col').forEach(b => b.classList.toggle('on', COLS[b.dataset.c] === color));
      tools.querySelectorAll('.sz').forEach(b => b.classList.toggle('on', SIZES[b.dataset.s] === size));
      tools.querySelector('[data-t=fs]').innerHTML = svg(document.fullscreenElement ? 'fsx' : 'fs');
      tools.querySelector('[data-t=help]').classList.toggle('on', document.body.classList.contains('help'));
    }
    function fullscreen() {
      if (document.fullscreenElement) document.exitFullscreen();
      else { const r = document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); }
    }
    function undo() { const p = page(); if (p.undo.length) { p.strokes = p.undo.pop(); redraw(); } }
    function clear() { const p = page(); if (p.strokes.length) { snap(); p.strokes = []; redraw(); } }
    document.addEventListener('fullscreenchange', () => { sync(); setTimeout(cursor, 100); });

    ['mousedown', 'pointerdown', 'contextmenu'].forEach(ev => tools.addEventListener(ev, e => {
      e.stopPropagation();
      if (ev === 'contextmenu') e.preventDefault();
    }));
    tools.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b) return;
      const t = b.dataset.t;
      if (t === 'fs') fullscreen();
      else if (t === 'undo') undo();
      else if (t === 'clear') clear();
      else if (t === 'help') { document.body.classList.toggle('help'); sync(); }
      else if (t) setMode(t);
      else if (b.dataset.c) setColor(+b.dataset.c);
      else if (b.dataset.s) setSize(+b.dataset.s);
    });

    /* panel chap chetga yaqinlashganda chiqadi; sichqoncha qimirlamasa kursor yashirinadi */
    let hideT = 0, idleT = 0;
    const show = () => { tools.classList.add('show'); clearTimeout(hideT); };
    const hideSoon = ms => { clearTimeout(hideT); hideT = setTimeout(() => { if (!tools.matches(':hover')) tools.classList.remove('show'); }, ms); };
    addEventListener('mousemove', e => {
      document.body.classList.remove('idle'); clearTimeout(idleT);
      if (mode === 'none') idleT = setTimeout(() => { if (mode === 'none' && !tools.matches(':hover')) document.body.classList.add('idle'); }, 2500);
      if (pid !== null) return;
      if (e.clientX < 70 || tools.matches(':hover')) show(); else if (tools.classList.contains('show')) hideSoon(700);
    });
    show(); hideSoon(3500);           // ochilganda bir necha soniya ko'rinib turadi
    sync();
    addEventListener('resize', () => { resize(); cursor(); });
    resize();

    return {
      get busy() { return mode === 'pen' || mode === 'hl' || mode === 'er'; },
      key(K) {
        const m = { d: 'pen', D: 'pen', m: 'hl', M: 'hl', e: 'er', E: 'er', l: 'laser', L: 'laser' }[K];
        if (m) { setMode(m); return true; }
        if (K === 'c' || K === 'C') { clear(); return true; }
        if (K >= '1' && K <= '6') { setColor(+K - 1); return true; }
        if (K === 'Escape' && mode !== 'none') { setMode(mode); return true; }
        return false;
      },
      undo, fullscreen, sync,
      slide() { live = null; pid = null; redraw(); },
      count() { const p = store.get(cur); return p ? p.strokes.length : 0; },
    };
  })();
  window.INK = INK;

  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'я' || e.key === 'Я')) { e.preventDefault(); INK.undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (INK.key(e.key)) { e.preventDefault(); return; }
    const K = e.key;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(K)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(K)) { e.preventDefault(); prev(); }
    else if (K === 'Home') goto(0, 0, true);
    else if (K === 'End') goto(slides.length - 1, 1e9, false);
    else if (K === 'f' || K === 'F' || K === 'а' || K === 'А') INK.fullscreen();
    else if (K === 'b' || K === 'B' || K === '.') document.body.classList.toggle('black');
    else if (K === 'h' || K === 'H') document.body.classList.toggle('nohud');
    else if (K === 'r' || K === 'R') { k = 0; enter(cur); update(); }
    else if (K === '?' || K === '/') { document.body.classList.toggle('help'); INK.sync(); }
  });
  addEventListener('mousedown', e => { if (e.button === 0 && !INK.busy) next(); });
  addEventListener('contextmenu', e => { e.preventDefault(); if (!INK.busy) prev(); });

  addEventListener('load', () => {
    prep();
    const m = location.hash.match(/^#(\d+)(?:\.(\d+))?/);
    if (m) goto(+m[1] - 1, +(m[2] || 0), false); else goto(0, 0, true);
  });
})();
