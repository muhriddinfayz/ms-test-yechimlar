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
  hud.innerHTML = `<div class="l">@fizika_ms_testlar</div><div class="r"></div><div id="bar"></div>`;
  stage.appendChild(hud);
  const black = document.createElement('div'); black.id = 'black'; document.body.appendChild(black);
  const help = document.createElement('div'); help.id = 'help';
  help.innerHTML = '<kbd>→</kbd><kbd>Probel</kbd><kbd>PgDn</kbd> keyingi qadam<br><kbd>←</kbd><kbd>PgUp</kbd> oldingi qadam<br>' +
    '<kbd>F</kbd> to‘liq ekran · <kbd>B</kbd> qora ekran<br><kbd>R</kbd> slaydni boshidan · <kbd>H</kbd> pastki yozuvlar<br><kbd>Home</kbd>/<kbd>End</kbd> boshi/oxiri · <kbd>?</kbd> yordam';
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

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const K = e.key;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(K)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(K)) { e.preventDefault(); prev(); }
    else if (K === 'Home') goto(0, 0, true);
    else if (K === 'End') goto(slides.length - 1, 1e9, false);
    else if (K === 'f' || K === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
    else if (K === 'b' || K === 'B' || K === '.') document.body.classList.toggle('black');
    else if (K === 'h' || K === 'H') document.body.classList.toggle('nohud');
    else if (K === 'r' || K === 'R') { k = 0; enter(cur); update(); }
    else if (K === '?' || K === '/') document.body.classList.toggle('help');
  });
  addEventListener('mousedown', e => { if (e.button === 0) next(); });
  addEventListener('contextmenu', e => { e.preventDefault(); prev(); });

  addEventListener('load', () => {
    prep();
    const m = location.hash.match(/^#(\d+)(?:\.(\d+))?/);
    if (m) goto(+m[1] - 1, +(m[2] || 0), false); else goto(0, 0, true);
  });
})();
