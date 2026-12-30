// The page: the reader's thumb moves the film, words stand where the film has quiet paper, and a looking glass finds what the verses name.
import { film, nextFrame as requestAnimationFrame } from './film.js?v=1f11890c';
// a picture that got lost in a dead spot is asked for again. Until it is there its place stays empty, without the torn frame of the browser
addEventListener(
  'error',
  (e) => {
    const i = e.target;
    if (i.tagName !== 'IMG') return;
    i.classList.add('lost');
    if ((i.again = (i.again || 0) + 1) < 40)
      setTimeout(
        () => {
          const s = i.getAttribute('src');
          i.removeAttribute('src');
          i.setAttribute('src', s);
        },
        Math.min(15000, 1500 * i.again),
      );
  },
  true,
);
document.addEventListener(
  'load',
  (e) => {
    if (e.target.tagName === 'IMG') e.target.classList.remove('lost');
  },
  true,
);

const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => [...e.querySelectorAll(s)],
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  soft = (t) => t * t * (3 - 2 * t),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  beat = (t) => {
    const n = performance.now();
    return n - t > 60 || t > n ? n : t;
  },
  tick = () => new Promise((r) => requestAnimationFrame((t) => r(beat(t)))); // beat: the time of a frame, or the real time where a busy machine lets its frames fall behind
const root = document.documentElement,
  says = $('#says'),
  LAST = 673,
  END = 700,
  { films: FILM, light: LIGHT = [], flat: FLAT, small: SMALL, tempo: TEMPO } = JSON.parse($('#about').textContent),
  wideQ = matchMedia('(min-aspect-ratio: 1/1)'),
  stillQ = matchMedia('(prefers-reduced-motion: reduce)'),
  flatQ = matchMedia(FLAT),
  smallQ = matchMedia(SMALL);
let asked = false;
try {
  asked = !!localStorage.jbFilm;
} catch {}
const paper = matchMedia('print'),
  mode = () => [wideQ, stillQ, smallQ].map((q) => q.matches).join();
let forced = false,
  roomy = false,
  sort = mode();
const flat = () => forced || (root.classList.contains('film') ? smallQ : flatQ).matches; // flat: words on plain paper, pictures between them (flat.css)
// Wide windows have two films with the same moments: the larger one is for computers whose window has the pixels for it, unless the line or the machine is small
const wire = navigator.connection,
  usual = FILM.notebook;
let fine =
  !!FILM.fine &&
  innerWidth * devicePixelRatio > 2050 &&
  matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !(
    wire?.saveData ||
    wire?.downlink < 1.3 ||
    /2g|3g/.test(wire?.effectiveType) ||
    navigator.deviceMemory < 8 ||
    (!navigator.deviceMemory && matchMedia('(any-pointer: coarse)').matches)
  );
if (fine) FILM.notebook = FILM.fine;
const able = async () => {
  try {
    const video = { contentType: 'video/mp4; codecs="avc1.640033"', width: 2560, height: 1632, bitrate: 2e7, framerate: 60 };
    return (
      (await VideoDecoder.isConfigSupported({ codec: 'avc1.640033', codedWidth: video.width, codedHeight: video.height })).supported &&
      (await navigator.mediaCapabilities?.decodingInfo({ type: 'file', video }))?.smooth !== false
    );
  } catch {
    return false;
  }
}; // a machine that cannot play the larger film with ease gets the usual one
const idle = (f) => (self.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300)),
  shape = () => (wideQ.matches ? 'notebook' : 'phone');
let canvas = $('#film');

// ---- the place of the film picture on the screen, in css pixels ------------------------------------------------------------------------------
const G = { W: 0, H: 0, f: 1, ox: 0, oy: 0, wide: false, pw: 864, ph: 1728, fx: 0.5, fy: 0 };
const pinched = () => (self.visualViewport?.scale || 1) > 1.01 || innerWidth < root.clientWidth - 2,
  tall = () => Math.round(innerHeight * Math.max(1, root.clientWidth / innerWidth)),
  stick = document.body.appendChild(document.createElement('i')),
  high = () => stick.offsetHeight || tall(),
  same = () => root.clientWidth === G.W && Math.abs(high() - G.H) < 2; // Safari counts only the part that is seen as its window while two fingers hold the page enlarged
function geometry() {
  const W = root.clientWidth,
    H = high(),
    wide = wideQ.matches,
    pw = wide ? 1600 : 864,
    ph = wide ? 900 : 1728,
    f = Math.max(W / pw, H / ph);
  Object.assign(G, { W, H, wide, pw, ph, f });
  root.style.setProperty('--W', W + 'px');
  // a tablet held upright shows less of the tall picture: where words stand low in it, the picture moves up by what is missing
  for (const s of spots) {
    const e = $('.words', s.el).lastElementChild;
    s.up = wide ? 0 : Math.max(0, e.offsetTop + e.offsetHeight + s.up + 20 * f - Math.min(H, tall()));
    s.el.style.setProperty('--oy', wide ? '' : -s.up + 'px');
  }
  const last = $('#contact .words');
  G.last = wide
    ? Math.max(0, Math.min(1440 * f + 10 - W, 600 * f - 10 - Math.max(...[...last.children].map((e) => e.offsetLeft + e.offsetWidth))))
    : 0; // the name at the end reaches to 1440: a squarer window goes as far to the right as the words allow
  {
    const at = filmed() ? last.getBoundingClientRect().top : last.getBoundingClientRect().bottom - tall(),
      r = $('.ways:not(.mail)', last).getBoundingClientRect();
    root.style.setProperty('--foot', Math.round((r.top + r.bottom) / 2 - at - 30) + 'px');
    root.classList.toggle('lifted', last.lastElementChild.getBoundingClientRect().bottom - at > tall() * 0.95 - 75);
  } // on a phone the key would lie on the small print of the last screen: there it hangs higher
  for (const i of $$('.pic img')) {
    const at = +i.dataset.at.split(' ')[1],
      g = i.closest('.spot') ? Math.min(f, W / 1275) : f,
      spare = Math.max(0, pw * g - W);
    i.style.left =
      wide && !flat() && spare
        ? -Math.min(
            spare,
            at > 670 ? Math.min(G.last, 1440 * g + 10 - W) : spare * (i.closest('#wonder') ? 0 : at === 122 ? 0.4 : between(SIDES, at)),
          ) + 'px'
        : '';
  } // the stills look at the same side as the film
  aim();
}
const SIDES = [
  [0, 0],
  [30, 0],
  [50, 0.5],
  [62, 0.5],
  [70, 0.08],
  [73, 0.08],
  [88, 0.94],
  [92, 0.94],
  [102, 0.5],
  [112, 0],
  [138, 0],
  [146, 0.9],
  [158, 0.9],
  [165, 0.5],
  [181, 0.5],
  [186, 0.75],
  [196, 0.65],
  [206, 0.65],
  [212, 0],
  [243, 0],
  [250, 0.6],
  [256, 0.5],
  [286, 0.5],
  [294, 0.7],
  [302.5, 0.65],
  [307.5, 0.1],
  [316, 0.15],
  [320, 0.5],
  [330, 0.5],
  [338, 0],
  [346, 1],
  [360, 1],
  [372, 0],
  [390, 0],
  [402, 1],
  [420, 1],
  [432, 0],
  [450, 0],
  [462, 1],
  [470, 1],
  [474.5, 0.4],
  [521, 0.4],
  [526, 1],
  [532, 1],
  [542, 0],
  [550, 0],
  [562, 1],
  [596, 1],
  [606, 0.5],
  [630, 0.5],
  [640, 0.88],
  [649.5, 0.88],
  [658, 0],
]; // notebook windows that are too narrow for the whole picture: look at the side where the toys are, read HACKED CUSTOMER from its first to its last letter, and see all of JONAH before the last words need the room
const between = (list, x) => {
  let i = 1;
  while (i < list.length - 1 && list[i][0] < x) i++;
  const [a, p] = list[i - 1],
    [b, q] = list[i];
  return mix(p, q, soft(clamp((x - a) / (b - a), 0, 1)));
};
const LOW = [
  [80, 106, 1312, 5, 8],
  [309, 330, 1538, 4, 6],
  [324, 342, 1660, 4, 8],
  [470, 488, 1676, 3.5, 7],
  [484, 506, 1417, 4, 8],
  [588, 620, 1503, 5, 7],
]; // low windows: from, to, so far down the picture is seen, how softly
const eye = () => {
  if (!F?.slides) return x;
  const p = page(F.state.shown);
  return p > LAST - 0.5 ? Math.max(p, x) : p;
}; // the page number of what is seen: a still picture in the film's place stands a little beside the reader's
function aim(x = eye()) {
  // what of the picture the window shows, at this moment of the film
  const spareX = G.pw * G.f - G.W,
    spareY = G.ph * G.f - G.H;
  if (G.wide) {
    G.fx = between(SIDES, x);
    if (G.last && spareX > 1) G.fx = Math.min(1, G.fx + (G.last / spareX) * soft(clamp((x - 676) / 12, 0, 1)));
    G.fy = 0.5 - 0.5 * soft(clamp((x - 566) / 10, 0, 1)) * soft(clamp((600 - x) / 10, 0, 1));
    if (spareY > 1)
      G.fy = mix(G.fy, Math.min(G.fy, (0.08 * G.ph * G.f) / spareY), soft(clamp((x - 60) / 7, 0, 1)) * soft(clamp((99 - x) / 7, 0, 1)));
  } else {
    G.fx = mix(1, 0.5, soft(clamp(x / 40, 0, 1)));
    let up = Math.max(0, 0.82 * G.ph * G.f - G.H) * soft(clamp((x - 330) / 14, 0, 1)) * soft(clamp((496 - x) / 14, 0, 1));
    for (const s of spots)
      if (s.up) up = Math.max(up, s.up * soft(clamp((x - s.a + 12) / 10, 0, 1)) * soft(clamp((s.b + 12 - x) / 10, 0, 1)));
    for (const [a, b, low, i, o] of LOW)
      up = Math.max(up, Math.max(0, low * G.f - G.H) * soft(clamp((x - a) / i, 0, 1)) * soft(clamp((b - x) / o, 0, 1)));
    G.fy = spareY > 1 ? clamp(up / spareY, 0, 1) : 0;
  }
  G.ox = -Math.max(0, spareX) * G.fx;
  G.oy = -Math.max(0, spareY) * G.fy;
  F?.focus(G.fx, G.fy);
}

// ---- which picture belongs to which place of the page. data-pins="picture edge share-of-the-window, ..." : a smooth way through all of them, slow at the places marked * -------
// Between two pins the thumb does not count pictures but effort: a picture in which much moves takes a longer way than a calm one, so the toys always go at the same quiet speed.
let effort = [0],
  effortOf = '';
const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function weigh() {
  const s = shape();
  if (effortOf === s) return;
  effortOf = s;
  effort = [0];
  for (const c of TEMPO[s]) effort.push(effort.at(-1) + LETTERS.indexOf(c) + 0.01);
}
const spent = (p) => {
    const n = clamp(Math.floor(p), 0, effort.length - 2);
    return mix(effort[n], effort[n + 1], p - n);
  },
  bought = (e) => {
    let a = 0,
      b = effort.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (effort[m] <= e) a = m;
      else b = m;
    }
    return a + (e - effort[a]) / (effort[b] - effort[a]);
  };
let pins = [],
  spots = [];
function measure() {
  geometry();
  weigh();
  const y = scrollY,
    H = G.H,
    list = []; // the height without the bars of the browser: they come and go, the film must not notice
  for (const el of $$('[data-pins]')) {
    const r = el.getBoundingClientRect();
    if (!r.height && el.matches('.air, .spot')) continue;
    for (const p of el.dataset.pins.split(',')) {
      let [pic, edge, share, rest] = p.trim().split(' ');
      if ((rest === '*n' && !G.wide) || (rest === '*p' && G.wide)) continue;
      list.push({
        y: Math.max(0, (edge === 'top' ? r.top : edge === 'end' ? r.bottom : r.top + Math.min(r.height, 300) / 2) + y - share * H),
        pic: +pic,
        rest: !!rest,
      });
    }
  }
  list.sort((a, b) => a.pic - b.pic);
  list[0].y = 0;
  for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + 1);
  list.push({ y: Math.max(root.scrollHeight - H, list.at(-1).y + 1), pic: END, rest: true });
  for (const p of list) p.e = spent(p.pic);
  const d = list.slice(1).map((p, i) => (p.e - list[i].e) / (p.y - list[i].y));
  list.forEach((p, i) => {
    const a = d[i - 1] ?? d[i],
      b = d[i] ?? d[i - 1];
    p.m = (a + b ? (2 * a * b) / (a + b) : 0) * (p.rest ? 0.3 : 1);
  });
  pins = list;
}
function goal(y = scrollY) {
  let i = 1;
  while (i < pins.length - 1 && pins[i].y < y) i++;
  const p = pins[i - 1],
    q = pins[i],
    h = q.y - p.y,
    t = clamp((y - p.y) / h, 0, 1),
    a = t * t,
    b = a * t;
  return clamp(bought((2 * b - 3 * a + 1) * p.e + (b - 2 * a + t) * h * p.m + (3 * a - 2 * b) * q.e + (b - a) * h * q.m), 0, END); // from LAST to END the film stands on its last picture and only the words change
}
let sat = 0;
const filmed = () => root.classList.contains('film'),
  stay = (change) => {
    gliding++;
    const pic = pins.length && sat > 8 ? goal(sat) : -1,
      film = filmed();
    change();
    if (pic >= 0) {
      scrollTo({ top: film && !filmed() ? headOf(pic) : placeOf(pic), behavior: 'instant' });
      sat = scrollY;
      hand = performance.now();
    }
  },
  refit = () => {
    if (paper.matches) return;
    if (same()) measure();
    else stay(measure);
    fits();
    wake();
    for (const b of $$('.thing[aria-pressed=true]')) if (b.lies !== lie(b)) thread(b, true);
    for (const c of $$('.bow')) c.style.left = c.parentNode.offsetWidth - 98 + 'px';
  }; // a phone that is turned, a window made wider or lower: the reader stays at the same place of the story
const tight = () => {
  const w = $('.first .words'),
    H = Math.min(G.H, tall()) + 4;
  return (
    w.offsetTop + w.offsetHeight > (G.wide ? H : 1000 * G.f) ||
    $$('p', w).some((p) => p.scrollWidth > p.clientWidth + 2) ||
    spots.some((s) => {
      const e = $('.words', s.el).lastElementChild;
      return G.wide ? e.offsetTop + e.offsetHeight > H : s.up > G.ph * G.f - G.H + 12;
    })
  );
};
let large = 1;
const fits = () => {
  const z = Math.max(1, stick.offsetWidth / 100, Math.round(parseFloat(getComputedStyle(stick).fontSize)) / 100);
  if (z !== large) {
    root.style.setProperty('--letters', (large = z));
    root.classList.toggle('large', z > 1.1);
  }
  if (!roomy || flat() || pinched() || !tight()) return true;
  $('#flat').media = 'screen';
  forced = stuck = true;
  leave();
  begin();
  return false;
}; // letters spread so wide by the reader that the words leave their place: the flat version has room for them
const headOf = (pic) => {
  const s = spots.find((s) => pic >= s.a - 4 && pic <= s.b);
  return s ? Math.round(s.el.getBoundingClientRect().top + scrollY) : placeOf(pic);
}; // from the film to the page without it: a scene of words begins with its headline
function placeOf(pic) {
  let a = 0,
    b = pins.at(-1).y;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (goal(m) < pic) a = m;
    else b = m;
  }
  return Math.round(b);
}

// ---- the clock of the film: a spring without overshoot; at rest the film stands on a whole picture. A film with many pictures breathes once, a picture forth and a picture back, then it is still --------------------------
let F = null,
  marks = [0, 1],
  lead = 0,
  x = 0,
  v = 0,
  then = 0,
  running = false,
  moved = 0,
  hover = 0,
  sway = 0,
  arriving = 0,
  poised = 0,
  lag = 0,
  held = 0,
  away = 0,
  rests = new Set(),
  whole = new Set(),
  busy = false,
  late = 0,
  stuck = false,
  aimed = 0,
  lensAt = 0,
  joins = 0;
const tone = $('meta[name=theme-color]'),
  TONES = [
    [0, '#f0bf26'],
    [66, '#ee5a24'],
    [104, '#74b6ef'],
    [170, '#2a0c60'],
    [262, '#f3c4b5'],
    [292, '#f1ece5'],
    [331, '#0f9a60'],
    [384, '#ec6276'],
    [414, '#0f8f90'],
    [443, '#e9b832'],
    [474, '#9a7ad0'],
    [500, '#0d1f66'],
    [612, '#f0bf26'],
  ];
let shade = '',
  lit = null,
  read = null; // lit: the words that a search has brought into the window. read: those that their picture has brought last
function words(shown) {
  let c = TONES[0][1];
  for (const [n, t] of TONES) if (shown >= n) c = t;
  if (c !== shade) {
    tone.content = shade = c;
    root.style.setProperty('--tone', c);
  } // the bars of the browser, and what lies behind the film, belong to the picture
  for (const s of spots) {
    const b = s.b - (G.wide && s.el.id === 'same'),
      on = (shown >= s.a && shown <= b) || s === lit,
      past = shown > b && s !== lit;
    if (on !== s.on || past !== s.past) {
      s.on = on;
      s.past = past;
      if (on && s !== lit) read = s;
      s.el.classList.toggle('on', on);
      s.el.classList.toggle('past', past);
    }
  }
}
// marks: which picture of the file is picture -32, -31 ... 673 of the page. There are several for each, most of them where much moves.
// marks.inner: where those in between were not taken at even moments, their moments (0 to 1), so that a steady thumb gives a steady camera
const real = (p) => {
    const i = clamp(p + 32, 0, marks.length - 1),
      n = Math.min(marks.length - 2, Math.floor(i)),
      q = marks.inner?.[n];
    let v = mix(marks[n], marks[n + 1], i - n);
    if (q) {
      let j = 0;
      while (q[j] <= i - n) j++;
      const a = q[j - 1] ?? 0;
      v = marks[n] + j + (i - n - a) / ((q[j] ?? 1) - a);
    }
    const k = Math.round(v);
    return Math.abs(v - k) < 1e-4 ? k : v;
  },
  page = (k) => {
    let a = 0,
      b = marks.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (marks[m] <= k) a = m;
      else b = m;
    }
    const q = marks.inner?.[a],
      d = k - marks[a];
    if (q) {
      const j = Math.min(Math.floor(d), q.length),
        c = q[j - 1] ?? 0;
      return a - 32 + c + ((q[j] ?? 1) - c) * (d - j);
    }
    return a - 32 + d / (marks[b] - marks[a] || 1);
  };
const clean = (t) => {
    const k = Math.floor(t);
    return t > k && whole.has(k) ? Math.round(t) : t;
  },
  firm = (k) => whole.has(k) || whole.has(k - 1); // whole: the steps of the film that cannot be mixed. There only true pictures are shown, never a moment between two of them
function near(g) {
  if (g >= LAST) return g;
  let k = page(Math.round(real(g)));
  for (const r of rests) if (Math.abs(r - g) < 1.2 && Math.abs(real(r) - real(g)) < 2.5) k = r;
  return clamp(k, 0, END);
} // where a resting film stands: on a whole picture, or on one of the sharp ones if it is at most two pictures away: it must never run back by itself
const breath = (dt) => {
  sway += ((hover ? Math.sin(hover * 1.257) * Math.min(1, hover, Math.max(0, 5 - hover)) : 0) - sway) * Math.min(1, dt * 7);
  if (!hover && Math.abs(sway) < 0.01) sway = 0;
  return sway;
};
function step(now) {
  if (document.hidden || !F || busy) {
    running = false;
    then = late = 0;
    return;
  }
  now = beat(now);
  const dt = clamp(then ? (now - then) / 1000 : 1 / 60, 0.001, 0.3),
    quiet = now - moved;
  if (then && now - then > 3000) late = 0;
  then = now;
  let g = goal();
  if (quiet > 130) g = near(g);
  if (arriving) {
    // the opening: gravity goes off, everything lifts, then it settles very slowly. It begins when its pictures are here, and waits for one that is late
    if (moved > arriving) poised = 0;
    else if (poised) {
      if (now - poised > 4500 || F.loaded?.(real(-lead), real(-9)) !== false) poised = 0;
      else arriving = now;
    } else if (lag > 1.5 && held < 0.9) {
      held += dt;
      arriving += Math.min(dt * 1000, now - arriving);
    }
    const t = (now - arriving) / 1000;
    if (moved > arriving || t > 4.9) arriving = 0;
    else {
      x = t < 1.05 ? mix(-lead, -9, 1 - (1 - t / 1.05) ** 1.7) : -9 * Math.max(0, 1 - (t - 1.05) / 3.85) ** 2.2;
      v = 0;
    }
  }
  if (!arriving) {
    // a long throw (End, Home, the bar at the side): the picture stands while the page flies past, then it is cut to the new place. Racing through all worlds would flash more than three times a second
    const s = Math.sign(g - x),
      far = Math.abs(g - x) > 100,
      run = Math.abs(g - aimed) / dt;
    aimed = g;
    if (far && run > 260) v = 0;
    else if (far) {
      x = g - 14 * s;
      v = 80 * s;
    }
    if (!far || run <= 260)
      for (let n = Math.ceil(dt / 0.017), d = dt / n; n--;) {
        const top = 80 + Math.abs(g - x) * 6;
        v = clamp(v + (169 * (g - x) - 26 * v) * d, -top, top);
        x += v * d;
      }
    if (Math.abs(g - x) < 0.004 && Math.abs(v) < 0.1) {
      x = g;
      v = 0;
    }
  }
  const rest = x === g && !arriving;
  hover =
    rest && !F.slides && !rests.has(g) && quiet > 700 && quiet < 5700 && marks[72] - marks[32] > 60 && !firm(Math.round(real(g)))
      ? hover + dt
      : 0;
  aim();
  const n = clamp(Math.floor(x) + 32, 0, marks.length - 2),
    off = F.at(clean(clamp(real(x) + breath(dt), 0, F.frames - 1))) / (marks[n + 1] - marks[n] || 1);
  lag = off;
  late = off < 2 ? 0 : late || now;
  if (late && now - late > 8000 && quiet > 2500) {
    running = false;
    late = 0;
    dry++;
    leave();
    return begin(false, true);
  }
  if (glass?.held && lensAt !== x) {
    lensAt = x;
    glass.snap();
  }
  // a line that is dead or very slow: after a second the words come on the plain colour of their scene, and the picture takes over when it is there. While the film is still joining, the opening picture stands only at the opening
  const plain = root.classList.contains('bare'),
    bare = !!late && (joins ? g > 56 : now - late > 1000 && (plain || quiet > 600 || off > 40));
  if (bare !== plain) root.classList.toggle('bare', bare);
  if (bare) words(g);
  if (joins && (off < 3 || (now - joins > 5000 && off < 40))) {
    joins = 0;
    root.classList.add('on');
  }
  tie();
  if (off < 2) words(x);
  music?.at(x);
  if (rest && !off && !hover && !sway && quiet > 800) {
    running = false;
    then = 0;
  } else requestAnimationFrame(step);
}
// the words of the first screen rise three times as fast as the camera: from the full stop to the upper end of the thread in the pictures 0 to 8.6 (measured there) the page draws the thread itself
const stop = $('.first .stop'),
  SVG = 'http://www.w3.org/2000/svg',
  yarn = stop.appendChild(document.createElementNS(SVG, 'svg')).appendChild(document.createElementNS(SVG, 'path'));
yarn.parentNode.setAttribute('aria-hidden', 'true');
const tie = () => {
  let d = '';
  const s = G.wide || x > 14 ? 99 : page(F.state.shown);
  if (s >= 0 && s < 8.6) {
    const r = stop.getBoundingClientRect(),
      e = 8 * G.f,
      X = G.ox + (0.9667 + 0.00063 * Math.max(0, s - 1) ** 2) * G.pw * G.f - (r.left + r.right) / 2,
      Y = G.oy + (0.1756 - 0.0113 * s - 0.00015 * s * s) * G.ph * G.f - r.top - 0.691 * r.height,
      l = Y / 3;
    if (Y > 3) d = `M0 0C0 ${l} ${X + 0.19 * l} ${Y - l} ${X - 0.19 * e} ${Y + e}`;
  }
  if (yarn.getAttribute('d') !== d) yarn.setAttribute('d', d);
};
const wake = () => {
    if (F && !running && !busy) {
      running = true;
      then = 0;
      requestAnimationFrame(step);
    }
  },
  scrolled = () => {
    const n = performance.now();
    if (n - moved > 300) {
      since = n;
      lit = null;
    }
    if (same()) sat = scrollY;
    moved = n;
    along.classList.remove('here');
    clearTimeout(resting);
    resting = setTimeout(company, 1000);
    wake();
  };
// the way out of the show: while the film plays and the reader rests, the little looking glass comes in from the edge and leads to the work history
let resting = 0,
  hand = -1e4,
  since = 0;
for (const e of ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerup', 'pointercancel', 'pointerdown'])
  addEventListener(
    e,
    () => {
      hand = e === 'pointerdown' ? Infinity : performance.now();
    },
    { passive: true, capture: true },
  );
const along = $('#along'),
  company = () => {
    if (scrollY < 40 && location.hash && !busy && !$('dialog[open]'))
      history.replaceState(history.state, '', location.pathname + location.search); // back at the start: who sends the address on now sends the first screen
    // a screen reader, or the search of the browser, has brought words into the window that still wait for their picture (no finger, wheel or key: hand): they come where they stand, until the page is scrolled again. The page itself never moves without the reader
    const dark = (is) => spots.find((s) => !s.on && is(s, goal(), $('.words', s.el).getBoundingClientRect())),
      lone =
        F &&
        !busy &&
        hand < since - 800 &&
        !arriving &&
        !hunt &&
        !glass?.out &&
        (dark((s, p, r) => p < s.a && r.top < tall() * 0.6) ||
          (!spots.some((s) => goal() >= s.a && goal() <= s.b) &&
            dark((s, p, r) => s !== read && p > s.b && p < s.b + 14 && r.bottom > tall() / 2)));
    if (lone) {
      lit = lone;
      return words(x);
    }
    const p = goal(),
      top = along.offsetTop - 6,
      end = along.offsetTop + along.offsetHeight + 6,
      side = along.offsetLeft + along.offsetWidth,
      free = () =>
        F ||
        !$$('.spot .words > *').some((e) => {
          const r = e.getBoundingClientRect();
          return r.bottom > top && r.top < end && r.left < side;
        }); // over still pictures the words scroll along: never on top of them
    if ((F || (G.wide && !flat())) && !busy && !glass?.out && p > 22 && p < 306 && !(p > 164 && p < 256) && !(p > 70 && p < 94) && free())
      along.classList.add('here');
  }; // there it would lie on the big shadow RING

// ---- words that hang in the air until their picture comes: every letter of a heading, every word of a text ---------------------------------------------
function loosen(el) {
  let n = 0;
  const rnd = (a, b) => a + (b - a) * Math.random(),
    set = (s, far) => {
      s.style.cssText = `--x:${rnd(-far, far).toFixed(1)}px;--y:${rnd(-far, far * 1.4).toFixed(1)}px;--r:${rnd(-16, 16).toFixed(1)}deg;--z:${rnd(0.86, 1.3).toFixed(2)};--d:${(n * (far > 30 ? 16 : 5) + rnd(0, 90)).toFixed(0)}ms`;
      n++;
      return s;
    };
  for (const p of $$('h2, p:not(.do):not(.ways):not(.note)', el)) {
    if (p.closest('.verse')) continue;
    const big = p.matches('h2'),
      show = document.createElement('span'),
      read = document.createElement('span');
    read.className = 'say';
    read.textContent = p.textContent;
    show.ariaHidden = 'true';
    for (const node of [...p.childNodes]) {
      if (node.nodeName === 'BR') {
        show.append(node.cloneNode());
        continue;
      }
      for (const word of node.textContent.split(/(\s+)/)) {
        if (!word.trim()) {
          if (word) show.append(' ');
          continue;
        }
        const w = document.createElement('span');
        w.className = big ? 'w' : 'w l';
        if (big)
          for (const c of word) {
            const l = document.createElement('span');
            l.className = 'l';
            l.textContent = c;
            w.append(set(l, 46));
          }
        else {
          w.textContent = word;
          set(w, 18);
        }
        show.append(w);
      }
    }
    p.replaceChildren(read, show);
  }
  for (const a of $$('.do a, .ways a, .do .case, .note', el)) {
    a.classList.add('l');
    set(a, 26);
  }
}

// ---- moving about ----------------------------------------------------------------------------------------------------------------------------------
let gliding = 0;
const bottom = () => root.scrollHeight - Math.max(tall(), F ? G.H : 0);
function glide(y) {
  // the page moves there by itself; any touch of the reader stops it
  y = clamp(Math.round(y), 0, bottom());
  const from = scrollY,
    far = Math.abs(y - from),
    id = ++gliding;
  if (far < 3) return Promise.resolve(true);
  if (stillQ.matches) {
    scrollTo({ top: y, behavior: 'instant' });
    return tick().then(() => true);
  }
  const ms = clamp(420 + far * 0.42, 500, 1700),
    t0 = performance.now();
  return new Promise((done) => {
    const go = (now) => {
      if (id !== gliding) return done(false);
      const t = clamp((beat(now) - t0) / ms, 0, 1),
        e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      scrollTo({ top: mix(from, y, e), behavior: 'instant' });
      if (t < 1) requestAnimationFrame(go);
      else done(true);
    };
    requestAnimationFrame(go);
  });
}
for (const e of ['wheel', 'touchstart', 'keydown'])
  addEventListener(
    e,
    () => {
      gliding++;
    },
    { passive: true },
  );

// ---- the looking glass -----------------------------------------------------------------------------------------------------------------------------
let glass,
  making,
  data = {},
  hunt = null,
  seat = 0;
const pics = () => $$('.pic img').filter((i) => i.clientWidth),
  atOf = (i) => +i.dataset.at.split(' ')[+wideQ.matches],
  stillFor = (name) => {
    const d = data[name],
      own = $('#' + name.split('/')[0])
        .closest('.job, .spot')
        ?.querySelector('.pic img'),
      at = own?.clientWidth && d.at[atOf(own) - d.from];
    return at && at[0] > 0.03 && at[0] < 0.97 && at[1] > 0.01 && at[1] < 0.97
      ? own
      : pics().reduce((a, b) => (!a || Math.abs(atOf(b) - d.pic) < Math.abs(atOf(a) - d.pic) ? b : a), null);
  }; // without the film: the picture behind the verse itself, or the still nearest to the thing
const pane = (i) => {
  const r = i.getBoundingClientRect(),
    s = Math.max(r.width / G.pw, r.height / G.ph),
    [px, py] = getComputedStyle(i)
      .objectPosition.split(' ')
      .map((v) => parseFloat(v) / 100),
    w = G.pw * s,
    h = G.ph * s;
  return { x: r.left + (r.width - w) * px, y: r.top + (r.height - h) * py, w, h };
}; // the whole still, with what its frame cuts off
function beside(verse, d, name, g) {
  // on plain paper the picture lies above the card: the glass stays at the verse and brings the thing there
  const i = stillFor(name),
    a = i && (d.at[clamp(atOf(i) - d.from, 0, d.at.length - 1)] || d.at.find(Boolean));
  if (!a) return null;
  g.measure();
  const r = verse.getBoundingClientRect(),
    end = Math.max(...$$('.thing', verse).map((t) => t.getBoundingClientRect().right)),
    R = g.R,
    m = R * 1.12,
    free = G.W - end > R * 2.7,
    x = free ? Math.min(end + R * 1.5, G.W - m) : clamp(G.W * 0.6, m, Math.max(m, G.W - m)),
    y = clamp(free ? (r.top + r.bottom) / 2 : r.top > R * 1.7 ? r.top - R * 1.05 : r.bottom + R, m, Math.max(m, tall() - m));
  const u = a[2] * G.pw,
    big = u > 70 && !d.half,
    s = R / g.power / (big ? u / 0.82 : clamp(u / 0.7, 34, 87));
  return {
    x,
    y,
    r: u * s,
    s,
    big,
    pane: { el: i, x: x - a[0] * G.pw * s, y: y - a[1] * G.ph * s, w: G.pw * s, h: G.ph * s },
    place: { x: a[0] * G.W, y: a[1] * tall() },
  };
}
function source(px, py) {
  // what lies under the glass: the film, or the still at this place
  if (hunt?.aside) return hunt.aside.pane;
  if (F) {
    F.redraw?.();
    return { el: canvas, x: 0, y: 0, w: G.W, h: G.H };
  }
  const i = pics()
    .filter((i) => i.complete && i.naturalWidth)
    .findLast((i) => {
      const r = i.closest('.pic').getBoundingClientRect();
      return py >= r.top && py <= r.bottom;
    });
  return i ? { el: i, ...pane(i) } : null;
}
const getGlass = () =>
  (making ||= import('./glass.js?v=1f11890c')
    .then((m) =>
      m.lookingGlass({
        source,
        onland,
        onlost: () => {
          glass = making = hunt = null;
        },
        calm: stillQ.matches,
      }),
    )
    .catch(() => null)
    .then((g) => {
      glass = g;
      if (g) carry(g);
      else making = null;
      return g;
    })); // a phone may take the graphics memory away: the next tap makes a new glass
const lists = {},
  getData = () => {
    const s = shape();
    return (lists[s] ||= fetch(`things-${s}.json?v=1f11890c`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .catch(() => {
        delete lists[s];
        return {};
      })).then((d) => (s === shape() ? (data = d) : getData()));
  }; // what did not come is asked for again at the next tap
function where(name) {
  // the middle and size of a thing on the screen, now
  const d = data[name];
  if (!d) return null;
  let k = Math.min(eye(), LAST),
    X = G.ox,
    Y = G.oy,
    w = G.pw * G.f,
    h = G.ph * G.f;
  if (!F) {
    const i = stillFor(name);
    if (!i) return null;
    k = atOf(i);
    ({ x: X, y: Y, w, h } = pane(i));
  }
  k = clamp(k - d.from, 0, d.at.length - 1);
  if (Math.abs(k + d.from - (F ? Math.min(eye(), LAST) : atOf(stillFor(name)))) > 14) return null;
  const i = Math.floor(k),
    a = d.at[i],
    b = d.at[i + 1] || a;
  if (!a) return null;
  const q = [0, 1, 2].map((j) => mix(a[j], b[j], k - i));
  return { x: X + q[0] * w, y: Y + q[1] * h, r: q[2] * w, s: w / G.pw };
}
const covered = (p) => document.elementsFromPoint(p.x, p.y).some((e) => e.closest('.card, .verse, .roll, .slip') && !e.closest('.case')),
  open = (p) => p && p.x > 6 && p.x < G.W - 6 && p.y > 22 && p.y < tall() - 18 && !covered(p);
const pictures = new Map(),
  sharpOf = (d) => {
    if (!d.near) return Promise.resolve(null);
    if (!pictures.has(d.near)) {
      if (pictures.size > 7) {
        const [k, old] = pictures.entries().next().value;
        pictures.delete(k);
        old.then((b) => b?.close());
      }
      pictures.set(
        d.near,
        fetch(d.near)
          .then((r) => (r.ok ? r.blob() : null))
          .then((b) => b && createImageBitmap(b))
          .catch(() => null)
          .then((b) => {
            if (!b) pictures.delete(d.near);
            return b;
          }),
      );
    }
    return pictures.get(d.near);
  };
const seen = (i, p, d) => ({ image: i, x: p.x, y: p.y, half: (d.half || 420 / 2.4 / 2) * p.s }); // the close-ups are 420 pixels wide and show the picture 2.4 times enlarged
async function find(b) {
  if (hunt?.b && !hunt.done && hunt.b !== b) {
    hunt.done = true;
    found(hunt.b, hunt.aside?.place || where(hunt.name));
  } // taps that come faster than the glass can fly, or while the page still travels to the thing before: every one counts
  if (clues?.shown !== b.closest('.verse').id + '/' + b.dataset.find) clues?.drop(); // the clue before this one goes into the file
  const verse = b.closest('.verse'),
    name = verse.id + '/' + b.dataset.find,
    me = (hunt = { b, name });
  gliding++;
  const [g] = await Promise.race([Promise.all([getGlass(), getData()]), sleep(4000).then(() => [])]);
  if (hunt !== me) return;
  const d = data[name];
  if (!g || !d) {
    hunt = null;
    return found(b, null);
  }
  const image = sharpOf(d);
  let p = !F && flat() ? (me.aside = beside(verse, d, name, g)) : where(name);
  if (me.aside) {
    const i = me.aside.pane.el;
    i.loading = 'eager';
    if (!i.complete) await Promise.race([i.decode().catch(() => {}), sleep(4000)]);
    if (hunt !== me) return;
  }
  const more = me.aside ? [] : [2, 3, 4, 5].map((k) => `${name} ${k}`).filter((k) => data[k]),
    tour = more.length > 1; // two little jewels, where they hang far apart, and five little chairs: the glass goes from one to the next
  if (!me.aside && (!open(p) || (tour && !more.every((k) => open(where(k)))))) {
    // not on the screen: the page takes the reader there first
    seat = NaN;
    if (g.out) g.away();
    const spy = verse.closest('.spy'),
      y = F
        ? placeOf(d.pic)
        : spy
          ? spy.getBoundingClientRect().top + scrollY - (G.wide ? tall() * 0.3 : verse.id === 'spy6' ? tall() * 0.59 : 16)
          : verse.closest('.spot').getBoundingClientRect().top + scrollY;
    const there = await glide(y);
    if (hunt !== me) return;
    if (!there) {
      hunt = null;
      return;
    }
    if (F) {
      moved = 0;
      wake();
      for (let i = 0; i < 120 && Math.abs(x - near(goal())) > 0.5; i++) await tick();
    }
    if (hunt !== me) return;
    p = where(name);
  }
  if (!p) {
    hunt = null;
    return found(b, null);
  }
  seat = scrollY;
  const big = p.big ?? (!tour && (p.r > 190 * p.s || b.dataset.find === 'chairs')),
    l = $('.lies', verse),
    r = l?.getBoundingClientRect(),
    from = !g.out && r?.width && l.style.visibility !== 'hidden' && r.bottom > 0 && r.top < tall() && r.left < G.W ? lend(g, l) : undefined;
  const inside = (p) => {
      const m = g.R * 0.8,
        t = { ...p, x: clamp(p.x, m, G.W - m), y: clamp(p.y, m, tall() - m) };
      t.look = { x: p.x - t.x, y: p.y - t.y };
      t.cut = Math.hypot(t.look.x, t.look.y) > m;
      return t;
    },
    to = inside(p),
    cut = to.cut; // at the edge of the window the glass stays inside and looks askew at the thing; what lies beyond it is brought there
  me.flies = true;
  await g.fly(to.x, to.y, {
    from,
    look: to.look,
    show: d.half && !me.aside ? p.r * 1.06 : big && !cut ? p.r * 0.54 : d.near ? Math.min(p.r * 1.08, 86 * p.s) : 0,
  });
  const i = await image;
  if (hunt === me && i && (!big || cut)) g.see(seen(i, to, d)); // a big thing is shown whole, a small one much enlarged
  for (const k of more) {
    const j = await sharpOf(data[k]);
    await sleep(!tour ? 2400 : k === more[0] ? 2000 : 1400);
    if (hunt !== me || !g.out || g.held) return;
    const q = where(k);
    if (!open(q)) continue;
    const t = inside(q);
    await g.fly(t.x, t.y, { ms: tour ? 620 : 0, look: t.look, show: 86 * t.s });
    if (j) g.see(seen(j, t, data[k]));
  }
}
function lend(g, l) {
  // the little glass on the strip of paper is the same glass: it takes off itself, and later it is back
  g.measure();
  const r = l.getBoundingClientRect();
  l.style.visibility = 'hidden';
  const back = setInterval(() => {
    if (g.out) return;
    clearInterval(back);
    l.style.visibility = '';
    if (!stillQ.matches)
      l.animate(
        [
          { transform: 'translate(90px, -80px) rotate(24deg) scale(1.6)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 420, easing: 'cubic-bezier(.2, .9, .3, 1.2)' },
      );
  }, 120);
  return { x: r.left + r.width * 0.3125, y: r.top + r.height * 0.2885, size: (r.width * 0.2361) / g.R };
}
function onland() {
  if (hunt?.b && !hunt.done) {
    hunt.done = true;
    found(hunt.b, hunt.aside?.place || where(hunt.name));
  }
}
function found(b, p) {
  const place = p
    ? ` ${p.y < tall() * 0.36 ? 'At the top' : p.y > tall() * 0.64 ? 'At the bottom' : 'In the middle'}${p.x < G.W * 0.36 ? ', on the left' : p.x > G.W * 0.64 ? ', on the right' : ''} of the picture.`
    : '';
  const clue = clues?.show(b, b.closest('.verse').id + '/' + b.dataset.find);
  says.textContent = `Found: ${b.textContent}.${place}${clue ? ` Clue: ${clue}` : ''}`;
  if (b.getAttribute('aria-pressed') === 'true') return;
  b.setAttribute('aria-pressed', 'true');
  thread(b);
  const v = b.closest('.verse'),
    open = $$('.thing[aria-pressed=false]', v).length;
  music?.found(b.dataset.find, $$('.thing', v).length - open - 1, !open);
  if (!open) {
    says.textContent += ' That was the last clue of this riddle.';
    reward(v);
  }
}
// ---- the log for the last paper of the case file (clues.js): what this page did by itself. It is this list only, never stored and never sent
const log = [];
const jot = (what, more) => {
  log.push({ at: new Date(), what, ...more });
  clues?.log();
};
addEventListener('sound', ({ detail: { on, by } }) => {
  if (!on && by !== 'key') jot('quiet', { by });
}); // key.js tells when the sound goes on and off, and why
addEventListener('clip', ({ detail: { n, by } }) => jot('clip', { n, by: by === 'you' && $('dialog[open]') ? 'file' : by })); // and clip.js how many paper clips there were when it stopped, and who stopped it
// what the looking glass finds is a clue about Jonah: the tag that says it, and the case file it goes into (clues.js)
let clues = null;
const getClues = (n = 0) =>
  import('./clues.js?v=1f11890c' + (n ? '?' + n : '')).then(
    (m) => {
      clues = m.caseFile({
        glass: () => glass,
        tick,
        tall,
        bow,
        calm: () => stillQ.matches,
        leave,
        rustle: () => dispatchEvent(new Event('rustle')),
        log,
      });
    },
    () => n < 20 && sleep(Math.min(30000, 1500 * 1.8 ** n)).then(() => getClues(n + 1)),
  );
for (const i of $$('.figure img')) {
  let s = null;
  const write = () => {
    if (s || (i.complete && i.naturalWidth)) return;
    s = document.createElement('span');
    s.className = 'written';
    s.ariaHidden = 'true';
    const b = document.createElement('b');
    b.textContent = i.alt;
    i.loading = 'eager';
    i.before(s);
    s.append(i, b);
  };
  i.addEventListener('error', write);
  i.addEventListener('load', () => {
    s?.replaceWith(i);
    s = null;
  });
  new IntersectionObserver((l) => l.at(-1).isIntersecting && setTimeout(write, 1500)).observe(i.parentNode);
} // a key figure is written until its picture is there
for (const i of document.images) if (i.complete && !i.naturalWidth) i.dispatchEvent(new Event('error')); // lost before this script came
// the papers of the cards are pictures of the style sheet, and the browser asks for those only once: one that got lost is fetched here, and then the style sheet gets it under a second name
for (const n of ['card', 'lamp', 'strip', 'strip2', 'strip3']) {
  let lost = false;
  const own = new RegExp(`(paper-${n}\\.webp[^"')]*)`, 'g'),
    put = () => {
      try {
        for (const s of document.styleSheets)
          for (const r of s.cssRules)
            for (const p of ['border-image', 'border-image-source', 'background', 'background-image']) {
              const v = r.style?.getPropertyValue(p);
              if (v?.match(own)) {
                r.style.setProperty(p, v.replace(own, '$1#2'));
                break;
              }
            }
      } catch {}
    };
  const ask = (k) => {
    const i = new Image();
    i.onload = () => {
      if (lost) put();
    };
    i.onerror = () => {
      lost = true;
      if (k < 40) setTimeout(ask, Math.min(15000, 1500 * k), k + 1);
    };
    i.src = `img/paper-${n}.webp?v=1f11890c`;
    if (!i.complete && performance.getEntriesByName(i.src).length) lost = true;
  };
  ask(1);
}
for (const a of $$('.mail a')) a.innerHTML = a.textContent.replace('@', '@<wbr>');
for (const b of $$('.thing')) b.disabled = false; // without script they are only words
const GROUND = 'html, body, main, header, section, article, canvas, .spot, .pic, .pic img'; // plain picture: no words, not even beside them, and no paper
async function closer(cx, cy) {
  // a toy that no riddle names: the glass comes all the same, shows it large and goes home. No clue
  clues?.drop();
  const g = await getGlass();
  if (!g || g.out || hunt || (!F && (flat() || !source(cx, cy)))) return;
  const m = g.R * 0.8,
    px = clamp(cx, m, G.W - m),
    py = clamp(cy, m, tall() - m),
    me = (hunt = {});
  last = null;
  seat = scrollY;
  await g.fly(px, py, { look: { x: cx - px, y: cy - py } });
  await sleep(2600);
  if (hunt === me && g.out && !g.held) leave();
}
let tapped = { t: -1e4 };
addEventListener(
  'click',
  (e) => {
    if (!e.detail || e.timeStamp - tapped.t > 450 || Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) > 24) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    tapped.t = e.timeStamp;
    find(tapped.b);
  },
  true,
); // two quick taps on a word are one, also where the page has moved a little under the finger meanwhile
let dropped = -1e4;
addEventListener(
  'close',
  () => {
    dropped = performance.now() + 150;
  },
  true,
); // a paper was closed: the second of two quick taps is none on the page behind it
const leave = () => {
  hunt = null;
  clues?.drop();
  if (glass?.out) glass.away();
};
addEventListener('click', (e) => {
  if (performance.now() - dropped < 300) return; // the end of carrying the glass is no click on the page
  if (e.target.closest?.('.case, #file')) return;
  if (e.target.closest?.('.skip')) return leave();
  const v = e.target.closest?.('.verse');
  let b =
    e.target.closest?.('.thing') ||
    (e.target.closest?.('.grip') &&
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 9 &&
      document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.matches('.thing'))); // or a word that lies under the glass
  if (v && !b) {
    let best = 26;
    for (const t of $$('.thing', v))
      for (const r of t.getClientRects()) {
        const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right),
          dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom),
          d = Math.hypot(dx, dy * 1.3);
        if (d < best) {
          best = d;
          b = t;
        }
      }
  }
  if (b) {
    tapped = { b, t: e.timeStamp, x: e.clientX, y: e.clientY };
    return find(b);
  }
  if (e.target.closest?.('.grip, .lies')) return;
  if (e.target.closest?.('a, button, .card, .slip, .roll, .verse')) return leave();
  getData().then(() => {
    const h = under(e.clientX, e.clientY, 0.9, 24),
      t = h && wordOf(h.n);
    if (t) find(t);
    else if (!glass?.out && !hunt && e.target.matches?.(GROUND) && !String(getSelection())) closer(e.clientX, e.clientY);
    else leave();
  }); // or the thing itself, in the picture
});
if (CSS.supports('-webkit-touch-callout', 'none')) document.body.addEventListener('click', () => {}); // iPhone: a tap on plain ground sends a click only if the body listens for one
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') leave();
});
let down = [0, 0];
addEventListener(
  'pointerdown',
  (e) => {
    down = [e.clientX, e.clientY];
  },
  true,
);
addEventListener('focusin', (e) => {
  if (!glass?.out || glass.held || hunt?.b === e.target || !e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect();
  if (document.elementsFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2).some((n) => n.closest('#glass'))) leave();
}); // the glass never covers what the keyboard has reached
addEventListener(
  'scroll',
  () => {
    if (glass?.held && !F) glass.snap();
    if (glass?.out && !glass.held && !busy && Math.abs(scrollY - seat) > 26) leave();
  },
  { passive: true },
);
function under(cx, cy, part, least) {
  // which thing of a riddle lies here?
  let h = null,
    m = 1;
  const still = F ? null : source(cx, cy)?.el;
  for (const [n, d] of Object.entries(data)) {
    if (!F && stillFor(n) !== still) continue;
    if (F && Math.abs(d.pic - Math.min(eye(), LAST)) > (d.pic > 660 ? 28 : 16)) continue;
    const p = where(n);
    if (!p) continue;
    const q = Math.hypot(p.x - cx, p.y - cy) / Math.max(p.r * part, least);
    if (q < m && !covered(p)) {
      m = q;
      h = { n, d, p };
    }
  }
  return h;
}
const wordOf = (name) => {
  const [v, n] = name.split('/');
  return $(`#${v} [data-find="${n.replace(/ \d$/, '')}"]`);
};
let last = null;
async function look(g, cx, cy) {
  // the glass is carried: what is under it?
  const h = under(cx, cy, 0.8, 22);
  if (h?.n === last) return;
  last = h?.n;
  if (!h) return g.blind();
  const b = wordOf(h.n),
    i = await sharpOf(h.d);
  if (last !== h.n) return;
  if (i) g.see(seen(i, h.p, h.d));
  await sleep(240);
  if (b && last === h.n) found(b, h.p);
}
function carry(g) {
  // picked up with the mouse or a finger
  let dx = 0,
    dy = 0,
    who,
    t0,
    sx,
    sy;
  for (const grip of g.grips) {
    grip.addEventListener('pointerdown', (e) => {
      if (e.button || g.held) return;
      who = e.pointerId;
      t0 = performance.now();
      sx = e.clientX;
      sy = e.clientY;
      e.preventDefault();
      e.stopPropagation();
      getData();
      dx = g.x - e.clientX;
      dy = g.y - e.clientY;
      hunt = null;
      seat = scrollY;
      last = null;
      grip.setPointerCapture(e.pointerId);
      g.box.classList.add('held');
      g.hold(g.x, g.y);
    });
    grip.addEventListener('pointermove', (e) => {
      if (g.held && e.pointerId === who) {
        g.move(e.clientX + dx, e.clientY + dy);
        look(g, e.clientX + dx, e.clientY + dy);
      }
    });
    for (const k of ['pointerup', 'pointercancel'])
      grip.addEventListener(k, (e) => {
        if (g.held && e.pointerId === who) {
          g.box.classList.remove('held');
          g.drop();
          const up = sy - e.clientY;
          if (
            k === 'pointerup' &&
            e.pointerType === 'touch' &&
            Math.abs(up) > Math.max(60, 0.6 * (performance.now() - t0)) &&
            Math.abs(up) > 2 * Math.abs(e.clientX - sx)
          ) {
            last = null;
            leave();
            glide(scrollY + up * 2.2);
          }
        }
      }); // a fast flick over the glass means the page
  }
}
for (const l of $$('.lies')) {
  // beside every verse lies the glass: take it and look around
  const take = async (e, held) => {
    addEventListener(
      'pointerup',
      () => {
        held = false;
      },
      { once: true },
    );
    const g = await getGlass();
    if (!g || g.out) return;
    getData();
    hunt = null;
    last = null;
    seat = scrollY;
    const r = l.getBoundingClientRect(),
      from = lend(g, l);
    if (!held) return g.fly(G.W * 0.5, G.wide ? tall() * 0.5 : Math.min(tall() - g.R, r.top + g.R * 1.7), { from });
    let px = e.clientX,
      py = e.clientY;
    const spot = () => [px - g.R * 0.62, py - g.R * 0.74],
      move = (e) => {
        px = e.clientX;
        py = e.clientY;
        g.carry(...spot());
        look(g, ...spot());
      },
      up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        g.box.classList.remove('held');
        g.drop();
        dropped = performance.now();
      };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    g.box.classList.add('held');
    await g.fly(...spot(), { from, ms: 380 });
  };
  l.addEventListener('pointerdown', (e) => {
    if (e.button || e.pointerType !== 'mouse') return;
    e.preventDefault();
    take(e, true);
  });
  l.addEventListener('click', (e) => {
    e.stopPropagation();
    take(e, false);
  });
}

// ---- the red paper clip on the sheet of tools: whoever presses it sees the old story of the machine that makes nothing but paper clips, and a Stop that works (clip.js). It stirs whenever its sheet comes into view, that is its only sign
{
  const b = $('#clip');
  let got = null,
    tries = 0;
  const get = () =>
    (got ||= import('./clip.js?v=1f11890c' + (tries ? '?' + tries : '')).catch(() => {
      got = null;
      tries++;
    }));
  if (b) {
    b.disabled = false;
    b.addEventListener('pointerdown', get);
    b.addEventListener('click', async (e) => {
      log.touched = true;
      b.classList.add('waits');
      const t = performance.now(),
        m = await get(),
        r = b.getBoundingClientRect();
      b.classList.remove('waits');
      if (!m || $('dialog[open]') || (performance.now() - t > 1000 && (r.bottom < 0 || r.top > innerHeight))) return;
      m.press(b, { says, calm: stillQ.matches, byhand: e.detail > 0 });
    });
    new IntersectionObserver(
      (l) => {
        if (b.classList.toggle('stirs', l.at(-1).isIntersecting)) get();
      },
      { rootMargin: '-8% 0px -22%' },
    ).observe(b);
  }
}

// ---- a found word gets the red thread, drawn round it by hand with a brush of real silk ------------------------------------------------------------------
let brush;
const getBrush = () =>
  (brush ||= new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => {
      brush = null;
      no();
    };
    i.src = 'img/silk.webp?v=1f11890c';
  }));
async function draw(host, P, [left, top, w, h], { thick = 3.1, ms, shade = 1, quick = stillQ.matches, cls = 'thread' } = {}) {
  // P: points of the way in css pixels of a canvas that lies at left, top in the host
  const i = await getBrush().catch(() => null);
  if (!i) return;
  const q = Math.min(3, devicePixelRatio || 1),
    c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.className = cls;
  c.ariaHidden = 'true';
  c.width = w * q;
  c.height = h * q;
  c.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
  host.append(c);
  const L = [0];
  for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const all = L.at(-1),
    u = thick / 20.4,
    ds = 0.9;
  let done = 0,
    k = 1;
  const paint = (to) => {
    for (; done < to; done += ds) {
      while (k < P.length - 1 && L[k] < done) k++;
      const t = (done - L[k - 1]) / (L[k] - L[k - 1] || 1),
        X = mix(P[k - 1][0], P[k][0], t),
        Y = mix(P[k - 1][1], P[k][1], t),
        a = Math.atan2(P[k][1] - P[k - 1][1], P[k][0] - P[k - 1][0]);
      g.setTransform(q, 0, 0, q, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(50,8,30,.10)';
      g.beginPath();
      g.arc(X + 1, Y + 1.6, thick * 0.62, 0, 7);
      g.fill();
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = `rgba(70,30,60,${0.05 * shade})`;
      g.beginPath();
      g.arc(X + 1.6, Y + 2.3, thick * 0.7, 0, 7);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.translate(X, Y);
      g.rotate(a);
      g.drawImage(i, (done / u) % (i.width - 8), 0, 8, i.height, -ds, (-i.height * u) / 2, 8 * u + 0.3, i.height * u);
    }
  };
  if (quick) {
    paint(all);
    return c;
  }
  const t0 = performance.now(),
    T = ms || 460 + all * 1.1;
  for (;;) {
    const t = clamp(((await tick()) - t0) / T, 0, 1);
    paint(all * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
    if (t >= 1) return c;
  }
}
const lie = (b) => [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight].join();
function thread(b, quick = stillQ.matches) {
  b.lies = lie(b);
  const host = b.closest('.nb') || b;
  $('.thread', host)?.remove();
  const w = host.offsetWidth,
    h = b.offsetHeight,
    m = 16,
    s = (b.dataset.find.length * 7 + w) % 6.28,
    P = [],
    cx = m + w / 2,
    cy = m + h / 2 + 1.8,
    turns = 6.283 * 1.16,
    a0 = -2.5 + (s - 3) * 0.12,
    rx = w / 2 + 4,
    ry = Math.min(h / 2 + 1, (parseFloat(getComputedStyle(b).lineHeight) || h) * 0.42); // never into the line above
  for (let k = 0; k <= 240; k++) {
    const t = k / 240,
      a = a0 + turns * t,
      e = 1 + 0.035 * Math.sin(2 * a + s) + (t - 0.5) * 0.1,
      sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 3.3) + Math.pow(Math.abs(Math.sin(a)), 3.3), 1 / 3.3);
    P.push([cx + Math.cos(a) * sq * rx * (1 + (e - 1) * Math.min(1, 40 / w)), cy + Math.sin(a) * sq * ry * e]);
  }
  draw(host, P, [host.offsetLeft - m, b.offsetTop - m, w + 2 * m, h + 2 * m], { quick, thick: 2.2 });
}

// ---- rewards: a finished verse gets a bow from the bee; who finds everything sees gravity come back for a moment --------------------------------------------
const bow = (cx, cy, s) => {
  const P = [],
    hold = [
      [-1.05, 0.95],
      [-0.45, 0.35],
      [0, 0],
      [0.55, -0.62],
      [1.25, -0.72],
      [1.35, -0.1],
      [0.7, 0.12],
      [0, 0],
      [-0.7, -0.02],
      [-1.4, -0.05],
      [-1.2, -0.75],
      [-0.5, -0.55],
      [0, 0],
      [0.4, 0.42],
      [0.95, 1.05],
    ];
  for (let i = 0; i < hold.length - 1; i++) {
    const [a, b, c, d] = [hold[Math.max(0, i - 1)], hold[i], hold[i + 1], hold[Math.min(hold.length - 1, i + 2)]];
    for (let k = 0; k < 14; k++) {
      const t = k / 14,
        f = (j) =>
          0.5 *
          (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      P.push([cx + f(0) * s, cy + f(1) * s]);
    }
  }
  return P;
};
async function reward(v) {
  const w = v.offsetWidth,
    h = v.offsetHeight,
    bx = w - 42,
    by = 15,
    all = $$('.thing').every((t) => t.getAttribute('aria-pressed') === 'true'),
    tie = (ms) => draw(v, bow(56, 44, 23), [bx - 56, by - 44, 112, 92], { thick: 4.6, ms, cls: 'thread bow' });
  if (stillQ.matches) {
    if (all) says.textContent += ' Found everything.';
    return tie();
  }
  await sleep(620);
  const bee = new Image(),
    P = [
      [-100, h + 330],
      [w * 0.5, h + 260],
      [w * 0.55, h * 0.4 + 60],
      [bx - 26, by - 6],
    ],
    put = (x, y, a, s = 1) => {
      bee.style.transform = `translate(${x - 42}px, ${y - 42}px) rotate(${a}deg) scale(${s})`;
    };
  bee.src = 'img/toy-bee.webp?v=1f11890c';
  bee.alt = '';
  bee.className = 'bee';
  put(-300, h + 400, 0);
  v.append(bee);
  await bee.decode().catch(() => {});
  const at = (t) => {
    const u = 1 - t,
      c = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3],
      q = Math.min(1, 6 * u);
    return [0, 1].map((j) => P.reduce((a, p, i) => a + p[j] * c[i], 0) + (j ? Math.sin(t * 23) * 6 : Math.cos(t * 17) * 7) * q);
  }; // from the open air below, in a curve, never quite straight
  for (let t0 = performance.now(); ;) {
    const t = ((await tick()) - t0) / 1700;
    if (t > 1) break;
    const e = 1 - (1 - t) ** 1.7,
      [a, b] = at(e),
      [c, d] = at(Math.min(1, e + 0.02));
    put(a, b, clamp(Math.atan2(d - b, c - a) * 46, -50, 40) + 26, 1.25 - 0.25 * e);
  }
  tie(1050);
  for (let t0 = performance.now(), a0 = P[3]; ;) {
    const t = ((await tick()) - t0) / 1150;
    if (t > 1) break;
    const a = t * 11,
      r = Math.min(1, t * 5) * (1 - t * 0.3);
    put(mix(a0[0], bx, Math.min(1, t * 4)) + Math.cos(a) * 34 * r, a0[1] + Math.sin(a) * 20 * r, 26 + Math.sin(a) * 26);
  }
  for (let t0 = performance.now(), s = bee.style.transform.match(/-?[\d.]+/g).map(Number); ;) {
    const t = ((await tick()) - t0) / 900;
    if (t > 1) break;
    put(s[0] + 42 + Math.sin(t * 5) * 30 + t * t * 160, s[1] + 42 + t * 60 + t * t * 420, 26 + t * 70);
  }
  bee.remove();
  if (all) gravity();
}
async function gravity() {
  // everything falls, bounces, lies there for a breath, and then it floats away again
  says.textContent = 'Found everything. For a moment the toys fall down, then they float again.';
  if (stillQ.matches) return;
  const names = [
      'img/toy-button.webp?v=1f11890c',
      'img/toy-ladybird.webp?v=1f11890c',
      'img/toy-daisy.webp?v=1f11890c',
      'img/toy-snail.webp?v=1f11890c',
      'img/toy-pushpin.webp?v=1f11890c',
      'img/toy-button.webp?v=1f11890c',
      'img/toy-bee.webp?v=1f11890c',
      'img/toy-paper-clip.webp?v=1f11890c',
    ],
    box = document.createElement('div');
  box.className = 'rain';
  box.ariaHidden = 'true';
  document.body.append(box);
  const W = root.clientWidth,
    H = innerHeight,
    n = W > H ? 46 : 28;
  const T = Array.from({ length: n }, (_, i) => {
    const r = (W > H ? 34 : 24) * (0.75 + Math.random() * 0.8),
      e = new Image();
    e.src = names[i % names.length];
    e.alt = '';
    e.style.width = r * 3 + 'px';
    box.append(e);
    return {
      e,
      r,
      x: Math.random() * W,
      y: -r * 2 - Math.random() * H * 1.1,
      vx: (Math.random() - 0.5) * 160,
      vy: 0,
      a: Math.random() * 360,
      va: (Math.random() - 0.5) * 260,
    };
  });
  const t0 = performance.now();
  let was = t0;
  for (;;) {
    const now = await tick(),
      dt = clamp((now - was) / 1000, 0, 0.033),
      t = (now - t0) / 1000;
    was = now;
    if (t > 7) break;
    const up = t > 3.9;
    for (const o of T) {
      o.vy += (up ? -420 - o.r * 6 : 2300) * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.a += o.va * dt;
      if (!up && o.y > H - o.r) {
        o.y = H - o.r;
        if (o.vy > 0) o.vy *= -0.42;
        o.vx *= 0.86;
        o.va = o.vx * 1.6;
      }
      if ((o.x < o.r && o.vx < 0) || (o.x > W - o.r && o.vx > 0)) o.vx *= -0.6;
    }
    if (!up)
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const a = T[i],
            b = T[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 1,
            m = (a.r + b.r) * 0.86;
          if (d < m) {
            const k = (m - d) / d / 2,
              p = ((b.vx - a.vx) * dx) / d + ((b.vy - a.vy) * dy) / d;
            a.x -= dx * k;
            a.y -= dy * k;
            b.x += dx * k;
            b.y += dy * k;
            if (p < 0) {
              const q = (p * 0.62) / d;
              a.vx += dx * q;
              a.vy += dy * q;
              b.vx -= dx * q;
              b.vy -= dy * q;
            }
          }
        }
    for (const o of T) o.e.style.transform = `translate(${o.x - o.r * 1.5}px, ${o.y - o.r * 1.5}px) rotate(${o.a}deg)`;
  }
  box.remove();
}

// ---- jumps: the looking glass rushes at the reader with the new place in its lens ------------------------------------------------------------------------
let leapt = -1e4;
async function jump(id, link) {
  if (performance.now() - leapt < 900) return;
  leapt = performance.now();
  link.classList.add('going');
  setTimeout(() => link.classList.remove('going'), 900); // two quick taps are one
  const el = $(id),
    slip = $('.slip', el) || $('.card', el) || el,
    to = () => clamp(slip.getBoundingClientRect().top + scrollY - tall() * 0.07, 0, bottom()),
    still = () => location.hash === id,
    done = () => {
      if (still()) el.focus({ preventScroll: true });
      busy = false;
      moved = performance.now();
      wake();
    };
  // a painted copy of the film holds the old place while the player already runs ahead to the new one. (Safari needs it too: it leaves the film itself out of the picture that it takes of the old page.)
  const copy = document.createElement('canvas'),
    keep = () => {
      F.redraw?.();
      copy.id = 'hold';
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      canvas.after(copy);
    };
  const arrive = async () => {
    copy.remove();
    gliding++;
    if (still()) scrollTo({ top: to(), behavior: 'instant' });
    sat = scrollY; // who pressed Back while the glass was in the air stays where they were
    if (F) {
      x = near(goal());
      v = 0;
      arriving = 0;
      aim();
      await Promise.race([F.settle(real(x)), sleep(900)]);
      words(x);
      music?.at(x);
    }
  };
  if (location.hash !== id) history.pushState(null, '', id);
  hunt = null;
  if (!F || stillQ.matches || pinched() || !document.startViewTransition) {
    await arrive();
    return done();
  }
  const g = await Promise.race([getGlass(), sleep(700)]);
  busy = true;
  arriving = 0;
  keep();
  if (!g) {
    root.classList.add('plain');
    const t = document.startViewTransition(arrive);
    t.ready.then(
      () => F?.redraw?.(),
      () => {},
    );
    await t.finished.catch(() => {});
    root.classList.remove('plain');
    return done();
  }
  // the little glass of the link takes off and becomes the big one; meanwhile the pictures of the new place are fetched
  const icon = $('img', link),
    r = (icon || link).getBoundingClientRect(),
    W = innerWidth,
    H = innerHeight,
    there = real(near(goal(to())));
  g.measure();
  const from = icon ? { x: r.left + r.width * 0.3125, y: r.top + r.height * 0.2885, size: (r.width * 0.2361) / g.R } : null,
    t0 = performance.now();
  if (icon) icon.style.visibility = 'hidden';
  const flying = g.fly(W * (G.wide ? 0.7 : 0.5), H * (G.wide ? 0.5 : 0.72), { from, ms: 480 });
  F.want(there, 1);
  await flying;
  while (performance.now() - t0 < 560 || (F.ready && !F.ready(there) && performance.now() - t0 < 1500)) await sleep(16);
  g.box.style.viewTransitionName = 'rim';
  const t = document.startViewTransition(arrive),
    ok = await t.ready.then(
      () => 1,
      () => 0,
    );
  if (ok) {
    const X = g.x,
      Y = g.y,
      R0 = g.R * 1.05,
      R1 = Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y)) * 1.08,
      s0 = Math.min(0.8, (R0 * 2.06) / Math.min(H, W)),
      px = clamp((R0 / s0) * 1.02, 0, W / 2),
      py = clamp((R0 / s0) * 1.02, 0, H / 2),
      A = [],
      B = [],
      hold = 0.27,
      t1 = performance.now(); // the lens is filled by the head of the new place
    for (let i = 0; i <= 48; i++) {
      const p = i / 48,
        q = Math.max(0, (p - hold) / (1 - hold)),
        e = q * q * (0.3 + 0.7 * q),
        R = R0 * (R1 / R0) ** e,
        s = Math.min(1, (s0 * R) / R0),
        m = (s - s0) / (1 - s0),
        tx = mix(X, px, m) - s * px,
        ty = mix(Y, py, m) - s * py;
      A.push({
        transformOrigin: '0 0',
        transform: `translate(${tx}px, ${ty}px) scale(${s})`,
        clipPath: `circle(${(R * 1.1) / s}px at ${(X - tx) / s}px ${(Y - ty) / s}px)`,
        offset: p,
      });
      B.push({ transform: `scale(${R / R0})`, offset: p });
    }
    const how = { duration: 1000, fill: 'both', easing: 'linear' };
    root.animate(A, { ...how, pseudoElement: '::view-transition-new(root)' });
    root.animate(B, { ...how, pseudoElement: '::view-transition-new(rim)' });
    const wipe = (n) => {
      F?.redraw?.();
      g.door = clamp((beat(n) - t1) / 330, 0.001, 1);
      if (g.door < 1) requestAnimationFrame(wipe);
    };
    requestAnimationFrame(wipe);
  }
  await t.finished.catch(() => {});
  g.box.style.viewTransitionName = '';
  g.vanish();
  if (icon) icon.style.visibility = '';
  done();
}
for (const a of $$('a[href^="#"]:not(.skip)'))
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    const id = a.getAttribute('href');
    a.classList.remove('here');
    jump(id, a).catch(() => {
      $('#hold')?.remove();
      busy = false;
      for (const i of $$('img', a)) i.style.visibility = '';
      $(id).scrollIntoView();
      scrolled();
    });
  }); // whatever goes wrong: the reader gets there

// ---- the sounds: silent until somebody winds the key, then the toys make their sounds as their pictures pass -------------------------------------------------
let music = null;
const listen = () => {
  if (!F) music?.at(goal());
};
const getKey = (n = 0) =>
  import('./key.js?v=1f11890c' + (n ? '?' + n : '')).catch((e) =>
    n < 20 ? sleep(Math.min(30000, 3000 * 1.8 ** n)).then(() => getKey(n + 1)) : Promise.reject(e),
  ); // one lost request must not cost the key for the whole visit. Safari remembers a file that did not come, so every new try has an address of its own
idle(() =>
  getKey()
    .then((m) => {
      music = m.soundKey($('#windup'), { says, last: LAST, end: bottom });
      music.at(F ? x : goal());
      addEventListener('scroll', listen, { passive: true });
    })
    .catch(() => {}),
);
addEventListener('double', (e) => music?.clip(e.detail)); // the paper clip makes copies of itself (clip.js): a small sound for every doubling, and none after Stop
addEventListener('rustle', () => music?.paper()); // a clue falls into the case file, or somebody opens that

// ---- with the film or without it ------------------------------------------------------------------------------------------------------------------
const can = root.classList.contains('film') && !root.classList.contains('slides'),
  kept = {};
let turn = 0,
  dry = 0,
  loose = false,
  used = false;
const learn = (f, kind) => {
  const per = f.frames < 700 ? 0.5 : Math.round(f.frames / 706);
  marks =
    f.marks?.length === 706 ? f.marks : Array.from({ length: 706 }, (_, i) => (i < 705 ? Math.min(f.frames - 1, i * per) : f.frames - 1));
  marks.inner = f.inner;
  kept[kind] = marks;
  lead = 32;
  rests = new Set((f.rest || []).map(page).filter((k) => k >= 0));
  whole = new Set(f.whole || []);
};
// The film comes late and the reader is already somewhere in the story: when the thumb has rested for a moment and the pictures of this place are here, the still dissolves into the film, and the line that is being read does not move.
function restful(f) {
  const quiet = performance.now() - moved;
  if (scrollY <= 8) {
    if (quiet < 700) return false;
  } else if (quiet < 1100 || busy || pinched() || document.hidden || hunt || glass?.out || !getSelection().isCollapsed) return false;
  const p = near(goal()),
    r = (q) => real(clamp(q, -lead, LAST));
  f.want(r(p), 1);
  return (!f.ready || f.ready(r(p))) && f.loaded?.(r(p - 10), r(p + (dry ? 90 : 30))) !== false;
}
async function dissolve(f, now, id) {
  let e = null;
  for (const q of [0.42, 0.3, 0.55, 0.68, 0.18, 0.82])
    for (const n of e ? [] : document.elementsFromPoint(G.W / 2, tall() * q))
      e ||= n.closest('main :is(p, li, h1, h2, h3, dt, dd), .first :is(p, h1, a), #contact :is(p, h2)');
  const spot = e && spots.find((s) => s.el.contains(e) && s.a > 22),
    y0 = e?.getBoundingClientRect().top,
    pic = goal();
  const change = async () => {
    if (id !== turn) return f.close(true); // the phone was turned at this very moment: the other film is on its way
    now(true);
    F = f;
    measure();
    const top =
      was > 1
        ? placeOf(was)
        : spot
          ? placeOf((spot.a + Math.min(spot.b, END)) / 2)
          : e
            ? scrollY + e.getBoundingClientRect().top - y0
            : placeOf(pic);
    scrollTo({ top, behavior: 'instant' });
    sat = scrollY;
    hand = performance.now();
    x = near(goal());
    v = 0;
    aim();
    if (!document.startViewTransition) {
      F.at(real(x));
      words(x);
      root.classList.add('on');
    }
    await Promise.race([F.settle(real(x)), sleep(900)]);
    words(x);
    root.classList.add('on');
  };
  busy = true;
  root.classList.add('plain');
  const t = document.startViewTransition ? document.startViewTransition(change) : { ready: Promise.resolve(), finished: change() };
  t.ready.then(
    () => F?.redraw?.(),
    () => {},
  );
  await t.finished.catch(() => {});
  root.classList.remove('plain');
  busy = false;
  if (id === turn && fits()) {
    wake();
    clearTimeout(resting);
    resting = setTimeout(company, 700);
  }
}
// Still pictures instead of the film: the page says why. Where it is only a wish of the computer (less motion, less data), or the film did not start, one press plays it, and another one brings the still pictures back
const unwished = () => !asked && (stillQ.matches || !!navigator.connection?.saveData);
let note = null;
function why(film) {
  const less = stillQ.matches ? 'Your device asks for less motion' : navigator.connection?.saveData ? 'Your device is saving data' : '',
    [says_, does] = film
      ? asked && less
        ? ['', 'Show still pictures']
        : []
      : !self.VideoDecoder || !self.WebGL2RenderingContext
        ? ['This browser can’t play the film, so these are still pictures.', '']
        : forced || smallQ.matches || !FILM[shape()]
          ? []
          : unwished()
            ? [less + ', so these are still pictures.', 'Play the film']
            : stuck
              ? ['The film didn’t start, so these are still pictures.', 'Try again']
              : [];
  if (!says_ && !does) {
    note?.remove();
    note = null;
    return;
  }
  const key = says_ + does;
  if (note?.dataset.key === key) return;
  note ||= document.createElement('p');
  note.id = 'why';
  note.dataset.key = key;
  note.textContent = '';
  if (says_) {
    const t = document.createElement('span');
    t.textContent = says_ + ' ';
    note.append(t);
  }
  if (does) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = does;
    b.onclick = () => {
      asked = !film;
      try {
        if (asked) localStorage.jbFilm = 1;
        else delete localStorage.jbFilm;
      } catch {}
      stuck = false;
      tries = 0;
      scrollTo({ top: 0, behavior: 'instant' });
      leave();
      begin(false);
      says.textContent = asked ? 'The film is on. Scroll to play it.' : 'Still pictures.';
    };
    note.append(b);
  }
  if (!note.isConnected) $('main').prepend(note);
}
let tries = 0;
const retry = () => {
  if (!stuck || forced) return;
  if (document.hidden || busy || goal() > LAST || performance.now() - moved < 1500) return setTimeout(retry, 2000);
  stuck = false;
  begin(false, true);
};
// A computer that does not play the film, or does not have it yet, and a phone that asks for less motion or cannot play it, show still pictures in its place: the same window and the same words, behind them one picture that softly turns into the next
async function stand(c, kind, ahead) {
  const o = c.cloneNode();
  c.after(o);
  c.style.visibility = 'hidden';
  const s = await import('./slides.js?v=1f11890c')
    .then((m) =>
      m.slides(o, kind === 'phone' ? FILM.pocket : FILM[kind], {
        ahead,
        page: goal(),
        max: kind === 'notebook' ? 8.4e6 : 3e6,
        halts: FILM[kind],
      }),
    )
    .catch((e) => {
      console.warn('slides:', e);
      return null;
    });
  if (!s) {
    o.remove();
    c.style.visibility = '';
  }
  return s && { s, o };
}
async function relieve(f, c, id, kind) {
  // the film is here now: it takes over where the still picture stands, and the page stays as it is
  const at = () => real(clamp(x, -lead, LAST)),
    here = () => {
      f.want(at(), 1);
      return (
        !document.hidden && !busy && !hunt && !glass?.out && f.ready(at()) && f.loaded(at(), real(clamp(x + (dry ? 90 : 20), 0, LAST)))
      );
    };
  while (id === turn && !here()) await sleep(150);
  if (id === turn) await Promise.race([f.settle(at()), sleep(900)]);
  if (id !== turn) return f.close(true);
  const old = F,
    o = canvas;
  stuck = false;
  F = f;
  canvas = c;
  learn(f, kind);
  aim();
  F.at(clean(at()));
  c.style.visibility = '';
  root.classList.remove('slides');
  why(true);
  o.style.transition = 'opacity .45s';
  o.offsetWidth;
  o.style.opacity = 0;
  setTimeout(() => {
    old.close();
    o.remove();
  }, 600);
  late = 0;
  wake();
}
// The larger film on a line that is too slow for it (not every browser tells beforehand): it loads for six seconds and longer and has not brought ten megabytes in six seconds. As soon as the hand rests the smaller one is fetched instead; until it is here the still picture of this place stands there
async function lighten(f, id, since) {
  for (let had = 0, last = performance.now(), there = false; ;) {
    // six seconds of unbroken loading in a tab that is looked at; a line that brings nothing at all is not slow but gone, then the pictures that are here stay
    await sleep(500);
    const s = f.state,
      n = performance.now(),
      got = s.megabytes - had,
      slept = n - last > 3000;
    last = n;
    if (id !== turn || s.megabytes > 60) return;
    if (document.hidden || !s.loading || slept) {
      since = n;
      had = s.megabytes;
      continue;
    }
    if (n - since < 6000 || got < 1) continue;
    if (got > (n - since) / 600) return;
    if (!busy && !hunt && !glass?.out && !arriving && n - moved > 900) {
      if (!there) {
        there = true;
        await import('./slides.js?v=1f11890c')
          .then((m) => m.slides(document.createElement('canvas'), usual, { ahead: 0, page: goal(), halts: usual }))
          .then(
            (s) => s?.close(),
            () => {},
          );
        last = performance.now();
        continue;
      } // the still picture of this place is fetched beforehand, so that it stands there at once
      fine = false;
      FILM.notebook = usual;
      running = false;
      late = 0;
      leave();
      return begin(false, true);
    }
  }
}
async function begin(first, later) {
  const id = ++turn,
    room = !!FILM[shape()] && !forced && !smallQ.matches,
    plays = room && !!(first ? can : !stuck && !unwished() && self.VideoDecoder && self.WebGL2RenderingContext),
    wide = room && (wideQ.matches || (!plays && !stuck && !!FILM.pocket && !navigator.connection?.saveData));
  if (used) {
    F?.close(true);
    F = null;
    used = false;
    for (const c of $$('#film')) if (c !== canvas) c.remove();
    const c = canvas.cloneNode();
    c.removeAttribute('style');
    canvas.replaceWith(c);
    canvas = c;
  }
  const now = (film, slides = false) => {
    root.classList.toggle('film', film);
    root.classList.toggle('slides', film && slides);
    root.classList.toggle('calm', !film);
    if (!forced)
      $('#flat').media = (film ? SMALL : FLAT)
        .split(', ')
        .map((q) => 'screen and ' + q)
        .join(', ');
    why(film && !slides);
    if (!film) {
      root.classList.remove('bare');
      if (shade) {
        tone.content = TONES[0][1];
        shade = '';
      }
    }
    measure();
  };
  joins = 0;
  root.classList.remove('on', 'bare');
  if (!first) $('#poster').style.transition = 'none';
  stay(() => now(wide || (plays && !later), !plays || !!later));
  if (!wide && !plays) return;
  if (!first && wide && goal() > 56) {
    root.classList.add('bare');
    words(goal());
  }
  if (!loose) {
    loose = true;
    $$('.spot').forEach(loosen);
  }
  // words do not wait for the film: who reads on before it is there gets the calm version, and the film comes in when the reader is back at the top
  used = true;
  const kind = shape(),
    enter = (f) => {
      F = f;
      learn(f, kind);
      measure();
      if (!fits()) return;
      x = goal();
      v = 0;
      if (first && !f.slides && lead > 8 && scrollY < 8) {
        x = -lead;
        arriving = poised = performance.now();
        held = 0;
      }
      moved = 0;
      aim();
      const off = F.at(real(x));
      if (root.classList.contains('bare')) late = performance.now() - 1001;
      words(x);
      if (off < 3) root.classList.add('on');
      else joins = performance.now();
      wake();
      clearTimeout(resting);
      resting = setTimeout(company, 1000);
    };
  if (kept[kind]) marks = kept[kind];
  let own = canvas;
  const t0 = performance.now(),
    fresh = () => {
      const d = own.cloneNode();
      own.replaceWith(d);
      if (canvas === own) canvas = d;
      own = d;
    },
    call = async () => {
      if (!kept[kind] && goal() > 60)
        try {
          const { marks: m, inner } = await (await fetch(FILM[kind] + 'film.json')).json();
          if (m?.length === 706) {
            m.inner = inner;
            kept[kind] = marks = m;
          }
        } catch {}
      const wide = kind === 'notebook',
        big = wide && fine && (await able());
      if (id !== turn) return null;
      const s0 = performance.now(),
        f = await film(own, wide && !big ? usual : FILM[kind], {
          max: big ? 5.2e6 : 3e6,
          pictures: big ? 18 : 0,
          ease: wide,
          av1: LIGHT.includes(kind),
          at: kept[kind] ? Math.floor(real(goal())) : 0,
        }).catch((e) => {
          if (!big) throw e;
        });
      if (f && big) lighten(f, id, s0);
      if (f || !big) return f;
      fine = false;
      FILM.notebook = usual;
      if (id !== turn) return null;
      fresh();
      return call();
    },
    ask = () =>
      call().catch((e) => {
        console.warn('film:', e);
        return null;
      }),
    coming = plays ? ask() : Promise.resolve(null),
    tired = async () => {
      for (;;) {
        const far = goal(),
          s = performance.now() - t0;
        if (id !== turn || F || s > 9000 || (far > 6 && s > 3200) || (first && far > 104)) return null;
        if (far > 56 || root.classList.contains('bare')) {
          root.classList.toggle('bare', far > 56);
          words(far);
        }
        await sleep(120);
      }
    };
  let gone = false;
  coming.then((f) => (gone = plays && !f));
  let f = later || !plays ? null : await Promise.race([coming, tired()]);
  if (!f && id === turn && (wide || (gone && !later && FILM.pocket && !navigator.connection?.saveData))) {
    const w = await stand(own, kind, plays ? 2 : 6);
    if (id !== turn) {
      w?.s.close();
      coming.then((f) => f?.close(true));
      return;
    }
    if (w) {
      canvas = w.o;
      if (!first) canvas.style.transition = 'none';
      root.classList.add('slides');
      root.classList.remove('bare');
      enter(w.s);
      for (f = await coming; ; f = await ask()) {
        // a film that did not come is asked for again, three times, while the still pictures go on
        if (id !== turn) return f?.close(true);
        if (f) return relieve(f, own, id, kind);
        if (plays) stuck = true;
        why(false);
        if (!plays || performance.now() - t0 < 7000 || tries++ > 2) return;
        do await sleep(20000);
        while (document.hidden && id === turn);
        if (id !== turn) return;
        fresh();
      }
    }
    own.style.visibility = '';
  }
  if (!f && id === turn) {
    if (!later && scrollY < tall() / 2) {
      const i = $('.first .pic img');
      i.loading = 'eager';
      await Promise.race([i.decode().catch(() => {}), sleep(1500)]);
    } // no film on this device: the first picture stays until its still is here
    if ((!later || wide) && id === turn) {
      if (same()) sat = scrollY;
      stay(() => now(false));
    }
    f = await coming;
    if (!f && id === turn) {
      stuck = true;
      why(false);
      if (performance.now() - t0 > 7000 && tries++ < 3) setTimeout(retry, 20000);
    }
    first = false;
    if (f && id === turn) learn(f, kind);
    while (f && id === turn && !restful(f)) await sleep(250);
    if (f && id === turn) {
      if (scrollY > 8) return dissolve(f, now, id);
      now(true);
    }
  }
  if (id !== turn || !f) {
    coming.then((f) => f?.close(true));
    return;
  }
  enter(f);
}
// a page that is loaded again, or reached with the Back button, comes back at the same place of the story, not at the same number of pixels: without the film the page is much shorter
let was = 0;
try {
  if (/reload|back/.test(performance.getEntriesByType('navigation')[0]?.type)) was = parseFloat(sessionStorage.jbPlace) || 0;
} catch {}
const again = () => {
    if (was > 1) {
      scrollTo({ top: /film/.test(sessionStorage.jbPlace) && !filmed() ? headOf(was) : placeOf(was), behavior: 'instant' });
      sat = scrollY;
    }
  },
  self_ = () => {
    was = 0;
  };
for (const e of ['pointerdown', 'touchstart', 'wheel', 'keydown']) addEventListener(e, self_, { passive: true, once: true });
const mark = () => {
  try {
    sessionStorage.jbPlace = goal() + (F ? ' film' : '');
    history.scrollRestoration = 'manual';
  } catch {}
};
addEventListener('pagehide', mark);
addEventListener('visibilitychange', () => {
  if (document.hidden) mark();
  else
    try {
      history.scrollRestoration = 'auto';
    } catch {}
});
addEventListener('pageshow', (e) =>
  setTimeout(() => {
    if (!e.persisted) again();
    try {
      history.scrollRestoration = 'auto';
    } catch {}
  }),
);
function start() {
  stick.ariaHidden = 'true';
  stick.style.cssText = 'position:fixed;left:0;top:0;font-size:100px;width:1em;height:var(--H);visibility:hidden;pointer-events:none';
  spots = $$('.spot').map((el) => {
    const [a, b] = el.dataset.on.split(' ').map(Number);
    return { el, a, b, on: false, past: false, up: 0 };
  });
  measure();
  again();
  new ResizeObserver(refit).observe(document.body);
  addEventListener('resize', refit);
  let near2 = false;
  self.visualViewport?.addEventListener('resize', () => {
    const p = pinched();
    if (near2 && !p) refit();
    near2 = p;
  });
  addEventListener('online', retry);
  addEventListener('scroll', scrolled, { passive: true });
  addEventListener('visibilitychange', () => {
    const n = performance.now();
    if (document.hidden) away = n;
    else {
      if (arriving) {
        if (poised) arriving = poised = n;
        else arriving = Math.min(n, arriving + n - (away || n));
      }
      wake();
    }
  });
  document.fonts?.ready.then(() => {
    roomy = true;
    refit();
  });
  const letters = (n) =>
    document.fonts
      ?.load('20px Besley')
      .catch(() => {
        const f = new FontFace('Besley', `url(fonts/besley.woff2?${n})`, { weight: '400 900' });
        return f.load().then(() => {
          document.fonts.add(f);
          refit();
        });
      })
      .catch(() => {
        if (n < 20) setTimeout(letters, Math.min(15000, 1500 * n), n + 1);
      });
  letters(1);
  let turning = false;
  const turned = () => {
    if (turning) return;
    turning = true;
    requestAnimationFrame(() => {
      turning = false;
      if (paper.matches || sort === mode()) return;
      sort = mode();
      leave();
      begin(false, scrollY > 8);
    });
  };
  for (const q of [wideQ, stillQ, smallQ]) q.addEventListener('change', turned);
  flatQ.addEventListener('change', () => {
    if (!filmed()) refit();
  }); // a phone that is turned changes two of them at once: one new beginning, still before the picture is painted
  let had = null;
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) had = null;
    },
    true,
  );
  addEventListener('focusin', (e) => {
    const again = had === e.target,
      s = spots.find((s) => s.el.contains(e.target));
    had = e.target;
    if (s && F && !s.on && !again) glide(placeOf((s.a + Math.min(s.b, END)) / 2));
  });
  // the page is being translated by the browser: whole sentences take the place of the single words that fall in from the sky, or it would be translated word by word
  const own = root.lang;
  new MutationObserver(() => {
    const t = root.lang !== own || /translated-/.test(root.className);
    if (t !== root.classList.contains('told')) {
      root.classList.toggle('told', t);
      for (const ms of [50, 900, 3000]) setTimeout(refit, ms);
    }
  }).observe(root, { attributes: true, attributeFilter: ['class', 'lang'] });
  const lazy = new IntersectionObserver(
    (l) => {
      if (l.some((i) => i.isIntersecting)) {
        lazy.disconnect();
        getGlass();
        getData();
        getBrush().catch(() => {});
      }
    },
    { rootMargin: '150% 0px' },
  );
  $$('.verse').forEach((v) => lazy.observe(v));
  const calmly = () =>
    (F ? arriving || late || lag > 2 : root.classList.contains('film'))
      ? setTimeout(calmly, 500)
      : idle(() => {
          getGlass();
          getData();
        });
  setTimeout(calmly, 2500);
  root.classList.add('js');
  getClues();
  if (self.__late) begin(false, true);
  else begin(true);
}
// __settle and __place are for the tests that photograph the page. __film also tells the first script in the head that this file has arrived
window.__settle = async () => {
  measure();
  if (!F) return;
  gliding++;
  arriving = 0;
  x = near(goal());
  v = 0;
  aim();
  await F.settle(real(x));
  words(x);
};
window.__place = (p) => placeOf(p);
window.__clue = () => clues?.shown;
window.__film = () => F && { frames: F.frames, x, ...F.state };
start();
