// Every toy is a clue. When the looking glass has found one, a tag on a red string swings out of it with something true about Jonah.
// When the glass goes on, the tag drops into the case file, a folder that lies beside every riddle and opens at a tap.
//   const clues = caseFile({ glass, tick, tall, bow, calm, rustle, leave })
//   clues.show(button, 'spy1/compass')   the tag for this thing; gives back its sentence for the screen reader        clues.drop()   the tag goes into the file
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => [...e.querySelectorAll(s)],
  root = document.documentElement;
const many = (n) => (n === 1 ? '1 clue' : `${n} clues`);

// a soft line through some points
function curve(P, n = 12) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[i],
      c = P[i + 1],
      d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n,
        f = (j) =>
          0.5 *
          (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(P.at(-1));
  return out;
}
const written = (P) => 'M' + P.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
const SILK = '<path class="dark"/><path class="red"/><path class="twist"/>'; // a silk thread: its edge, its colour, its twist

export function caseFile({ glass, tick, tall, bow, calm = () => false, rustle = () => {}, leave = () => {}, log = [] }) {
  const file = $('#file'),
    desk = $('.desk', file),
    folders = $$('.case'),
    items = new Map($$('[data-clue]', file).map((l) => [l.dataset.clue, l])),
    found = [],
    all = items.size;
  const box = document.createElement('div');
  box.id = 'clue';
  box.ariaHidden = 'true';
  box.innerHTML = `<svg>${SILK}</svg><div class="ticket"><div class="paper"><b></b><span></span></div></div>`;
  document.body.append(box);
  const [line, ticket, paper, head, text] = ['svg', '.ticket', '.paper', 'b', 'span'].map((s) => $(s, box)),
    lines = $$('path', line);

  // ---- the tag ---------------------------------------------------------------------------------------------------------------------------------------
  let on = null,
    gone = null; // the tag that hangs, and the one that is on its way into the file
  const spot = (e) => {
    const r = e?.getBoundingClientRect();
    return r?.width && r.bottom > 0 && r.top < tall() ? r : null;
  };
  function aim() {
    // the best place: beside the glass, on nothing that somebody wants to read or press
    const W = root.clientWidth,
      H = tall(),
      g = glass(),
      w = on.w,
      h = on.h,
      m = 8,
      r = !g?.out && spot(on.b),
      L = g?.out
        ? { x: g.x, y: g.y, r: g.R * 1.3 }
        : r
          ? { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, r: 24 }
          : { x: W / 2, y: H / 2, r: 0 },
      v = on.b.closest('.verse');
    const q0 = spot(v),
      keep = [
        [q0, 5],
        [spot($('.case', v)), 1.6],
        [spot($('#windup.out')), 2],
        [spot(v?.closest('.job')?.querySelector('.card')), 1.5],
      ].filter((k) => k[0]),
      stick = g?.out ? [1.15, 1.45, 1.75, 2.05].map((k) => [g.x + g.R * k * 0.643 * 1.45, g.y + g.R * k * 0.766 * 1.45]) : [];
    let best = null;
    const x1 = Math.max(m, W - w - m),
      y1 = Math.max(m, H - h - m);
    for (let i = 0; i <= 22; i++)
      for (let j = 0; j <= 30; j++) {
        const x = mix(m, x1, i / 22),
          y = mix(m, y1, j / 30),
          d = Math.hypot(L.x - clamp(L.x, x, x + w), L.y - clamp(L.y, y, y + h)) - L.r,
          hx = x + w / 2 < L.x ? x + w - on.hole : x + on.hole;
        let c = d < 8 ? 9000 - 40 * d : 0;
        c += Math.max(0, Math.hypot(hx - L.x, y + h / 2 - L.y) - L.r) * 0.9;
        for (const [q, k] of keep)
          c +=
            (k *
              Math.max(0, Math.min(x + w, q.right) - Math.max(x, q.left)) *
              Math.max(0, Math.min(y + h, q.bottom) - Math.max(y, q.top))) /
            100;
        for (const [a, b] of stick) if (a > x - 10 && a < x + w + 10 && b > y - 10 && b < y + h + 10) c += 40;
        if (q0)
          for (let k = 1; k < 9; k++) {
            const a = mix(L.x, hx, k / 9),
              b = mix(L.y, y + h / 2, k / 9);
            if (a > q0.left && a < q0.right && b > q0.top && b < q0.bottom) c += 14;
          }
        if (on.to && Math.hypot(x - on.to.x, y - on.to.y) < 40) c -= 40;
        if (!best || c < best.c) best = { c, x, y }; // it does not hop about while the glass trembles
      }
    on.to = best;
    on.L = L;
    on.flip = best.x + w / 2 < L.x;
    box.classList.toggle('flip', on.flip);
    return best.c;
  }
  const size = (slim) => {
    box.classList.toggle('slim', slim);
    on.w = ticket.offsetWidth;
    on.h = ticket.offsetHeight;
  };
  const hole = () => [on.x + (on.flip ? on.w - on.hole : on.hole), on.y + on.h / 2];
  function put() {
    ticket.style.transform = `translate3d(${on.x.toFixed(1)}px, ${on.y.toFixed(1)}px, 0) rotate(${on.a.toFixed(2)}deg)`;
    const g = glass(),
      L = g?.out ? { x: g.x, y: g.y, r: g.R * 1.19 } : on.L,
      [hx, hy] = hole(),
      a = Math.atan2(hy - L.y, hx - L.x),
      P = [
        [L.x + Math.cos(a) * L.r, L.y + Math.sin(a) * L.r],
        [hx, hy],
      ],
      far = Math.hypot(hx - P[0][0], hy - P[0][1]);
    const d =
      L.r && far > 3
        ? written(curve([P[0], [mix(P[0][0], hx, 0.5) + (on.flip ? 5 : -5), mix(P[0][1], hy, 0.5) + 7 + far * 0.1], P[1]], 9))
        : '';
    if (d !== on.d) for (const p of lines) p.setAttribute('d', (on.d = d));
  }
  async function hang(me) {
    // it follows the glass like a kite: a soft spring, and it stops when there is nothing to follow
    let then = performance.now(),
      look = then,
      gx = 0,
      gy = 0,
      W = 0,
      H = 0,
      had = false;
    while (on === me) {
      const now = await tick();
      if (on !== me) return;
      const dt = clamp((now - then) / 1000, 0.001, 0.05),
        g = glass();
      then = now;
      if (g?.out) had = true;
      else if (had) return void drop();
      const moved = g?.out && Math.hypot(g.x - gx, g.y - gy) > 2.5,
        turned = W !== root.clientWidth || H !== tall();
      if ((moved || turned) && (now - look > 80 || turned)) {
        look = now;
        gx = g?.x;
        gy = g?.y;
        W = root.clientWidth;
        H = tall();
        aim();
      }
      const k = 11,
        sub = Math.ceil(dt / 0.012);
      for (let i = 0; i < sub; i++) {
        const s = dt / sub;
        me.vx += (k * k * (me.to.x - me.x) - 1.55 * k * me.vx) * s;
        me.vy += (k * k * (me.to.y - me.y) - 1.55 * k * me.vy) * s;
        me.x = clamp(me.x + me.vx * s, 6, Math.max(6, W - me.w - 6));
        me.y = clamp(me.y + me.vy * s, 6, Math.max(6, H - me.h - 6));
        const lean = clamp(me.vx * 0.035, -14, 14) + (me.flip ? 2.2 : -2.2);
        me.va += (90 * (lean - me.a) - 11 * me.va) * s;
        me.a += me.va * s;
      }
      if (calm()) {
        me.x = me.to.x;
        me.y = me.to.y;
        me.a = me.flip ? 2.2 : -2.2;
        me.vx = me.vy = me.va = 0;
      }
      put();
      if (!moved && Math.hypot(me.vx, me.vy) < 2 && Math.abs(me.va) < 1 && Math.hypot(me.to.x - me.x, me.to.y - me.y) < 0.6)
        await sleep(70);
    }
  }
  function show(b, name) {
    const l = items.get(name);
    if (!l) return '';
    const words = $('p', l).textContent;
    if (on?.name === name) return words;
    if (on) drop();
    settle();
    let n = found.indexOf(name);
    const fresh = n < 0;
    if (fresh) n = found.push(name) - 1;
    l.classList.add('found');
    head.textContent = `Clue ${n + 1}`;
    text.textContent = words;
    box.classList.add('on');
    ticket.getAnimations().forEach((a) => a.cancel());
    on = {
      b,
      name,
      fresh,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      a: 0,
      va: 0,
      hole: parseFloat(getComputedStyle(paper).getPropertyValue('--hole')) * parseFloat(getComputedStyle(paper).fontSize),
      at: scrollY,
    };
    size(true);
    const c = aim() + 90;
    size(false);
    on.to = null;
    if (aim() > c) {
      size(true);
      on.to = null;
      aim();
    } // a slim tag where a wide one would lie on the riddle
    const L = on.L,
      a = Math.atan2(on.to.y + on.h / 2 - L.y, on.to.x + on.w / 2 - L.x);
    on.x = calm() ? on.to.x : L.x + Math.cos(a) * L.r - (on.flip ? on.w - on.hole : on.hole);
    on.y = calm() ? on.to.y : L.y + Math.sin(a) * L.r - on.h / 2;
    put(); // it comes out from under the rim
    if (!calm())
      paper.animate(
        [
          { transform: `rotate(${on.flip ? 64 : -64}deg) scale(.12)` },
          { transform: `rotate(${on.flip ? -9 : 9}deg) scale(1.05)`, offset: 0.55 },
          { transform: `rotate(${on.flip ? 3 : -3}deg) scale(1)`, offset: 0.8 },
          { transform: 'none' },
        ],
        { duration: 640, easing: 'cubic-bezier(.3, .7, .4, 1)' },
      );
    hang(on);
    return words;
  }
  function settle() {
    // the tag that was on its way is in the file now
    if (!gone) return;
    const { fresh, folder, fly } = gone;
    gone = null;
    fly?.cancel();
    if (!on) box.classList.remove('on');
    count();
    if (!fresh || !folder) return;
    rustle();
    hop(folder);
  }
  function hop(folder) {
    folder.classList.add('ajar');
    setTimeout(() => folder.classList.remove('ajar'), 420);
    if (!calm())
      folder.animate([{ scale: 1 }, { scale: 1.14, offset: 0.3 }, { scale: 0.97, offset: 0.65 }, { scale: 1 }], {
        duration: 460,
        easing: 'ease-out',
      });
  }
  function drop() {
    const me = on;
    if (!me) return;
    on = null;
    settle();
    const folder = $('.case', me.b.closest('.verse')),
      r = spot(folder);
    for (const p of lines) p.setAttribute('d', '');
    if (calm()) {
      gone = { ...me, folder };
      return settle();
    }
    const S = [],
      x0 = me.x + me.w / 2,
      y0 = me.y + me.h / 2,
      x1 = r ? r.left + r.width * 0.46 : x0 + (me.flip ? -60 : 60),
      y1 = r ? r.top + r.height * 0.42 : y0 - 40,
      k1 = r ? clamp((r.width * 0.62) / me.w, 0.1, 0.5) : 0.7,
      cx = mix(x0, x1, 0.35),
      cy = Math.min(y0, y1) - 60 - Math.abs(x1 - x0) * 0.12; // up in a curve, then down into the open folder; or it is simply gone where there is no folder
    for (let i = 0; i <= 14; i++) {
      const t = i / 14,
        e = t * t * (3 - 2 * t),
        u = 1 - e,
        x = u * u * x0 + 2 * u * e * cx + e * e * x1,
        y = u * u * y0 + 2 * u * e * cy + e * e * y1;
      S.push({
        transform: `translate3d(${x - me.w / 2}px, ${y - me.h / 2}px, 0) rotate(${mix(me.a, me.flip ? -26 : 22, e)}deg) scale(${mix(1, k1, e)})`,
        opacity: r ? (t < 0.84 ? 1 : (1 - t) / 0.16) : 1 - t,
        offset: t,
      });
    }
    if (r && me.fresh)
      setTimeout(() => {
        if (gone?.name === me.name) folder.classList.add('ajar');
      }, 240);
    const fly = ticket.animate(S, { duration: r ? 520 : 260, easing: 'linear', fill: 'forwards' });
    gone = { ...me, folder, fly };
    fly.finished.then(
      () => {
        if (gone?.fly === fly) settle();
      },
      () => {},
    );
  }
  addEventListener(
    'scroll',
    () => {
      if (on && !glass()?.out && Math.abs(scrollY - on.at) > 26) drop();
    },
    { passive: true },
  ); // a tag without a glass hangs at its word: it goes when the page goes on

  // ---- the folders: how many clues are in the file ------------------------------------------------------------------------------------------------------
  function count() {
    const n = found.length - (on?.fresh ? 1 : 0) - (gone?.fresh ? 1 : 0);
    for (const f of folders) {
      $('b', f).textContent = n ? many(n) : 'Case file';
      f.ariaLabel = n ? `Your case file, ${many(n)}` : 'Your case file, no clues yet';
    }
  }
  for (const f of folders) {
    f.disabled = false;
    f.addEventListener('click', () => open(f));
  }
  const last = folders.at(-1),
    seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || calm()) return;
        seen.disconnect();
        setTimeout(() => {
          if (!file.open) hop(last);
        }, 1100);
      },
      { threshold: 1 },
    );
  if (last) seen.observe(last); // on the last screen the folder stirs once: here it is

  // ---- the last paper of the file: what this page did by itself, from the list of page.js
  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' }),
    MOST = 12;
  function tale(l) {
    switch (l.what) {
      case 'quiet':
        return l.by === 'hidden'
          ? 'You went away from this window, so the sound went off.'
          : l.by === 'lost'
            ? 'Another sound took over, so this one went off.'
            : 'This browser does not play the sounds.';
      case 'clip':
        return l.by === 'calm'
          ? 'You pressed the paper clip. It made no copies, because you asked for less motion.'
          : l.by === 'limit'
            ? `The paper clip copied itself. Nobody stopped it, so its limit did, at ${l.n}.`
            : l.by === 'file'
              ? `The paper clip copied itself. It stopped at ${l.n}, when you opened the case file.`
              : l.n > 1
                ? `The paper clip copied itself. You stopped it at ${l.n}.`
                : 'You pressed the paper clip and stopped it before it made a copy.';
    }
  }
  function tape() {
    // the newest line comes last, and there are never more than twelve
    const hint = !log.touched,
      rows = log.map((l) => [l.at, tale(l)]);
    rows.unshift([null, `${log.length ? '' : 'Nothing yet. '}It never scrolls without you.`]);
    if (hint) rows.push([null, 'Nobody has touched the paper clip yet.']);
    const over = rows.length - MOST;
    if (over > 0) rows.splice(0, over + 1, [null, `${over + 1} older lines made room.`]);
    $('.tape ol', file).replaceChildren(
      ...rows.map(([at, words]) => {
        const l = document.createElement('li');
        if (at) {
          const t = document.createElement('time');
          t.dateTime = at.toISOString();
          t.textContent = clock.format(at);
          l.append(t, ' ');
        }
        l.append(Object.assign(document.createElement('span'), { textContent: words }));
        return l;
      }),
    );
  }

  // ---- the file, open on the whole window -----------------------------------------------------------------------------------------------------------------
  const sofar = $('.sofar', file),
    more = $('.more', file),
    bee = $('.bee', file),
    inside = $('.inside', file),
    wires = $('.wires', file),
    stamp = $('.verdict .stamp', file);
  let from = null,
    whole = false,
    P = [],
    S = [],
    tip = 0,
    flying = 0;
  function lay() {
    // which papers lie on the board, left and right in turn, and what the file says about them
    tape();
    const n = found.length,
      five = !n && !whole;
    file.classList.toggle('whole', whole);
    let k = 0;
    const own = n === all;
    for (const s of $$('.board section', file)) {
      let any = false;
      k = 0;
      for (const l of $$('li', s)) {
        const is = whole || five ? whole || l.classList.contains('five') : l.classList.contains('found');
        l.hidden = !is;
        const pin = $('.pin', l),
          mine = whole && n > 0 && l.classList.contains('found');
        if (mine) {
          pin.role = 'img';
          pin.ariaLabel = 'Yours';
        } else {
          pin.removeAttribute('role');
          pin.removeAttribute('aria-label');
        }
        if (is) {
          any = true;
          l.classList.toggle('right', k++ % 2 === 1);
        }
      }
      s.hidden = !any;
    }
    sofar.textContent = own
      ? `You found all ${all} clues. Nothing got past you.`
      : whole
        ? n
          ? `All ${all} clues. The red pin${n === 1 ? ' is' : 's are'} yours.`
          : `All ${all} clues. Every one is true.`
        : !n
          ? 'No clues yet? Here are five to start with.'
          : n === 1
            ? '1 clue so far. It is true.'
            : `${n} clues so far. Every one is true.`;
    more.hidden = own;
    more.textContent = whole ? (n ? `Show only ${n === 1 ? 'my clue' : `my ${n} clues`}` : 'Show only five') : `Show all ${all} clues`;
    more.ariaExpanded = whole;
  }
  const growing = () => file.getAnimations().some((a) => a.playState === 'running');
  function wire() {
    // the red thread winds down between the papers, from pin to pin, and never over the words
    const o = inside.getBoundingClientRect(),
      at = (e) => {
        const r = e.getBoundingClientRect();
        return [(r.left + r.right) / 2 - o.left, (r.top + r.bottom) / 2 - o.top];
      },
      L = $$('.board li:not([hidden])', file),
      wide = getComputedStyle($('.board ul', file)).display === 'grid',
      dot = $('.stop', file).getBoundingClientRect(),
      em = dot.height / 1.2,
      gut = o.width / 2,
      rim = o.width - 14 - Math.max(0, o.width - 430) * 0.06;
    wires.style.height = inside.offsetHeight + 'px';
    P = [];
    S = [];
    const flat = (l) => {
      let x = 0,
        y = 0;
      for (let e = l; e && e !== inside; e = e.offsetParent) {
        x += e.offsetLeft;
        y += e.offsetTop;
      }
      return { l: x, t: y, r: x + l.offsetWidth, b: y + l.offsetHeight, h: l.offsetHeight };
    };
    let a = [(dot.left + dot.right) / 2 - o.left, dot.bottom - o.top - em * 0.27],
      before = null;
    const legs = [];
    for (const l of L) {
      const b = at($('.pin', l)),
        q = flat(l),
        W = [a];
      if (!before)
        W.push(
          ...(wide
            ? [[Math.max(a[0], b[0]) + 26, mix(a[1], b[1], 0.5)]]
            : [
                [Math.min(rim - 1, Math.max(a[0] + 12, b[0] + 30)), mix(a[1], b[1], 0.4)],
                [Math.min(rim - 1, b[0] + 34), b[1] - 34],
              ]),
        );
      else if (wide && l.closest('section') !== before.of) {
        const h = $('h3', l.closest('section')),
          r = document.createRange();
        r.selectNodeContents(h);
        const q = r.getBoundingClientRect();
        W.push([Math.max(gut + 14, q.right - o.left + 18), (q.top + q.bottom) / 2 - o.top - 2]);
      } else if (wide)
        W.push(
          ...(before.right === l.classList.contains('right')
            ? [
                [gut + (before.right ? -1 : 1) * 14, mix(a[1], b[1], 0.3)],
                [gut + (before.right ? -1 : 1) * 14, mix(a[1], b[1], 0.72)],
              ]
            : [[mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5) + 8]]),
        );
      else {
        const side = before.right ? -1 : 1,
          edge = side > 0 ? before.q.r : before.q.l,
          free = side > 0 ? o.width - edge : edge;
        W.push([edge + side * free * 0.5, before.q.t + before.q.h * 0.52]);
        if (q.t - before.q.b > 50) {
          if (before.right) W.push([edge + 26, before.q.b + 9], [o.width - 70, before.q.b + 14]);
          W.push([rim, mix(before.q.b, q.t, 0.5)]);
        } else W.push([edge - side * 26, before.q.b + Math.min(14, (q.t - before.q.b) * 0.4)]);
      }
      W.push(b);
      legs.push({ P: curve(W), l });
      a = b;
      before = { q, right: l.classList.contains('right'), of: l.closest('section') };
    }
    {
      const r = stamp.getBoundingClientRect(),
        n = stamp.nextElementSibling.getBoundingClientRect(),
        l = r.left - o.left,
        t = r.top - o.top,
        h = r.height,
        row = Math.abs(n.top - r.top) < 20,
        B = wide ? bow(l + 3, t + h * 0.5, 15) : row ? bow(l + r.width - 20, t + h + 1, 15) : bow(l + r.width + 2, t + h * 0.5, 15),
        foot = before ? Math.max(...L.slice(-2).map((l) => flat(l).b)) : a[1],
        e = B[0],
        last = wide
          ? [
              a,
              [gut + (before?.right ? -8 : 8), mix(a[1], foot, 0.55)],
              [gut - 6, foot + 30],
              [Math.min(gut, l) - 14, mix(foot, e[1], 0.72)],
              e,
            ]
          : [
              a,
              ...(before && !before.right
                ? [[rim - 3, before.q.t + before.q.h * 0.5]]
                : before
                  ? [
                      [before.q.l - 9, before.q.t + before.q.h * 0.5],
                      [before.q.l + 30, foot + 9],
                    ]
                  : []),
              [rim - 10, foot + 40],
              [rim + 1, mix(foot, t, 0.55)],
              ...(row
                ? [
                    [rim - 1, t + h * 0.5],
                    [mix(e[0], o.width, 0.62), t + h + 25],
                  ]
                : [[rim - 6, t - 8]]),
              e,
            ];
      legs.push({ P: [...curve(last, 16), ...B.slice(1)], l: null, rest: wide ? [-34, 26] : row ? [40, 30] : [34, 22] });
    } // its end is a bow on the stamp
    wires.replaceChildren();
    let len = 0;
    for (const g of legs) {
      const X = g.P.map((p) => p[0]),
        Y = g.P.map((p) => p[1]),
        x = Math.min(...X) - 8,
        y = Math.min(...Y) - 8,
        w = Math.max(...X) + 12 - x,
        h = Math.max(...Y) + 14 - y,
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      svg.innerHTML = '<path class="shade"/>' + SILK;
      g.paths = $$('path', svg);
      g.a = len;
      g.at = [0];
      g.P.forEach((p, i) => {
        if (i) g.at.push(g.at[i - 1] + Math.hypot(p[0] - g.P[i - 1][0], p[1] - g.P[i - 1][1]));
      });
      g.len = g.at.at(-1);
      len += g.len;
      g.x = x;
      g.y = y;
      g.done = -1;
      g.svg = svg;
      wires.append(svg);
    }
    S = legs;
    S.len = len;
    S.end = Math.max(...legs.at(-1).P.map((p) => p[1]));
  }
  const goal = () => {
    if (calm()) return S.len;
    const y = desk.scrollTop + desk.clientHeight * 0.7 - inside.offsetTop;
    if (desk.scrollTop + desk.clientHeight > desk.scrollHeight - 4) return S.len;
    let s = 0;
    for (const g of S) {
      if (g.P.at(-1)[1] < y) {
        s = g.a + g.len;
        continue;
      }
      const i = g.P.findLastIndex((p) => p[1] < y);
      if (i > 0) s = Math.max(s, g.a + g.at[i]);
      break;
    }
    return s;
  };
  const least = () => {
    const y = desk.scrollTop - 260;
    let s = 0;
    for (const g of S) {
      if (g.P.at(-1)[1] > y) break;
      s = g.a + g.len;
    }
    return s;
  }; // what lies above the window is sewn already
  function draw() {
    // as far as the bee has come. The piece that she is sewing has a layer of its own: the papers are not painted again with every stitch
    let p = null,
      q = null;
    for (const g of S) {
      const d = clamp(tip - g.a, 0, g.len),
        now = d > 0 && d < g.len;
      if (now !== !!g.now) g.svg.classList.toggle('now', (g.now = now));
      if (d > 0 && d >= g.len - 0.01) {
        if (g.done !== g.len) {
          g.done = g.len;
          const s = written(g.P.map(([x, y]) => [x - g.x, y - g.y]));
          for (const e of g.paths) e.setAttribute('d', s);
          g.l?.classList.add('pinned');
        }
        p = g.P.at(-1);
        q = g.P.at(-2);
        continue;
      }
      let i = 0;
      while (i < g.at.length - 2 && g.at[i + 1] < d) i++;
      const t = (d - g.at[i]) / (g.at[i + 1] - g.at[i] || 1),
        e = [mix(g.P[i][0], g.P[i + 1][0], t), mix(g.P[i][1], g.P[i + 1][1], t)];
      if (d > 0) {
        const s = written([...g.P.slice(0, i + 1), e].map(([x, y]) => [x - g.x, y - g.y]));
        for (const n of g.paths) n.setAttribute('d', s);
        g.done = d;
        p = e;
        q = g.P[i];
      } else if (g.done > 0) {
        for (const n of g.paths) n.setAttribute('d', '');
        g.done = -1;
      }
      if (g.done < g.len) g.l?.classList.remove('pinned');
      if (d <= 0 && !p) {
        p = g.P[0];
        q = [p[0] - 1, p[1]];
      }
      if (d < g.len)
        for (const h of S.slice(S.indexOf(g) + 1))
          if (h.done > 0) {
            h.done = -1;
            for (const n of h.paths) n.setAttribute('d', '');
            h.l?.classList.remove('pinned');
          }
      if (d < g.len) break;
    }
    return [p, q];
  }
  async function fly() {
    // the bee pulls the thread as far as the reader has come
    const me = ++flying;
    let then = performance.now(),
      a = -38,
      wob = 0,
      home = 0;
    bee.hidden = calm() || !S.length;
    while (me === flying && file.open) {
      const now = await tick();
      if (me !== flying || !file.open) return;
      const dt = clamp((now - then) / 1000, 0.001, 0.05);
      then = now;
      const to = goal();
      tip = Math.max(tip, Math.min(to, least()));
      const d = to - tip;
      if (calm()) tip = to;
      else
        tip +=
          clamp(d * Math.min(1, dt * 4.5), -2600 * dt, 1500 * dt) + (Math.abs(d) > 1 ? Math.sign(d) * Math.min(Math.abs(d), 60 * dt) : 0);
      if (Math.abs(to - tip) < 0.5) tip = to;
      const [p, q] = draw();
      if (p && !bee.hidden) {
        wob += dt;
        const want = Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.2 ? (Math.atan2(p[1] - q[1], p[0] - q[0]) * 180) / Math.PI + 38 : a,
          turn = ((want - a + 540) % 360) - 180;
        a += turn * Math.min(1, dt * 7);
        home += ((tip >= S.len) - home) * Math.min(1, dt * 5);
        const [rx, ry] = S.at(-1).rest;
        bee.style.transform = `translate3d(${(p[0] + rx * home + Math.cos(wob * 3.1) * 2.5).toFixed(1)}px, ${(p[1] + ry * home + Math.sin(wob * 4.3) * 3.5).toFixed(1)}px, 0) rotate(${a.toFixed(1)}deg)`;
      }
      if (tip === to && (calm() || document.hidden)) return;
      if (tip === to) await sleep(40);
    }
  }
  const still = (e) => {
    if (!e.target.closest?.('.desk') && !e.ctrlKey) e.preventDefault();
  }; // the page behind the open file stands still, whatever the wheel turns over
  let sized = 0;
  const again = () => {
    if (!file.open || sized) return;
    sized = requestAnimationFrame(() => {
      sized = 0;
      if (growing() || !file.open) return;
      const part = S.len ? tip / S.len : 0;
      wire();
      tip = Math.min(goal(), part * S.len + 1);
      draw();
      fly();
    });
  };
  new ResizeObserver(again).observe(inside);
  desk.addEventListener(
    'scroll',
    () => {
      if (calm() || document.hidden) fly();
    },
    { passive: true },
  );
  function open(f) {
    if (file.open) return;
    leave();
    drop();
    settle();
    from = f;
    whole = false;
    lay();
    file.showModal();
    addEventListener('wheel', still, { passive: false });
    desk.scrollTop = 0;
    rustle();
    tip = 0;
    S = [];
    wires.replaceChildren();
    $('h2', file).focus({ preventScroll: true });
    try {
      history.pushState({ ...history.state, file: 1 }, '');
    } catch {
      /* a page that may not write its history */
    }
    if (!calm()) {
      const r = spot(f),
        W = innerWidth,
        H = innerHeight,
        k = r ? r.width / W : 0.3,
        cover = $('.cover', file);
      const grow =
        r &&
        file.animate(
          [
            {
              transform: `translate(${r.left + r.width / 2 - W / 2}px, ${r.top + r.height / 2 - H / 2}px) scale(${k}) rotate(-4deg)`,
              opacity: 0.2,
            },
            { opacity: 1, offset: 0.3 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 360, easing: 'cubic-bezier(.3, .8, .3, 1)' },
        );
      cover.hidden = false;
      cover
        .animate(
          [
            { transform: 'perspective(1600px) rotateY(0)' },
            { transform: 'perspective(1600px) rotateY(0)', offset: 0.38 },
            { transform: 'perspective(1600px) rotateY(-104deg)' },
          ],
          { duration: 820, easing: 'cubic-bezier(.5, .1, .4, 1)' },
        )
        .finished.then(
          () => {
            cover.hidden = true;
          },
          () => {
            cover.hidden = true;
          },
        );
      const begin = () =>
        sleep(80).then(() => {
          if (!file.open || S.len) return;
          if (growing()) return begin();
          wire();
          draw();
          fly();
        });
      (grow ? grow.finished : sleep(360)).then(begin, begin);
    } else {
      wire();
      fly();
    } // measured only when the file has its full size, however slow the machine is
  }
  const shut = () => {
    if (!file.open) return;
    try {
      if (history.state?.file) history.back();
    } catch {
      /* it closes all the same */
    }
    file.close();
  };
  if (history.state?.file) history.replaceState({ ...history.state, file: 0 }, ''); // the page was loaded again while the file was open
  addEventListener('popstate', () => {
    if (file.open && !history.state?.file) file.close();
  });
  file.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  file.addEventListener('close', () => {
    flying++;
    removeEventListener('wheel', still);
    rustle();
    from?.focus({ preventScroll: true });
  });
  $('.shut', file).addEventListener('click', shut);
  file.addEventListener('click', (e) => {
    if (e.target === file) shut();
  });
  more.addEventListener('click', () => {
    whole = !whole;
    lay();
    tip = 0;
    wire();
    draw();
    fly();
  });
  count();
  return {
    show,
    drop,
    open,
    log() {
      if (file.open) tape();
    },
    get found() {
      return found.length;
    },
    get shown() {
      return on?.name;
    },
  };
}
