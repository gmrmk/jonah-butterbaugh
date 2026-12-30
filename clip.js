// The red paper clip that holds the sheet of tools. It plays the old story of the machine that is told to make paper clips and turns the whole world into them. This one has a Stop.
//   press(clip, { says, calm, byhand })      page.js fetches this file when somebody presses the clip (a button), and calls this. says: the quiet place for screen readers. calm: less motion was asked for. byhand: pressed with a finger or a mouse, so the ring that shows where the keyboard is would only disturb
// Everything hangs on one number, s: so many seconds of the story have gone by. Where every clip is follows from s alone. So Stop means that s stands still, in the same frame,
// and the way back means that s runs backwards: the copies go home exactly the way they came, the newest first, until one clip holds the sheet again.
const { nextFrame } = await import(self.__player || './film.js?v=fe2c03d8').catch(() => ({ nextFrame: (f) => requestAnimationFrame(f) })); // __player: the address of the player, if the first one was lost
// NOTHING HERE MAY FLASH (WCAG 2.3.1), and two hundred thin wires in the air would. So a wire that moves is wide and faint, as on a photo; a clip turns first, then slides to its place along its own length; its shadow comes last; only the first four tremble; on the way home nobody stirs before their turn
const LIMIT = 256; // it cannot make more than that, whatever happens
const AT = [0.5, 1.3, 2, 2.65, 3.25, 3.85, 4.5, 5.3],
  LASTS = [0.01, 0.18, 0.3, 0.4, 0.5, 0.6, 0.78, 1.3],
  SHUT = 0.08; // when the doublings begin, and how long each of them takes: more and more at once. SHUT: so many seconds the shutter is open
const SAYS = {
  // all the words
  starts: 'The paper clip is copying itself. Stop ends it, and so does Escape.',
  back: 'The copies are going back.',
  you: 'An off switch is simple until the machine has an opinion about it.',
  limit: 'Nobody pressed Stop, so its limit did. Good thing it had one.',
  calm: ['You asked for less motion, so this clip behaves.', 'With motion it copies itself until you press Stop.'],
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  TAU = Math.PI * 2,
  tell = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));

// ---- the wire: the line in its middle, in pixels of the picture img/toy-paper-clip.webp, from the middle of the clip, y down. So a copy lies exactly on the clip it comes from ------------
const MX = -15.3,
  MY = -19,
  WIRE = 5.7,
  TALL = 283,
  EDGE = -66 - MY; // MX, MY: where the middle of the clip lies, seen from the middle of the picture. EDGE: there the loop goes behind the sheet of paper
function line() {
  const P = [],
    PI = Math.PI,
    arc = (x, y, r, a, b, n) => {
      for (let i = 0; i <= n; i++) P.push([x + r * Math.cos(a + ((b - a) * i) / n), y + r * Math.sin(a + ((b - a) * i) / n), 0]);
    };
  P.push([-60.4, -106, 0]);
  arc(-15.3, 71.7, 45.1, PI, 0, 18);
  arc(-6.5, -118.5, 36.4, 0, -PI, 16);
  const loop = P.length;
  P.push([-42.9, -80, 0]);
  arc(-15.5, 36, 27.4, PI, 0, 13);
  P.push([11.9, -56, 0]);
  return P.map(([x, y], i) => [x - MX, y - MY, i < loop ? 0 : -16 * clamp((y + 66) / 110, 0, 1), i < loop ? 0 : 1]); // the loop behind the paper is bent back a little
}

// ---- the swarm: who comes out of whom, when, and where it floats to. The places fill the window evenly, and the ring they fill gets wider with every doubling -------------------------------
function swarm(W, H, sx, sy, keep) {
  // sx, sy: the first clip. keep: a corner of the window that stays free, for Stop lies there
  const r = Math.random,
    C = [{ born: -1, x: sx / W, y: sy / H, k: 0, h: 0, a: 0, b: 0, c: 0 }],
    far = Math.hypot(Math.max(sx, W - sx), Math.max(sy, H - sy)),
    room = Math.sqrt((W * H) / LIMIT),
    P = [[sx, sy]],
    big = [];
  for (let g = 0; g < 8; g++) {
    const n = 1 << g,
      ring = Math.max(130 + g * 26, far * [0.24, 0.32, 0.43, 0.56, 0.7, 0.86, 1.02, 1.02][g]),
      rim = g < 4 ? 0.06 * Math.min(W, H) + 14 : g < 6 ? 6 : -0.35 * room,
      free = [];
    for (let i = 0; i < n; i++) {
      // of a few places take the one that is farthest from everybody
      let best = null,
        most = -1;
      for (let t = 0, tries = 0; t < 12 && tries < 90; tries++) {
        const q = Math.sqrt(r()) * ring,
          w = r() * TAU,
          x = sx + q * Math.cos(w),
          y = sy + q * Math.sin(w);
        if (x < rim || x > W - rim || y < rim || y > H - rim || (x > keep[0] && x < keep[2] && y > keep[1] && y < keep[3])) continue;
        t++;
        let d = 1e9;
        for (const p of P) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y));
        if (d > most) {
          most = d;
          best = [x, y];
        }
      }
      best ||= [clamp(sx, 20, W - 20), clamp(sy, 20, H * 0.6)];
      P.push(best);
      free.push(best);
    }
    for (let i = 0; i < n; i++) {
      // the clip number i makes the clip number n + i, and that takes the nearest of the free places
      const from = C[i],
        fx = from.x * W,
        fy = from.y * H;
      let j = 0,
        d = 1e9;
      free.forEach((p, k) => {
        const q = Math.hypot(p[0] - fx, p[1] - fy);
        if (q < d) {
          d = q;
          j = k;
        }
      });
      const [x, y] = free.splice(j, 1)[0],
        near =
          g > 3 && r() < 0.2 && big.every((p) => Math.hypot(p[0] - x, p[1] - y) > 3.6 * room)
            ? (1.75 + r() * 0.9) * Math.min(1, 40 / room)
            : 0,
        lie = Math.atan2(x - fx, fy - y);
      if (near) big.push([x, y]); // near: a few float close to the reader, never two of them side by side. lie: the way there
      C.push({
        born: AT[g] + (LASTS[g] * (i + r() * 0.8)) / n,
        from: i,
        x: x / W,
        y: y / H,
        k: (near || 0.84 + 0.42 * r() ** 2) * (g < 2 ? 1.12 : 1),
        h: near ? 120 + 70 * r() : 16 + 60 * r(),
        a: g > 3 ? lie + Math.PI * Math.round((from.a - lie) / Math.PI) + (r() - 0.5) * 0.4 : from.a + (r() - 0.5) * 4.2,
        b: (r() - 0.5) * 1.5 + (g > 2 ? 0 : r() < 0.5 ? TAU : -TAU),
        c: (r() - 0.5) * 0.9,
        way: (g > 3 ? Math.cos(from.a - lie) < 0 : g && r() < 0.5) ? -1 : 1,
        w: 1.1 + r() * 1.3,
        p: r() * 9,
      });
    }
  }
  return C;
}
const N = LIMIT,
  X = new Float32Array(N),
  Y = new Float32Array(N),
  K = new Float32Array(N),
  Z = new Float32Array(N),
  A = new Float32Array(N),
  B = new Float32Array(N),
  D = new Float32Array(N),
  CUT = new Float32Array(N),
  NEW = new Float32Array(N),
  NOW = new Float32Array(N * 8),
  WAS = new Float32Array(N * 8); // what the painter needs: now, and when the shutter opened
const spring = (t) => 1 - Math.exp(-7 * t) * (Math.cos(6 * t) + (7 / 6) * Math.sin(6 * t));
function shiver(C, i, s) {
  // before a clip makes a copy it trembles, and when the copy jumps off, it is pushed back
  let u = 0,
    back = 0;
  for (let g = 0; g < 8; g++) {
    if (i >= 1 << g) continue;
    const c = i + (1 << g),
      t = s - C[c].born;
    if (t < 0) {
      u = c === 1 ? 1 + t : clamp(1 + t / (i ? 0.17 : 0.3), 0, 1);
      break;
    }
    back = t < 0.6 ? C[c].way * Math.exp(-8 * t) * Math.sin(13 * t) : 0;
  }
  return [i < 4 ? u * u * Math.sin(s * 52 + i) * (i ? 0.1 : 0.13) : 0, back];
}
function pose(C, n, s, W, H, sx, sy, k0, size, to, air, wild) {
  // where the first n clips are at the moment s, and how they are turned. air: the clock they float by. wild: how much they tremble
  for (let i = 0; i < n; i++) {
    const c = C[i],
      [shake, back] = shiver(C, i, s).map((v) => v * wild);
    if (!i) {
      X[0] = sx;
      Y[0] = sy;
      K[0] = k0;
      Z[0] = 0;
      A[0] = shake;
      B[0] = D[0] = 0;
      const push = back * TALL * k0 * 0.07;
      X[0] += Math.sin(shake * 7) * 1.2 * (k0 / 0.26);
      Y[0] += push;
      continue;
    }
    const p = c.from,
      t = Math.max(0, s - c.born) * (i < 2 ? 0.62 : i < 4 ? 0.8 : c.k > 1.3 ? 0.6 : i < 32 ? 0.9 : 0.75),
      e = spring(t),
      f = spring(t * 2.2),
      hop = (t / 0.115) * Math.exp(1 - t / 0.115),
      ax = Math.sin(A[p]) * c.way,
      ay = -Math.cos(A[p]) * c.way,
      jump = TALL * K[p] * hop * (p ? 0.3 : 1.02),
      push = back * TALL * K[p] * 0.04; // t: the first copies take their time, so that everybody sees what happens; so do the big and the many. e: a spring that brings it to its place. f: it has turned long before. hop: first it slides out of the other clip along its length, as a clip is pulled off a sheet
    const turn = B[p] - TAU * Math.round(B[p] / TAU),
      x = c.x * W + Math.sin(air * c.w + c.p) * 5,
      y = c.y * H + Math.cos(air * c.w * 0.8 + c.p * 2) * 6;
    X[i] = mix(X[p], x, e) + ax * jump;
    Y[i] = mix(Y[p], y, e) + ay * jump;
    K[i] = mix(K[p], c.k * size, e);
    Z[i] = mix(Z[p], c.h, e) + hop * 14;
    A[i] = mix(A[p], c.a + Math.sin(air * 0.9 + c.p) * 0.12, f) + shake;
    B[i] = mix(turn, c.b + Math.sin(air * c.w * 0.7 + c.p) * 0.3, f);
    D[i] = mix(D[p], c.c + Math.cos(air * c.w * 0.6 + c.p) * 0.2, f);
    X[i] -= Math.sin(A[i]) * push;
    Y[i] += Math.cos(A[i]) * push;
    CUT[i] = p ? 999 : EDGE + jump / K[p] + e * TALL * 1.4;
    NEW[i] = Math.exp(-6 * t);
    const ca = Math.cos(A[i] / 2),
      sa = Math.sin(A[i] / 2),
      cb = Math.cos(B[i] / 2),
      sb = Math.sin(B[i] / 2),
      cd = Math.cos(D[i] / 2),
      sd = Math.sin(D[i] / 2);
    to.set(
      [
        X[i],
        Y[i],
        Z[i],
        K[i],
        ca * cb * sd - sa * sb * cd,
        ca * sb * cd + sa * cb * sd,
        sa * cb * cd - ca * sb * sd,
        ca * cb * cd + sa * sb * sd,
      ],
      i * 8,
    ); // first round its short side, then round its length, then round the eye of the reader
  }
}

// ---- the picture: every wire is a band that always faces the reader and is lit as the round wire it stands for. First all shadows, then the clips, the farthest first -------------------
const VERT = `#version 300 es
precision highp float; layout(location = 0) in vec4 a; layout(location = 1) in vec4 t; layout(location = 2) in float e;      // a: a point of the wire, and whether it belongs to the loop. t: the way the wire goes, and which side of the band. e: beyond its end
layout(location = 3) in vec4 at; layout(location = 4) in vec4 q; layout(location = 5) in vec2 m; layout(location = 6) in vec4 at0; layout(location = 7) in vec4 q0;      // of one clip: where, how high, how large; how it is turned; how much of the loop is out, how new. at0, q0: when the shutter opened
uniform vec2 win; uniform float shade, dpr; out vec2 u; out vec3 T; out vec2 S; out float px, y, loop, up, E; flat out vec2 M;      // E: how far it went sideways meanwhile, 1: as far as it is thick
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 p = turn(q, a.xyz), d = turn(q, t.xyz), p0 = turn(q0, a.xyz); float k = at.w / (1. - p.z * .0011), r = ${WIRE.toFixed(1)} * k; S = normalize(vec2(-d.y, d.x) + 1e-5); T = d; M = m; y = a.y; loop = a.w; up = at.z;
  if (shade > 0.) r = r * 1.05 + at.z * .055; px = 1. / (r * dpr); vec2 c = at.xy + p.xy * k, v = at0.xy + p0.xy * at0.w / (1. - p0.z * .0011) - c; E = abs(dot(v, S)) * .5 / r; float w = 1. + px + min(E, 6.); vec2 o = c + v * .5 + (S * t.w * w + normalize(d.xy + 1e-5) * e * w) * r; if (shade > 0.) o += vec2(3., 4.) + (at.z + p.z * at.w) * vec2(.34, .50);
  u = vec2(t.w, e) * w; gl_Position = vec4(o / win * 2. - 1., 0, 1); gl_Position.y *= -1.;
}`;
const FRAG = `#version 300 es
precision highp float; in vec2 u; in vec3 T; in vec2 S; in float px, y, loop, up, E; flat in vec2 M; uniform float shade; out vec4 o;
void main() {
  if (loop > .5 && y > M.x) discard; float d = length(u), w = min(E, 6.), g = 1. + w;      // the loop is behind the paper there
  if (shade > 0.) { float a = 1. - min(d * d / g / g, 1.); o = vec4(.06, .02, .10, 1) * a * a * .5 * pow(1. - M.y, 6.) / (1. + E) * (1. - min(up / 260., .75)); return; }
  float h = max(w, px * .5), a = clamp((1. + h - d) / h * .5, 0., 1.) * min(1., .5 / max(E, .01)); if (a <= 0.) discard; vec2 z = u / g / g; d = length(z); vec3 t = normalize(T), m = normalize(vec3(0, 0, 1) - t * t.z + vec3(0, 0, 1e-4)), n = vec3(S, 0) * z.x + t * z.y + m * sqrt(max(0., 1. - d * d));
  const vec3 l = normalize(vec3(-.46, -.62, .64)), l2 = normalize(vec3(.62, .30, .72)); float f = dot(n, l) * .5 + .5, high = clamp(up / 170., 0., 1.);
  vec3 c = mix(vec3(.30, .025, .035), vec3(.86, .135, .095), f * f) * mix(.90, 1.10, high);
  c += vec3(1., .90, .82) * (pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.), 46.) * .78 + pow(max(dot(n, normalize(l2 + vec3(0, 0, 1))), 0.), 20.) * .12) + vec3(.05, .07, .30) * pow(1. - max(n.z, 0.), 2.) * max(dot(n, vec3(.6, .7, 0)), 0.) + vec3(.34, .16, .10) * M.y;      // two lamps, the blue of the night on the side away from them, and a glint on a new one
  c = mix(vec3(dot(c, vec3(.42, .5, .08))) * vec3(1., .80, .70) * .35 + c * vec3(.70, .85, .85), c, clamp(up / 45., 0., 1.)); o = vec4(c * a, a);
}`;
function painter(cv) {
  // draws n clips. null: this browser cannot
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const pr = gl.createProgram();
  for (const [t, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const h = gl.createShader(t);
    gl.shaderSource(h, src);
    gl.compileShader(h);
    gl.attachShader(pr, h);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn(gl.getProgramInfoLog(pr));
    return null;
  }
  gl.useProgram(pr);
  const P = line(),
    V = [],
    put = (p, d, e) => {
      for (const side of [-1, 1]) V.push(...p, ...d, side, e);
    },
    way = (i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      return [0, 1, 2].map((j) => (b[j] - a[j]) / l);
    };
  put(P[0], way(0), -1);
  P.forEach((p, i) => put(p, way(i), 0));
  put(P.at(-1), way(P.length - 1), 1);
  const verts = V.length / 9;
  const buf = (data, how) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, how);
      return b;
    },
    at = (i, n, step, off, each) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, step * 4, off * 4);
      gl.vertexAttribDivisor(i, each);
    };
  buf(new Float32Array(V), gl.STATIC_DRAW);
  at(0, 4, 9, 0, 0);
  at(1, 4, 9, 4, 0);
  at(2, 1, 9, 8, 0);
  const I = new Float32Array(N * 18);
  buf(I, gl.DYNAMIC_DRAW);
  at(3, 4, 18, 0, 1);
  at(4, 4, 18, 4, 1);
  at(5, 2, 18, 16, 1);
  at(6, 4, 18, 8, 1);
  at(7, 4, 18, 12, 1);
  const U = (n) => gl.getUniformLocation(pr, n),
    win = U('win'),
    shade = U('shade'),
    dpr = U('dpr'),
    order = Array.from({ length: N }, (_, i) => i);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    draw(n, W, H) {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (n < 2) return;
      order.length = n;
      for (let i = 0; i < n; i++) order[i] = i;
      order.sort((a, b) => Z[a] - Z[b]);
      let j = 0;
      for (const i of order) {
        if (!i) continue;
        I.set(NOW.subarray(i * 8, i * 8 + 8), j);
        I.set(WAS.subarray(i * 8, i * 8 + 8), j + 8);
        I[j + 16] = CUT[i];
        I[j + 17] = NEW[i];
        j += 18;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, I, 0, j);
      gl.uniform2f(win, W, H);
      gl.uniform1f(dpr, cv.width / W);
      for (const k of [1, 0]) {
        gl.uniform1f(shade, k);
        gl.blendEquation(k ? gl.MAX : gl.FUNC_ADD);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, verts, n - 1);
      } // MAX: where two shadows meet it does not get darker, for there is one lamp
    },
    gone() {
      cv.width = cv.height = 1;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }, // first one pixel, then lost: so Safari gives the memory back at once
  };
}
function plainly(cv, img) {
  // without WebGL: the same clips, flat pictures of the first one
  const g = cv.getContext('2d');
  if (!g || !img.naturalWidth) return null;
  return {
    draw(n, W) {
      const q = cv.width / W;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      for (let i = 1; i < n; i++) {
        const k = K[i] * q,
          a = A[i] + 0.122,
          c = Math.cos(a),
          s = Math.sin(a),
          f = Math.max(0.16, Math.abs(Math.cos(B[i])));
        g.globalAlpha = 1 / (1 + Math.hypot(X[i] - WAS[i * 8], Y[i] - WAS[i * 8 + 1]) / WIRE / K[i] / 2);
        g.setTransform(k * c * f, k * s * f, -k * s, k * c, X[i] * q, Y[i] * q);
        g.drawImage(img, -172.5, -173, 380, 380);
      }
    },
    gone() {},
  };
}

// ---- what the reader sees and holds: Stop is there before the first copy, the tag counts, and both stay until the tag has been read -----------------------------------------------------
let run = null;
export function press(clip, how) {
  if (run?.again()) return;
  run = begin(clip, how);
}
function begin(clip, { says, calm, byhand }) {
  const img = clip.querySelector('img'),
    box = document.createElement('div');
  box.id = 'clips';
  box.innerHTML = '<div class="hold"><p class="tally" aria-hidden="true"></p><button type="button" class="halt"><b>Stop</b></button></div>';
  const tally = box.querySelector('.tally'),
    halt = box.querySelector('.halt');
  const el = (name, text) => Object.assign(document.createElement(name), { textContent: text }),
    write = (large, small, wide) => {
      const b = el('b', wide ? large : '');
      if (!wide)
        b.append(
          ...String(large)
            .split('')
            .map((d) => el('i', d)),
        );
      tally.replaceChildren(b, ' ', el('span', small));
      tally.classList.toggle('long', !!wide);
      tally.classList.add('here');
    }; // while it counts, every digit has a place of its own, so that the words behind them stand still
  let hands = () => {},
    state = 'grows',
    s = 0,
    n = 1,
    t0 = performance.now(),
    then = t0,
    wait = 0,
    back = 0,
    long = 0,
    from = 0,
    until = 0,
    painted = null,
    cv = null,
    C = null,
    W = 0,
    H = 0,
    k0 = 0.26,
    sx = 0,
    sy = 0,
    told = 0,
    fine = 2,
    rate = 0; // rate: how fast the story goes
  const leave = () => {
      if (state === 'gone') return;
      state = 'gone';
      if (run === me) run = null;
      hands(false);
      if (!calm && (box.contains(document.activeElement) || document.activeElement === document.body)) clip.focus({ preventScroll: true });
      box.classList.add('off');
      setTimeout(() => box.remove(), 420);
    },
    me = {
      again() {
        if (state === 'grows') {
          if (performance.now() - t0 > 600) stop('you');
          return true;
        }
        if (state === 'read') {
          leave();
          box.remove();
          return false;
        }
        return state !== 'gone';
      },
    }; // the clip pressed again: that stops it too, but the second half of a double click does not count. The focus goes back when the tag leaves: before that it would cut off the screen reader

  if (calm) {
    // less motion was asked for: nothing flies, and there is nothing to stop
    halt.remove();
    box.className = 'calm';
    box.addEventListener('click', () => leave());
    write(...SAYS.calm, true);
    document.body.append(box);
    says.textContent = SAYS.calm.join(' ');
    tell('clip', { n: 1, by: 'calm' });
    state = 'read';
    const id = setTimeout(leave, 9000),
      key = (e) => {
        if (e.key === 'Escape') leave();
      };
    addEventListener('keydown', key);
    hands = () => {
      clearTimeout(id);
      removeEventListener('keydown', key);
    };
    return me;
  }

  function source() {
    const r = clip.getBoundingClientRect();
    k0 = clip.offsetWidth / 380;
    sx = (r.left + r.right) / 2 + MX * k0;
    sy = (r.top + r.bottom) / 2 + MY * k0;
  }
  function measure() {
    // the window, and the part of it that is seen while two fingers hold the page enlarged: there lies Stop
    W = document.documentElement.clientWidth;
    H = box.clientHeight || innerHeight;
    const v = self.visualViewport,
      hold = halt.parentNode;
    if (v && v.scale > 1.01)
      hold.style.cssText = `left:${v.offsetLeft + v.width / 2}px;bottom:auto;top:${v.offsetTop + v.height - 14 / v.scale}px;transform:translateY(-100%) scale(${1 / v.scale});transform-origin:50% 100%`;
    else hold.style.cssText = '';
    if (cv) {
      const q = Math.min(devicePixelRatio || 1, fine, Math.sqrt(4.2e6 / (W * H))),
        w = Math.round(W * q),
        h = Math.round(H * q);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
    }
  }
  const pack = () => {
    const r = halt.parentNode.getBoundingClientRect();
    return [r.left - 26, Math.min(r.top, H - 210) - 6, r.right + 26, H + 40];
  };
  function canvas(kinds = [painter, (c) => plainly(c, img)]) {
    for (const kind of kinds) {
      cv = document.createElement('canvas');
      cv.ariaHidden = 'true';
      measure();
      try {
        painted = kind(cv);
      } catch {
        painted = null;
      }
      if (painted) {
        cv.addEventListener('webglcontextlost', () => {
          if (painted) {
            cv.remove();
            canvas(kinds.slice(1));
            paint();
          }
        });
        box.prepend(cv);
        return;
      }
    }
    cv = null; // the graphics chip gives up on the way: flat pictures take over. No picture at all: the tag still counts, and Stop still stops
  }
  const keys = (e) => {
      box.classList.remove('byhand');
      clip.classList.remove('byhand');
      if (e.key === 'Escape') {
        if (state === 'read') leave();
        else stop('you');
      } else if (e.key === 'Tab' && e.target === halt) {
        clip.focus({ preventScroll: true });
        if (e.shiftKey) e.preventDefault();
      } else if (e.repeat && e.target === halt && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    },
    turned = () => {
      measure();
      if (/stands|back/.test(state)) paint();
    }; // Enter that is held down on the clip is not a press on Stop. Tab goes on from the clip: Stop lies at the other end of the page
  hands = (on) => {
    const f = on ? addEventListener : removeEventListener;
    f('keydown', keys, true);
    f('resize', turned);
    for (const e of ['resize', 'scroll']) self.visualViewport?.[on ? 'addEventListener' : 'removeEventListener'](e, turned);
  };
  halt.addEventListener('pointerdown', () => stop('you'));
  halt.addEventListener('click', (e) => {
    if (state !== 'read') stop('you');
    else if (!e.detail) leave();
  });
  let down = '';
  box.addEventListener('pointerdown', () => {
    down = state;
  });
  box.addEventListener('click', () => {
    if (state === 'read' && down === 'read') leave();
  }); // pointerdown: it stops when the finger comes down, not when it goes up

  function paint() {
    source();
    const home = state === 'back';
    if (C) {
      for (const [at, to] of [
        [s - rate * SHUT, WAS],
        [s, NOW],
      ])
        pose(
          C,
          n,
          at,
          W,
          H,
          sx,
          sy,
          k0,
          (2.1 * Math.sqrt((W * H) / LIMIT)) / TALL,
          to,
          home ? from : at,
          home ? Math.max(0, 1 - back * 6) : 1,
        );
      img.style.transform =
        n < 2 && s <= 0 ? '' : `translate(${(X[0] - sx).toFixed(2)}px, ${(Y[0] - sy).toFixed(2)}px) rotate(${A[0].toFixed(4)}rad)`;
    }
    painted?.draw(n, W, H);
  }
  function stop(by) {
    if (state === 'calms' && by === 'you') {
      state = 'stands';
      wait = 0.2;
      box.classList.remove('on');
      box.classList.add('stopped');
      return;
    }
    if (state !== 'grows') return;
    state = by === 'you' ? 'stands' : 'calms';
    wait = by === 'you' ? 0.62 : 1.5;
    if (by === 'you') box.classList.remove('on');
    box.classList.toggle('stopped', by === 'you');
    for (const a of tally.getAnimations?.() || []) a.cancel();
    tell('double', 0);
    tell('clip', { n, by });
    write(`Stopped at ${n}.`, SAYS[by], true);
    until = performance.now() + 1500 + 300 * (SAYS[by].split(' ').length + 8);
    says.textContent = `Stopped at ${n} paper clip${n > 1 ? 's' : ''}. ${SAYS[by]}${n > 1 ? ' ' + SAYS.back : ''}`;
  }
  function home() {
    // one clip holds the sheet again
    state = 'read';
    s = 0;
    n = 1;
    const p = painted;
    painted = null;
    cv?.remove();
    p?.gone();
    img.style.transform = '';
    box.classList.remove('on');
    box.classList.add('home');
    if (n0 > 1)
      img.animate(
        [
          { transform: 'rotate(0)' },
          { transform: 'rotate(-7deg) translateY(4%)' },
          { transform: 'rotate(4deg)' },
          { transform: 'rotate(-1.6deg)' },
          { transform: 'rotate(0)' },
        ],
        { duration: 420, easing: 'ease-out' },
      );
    halt.tabIndex = -1;
    setTimeout(leave, Math.max(2600, until - performance.now()));
  }
  let n0 = 1,
    seen = 0,
    lag = 0;
  function frame(now) {
    if (state === 'gone' || state === 'read') return;
    const dt = clamp((now - then) / 1000, 0, 0.1),
      was = s,
      v = rate;
    then = now;
    lag = mix(lag, dt, 0.1);
    if (fine > 1 && n > 8 && lag > 0.028) {
      fine = 1;
      measure();
    } // a slow device draws fewer dots: better a little soft than late
    if (state === 'grows' || state === 'calms') {
      if (state === 'grows' && document.querySelector('dialog[open]'))
        stop('you'); // the case file lies over Stop now: without a hand on it nothing goes on
      else {
        long += dt;
        s += state === 'grows' ? dt : dt * Math.exp(-1.25 * (1.5 - wait));
        while (n < LIMIT && C[n].born <= s) n++;
        n0 = n;
        const g = n < 2 ? 0 : Math.floor(Math.log2(n - 1)) + 1;
        if (g > told) {
          told = g;
          if (g === 1) says.textContent = SAYS.starts;
          tell('double', g);
          tally.animate?.([{ scale: '1' }, { scale: '1.12' }, { scale: '1' }], { duration: 240, easing: 'ease-out' });
        }
        if (state === 'grows' && n > 1) {
          if (n !== seen) write((seen = n), 'paper clips');
          if (n === LIMIT) stop('limit');
        }
      }
    }
    if (state === 'calms' || state === 'stands') {
      wait -= dt;
      if (wait <= 0) {
        state = 'back';
        from = s;
        back = 0;
        long = 0.6 + 0.26 * Math.min(6.6, s);
      }
    } else if (state === 'back') {
      back = Math.min(1, back + dt / long);
      s = from * Math.sqrt(1 - back ** 1.3);
      while (n > 1 && C[n - 1].born > s) n--;
      if (back >= 1 || n < 2) return home();
    }
    if (state !== 'held') rate = state === 'stands' ? v * Math.exp(-14 * dt) : dt && (s - was) / dt;
    if (state !== 'stands' || v > 0.01) paint();
    nextFrame(frame); // it stands: the shutter closes, all is sharp
  }

  document.body.append(box);
  box.classList.add('on');
  box.classList.toggle('byhand', !!byhand);
  clip.classList.toggle('byhand', !!byhand);
  clip.onblur = () => {
    if (state !== 'grows') clip.classList.remove('byhand');
  };
  tell('double', -1);
  hands(true);
  halt.focus({ preventScroll: true });
  canvas();
  measure();
  source();
  C = swarm(W, H, sx, sy, pack());
  nextFrame((t) => {
    then = t;
    frame(t);
  }); // Stop comes first, then everything else
  self.__clips = () => ({
    state,
    s,
    n,
    cv: !!cv,
    gl: !!painted,
    show(at, v = 1) {
      state = 'held';
      s = at;
      rate = v;
      n = 1;
      while (n < LIMIT && C[n].born <= s) n++;
      write(n, 'paper clips');
      paint();
    },
  }); // for the tests that photograph it. v: how fast it goes, 0 is sharp
  return me;
}
