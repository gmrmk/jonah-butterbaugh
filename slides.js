// The film for computers that cannot play it, and for readers who ask for less motion: the same window and the same words, and behind them a still picture that softly changes into the next one.
// It answers to the same calls as film.js, and its places are the numbers of the film's pictures: the page does not have to know which of the two it has.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export async function slides(canvas, root, { ahead = 6, page = 0, max = 3e6, halts = root } = {}) {
  const meta = await fetch(root + 'film.json').then(r => r.ok ? r.json() : null), c = canvas.getContext('2d', { alpha: false }); if (!c || !meta?.slides) return null;
  const all = [...meta.rest.map(k => [k, `${halts}still-${String(k).padStart(4, '0')}.webp`]), ...meta.slides.map(p => [meta.marks[p + 32], `${root}slides/${p}.webp?v=1f11890c`])].sort((a, b) => a[0] - b[0]).map(([k, file]) => ({ k, file, img: null, here: false, coming: null, not: 0 }));
  const old = document.createElement('canvas'), o = old.getContext('2d', { alpha: false }); let want = meta.marks[clamp(Math.round(page) + 32, 32, 705)], way = 1, shown = -1, began = 0, ms = 0, turned = -1e4, fx = .5, fy = .5, W = 0, H = 0, asked = 0, closed = false, busy = 0;

  const near = t => { let a = 0, b = all.length - 1; while (b - a > 1) { const m = a + b >> 1; if (all[m].k <= t) a = m; else b = m; } const i = t - all[a].k < all[b].k - t ? a : b; return shown >= 0 && Math.abs(all[shown].k - t) < Math.abs(all[i].k - t) * 1.25 ? shown : i; };      // between two pictures the one that is there stays a little longer: a hand that trembles changes nothing
  const get = i => { const s = all[i]; return s.coming ||= new Promise(done => { busy++; const img = s.img = new Image(), end = ok => { busy--; s.here = ok; if (!ok) { s.coming = null; s.not = performance.now() + 2500; } done(ok); if (!closed) { load(); soon(); } }; img.onload = () => (img.decode?.() ?? Promise.resolve()).then(() => end(true), () => end(true)); img.onerror = () => end(false); img.src = s.file; }); };
  const load = () => {
    const i = near(want), now = performance.now(); all.forEach((s, j) => { if (s.here && j !== shown && Math.abs(j - i) > ahead + 3) { s.here = false; s.img = s.coming = null; } });      // far away: given back, a hundred large pictures are too much for a small memory
    for (const n of [0, 1, -1, ...Array.from({ length: ahead }, (_, n) => n + 2)]) { const s = all[i + n * way]; if (busy > 2) return; if (s && !s.coming && s.not < now) get(i + n * way); }
  };

  const size = () => { const d = Math.min(self.devicePixelRatio || 1, Math.sqrt(max / Math.max(1, canvas.clientWidth * canvas.clientHeight))), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h || w === W && h === H) return; W = w; H = h; ms = 0; canvas.width = old.width = w; canvas.height = old.height = h; c.imageSmoothingQuality = 'high'; };
  function draw() {
    if (closed) return; size(); if (shown < 0 || !W) return; const img = all[shown].img, a = ms ? clamp((performance.now() - began) / ms, 0, 1) : 1, s = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
    if (a < 1) { c.globalAlpha = 1; c.drawImage(old, 0, 0); } c.globalAlpha = a * a * (3 - 2 * a); c.drawImage(img, (W - w) * fx, (H - h) * fy, w, h); c.globalAlpha = 1; if (a < 1) soon(); else ms = 0;
  }
  const soon = () => { asked ||= requestAnimationFrame(() => { asked = 0; look(); draw(); }); };
  function turn(i, softly) { const now = performance.now(); if (softly && shown >= 0 && W) { draw(); o.drawImage(canvas, 0, 0); ms = clamp((now - turned) * .9, 140, 380); began = now; } else ms = 0; shown = i; turned = now; }      // who scrolls fast gets short changes, who reads slowly gets soft ones
  function look() {                                                            // the picture for this place, or the nearest one that is here. What comes back: how many pictures it is away from the right one
    const i = near(want); let best = shown; if (all[i].here) best = i; else for (let j = 0; j < all.length; j++) if (all[j].here && (best < 0 || Math.abs(j - i) < Math.abs(best - i))) best = j;
    if (best >= 0 && best !== shown) turn(best, true); const off = shown < 0 ? 99 : Math.abs(shown - i); return off < 2 ? off : off * 10;
  }
  const go = t => { t = clamp(t, 0, meta.frames - 1); if (Math.abs(t - want) > .5) way = t > want ? 1 : -1; want = t; load(); }, watch = new ResizeObserver(() => { W = 0; draw(); });
  const player = {
    slides: true, frames: meta.frames, marks: meta.marks, inner: meta.inner || null, whole: null, rest: meta.rest,
    at(t) { go(t); const off = look(); draw(); return off; }, want(t) { go(t); }, focus(x, y) { if (x === fx && y === fy) return; fx = x; fy = y; soon(); }, redraw() { draw(); }, ready: t => all[near(t)].here, loaded: () => all[near(want)].here,
    async settle(t) { go(t); const i = near(want); if (await Promise.race([get(i), new Promise(r => setTimeout(r, 4000))]) && !closed && near(want) === i) { turn(i, false); draw(); } },
    close() { closed = true; watch.disconnect(); cancelAnimationFrame(asked); for (const s of all) if (s.img) { s.img.onload = s.img.onerror = null; if (!s.here) s.img.src = ''; s.img = null; } },
    get state() { return { slides: true, want, shown: shown < 0 ? 0 : all[shown].k, queue: busy, pictures: all.filter(s => s.here).length }; },
  };
  go(want); if (!await get(near(want))) { player.close(); return null; } turn(near(want), false); draw(); watch.observe(canvas); return player;
}
