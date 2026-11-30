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
    '<hr><kbd>D</kbd> ruchka (chizish) yoqish / o‘chirish<br><kbd>1</kbd>…<kbd>5</kbd> rang (qizil, ko‘k, yashil, qora, marker)<br>' +
    '<kbd>E</kbd> o‘chirg‘ich · <kbd>Z</kbd> / o‘ng tugma — oxirgi chiziqni bekor qilish<br><kbd>C</kbd> slaydni tozalash · <kbd>Esc</kbd> chizishdan chiqish<br>' +
    '<kbd>L</kbd> lazer ko‘rsatkich<br><span style="opacity:.7">Pastki chap burchakdagi panel: ‹ › — slaydlar, ⛶ — to‘liq ekran, ✎ — ruchka</span>';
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
    INK.navSync();
  }


  /* ===== Boshqaruv paneli: ‹ › strelkalar, to'liq ekran, ruchka =====
   * Pastki chap burchakda doim turadi. Ruchka yoqilsa — ranglar, qalinlik, o'chirg'ich,
   * bekor qilish va tozalash ochiladi. Chizilganlar har bir slayd uchun alohida saqlanadi.
   * D — ruchka · 1…5 — rang (5 — marker) · E — o'chirg'ich · Z / o'ng tugma — bekor qilish
   * C — tozalash · Esc — chizishdan chiqish · L — lazer ko'rsatkich */
  const INK = (() => {
    const css = document.createElement('style');
    css.textContent = `
#ink{position:absolute;left:0;top:0;width:${W}px;height:${H}px;z-index:40;pointer-events:none;touch-action:none}
body.drawing #ink{pointer-events:auto}
#laser{position:absolute;z-index:41;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;pointer-events:none;display:none;
  background:radial-gradient(circle,#fff 0 18%,#ff2d2d 34%,rgba(255,45,45,.35) 62%,rgba(255,45,45,0) 72%);box-shadow:0 0 18px 6px rgba(255,40,40,.45)}
body.laser #laser.in{display:block}
body.laser,body.laser *{cursor:none!important}
body.idle,body.idle *{cursor:none!important}
#annot-ui{position:fixed;left:18px;bottom:16px;z-index:70;display:flex;align-items:center;gap:6px;padding:6px;border-radius:999px;
  background:rgba(19,36,74,.86);box-shadow:0 6px 22px rgba(0,0,0,.28);transition:opacity .3s;user-select:none}
#annot-ui:not(.on){opacity:.85}
#annot-ui.on{background:#13244a}
#annot-ui:hover{opacity:1}
body.nohud #annot-ui:not(:hover){opacity:0}
#annot-ui button{all:unset;box-sizing:border-box;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;cursor:pointer}
#annot-ui button:hover{background:rgba(255,255,255,.14)}
#annot-ui button.sel{background:rgba(255,255,255,.24)}
#annot-ui button:disabled{opacity:.35;cursor:default;background:transparent}
#annot-ui svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#annot-ui #an-toggle{background:#1155cc}
#annot-ui.on #an-toggle{background:#e2681f}
#an-panel{display:none;align-items:center;gap:4px}
#annot-ui.on #an-panel{display:flex}
#annot-ui .an-c::after{content:'';display:block;width:22px;height:22px;border-radius:50%;background:var(--c);border:2px solid rgba(255,255,255,.75);box-sizing:border-box;transition:transform .15s}
#annot-ui .an-c.sel{background:transparent}
#annot-ui .an-c.sel::after{transform:scale(1.25);border-color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.35)}
#annot-ui .an-sep{width:1px;height:26px;background:rgba(255,255,255,.25);margin:0 3px}
#hud .l{left:330px!important}
#help hr{border:0;border-top:1px solid rgba(128,128,128,.35);margin:10px 0}
#hud .l .lg{height:32px;width:32px;vertical-align:-9px;margin-right:12px}`;
    document.head.appendChild(css);

    const cv = document.createElement('canvas'); cv.id = 'ink';
    const laser = document.createElement('div'); laser.id = 'laser';
    stage.insertBefore(cv, hud); stage.insertBefore(laser, hud);
    const ctx = cv.getContext('2d');

    const COLORS = [
      { c: '#e5322d', name: 'Qizil' },
      { c: '#1155cc', name: 'Ko‘k' },
      { c: '#0f9d58', name: 'Yashil' },
      { c: '#1b2638', name: 'Qora' },
      { c: '#ffc93c', name: 'Marker', marker: true },
    ];
    const WIDTH = { thin: 5, thick: 11 };
    let active = false, tool = 'pen', colorIx = 0, widthKey = 'thin', laserOn = false;
    let live = null, erasing = false, pid = null;
    const store = new Map();               // slayd raqami → {strokes, undo}
    const page = () => { if (!store.has(cur)) store.set(cur, { strokes: [], undo: [] }); return store.get(cur); };
    const snap = () => { const p = page(); p.undo.push(p.strokes.slice()); if (p.undo.length > 60) p.undo.shift(); };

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
      if (st.hl) { ctx.globalAlpha = .38; ctx.globalCompositeOperation = 'multiply'; }
      const dot = p.length === 1 || (p.length === 2 && Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) < .5);
      if (dot) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], st.w * (p[0][2] || 1) / 2, 0, 7); ctx.fill(); ctx.restore(); return; }
      if (st.pr) {
        /* stilus bosimi: har bir bo'lak o'z qalinligida */
        for (let i = 1; i < p.length; i++) {
          ctx.lineWidth = st.w * (p[i - 1][2] + p[i][2]) / 2;
          ctx.beginPath(); ctx.moveTo(p[i - 1][0], p[i - 1][1]); ctx.lineTo(p[i][0], p[i][1]); ctx.stroke();
        }
      } else {
        ctx.lineWidth = st.w;
        ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++) {
          const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
          ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
        }
        const L = p[p.length - 1]; ctx.lineTo(L[0], L[1]); ctx.stroke();
      }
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
    function dseg(q, a, b) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      let t = L ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
      return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
    }
    function erase(q) {
      const p = page(), R = 18;
      const keep = p.strokes.filter(st => {
        const pts = st.pts, r = R + st.w / 2;
        if (pts.length === 1) return Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) > r;
        for (let i = 1; i < pts.length; i++) if (dseg(q, pts[i - 1], pts[i]) <= r) return false;
        return true;
      });
      if (keep.length !== p.strokes.length) { if (!erasing) { snap(); erasing = true; } p.strokes = keep; later(); }
    }
    const prs = (e, on) => on ? .4 + (e.pressure || .5) * 1.2 : 1;

    cv.addEventListener('pointerdown', e => {
      if (!active || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); e.stopPropagation();
      pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (_) {}
      const q = pos(e);
      if (tool === 'eraser') { erasing = false; erase(q); return; }
      const o = COLORS[colorIx], pr = e.pointerType === 'pen' && !o.marker;
      live = { c: o.c, w: o.marker ? 30 : WIDTH[widthKey], hl: !!o.marker, pr, pts: [[q[0], q[1], prs(e, pr)]] };
      later();
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!evs.length) evs = [e];
      if (tool === 'eraser') { evs.forEach(ev => erase(pos(ev))); return; }
      if (!live) return;
      evs.forEach(ev => {
        const q = pos(ev), L = live.pts[live.pts.length - 1];
        if (Math.hypot(q[0] - L[0], q[1] - L[1]) > 1.2) live.pts.push([q[0], q[1], prs(ev, live.pr)]);
      });
      later();
    });
    const up = e => {
      if (e.pointerId !== pid) return;
      pid = null;
      if (tool === 'eraser') { erasing = false; return; }
      if (live) { snap(); page().strokes.push(live); live = null; later(); }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    /* chizish rejimida o'ng tugma — oxirgi chiziqni bekor qilish */
    cv.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if (active) undo(); });

    /* ---- lazer ---- */
    addEventListener('pointermove', e => {
      if (!laserOn) return;
      const [x, y] = pos(e);
      laser.style.left = x + 'px'; laser.style.top = y + 'px';
      laser.classList.toggle('in', x >= 0 && y >= 0 && x <= W && y <= H);
    });

    /* ---- panel ---- */
    const ICON = {
      prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
      next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
      pen: '<svg viewBox="0 0 24 24"><path d="M4 20l4.5-1L19 8.5 15.5 5 5 15.5z"/><path d="M13.5 7l3.5 3.5"/></svg>',
      thin: '<svg viewBox="0 0 24 24"><path d="M5 17C9 9 14 15 19 7" style="stroke-width:1.6"/></svg>',
      thick: '<svg viewBox="0 0 24 24"><path d="M5 17C9 9 14 15 19 7" style="stroke-width:4"/></svg>',
      eraser: '<svg viewBox="0 0 24 24"><path d="M8 20h12"/><path d="M4.5 14.5l9-9 6 6-7.5 7.5H9z"/><path d="M9 10l6 6"/></svg>',
      undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
      clear: '<svg viewBox="0 0 24 24"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>',
      fsOn: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg>',
      fsOff: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/></svg>',
    };
    const ui = document.createElement('div'); ui.id = 'annot-ui';
    ui.innerHTML =
      '<button id="an-prev" title="Oldingi (←)">' + ICON.prev + '</button>' +
      '<button id="an-next" title="Keyingi (→)">' + ICON.next + '</button>' +
      '<span class="an-sep"></span>' +
      '<button id="an-fs" title="To‘liq ekran (F)">' + ICON.fsOn + '</button>' +
      '<button id="an-toggle" title="Ruchka — chizish (D)">' + ICON.pen + '</button>' +
      '<div id="an-panel">' +
        COLORS.map((o, i) => '<button class="an-c" data-i="' + i + '" title="' + o.name + ' (' + (i + 1) + ')" style="--c:' + o.c + '"></button>').join('') +
        '<span class="an-sep"></span>' +
        '<button class="an-w" data-w="thin" title="Ingichka">' + ICON.thin + '</button>' +
        '<button class="an-w" data-w="thick" title="Qalin">' + ICON.thick + '</button>' +
        '<span class="an-sep"></span>' +
        '<button id="an-eraser" title="O‘chirg‘ich (E)">' + ICON.eraser + '</button>' +
        '<button id="an-undo" title="Orqaga (Z)">' + ICON.undo + '</button>' +
        '<button id="an-clear" title="Slaydni tozalash (C)">' + ICON.clear + '</button>' +
      '</div>';
    document.body.appendChild(ui);

    function cursorFor() {
      if (tool === 'eraser') {
        const s = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><circle cx="18" cy="18" r="15" fill="rgba(255,255,255,.6)" stroke="#475569" stroke-width="2" stroke-dasharray="4 3"/></svg>';
        return `url("data:image/svg+xml,${encodeURIComponent(s)}") 18 18, cell`;
      }
      const o = COLORS[colorIx], r = o.marker ? 9 : widthKey === 'thick' ? 7 : 5;
      const s = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="${r}" fill="${o.c}" fill-opacity="${o.marker ? .6 : 1}" stroke="white" stroke-width="1.5"/></svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(s)}") 12 12, crosshair`;
    }
    function sync() {
      document.body.classList.toggle('drawing', active);
      document.body.classList.toggle('laser', laserOn);
      if (active || laserOn) document.body.classList.remove('idle');
      ui.classList.toggle('on', active);
      ui.querySelectorAll('.an-c').forEach(b => b.classList.toggle('sel', tool === 'pen' && +b.dataset.i === colorIx));
      ui.querySelectorAll('.an-w').forEach(b => b.classList.toggle('sel', b.dataset.w === widthKey));
      ui.querySelector('#an-eraser').classList.toggle('sel', tool === 'eraser');
      cv.style.cursor = active ? cursorFor() : '';
      if (!laserOn) laser.classList.remove('in');
      const fs = !!document.fullscreenElement, b = ui.querySelector('#an-fs');
      b.innerHTML = fs ? ICON.fsOff : ICON.fsOn;
      b.title = fs ? 'To‘liq ekrandan chiqish (F / Esc)' : 'To‘liq ekran (F)';
    }
    function setActive(v) {
      active = v;
      if (v) laserOn = false;
      if (!v && live) { snap(); page().strokes.push(live); live = null; pid = null; redraw(); }
      sync();
    }
    function navSync() {
      const sl = slides[cur];
      ui.querySelector('#an-prev').disabled = cur <= 0 && k <= 0;
      ui.querySelector('#an-next').disabled = cur >= slides.length - 1 && k >= sl._steps.length;
    }
    function fullscreen() {
      if (document.fullscreenElement) document.exitFullscreen();
      else { const r = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); }
    }
    function undo() { const p = page(); if (p.undo.length) { p.strokes = p.undo.pop(); redraw(); } }
    function clear() { const p = page(); if (p.strokes.length) { snap(); p.strokes = []; redraw(); } }
    document.addEventListener('fullscreenchange', sync);

    ui.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.id === 'an-prev') prev();
      else if (b.id === 'an-next') next();
      else if (b.id === 'an-fs') fullscreen();
      else if (b.id === 'an-toggle') setActive(!active);
      else if (b.classList.contains('an-c')) { colorIx = +b.dataset.i; tool = 'pen'; setActive(true); }
      else if (b.classList.contains('an-w')) { widthKey = b.dataset.w; tool = 'pen'; setActive(true); }
      else if (b.id === 'an-eraser') { tool = tool === 'eraser' ? 'pen' : 'eraser'; setActive(true); }
      else if (b.id === 'an-undo') undo();
      else if (b.id === 'an-clear') clear();
    });
    ['mousedown', 'pointerdown', 'contextmenu', 'dblclick'].forEach(ev => ui.addEventListener(ev, e => {
      e.stopPropagation();
      if (ev === 'contextmenu') e.preventDefault();
    }));

    /* sichqoncha 2,5 soniya qimirlamasa kursor yashirinadi (video uchun) */
    let idleT = 0;
    addEventListener('mousemove', () => {
      document.body.classList.remove('idle'); clearTimeout(idleT);
      idleT = setTimeout(() => { if (!active && !laserOn && !ui.matches(':hover')) document.body.classList.add('idle'); }, 2500);
    });
    addEventListener('resize', resize);
    resize(); sync();

    return {
      get busy() { return active; },
      key(e) {
        const K = e.key;
        if (e.ctrlKey || e.metaKey) {
          if (K === 'z' || K === 'Z' || K === 'я' || K === 'Я') { undo(); return true; }
          return false;
        }
        if (e.altKey) return false;
        if (K === 'd' || K === 'D') { setActive(!active); return true; }
        if (K === 'l' || K === 'L') { laserOn = !laserOn; if (laserOn) active = false; sync(); return true; }
        if (K === 'Escape' && (active || laserOn)) { laserOn = false; setActive(false); return true; }
        if (K >= '1' && K <= String(COLORS.length)) { colorIx = +K - 1; tool = 'pen'; setActive(true); return true; }
        if (!active) return false;
        if (K === 'z' || K === 'Z') { undo(); return true; }
        if (K === 'c' || K === 'C') { clear(); return true; }
        if (K === 'e' || K === 'E') { tool = tool === 'eraser' ? 'pen' : 'eraser'; sync(); return true; }
        if (K === 'm' || K === 'M') { colorIx = COLORS.length - 1; tool = 'pen'; sync(); return true; }
        return false;
      },
      fullscreen, sync, navSync,
      slide() { live = null; pid = null; redraw(); },
      count() { const p = store.get(cur); return p ? p.strokes.length : 0; },
    };
  })();
  window.INK = INK;

  addEventListener('keydown', e => {
    if (INK.key(e)) { e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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
