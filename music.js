// The sounds of the page. It is silent until somebody winds the key: eight clicks and a short hello. From then on a toy that is found answers with its own voice and a chime.

const HELLO = [72, 76, 79, 84],
  CHIME = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96],
  ALL = [72, 76, 79, 84, 88, 91, 96];
const LOCK = 648,
  CHORD = [
    [48, 0.4],
    [60, 0.32],
    [64, 0.32],
    [67, 0.32],
    [72, 0.38],
    [76, 0.38],
    [84, 0.44],
  ],
  RUN = [
    [84, 0.62],
    [88, 0.82],
    [91, 1.02],
    [96, 1.4],
  ];

function tooth(rate, key) {
  const f = 440 * 2 ** ((key - 69) / 12),
    long = Math.min(2.4, 0.5 + 520 / f),
    fade = 3.2 / long,
    n = Math.ceil(rate * long),
    out = new Float32Array(n);
  for (const [loud, times, falls, turn] of [
    [0.62, 1, fade, 0],
    [0.3, 1.0026, fade * 1.15, 0.4],
    [0.13, 2, fade * 2.2, 0],
    [0.09, 3.005, fade * 4, 0],
    [0.1, 6.27, 28, 0],
  ]) {
    if (times > 2 && f * times > rate * 0.42) continue;
    const w = (2 * Math.PI * f * times) / rate,
      keep = Math.exp(-falls / rate),
      a = 2 * keep * Math.cos(w),
      b = keep * keep;
    let now = loud * Math.sin(turn),
      before = (loud * Math.sin(turn - w)) / keep;
    for (let i = 0; i < n; i++) {
      out[i] += now;
      const next = a * now - b * before;
      before = now;
      now = next;
    }
  }
  const tick = rate * 0.006,
    soft = rate * 0.0012,
    end = rate * 0.02;
  for (let i = 0; i < tick; i++) out[i] += 0.05 * (Math.random() * 2 - 1) * (1 - i / tick);
  for (let i = 0; i < soft; i++) out[i] *= i / soft;
  for (let i = 1; i < end; i++) out[n - i] *= i / end;
  return out;
}

const CLICK =
  'eY2OjllbXLSgvlBonWS6O8SXPzs+4THUtxbiFNjC70okHDToZ+sRThHR8OveFwwVRvvy4RMCK87q71QmFhY/+OveFhgXxDHvKzQBEdrf59YfCg4m67LTHwwSw+Ha2TULH+HLusM9HQ7k6MfNIRck1+vPyx4UItPk3702INPJX9jYIhFF4t3kzSUfVq7O18VZLbI8vdGBKGPG1sTHMzmmxD+01CtK0ZS/pL0oMdVExtTVKDTOTovEWz1Bu8OdyWJsTWTCttNgQzcvQLfH1sbOQy9qPZ+3XK+5x14uykNkusK7dFY7PMPNqoBgRUBzxryzeUFOcL/JhD08RMy9wG00OUXJx9pGNzCZwLbBPT48r8nXWjQ7SKnF1Lo2KTezv96jR0ErusHMsjQ/n2nIpn1LgLBXwaU5OcXFtLpHPTBQxNHLlEAvWbu5v09IdkDSmrGaNUFnxcWlVU1sRFWzwpVebkrFYklUoKqxk7NVXjhBwcvKSVc0aLVcf8KTVpZKoLhgPbOwclmnklFbW8CvuEMyWMS+qbJhPEJbwYnCbTCyucKbaT1BSrKvybxJNFK1uqBTvTKyq465UmI/kMhrfVRCZ73Cr50+Nj29yMKhUDhWm8qnXn4/O7LTZFQ/TX23w1qqbjg9tM6zUFhbUVeOl6S9pFNYX2BNxWxMjk+owbxYPzxTrcfBUFNFR6XCulI5TrDHvU9FPUu3wsWjODlXtci8V0k3ULXKsXREPFS+vqlpUkROsre2p0JFWrm7XrVCRGqqw2RdVkeswphmSklTo8qrTUJGaLq/n01NYoK7vz5GT6yvvrZJNVW8vbeZQz1fvbe8VTtCpr+0vElGRFXDuLlLQVJYurypYEBGiLnBlHZNO3W3uayUR0KBtrOMs0BBp7mymGpOQaG1tZ6YQkSqvJ+WgUhPp7aPnVRWX6awYZx0U5d2eJybjV9epluhcniVhZGQU45jnqGRll1hkHyPmJxXX6mDmG6GZGaMooqeXmR4gI+Gom9rbXOjeoNjZ5GZi55icmJonKeSimFldmWgkJV0fXBukpGGa2eSh6Rhf5ZpYpWNnmuDan+Xd3RtmZBygYVre3eXh5JybXGWbpOKd3l1hYuHinJqfI6VfYN2gHGEfI+GgHKEgoGBfoN+g32AgoF+gYCAgICA';
const GRID = 20;
const TONES = {
  hum: [
    [131, 0.5],
    [131.5, 0.3],
    [262, 0.7],
    [262.5, 0.45],
    [393, 0.4],
    [393.5, 0.25],
    [524, 0.25],
    [655, 0.14],
    [589.5, 0.08],
    [720.5, 0.07],
    [851.5, 0.06],
    [982.5, 0.055],
    [1113.5, 0.05],
    [1244.5, 0.045],
    [1375.5, 0.04],
    [1637.5, 0.035],
    [1899.5, 0.03],
    [2292.5, 0.025],
  ],
  glass: [
    [784, 0.8],
    [784.5, 0.5],
    [785.5, 0.2],
    [1568, 0.1],
    [2156, 0.12],
    [2157, 0.08],
    [4214, 0.03],
  ],
};
const MARK = 0.05;

export function musicBox(ctx) {
  const rate = ctx.sampleRate,
    teeth = new Map(),
    playing = new Map(),
    cues = [],
    loops = {};
  let on = false,
    last = null,
    lastTime = 0,
    open = true;
  let wire = null,
    wires = [];
  let click = null,
    toys = null,
    asked = false,
    skip = 0,
    busy = [],
    lastCue = 0,
    calm = 0,
    spent = [],
    runs = [],
    beds = [],
    pace = 0;

  const gain = (loud, ...to) => {
    const g = ctx.createGain();
    g.gain.value = loud;
    to.forEach((t) => g.connect(t));
    return g;
  };
  const gate = gain(1, ctx.destination),
    lid = ctx.createDynamicsCompressor(),
    out = gain(0.82, lid),
    press = ctx.createDynamicsCompressor(),
    wet = gain(0.3, press),
    room = ctx.createConvolver();
  const low = gain(1, press, room),
    desk = gain(0.4, low),
    shelf = gain(0.8, low),
    some = gain(0.04, room),
    stage = gain(1.45, press, some);
  press.threshold.value = -16;
  press.ratio.value = 5;
  press.attack.value = 0.004;
  press.release.value = 0.16;
  press.connect(out);
  lid.threshold.value = -4;
  lid.knee.value = 0;
  lid.ratio.value = 20;
  lid.attack.value = 0.001;
  lid.release.value = 0.06;
  lid.connect(gate);
  const wood = ctx.createBuffer(2, Math.floor(rate * 1.3), rate);
  for (const c of [0, 1]) {
    const d = wood.getChannelData(c);
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      low += 0.35 * (Math.random() * 2 - 1 - low);
      d[i] = low * (1 - i / d.length) ** 3.4;
    }
  }
  room.buffer = wood;
  room.connect(wet);

  function sound(buffer, loud) {
    const s = ctx.createBufferSource(),
      g = gain(loud);
    s.buffer = buffer;
    s.connect(g);
    playing.set(s, g);
    s.onended = () => playing.delete(s);
    return [s, g];
  }
  function hush() {
    const now = ctx.currentTime,
      end = ctx.state === 'running' ? now + 0.25 : now;
    for (const [s, g] of playing) {
      g.gain.setTargetAtTime(0, now, 0.03);
      s.stop(end);
    }
    playing.clear();
    runs = [];
    for (const b of beds) b.g = null;
  }
  ctx.addEventListener?.('statechange', () => {
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') hush();
  });
  function tone(key) {
    if (!teeth.has(key)) {
      const d = tooth(rate, key),
        b = ctx.createBuffer(1, d.length, rate);
      b.copyToChannel(d, 0);
      teeth.set(key, b);
    }
    return teeth.get(key);
  }
  const keys = new Set([...CHIME, ...CHIME.map((k) => k + 12), ...CHORD.map(([k]) => k)]);
  function prepare() {
    for (const k of keys)
      if (!teeth.has(k)) {
        tone(k);
        setTimeout(prepare, 16);
        return;
      }
    for (const k in TONES)
      if (!(loops[k]?.i >= TONES[k].length)) {
        loop(k, true);
        setTimeout(prepare, 16);
        return;
      }
  }
  function loop(kind, one) {
    const L = (loops[kind] ||= { b: ctx.createBuffer(1, Math.round(rate * 2), rate), i: 0 }),
      d = L.b.getChannelData(0),
      tones = TONES[kind];
    while (L.i < tones.length) {
      const [f, loud] = tones[L.i++],
        w = (2 * Math.PI * f) / rate,
        a = 2 * Math.cos(w);
      let now = loud * Math.sin(f),
        before = loud * Math.sin(f - w);
      for (let i = 0; i < d.length; i++) {
        d[i] += now;
        const next = a * now - before;
        before = now;
        now = next;
      }
      if (one) break;
    }
    return L.b;
  }
  function follow(b, x, now) {
    const P = b.points;
    let i = 3,
      loud = 0,
      speed = 1;
    if (x > P[0] && x < P[P.length - 3]) {
      while (P[i] < x) i += 3;
      const u = (x - P[i - 3]) / (P[i] - P[i - 3]);
      loud = P[i - 2] + (P[i + 1] - P[i - 2]) * u;
      speed = P[i - 1] + (P[i + 2] - P[i - 1]) * u;
    }
    if (b.g ? now - b.then < (loud && Math.abs(loud - b.loudest) < 0.03 && Math.abs(speed - b.speed) < 0.002 ? 0.5 : 0.04) : loud < 0.01)
      return;
    if (!b.g) {
      [b.s, b.g] = sound(loop(b.kind), 0);
      b.s.loop = true;
      b.s.playbackRate.value = speed;
      b.g.connect(shelf);
      b.s.start(now);
    }
    b.then = now;
    b.loudest = loud;
    b.speed = speed;
    const v = b.g.gain;
    v.cancelScheduledValues(now);
    v.setTargetAtTime(loud * b.loud, now, 0.09);
    if (loud) {
      b.s.playbackRate.setTargetAtTime(speed, now, 0.06);
      v.setTargetAtTime(0, now + 1.8, 0.6);
    } else {
      b.s.stop(now + 0.7);
      b.g = null;
    }
  }
  function pluck(key, loud, when) {
    const [s, g] = sound(tone(key), loud);
    let to = g;
    if (ctx.createStereoPanner) {
      to = ctx.createStereoPanner();
      to.pan.value = Math.max(-0.5, Math.min(0.5, (key - 74) / 40));
      g.connect(to);
    }
    to.connect(desk);
    s.start(Math.max(when, ctx.currentTime));
  }
  function play(to, buffer, when, speed, loud, ...piece) {
    const [s, g] = sound(buffer, loud);
    s.playbackRate.value = speed;
    g.connect(to);
    s.start(Math.max(when, ctx.currentTime), ...piece);
  }
  function ratchet(when, speed, loud) {
    if (!click) {
      const d = Float32Array.from(atob(CLICK), (c) => {
        const v = c.charCodeAt(0) - 128;
        return (Math.sign(v) * (256 ** (Math.abs(v) / 127) - 1)) / 255;
      });
      click = ctx.createBuffer(1, d.length, rate);
      click.copyToChannel(d, 0);
    }
    play(desk, click, when, (speed * 16000) / rate, loud);
  }

  async function fetchToys() {
    if (asked) return;
    asked = true;
    const get = async (file, as) => {
      const r = await fetch(new URL(file, import.meta.url));
      if (!r.ok) throw r.status;
      return r[as]();
    };
    try {
      const [list, bytes] = await Promise.all([get('toys.json?v=3053f5f2', 'json'), get('toys.mp3?v=3053f5f2', 'arrayBuffer')]),
        all = await new Promise((ok, no) => {
          ctx.decodeAudioData(bytes, ok, no)?.catch(no);
        });
      const tap = all.getChannelData(0).findIndex((v) => Math.abs(v) > 0.3);
      if (tap < 0) throw 'no tap';
      if (list.wide && matchMedia('(min-aspect-ratio: 1/1)').matches) Object.assign(list, { film: [], beds: [] }, list.wide);
      const put = (x, c) => {
        (cues[Math.round(x * GRID)] ||= []).push({ ...c, x, last: -9, free: true });
      };
      for (const [cut, speed, step, loud, ...places] of list.cues)
        places.forEach((x, k) => put(x, { cut, speed: speed * step ** k, loud }));
      for (const [x, name, speed = 1] of list.pass) put(x, { name, speed });
      for (const c of list.film || []) {
        put(c.x, { ...c, act: true });
        c.run?.forEach((k) => keys.add(k));
      }
      beds = (list.beds || []).map(([kind, loud, ...points]) => ({ kind, loud, points, g: null, then: 0 }));
      prepare();
      skip = tap / all.sampleRate - MARK;
      toys = { ...list, all };
    } catch {
      asked = false;
    }
  }
  function hit(to, cut, when, speed, loud) {
    const [start, long, own] = toys.cut[cut];
    play(to, toys.all, when, speed, own * loud, skip + start, long);
    return long / speed;
  }
  function say(to, name, when, speed, loud) {
    const r = toys?.says[name] || [];
    let end = 0;
    for (let i = 0; i < r.length; i += 4)
      end = Math.max(end, r[i + 1] / speed + hit(to, r[i], when + r[i + 1] / speed, r[i + 2] * speed, r[i + 3] * loud));
    return end;
  }
  function cue(c, when) {
    busy = busy.filter((end) => end > when);
    if (!c.free || Math.abs(when - c.last) < 0.4 || when - lastCue < 0.045 || busy.length > 4) return;
    c.free = false;
    spent.push(c);
    c.last = lastCue = when;
    const end = when + hit(shelf, c.cut, when, c.speed, c.loud);
    busy.push(end);
    calm = Math.max(calm, end + 0.5);
  }
  function act(c, when, up) {
    const speed = (c.speed || 1) * (up ? 1 : (c.back ?? 1));
    busy = busy.filter((end) => end > when);
    if (
      !speed ||
      !c.free ||
      Math.abs(when - c.last) < 0.4 ||
      (c.most !== 0 && (pace > (c.most || 14) || when - lastCue < 0.045 || busy.length > 4))
    )
      return;
    c.free = false;
    spent.push(c);
    c.last = lastCue = when;
    const own = gain(1, shelf),
      notes = c.run || [];
    let to = own,
      side = null,
      end = when + (c.wait || 0) + notes.length * (c.gap || 0) + 0.3;
    if (c.pan && ctx.createStereoPanner) {
      side = to = ctx.createStereoPanner();
      side.connect(own);
    }
    if (c.say) end = Math.max(end, when + say(to, c.say, when, speed, c.loud));
    notes.forEach((k, i) => pluck(up ? k : notes[notes.length - 1 - i], (c.note ?? 1) * c.loud, when + (c.wait || 0) + i * (c.gap || 0)));
    if (side) {
      const [a, b] = up ? c.pan : [c.pan[1], c.pan[0]];
      side.pan.setValueAtTime(a, when);
      side.pan.linearRampToValueAtTime(b, end);
    }
    if (c.keep) runs.push({ g: own, keep: c.keep, end });
    busy.push(end);
    calm = Math.max(calm, end + 0.5);
  }
  const softly = (name, when, speed) => say(shelf, name, when, speed, 0.62);
  function pass(c, when) {
    if (when < calm || when - c.last < 5) return;
    c.last = when;
    calm = when + softly(c.name, when, c.speed) + 0.9;
  }

  return {
    get on() {
      return on;
    },
    stop() {
      on = false;
      last = null;
      hush();
      gate.gain.cancelScheduledValues(ctx.currentTime);
      gate.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    },
    wind() {
      on = true;
      last = null;
      gate.gain.cancelScheduledValues(ctx.currentTime);
      gate.gain.setTargetAtTime(1, ctx.currentTime, 0.004);
      fetchToys();
      setTimeout(prepare, 16);
      let t = ctx.currentTime + 0.03,
        gap = 0.052;
      for (let i = 0; i < 8; i++) {
        ratchet(t, 1 - i * 0.022, 0.55);
        t += gap;
        gap *= 1.07;
      }
      HELLO.forEach((k, i) => pluck(k, 0.42, t + 0.02 + i * 0.07));
      calm = t + 1;
    },
    at(x, now = ctx.currentTime) {
      if (!on || ctx.state !== 'running') {
        last = null;
        return;
      }
      const from = last,
        n = x * GRID,
        up = n > from,
        gone = now - lastTime,
        span = Math.min(0.05, Math.max(0.008, gone));
      last = n;
      lastTime = now;
      if (from === null || Math.abs(n - from) > 0.01) for (const b of beds) follow(b, x, now);
      if (runs.length)
        runs = runs.filter((r) => {
          const here = x >= r.keep[0] && x <= r.keep[1];
          if (!here) r.g.gain.setTargetAtTime(0, now, 0.07);
          return here && now < r.end;
        });
      if (spent.length) spent = spent.filter((c) => Math.abs(x - c.x) < 0.5 || !(c.free = true));
      if (x < LOCK - 30) open = true;
      const step = Math.abs(n - from) / GRID;
      pace = from === null ? 0 : pace + (Math.min(90, step / Math.max(0.008, gone)) - pace) * 0.3;
      if (from === null || step > 45) return;
      for (let i = up ? Math.floor(from) + 1 : Math.ceil(from) - 1; up ? i <= n : i >= n; i += up ? 1 : -1) {
        const when = now + 0.012 + span * Math.abs((i - from) / (n - from));
        cues[i]?.forEach((c) => (c.act ? act : c.name ? pass : cue)(c, when, up));
        if (up && open && i === LOCK * GRID) {
          open = false;
          CHORD.forEach(([k, loud]) => pluck(k, loud, when));
          RUN.forEach(([k, later]) => pluck(k, 0.4, when + later));
          calm = when + 2.5;
        }
      }
    },
    found(name, i, all) {
      if (!on || ctx.state !== 'running') return;
      const now = ctx.currentTime + 0.02,
        long = say(stage, name, now, 1, 1),
        t = long ? now + Math.min(0.75, long) + 0.1 : now,
        soft = long ? 0.43 : 1;
      calm = t + 1.5;
      if (long) {
        low.gain.cancelScheduledValues(now);
        low.gain.setTargetAtTime(0.36, now, 0.025);
        low.gain.setTargetAtTime(1, now + long * 0.9, 0.2);
      }
      if (all) {
        ALL.forEach((k, j) => pluck(k, 0.5 * soft, t + j * 0.06));
        return;
      }
      const k = CHIME[i % CHIME.length];
      pluck(k, 0.55 * soft, t);
      pluck(k + 12, 0.2 * soft, t + 0.05);
    },
    clip(n) {
      const now = ctx.currentTime;
      if (!n) {
        for (const g of wires) g.gain.setTargetAtTime(0, now, 0.008);
        wires = [];
        return;
      }
      if (!on || ctx.state !== 'running') return;
      calm = Math.max(calm, now + 1.5);
      if (n < 0) return;
      if (!wire) {
        const d = new Float32Array(Math.ceil(rate * 0.16));
        [
          [2310, 1, 46],
          [3870, 0.8, 60],
          [5640, 0.62, 80],
          [8130, 0.4, 120],
        ].forEach(([f, loud, falls]) => {
          if (f < rate * 0.4)
            for (let i = 0; i < d.length; i++) d[i] += 0.3 * loud * Math.sin((2 * Math.PI * f * i) / rate) * Math.exp((-falls * i) / rate);
        });
        for (let i = 0; i < rate * 0.003; i++) d[i] += 0.4 * (Math.random() * 2 - 1) * (1 - i / rate / 0.003);
        wire = ctx.createBuffer(1, d.length, rate);
        wire.copyToChannel(d, 0);
      }
      const all = Math.min(2 ** (n - 1), 14),
        long = n < 3 ? 0.15 : 0.34;
      for (let i = 0; i < all; i++) {
        const [s, g] = sound(wire, (0.7 / Math.sqrt(all)) * (0.7 + 0.5 * Math.random()));
        s.playbackRate.value = (0.78 + n * 0.05) * (0.88 + 0.26 * Math.random());
        let to = g;
        if (ctx.createStereoPanner) {
          to = ctx.createStereoPanner();
          to.pan.value = (Math.random() - 0.5) * Math.min(1.4, n * 0.2);
          g.connect(to);
        }
        to.connect(shelf);
        s.start(now + 0.008 + (long * (i + Math.random() * 0.7)) / all);
        wires.push(g);
      }
    },
    paper() {
      if (on && ctx.state === 'running') calm = Math.max(calm, ctx.currentTime + softly('paper', ctx.currentTime + 0.01, 1) + 0.5);
    },
  };
}
