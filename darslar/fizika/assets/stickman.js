/* ===== Stickman — slayd ichidagi «yordamchi» obraz =====
 * <div class="stk" data-pose="point" data-prop="pointer" data-top="bulb" data-mood="smile" data-say="Matn"></div>
 * pose : stand | point | pointup | wave | think | read | hold | shrug | write | cheer | walk | run | idea
 * prop : pointer | arrow | magnifier | ruler | ball | clock | book | clipboard | chalk | flask | globe | car
 * top  : bulb | q | excl | star
 * mood : smile | grin | o | flat | hmm | sad
 * data-flip="1" — o'ngga qaraydi.  Qadamda poza almashtirish:
 * <i class="s" data-a="none" data-run="smpose" data-pose="cheer" data-top="star" data-say="..."></i>
 */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', R = Math.PI / 180, INK = '#1f2937';
  const UA = 46, FA = 44, TH = 54, SH = 54, TORSO = 78, HEAD = 25, GROUND = 308, HIPX = 150;
  const S = Math.sin;

  /* a — pastga osilgan holatdan burchak; musbat — oldinga (chapga) */
  const P0 = { lean: 0, head: 0, dy: 0, aF: [14, 10], aB: [-14, -10], lF: [8, 0], lB: [-8, 0] };
  const POSES = {
    stand:   T => ({ aF: [14 + 2 * S(T * 1.6), 10], aB: [-14 - 2 * S(T * 1.6), -10], lean: S(T * 1.6) }),
    point:   T => ({ aF: [100 + 3 * S(T * 2.2), 2], aB: [-18, -22], lean: 4 }),
    pointup: T => ({ aF: [136 + 3 * S(T * 2.2), 4], aB: [-18, -22], lean: 3 }),
    wave:    T => ({ aF: [14, 10], aB: [-148, -22 + 26 * S(T * 7)], lean: -2 }),
    think:   T => ({ aF: [42, 158], aB: [-35, 68], head: -6 + 3 * S(T * 1.3), lean: 2 * S(T * 1.3), mood: 'hmm' }),
    read:    T => ({ aF: [40, 75], aB: [30, 80], head: 12, lean: 4 + S(T * 1.4) }),
    hold:    T => ({ aF: [55 + 3 * S(T * 2), 40], aB: [-16, -14], lean: 3 }),
    shrug:   T => ({ aF: [40, 62 + 6 * S(T * 3)], aB: [-40, -62 - 6 * S(T * 3)], head: 8 * S(T * 1.5), mood: 'flat' }),
    write:   T => ({ aF: [98 + 5 * S(T * 6), 12 + 8 * Math.cos(T * 6)], aB: [-16, -20], lean: 6 }),
    cheer:   T => ({ aF: [138, 16 + 8 * S(T * 8)], aB: [-138, -16 - 8 * S(T * 8)], dy: -Math.abs(S(T * 4)) * 16, mood: 'grin' }),
    idea:    T => ({ aF: [136, 10], aB: [-16, -14], dy: -Math.abs(S(T * 3)) * 6, mood: 'grin' }),
    walk: T => {
      const s = S(T * 5);
      return { lF: [24 * s, s < 0 ? 36 * s : -6], lB: [-24 * s, s > 0 ? -36 * s : -6], aF: [-22 * s, 22], aB: [22 * s, 22],
        dy: -4 * Math.abs(Math.cos(T * 5)), lean: 4 };
    },
    run: T => {
      const s = S(T * 9);
      return { lF: [42 * s, s < 0 ? 75 * s : -20], lB: [-42 * s, s > 0 ? -75 * s : -20], aF: [-50 * s, 95], aB: [50 * s, 95],
        dy: -9 * Math.abs(Math.cos(T * 9)), lean: 16, mood: 'grin' };
    },
  };

  const dir = a => [-Math.sin(a * R), Math.cos(a * R)];
  const mk = (tag, at, p) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (p) p.appendChild(e); return e; };

  /* ---- buyumlar: (0,0) — qo'l, x o'qi — bilak yo'nalishi; up — doim tik turadi ---- */
  const PROPS = {
    pointer: { up: 0, svg: `<line x1="-6" y1="0" x2="96" y2="0" stroke="#92400e" stroke-width="6" stroke-linecap="round"/><circle cx="98" cy="0" r="5" fill="#dc2626"/>` },
    arrow: { up: 0, svg: `<line x1="-4" y1="0" x2="96" y2="0" stroke="#ea580c" stroke-width="8" stroke-linecap="round"/><path d="M92,-15 L122,0 L92,15 Z" fill="#ea580c"/>` },
    magnifier: { up: 0, svg: `<line x1="-4" y1="0" x2="34" y2="0" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><circle cx="60" cy="0" r="25" fill="rgba(186,230,253,.55)" stroke="${INK}" stroke-width="6"/><path d="M48,-12 Q54,-18 62,-17" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>` },
    ruler: { up: 0, svg: `<rect x="-14" y="-12" width="136" height="24" rx="3" fill="#fde68a" stroke="#b45309" stroke-width="2.5"/>` +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => `<line x1="${-6 + i * 10}" y1="-12" x2="${-6 + i * 10}" y2="${i % 5 ? -4 : 2}" stroke="#b45309" stroke-width="2"/>`).join('') },
    chalk: { up: 0, svg: `<rect x="-4" y="-5" width="26" height="10" rx="3" fill="#fff" stroke="${INK}" stroke-width="2.5"/>` },
    ball: { up: 1, svg: `<circle cx="0" cy="-18" r="18" fill="#ea580c" stroke="${INK}" stroke-width="3"/><path d="M-13,-30 Q0,-18 -13,-6 M13,-30 Q0,-18 13,-6" stroke="${INK}" stroke-width="2" fill="none"/>` },
    clock: { up: 1, svg: `<circle cx="0" cy="-26" r="26" fill="#fff" stroke="${INK}" stroke-width="5"/><line x1="0" y1="-26" x2="0" y2="-44" stroke="#dc2626" stroke-width="4" stroke-linecap="round" class="smhand"/><line x1="0" y1="-26" x2="11" y2="-26" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` },
    book: { up: 1, svg: `<path d="M-34,-48 L0,-42 L34,-48 L34,8 L0,14 L-34,8 Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><line x1="0" y1="-42" x2="0" y2="14" stroke="${INK}" stroke-width="3"/><path d="M-26,-34 L-8,-31 M-26,-24 L-8,-21 M-26,-14 L-8,-11 M8,-31 L26,-34 M8,-21 L26,-24" stroke="#94a3b8" stroke-width="3"/><path d="M-34,-48 L0,-42 L34,-48" stroke="#2563eb" stroke-width="4" fill="none"/>` },
    clipboard: { up: 1, svg: `<rect x="-28" y="-70" width="56" height="74" rx="6" fill="#fde68a" stroke="${INK}" stroke-width="4"/><rect x="-12" y="-76" width="24" height="12" rx="3" fill="#94a3b8" stroke="${INK}" stroke-width="3"/><path d="M-16,-48 L16,-48 M-16,-34 L16,-34 M-16,-20 L8,-20" stroke="${INK}" stroke-width="3"/>` },
    flask: { up: 1, svg: `<path d="M-8,-64 L-8,-40 L-28,0 Q-30,6 -24,6 L24,6 Q30,6 28,0 L8,-40 L8,-64 Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-18,-16 L18,-16 L26,0 Q27,3 24,3 L-24,3 Q-27,3 -26,0 Z" fill="#16a34a" opacity=".8"/><circle cx="-4" cy="-26" r="4" fill="#16a34a" class="smbub"/>` },
    globe: { up: 1, svg: `<circle cx="0" cy="-30" r="30" fill="#bfdbfe" stroke="${INK}" stroke-width="4"/><path d="M-18,-48 Q-6,-40 -14,-30 Q-22,-20 -6,-14 M6,-56 Q14,-44 22,-40 M8,-22 Q16,-12 24,-18" stroke="#16a34a" stroke-width="7" fill="none" stroke-linecap="round"/>` },
    car: { up: 1, svg: `<path d="M-50,-4 L-50,-18 Q-50,-24 -44,-25 L-28,-26 L-17,-38 Q-15,-40 -11,-40 L12,-40 Q16,-40 18,-37 L29,-26 L42,-24 Q48,-22 48,-16 L48,-4 Z" fill="#2563eb" stroke="${INK}" stroke-width="3"/><circle cx="-30" cy="-3" r="9" fill="${INK}"/><circle cx="28" cy="-3" r="9" fill="${INK}"/>` },
  };
  const TOPS = {
    bulb: `<g class="smglow"><circle cx="0" cy="0" r="30" fill="rgba(250,204,21,.25)"/></g><path d="M-14,8 Q-22,-2 -20,-12 Q-16,-28 0,-28 Q16,-28 20,-12 Q22,-2 14,8 L14,14 L-14,14 Z" fill="#fde047" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="-10" y="14" width="20" height="10" rx="3" fill="#94a3b8" stroke="${INK}" stroke-width="3"/>` +
      `<g stroke="#eab308" stroke-width="4" stroke-linecap="round"><line x1="-34" y1="-20" x2="-44" y2="-26"/><line x1="34" y1="-20" x2="44" y2="-26"/><line x1="0" y1="-38" x2="0" y2="-50"/><line x1="-26" y1="-36" x2="-32" y2="-44"/><line x1="26" y1="-36" x2="32" y2="-44"/></g>`,
    q: `<text x="0" y="14" text-anchor="middle" style="font:900 64px 'Segoe UI',Arial;fill:#2563eb">?</text>`,
    excl: `<text x="0" y="14" text-anchor="middle" style="font:900 64px 'Segoe UI',Arial;fill:#dc2626">!</text>`,
    star: `<path d="M0,-30 L8,-9 L30,-9 L12,4 L19,26 L0,13 L-19,26 L-12,4 L-30,-9 L-8,-9 Z" fill="#facc15" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  };
  const MOUTH = {
    smile: c => `<path d="M${c[0] - 15},${c[1] + 7} Q${c[0] - 7},${c[1] + 15} ${c[0] + 1},${c[1] + 8}" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    grin: c => `<path d="M${c[0] - 16},${c[1] + 5} Q${c[0] - 7},${c[1] + 19} ${c[0] + 3},${c[1] + 6} Z" fill="${INK}"/>`,
    o: c => `<circle cx="${c[0] - 7}" cy="${c[1] + 11}" r="4.5" fill="${INK}"/>`,
    flat: c => `<line x1="${c[0] - 15}" y1="${c[1] + 10}" x2="${c[0]}" y2="${c[1] + 10}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    hmm: c => `<line x1="${c[0] - 16}" y1="${c[1] + 12}" x2="${c[0]}" y2="${c[1] + 8}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
    sad: c => `<path d="M${c[0] - 15},${c[1] + 13} Q${c[0] - 7},${c[1] + 6} ${c[0] + 1},${c[1] + 13}" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  };

  function build(host) {
    host.innerHTML = '';
    const bub = document.createElement('div'); bub.className = 'bub'; host.appendChild(bub);
    const svg = mk('svg', { viewBox: '0 0 240 320' }, host);
    const flip = host.dataset.flip === '1';
    const g = mk('g', flip ? { transform: 'translate(240 0) scale(-1 1)' } : {}, svg);
    const st = { stroke: INK, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' };
    const o = {
      host, bub, flip,
      shadow: mk('ellipse', { cx: HIPX, cy: GROUND + 4, rx: 46, ry: 7, fill: 'rgba(15,23,42,.12)' }, g),
      armB: mk('path', st, g), legB: mk('path', st, g), torso: mk('path', st, g), legF: mk('path', st, g),
      head: mk('circle', { r: HEAD, fill: '#fff', stroke: INK, 'stroke-width': 7 }, g),
      face: mk('g', {}, g), armF: mk('path', st, g), prop: mk('g', {}, g), top: mk('g', {}, svg),
    };
    host._sm = o;
    apply(host);
    return o;
  }
  /* data-* dan rekvizitlarni o'rnatish */
  function apply(host) {
    const o = host._sm, d = host.dataset;
    o.pose = POSES[d.pose] ? d.pose : 'stand';
    o.mood = d.mood || '';
    const pr = PROPS[d.prop]; o.propUp = pr ? pr.up : 0; o.prop.innerHTML = pr ? pr.svg : '';
    o.top.innerHTML = TOPS[d.top] || '';
    host.classList.toggle('has-top', !!TOPS[d.top]);
    const say = d.say || '';
    if (o.bub.textContent !== say) {
      o.bub.textContent = say;
      if (o.bub.classList.contains('on')) { o.bub.classList.remove('on'); void o.bub.offsetWidth; o.bub.classList.add('on'); }
    }
  }

  function draw(o, T) {
    const p = Object.assign({}, P0, POSES[o.pose](T));
    const mood = o.mood || p.mood || 'smile';
    /* oyoqlar (son tos nuqtasiga nisbatan) */
    const leg = ([a1, a2]) => { const k = dir(a1), f = dir(a1 + a2); const K = [k[0] * TH, k[1] * TH]; return [K, [K[0] + f[0] * SH, K[1] + f[1] * SH]]; };
    const LF = leg(p.lF), LB = leg(p.lB);
    const low = Math.max(LF[1][1], LB[1][1]);
    const hip = [HIPX, GROUND - low + p.dy];
    const up = dir(180 + p.lean);
    const at = k => [hip[0] + up[0] * k, hip[1] + up[1] * k];
    const neck = at(TORSO), sh = at(TORSO - 8), hc = at(TORSO + 4 + HEAD);
    const P = (a, b) => `${(a[0] + b[0]).toFixed(1)},${(a[1] + b[1]).toFixed(1)}`;
    o.legF.setAttribute('d', `M${P(hip, [0, 0])} L${P(hip, LF[0])} L${P(hip, LF[1])}`);
    o.legB.setAttribute('d', `M${P(hip, [0, 0])} L${P(hip, LB[0])} L${P(hip, LB[1])}`);
    o.torso.setAttribute('d', `M${P(hip, [0, 0])} L${P(neck, [0, 0])}`);
    const arm = ([a1, a2]) => {
      const e = dir(a1 + p.lean), f = dir(a1 + a2 + p.lean);
      const E = [sh[0] + e[0] * UA, sh[1] + e[1] * UA], H = [E[0] + f[0] * FA, E[1] + f[1] * FA];
      return { E, H, ang: Math.atan2(f[1], f[0]) / R };
    };
    const AF = arm(p.aF), AB = arm(p.aB);
    o.armF.setAttribute('d', `M${P(sh, [0, 0])} L${P(AF.E, [0, 0])} L${P(AF.H, [0, 0])}`);
    o.armB.setAttribute('d', `M${P(sh, [0, 0])} L${P(AB.E, [0, 0])} L${P(AB.H, [0, 0])}`);
    o.head.setAttribute('cx', hc[0].toFixed(1)); o.head.setAttribute('cy', hc[1].toFixed(1));
    /* yuz: ko'zlar chapga qaraydi */
    const c = [hc[0] - 2, hc[1] - 2 + (p.head > 8 ? 4 : 0)];
    const key = mood + Math.round(c[0]) + ',' + Math.round(c[1]) + (p.head > 8 ? 'd' : '');
    if (o._fk !== key) {
      o._fk = key;
      const blink = '';
      o.face.innerHTML = `<circle cx="${c[0] - 13}" cy="${c[1] - 4}" r="3.6" fill="${INK}"/><circle cx="${c[0] + 1}" cy="${c[1] - 4}" r="3.6" fill="${INK}"/>` + MOUTH[mood](c) + blink;
    }
    o.face.setAttribute('transform', `rotate(${(-p.head * 0.6).toFixed(1)} ${hc[0].toFixed(1)} ${hc[1].toFixed(1)})`);
    /* buyum */
    o.prop.setAttribute('transform', o.propUp ? `translate(${AF.H[0].toFixed(1)} ${AF.H[1].toFixed(1)})` : `translate(${AF.H[0].toFixed(1)} ${AF.H[1].toFixed(1)}) rotate(${AF.ang.toFixed(1)})`);
    /* bosh ustidagi belgi (oynada aylantirilmaydi) */
    const tx = o.flip ? 240 - (hc[0] + 6) : hc[0] - 6;
    o.top.setAttribute('transform', `translate(${tx.toFixed(1)} ${(hc[1] - HEAD - 52 + 4 * S(T * 3)).toFixed(1)})`);
    o.shadow.setAttribute('cx', hip[0]);
  }

  /* ---- ishga tushirish ---- */
  const all = [...document.querySelectorAll('.stk')];
  all.forEach(h => {
    build(h);
    h.classList.add('a');
    if (!h.dataset.a) h.dataset.a = 'right';
    if (!h.dataset.d) h.dataset.d = '250';
  });

  /* qadamda pozani almashtirish */
  window.BASEACT = Object.assign(window.BASEACT || {}, {
    smpose: { dur: 10, f(t, el, sl) {
      const h = sl.querySelector('.stk'); if (!h) return;
      if (!h._orig) h._orig = Object.assign({}, h.dataset);
      const keys = ['pose', 'prop', 'top', 'mood', 'say'];
      if (t > 0) keys.forEach(k => { if (k in el.dataset) h.dataset[k] = el.dataset[k]; });
      else if (!el._applied) return;
      else keys.forEach(k => { if (k in h._orig) h.dataset[k] = h._orig[k]; else delete h.dataset[k]; });
      el._applied = t > 0;
      apply(h);
    } },
  });

  const t0 = performance.now();
  function loop(now) {
    const T = (now - t0) / 1000;
    all.forEach(h => {
      const sl = h.closest('.slide'), act = sl && sl.classList.contains('active');
      if (!act) { if (h._on) { h._on = false; h._bt && clearTimeout(h._bt); h._sm.bub.classList.remove('on'); } return; }
      if (!h._on) { h._on = true; h._bt = setTimeout(() => h._sm.bub.classList.add('on'), 1100); }
      draw(h._sm, T + (h._ph || (h._ph = Math.random() * 10)));
    });
    requestAnimationFrame(loop);
  }
  all.forEach(h => draw(h._sm, 0));
  requestAnimationFrame(loop);
})();
