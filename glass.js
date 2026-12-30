// The brass looking glass. One small WebGL canvas that flies: five photographed tilts of the glass from the film, and a lens that bends and enlarges the film below it.
//   const glass = await lookingGlass({ source, onland })      null: this browser cannot.  source(x, y) = what lies under this point of the window: { el, x, y, w, h }
//   glass.fly(x, y, { from, near })   comes in a curve and settles with its lens over the point (css pixels of the window)
//   glass.away()                      flies off          glass.x, glass.y, glass.R, glass.out          glass.hold / glass.drop: carried by hand
const { nextFrame: requestAnimationFrame } = await import(self.__player || './film.js?v=1f11890c');
const CW = 720,
  CH = 780,
  CX = 225,
  CY = 225,
  LENS = 170,
  POWER = 2.4,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const VERT = `#version 300 es
out vec2 p; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(c * 2. - 1., 0, 1); p = vec2(c.x, 1. - c.y); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform sampler2D brass, live, sharp; uniform float tilt, turn, near, reach, door; uniform vec2 at, size, off, bright;      // at, reach: where the lens looks, in pixels of the window (size)
const vec2 S = vec2(${CW}, ${CH}), C = vec2(${CX}, ${CY}); const float R = ${LENS}.;
const vec2 h = vec2(${Math.cos((50 * Math.PI) / 180).toFixed(5)}, ${Math.sin((50 * Math.PI) / 180).toFixed(5)}), w = vec2(-h.y, h.x);      // along the handle, across it
vec4 frame(float i) {                                                          // tilt number i, made as narrow as the glass is now: so the engraving of two neighbours lies one on the other
  vec2 q = p * S - C; q = h * dot(q, h) + w * dot(q, w) * cos(radians(i * 15. - 30.)) / cos(radians(tilt)); q = (q + C) / S; if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) return vec4(0);
  return texture(brass, (vec2(mod(i, 3.), floor(i / 3.)) + clamp(q, .002, .998)) / vec2(3, 2));
}
vec3 eye(vec2 q) {                                                             // q: from the middle of the lens, 1 at the rim, upright on the screen
  vec3 a = texture(live, (at + q * reach) / size).rgb; if (near <= 0.) return a;
  vec2 u = (q * reach + off) / bright.x * .5 + .5; vec3 b = texture(sharp, clamp(u, 0., 1.)).rgb; vec2 e = smoothstep(vec2(.5), vec2(.485), abs(u - .5)); return mix(a, b, near * e.x * e.y);
}
void main() {
  float i = clamp((tilt + 30.) / 15., 0., 4.), k = min(floor(i), 3.), t = smoothstep(.08, .92, i - k); vec4 b = mix(frame(k), frame(k + 1.), t);
  vec2 q = (p * S - C) / R; float a = dot(q, h), c = dot(q, w) / cos(radians(tilt)), r = length(vec2(a, c)); vec3 l = vec3(0); float m = smoothstep(1.075, 1.055, r);
  if (m > 0.) {
    vec2 d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q; float r2 = min(r * r, 1.2), bend = 1. - .10 * (1. - r2) + .34 * r2 * r2 * r2, split = .020 * r2 * r2;      // calm in the middle, bent and split into colours at the rim
    l = vec3(eye(d * bend * (1. - split)).r, eye(d * bend).g, eye(d * bend * (1. + split)).b);
    float side = dot(normalize(q + 1e-4), vec2(-.62, -.78)); l *= 1. - smoothstep(.72, 1.05, r) * (.16 + .40 * max(side, 0.)); l += smoothstep(.70, .97, r) * max(-side - .35, 0.) * .20 * vec3(1., .95, .82);      // shadow of the rim, light gathered on the far side
  }
  if (door > 0.) {                                                             // a jump: a band of light wipes over the lens, and the page behind the glass stands in it
    float d = dot(q, vec2(.8, .6)), at = door * 2.7 - 1.35, k0 = (d - at) / .11, band = exp(-k0 * k0) * smoothstep(1.02, .97, r), gone = smoothstep(.05, -.05, d - at); m *= 1. - gone; if (r < .985) b *= 1. - gone * .55; o = vec4(l * m, m) * (1. - b.a) + b; o = o * (1. - band) + vec4(1., .98, .92, 1.) * band; return;
  }
  o = vec4(l * m, m) * (1. - b.a) + b;
}`;

export async function lookingGlass({ source, onland = () => {}, onlost = () => {}, calm = false } = {}) {
  let blob;
  try {
    const r = await fetch('img/glass.webp?v=1f11890c');
    if (!r.ok) return null;
    blob = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply' });
  } catch {
    return null;
  }
  const box = document.createElement('div');
  box.id = 'glass';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML =
    '<img class="fall" src="img/glass-shadow.webp?v=1f11890c" alt=""><canvas></canvas><i class="grip lens"></i><i class="grip stick"></i>';
  const cv = box.querySelector('canvas'),
    fall = box.querySelector('.fall'),
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const pr = gl.createProgram();
  for (const [t, s] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const h = gl.createShader(t);
    gl.shaderSource(h, s);
    gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(h));
      return null;
    }
    gl.attachShader(pr, h);
  }
  gl.linkProgram(pr);
  gl.useProgram(pr);
  const U = (n) => gl.getUniformLocation(pr, n),
    u = Object.fromEntries(
      ['brass', 'live', 'sharp', 'tilt', 'turn', 'near', 'reach', 'door', 'at', 'size', 'off', 'bright'].map((n) => [n, U(n)]),
    );
  gl.uniform1i(u.brass, 0);
  gl.uniform1i(u.live, 1);
  gl.uniform1i(u.sharp, 2);
  const tex = (unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  tex(0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blob);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  blob.close();
  tex(1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  tex(2);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  document.body.append(box);
  cv.addEventListener('webglcontextlost', () => {
    finish();
    box.remove();
    onlost();
  });

  const g = { out: false, held: false, door: 0, x: 0, y: 0, R: 100 };
  let W = 0,
    S = { x: 0, y: 0, w: 1, h: 1 },
    s = 1,
    size = 1,
    vx = 0,
    vy = 0,
    turn = 0,
    spin = 0,
    tilt = 0,
    roll = 0,
    high = 0,
    rise = 0,
    near = 0,
    wantNear = 0,
    sharp = null,
    goal = null,
    path = null,
    on = false,
    then = 0,
    leaving = 0,
    landed = false,
    gone = null,
    span = 40,
    wantSpan = 40,
    lx = 0,
    ly = 0,
    look = { x: 0, y: 0 },
    drawn = ''; // span: how much of the picture the lens shows, half its width; look: how far beside its own middle
  const tall = () => innerHeight * Math.max(1, document.documentElement.clientWidth / innerWidth); // also while two fingers hold the page enlarged
  function measure() {
    drawn = '';
    W = document.documentElement.clientWidth;
    g.R = W >= tall() ? clamp(W * 0.098, 96, 160) : clamp(W * 0.235, 74, 165);
    s = g.R / LENS;
    const d = Math.min(devicePixelRatio || 1, 2, (W >= tall() ? 1360 : 900) / (CW * s)),
      w = Math.round(CW * s * d),
      h = Math.round(CH * s * d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    box.style.width = CW * s + 'px';
    box.style.height = CH * s + 'px';
    box.style.transformOrigin = `${CX * s}px ${CY * s}px`;
    box.style.setProperty('--s', s);
  }
  function snap(x = g.x, y = g.y) {
    const q = source(x, y);
    if (!q) return;
    S = q;
    drawn = '';
    gl.activeTexture(gl.TEXTURE1);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q.el);
    } catch {
      /* nothing to show */
    }
  }
  function draw() {
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(u.tilt, clamp(tilt, -30, 30));
    gl.uniform1f(u.turn, (turn * Math.PI) / 180);
    gl.uniform1f(u.near, near);
    gl.uniform1f(u.door, g.door);
    gl.uniform1f(u.reach, span * (1 + high * 0.5));
    gl.uniform2f(u.at, g.x + lx - S.x, g.y + ly - S.y);
    gl.uniform2f(u.size, S.w, S.h);
    if (sharp) {
      gl.uniform2f(u.off, g.x - sharp.x, g.y - sharp.y);
      gl.uniform2f(u.bright, sharp.half, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const k = (1 + high * 0.55) * size;
    box.style.transform = `translate3d(${g.x - CX * s}px, ${g.y - CY * s}px, 0) rotate(${turn}deg) scale(${k})`;
    const away = (16 + high * 90) * (g.R / 100),
      a = (-turn * Math.PI) / 180,
      dx = away * 0.62,
      dy = away * 0.92;
    fall.style.transform = `translate(${(dx * Math.cos(a) - dy * Math.sin(a)) / k}px, ${(dx * Math.sin(a) + dy * Math.cos(a)) / k}px)`;
    fall.style.opacity = clamp(1 - high * 0.55, 0.2, 1) * Math.max(0, 1 - g.door * 4);
  }
  function step(now, me) {
    if (me !== on) return;
    const real = performance.now();
    if (real - now > 60 || now > real) now = real;
    let n = then ? clamp(Math.ceil((now - then) / 17), 1, 14) : 1;
    const d = then ? clamp((now - then) / 1000, 0.001, 0.24) / n : 1 / 60,
      t0 = now - d * n * 1000;
    then = now;
    for (let i = 1; i <= n; i++) if (move(t0 + d * i * 1000, d)) return;
    const now_ = [g.x, g.y, turn, tilt, high, size, span, near, lx, ly, g.door].join();
    if (now_ !== drawn) {
      drawn = now_;
      draw();
    }
    requestAnimationFrame((t) => step(t, me));
  }
  function move(now, dt) {
    let tx = goal.x,
      ty = goal.y,
      w = 11,
      z = 0.62;
    if (path) {
      const t = clamp((now - path.t0) / path.ms, 0, 1),
        e = 1 - (1 - t) ** 2.6,
        m = 1 - e;
      size = path.size + (1 - path.size) * Math.min(1, e * 1.05);
      tx = m * m * path.x + 2 * m * e * path.cx + e * e * goal.x;
      ty = m * m * path.y + 2 * m * e * path.cy + e * e * goal.y;
      if (t >= 1) {
        path = null;
        size = 1;
      }
      w = 15;
    } else if (size < 1) size = Math.min(1, size + dt * 3);
    if (g.held) {
      w = 26;
      z = 0.85;
    }
    if (leaving) {
      const t = (now - leaving) / 620;
      tx = goal.x;
      ty = goal.y;
      w = 6.5;
      z = 1;
      if (t >= 1) {
        finish();
        return true;
      }
    }
    const ax = w * w * (tx - g.x) - 2 * z * w * vx,
      ay = w * w * (ty - g.y) - 2 * z * w * vy;
    vx += ax * dt;
    vy += ay * dt;
    g.x += vx * dt;
    g.y += vy * dt;
    // the handle hangs behind, swings and comes to rest; the brass rolls round its handle and catches the light
    const breath = calm ? 0 : Math.sin(now / 1500) * 0.9,
      lean = clamp(-vx * 0.022 + vy * 0.01, -34, 34) + breath;
    spin += (52 * (lean - turn) - 5.2 * spin) * dt;
    turn += spin * dt;
    const across = vx * 0.766 - vy * 0.643,
      want = clamp(across * 0.045, -28, 28) + (calm ? 0 : Math.sin(now / 1900 + 1) * 4.5);
    roll += (60 * (want - tilt) - 7 * roll) * dt;
    tilt += roll * dt;
    const up = leaving ? 1.1 : g.held ? 0.1 : path ? 0.55 * (1 - clamp((now - path.t0) / path.ms, 0, 1)) : 0;
    rise += (70 * (up - high) - 13 * rise) * dt;
    high += rise * dt;
    span += ((g.held ? g.R / POWER : wantSpan) - span) * Math.min(1, dt * 7);
    {
      const k = calm ? 1 : Math.min(1, dt * 8),
        q = g.held || leaving ? { x: 0, y: 0 } : look;
      lx += (q.x - lx) * k;
      ly += (q.y - ly) * k;
    }
    const still = Math.hypot(vx, vy) < 24 && Math.hypot(tx - g.x, ty - g.y) < 3 && !path;
    near += (((still || landed) && !leaving && sharp ? wantNear : 0) - near) * Math.min(1, dt * 9);
    if (still && !landed && !g.held && !leaving) {
      landed = true;
      onland();
    }
  }
  function finish() {
    wantSpan = span = g.R / POWER;
    lx = ly = 0;
    look = { x: 0, y: 0 };
    g.out = false;
    g.door = 0;
    on = false;
    leaving = 0;
    then = 0;
    box.classList.remove('out');
    sharp = null;
    near = 0;
    gone?.();
    gone = null;
  }
  const run = () => {
    if (!on) {
      const me = (on = {});
      then = 0;
      requestAnimationFrame((t) => step(t, me));
    }
  };

  Object.assign(g, {
    // near: { image, x, y, half }: a sharp picture of what lies there, its middle and half its width in pixels of the window
    async fly(x, y, { from, near: n = null, ms, show = 0, look: q = null } = {}) {
      measure();
      look = q || { x: 0, y: 0 };
      wantSpan = clamp(show, g.R / POWER, g.R / 1.25);
      if (!g.out) span = g.R / POWER;
      snap(x, y);
      leaving = 0;
      landed = false;
      wantNear = 0;
      if (!n) sharp = null;
      goal = { x, y };
      if (!g.out) {
        const f = from || { x: x > W / 2 ? W + g.R * 1.6 : W + g.R * 1.2, y: Math.min(tall() + g.R * 0.4, y + tall() * 0.45) };
        g.x = f.x;
        g.y = f.y;
        vx = vy = 0;
        size = f.size || 1;
        turn = f.size ? 0 : 26;
        spin = 0;
        tilt = f.size ? 0 : -30;
        high = f.size ? 0 : 0.9;
        rise = 0;
        g.out = true;
        box.classList.add('out');
      }
      if (calm) {
        path = null;
        size = 1;
        g.x = x;
        g.y = y;
        vx = vy = turn = tilt = high = 0;
      } else {
        const dx = x - g.x,
          dy = y - g.y,
          d = Math.hypot(dx, dy);
        path = {
          x: g.x,
          y: g.y,
          cx: g.x + dx * 0.42 - dy * 0.34 - 20,
          cy: g.y + dy * 0.42 - Math.abs(dx) * 0.3 - 60,
          t0: performance.now(),
          ms: ms || clamp(520 + d * 0.75, 560, 1150),
          size,
        };
      }
      run();
      if (n) g.see(n);
    },
    see(n) {
      if (!n) {
        wantNear = 0;
        return;
      }
      drawn = '';
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, n.image);
      if (!sharp || sharp.image !== n.image) near = 0;
      sharp = n;
      wantNear = 1;
    },
    blind() {
      wantNear = 0;
    },
    away() {
      if (!g.out || leaving) return;
      g.held = false;
      path = null;
      leaving = performance.now();
      landed = false;
      const l = g.x < W * 0.4 && g.y < tall() * 0.5;
      goal = { x: g.x + (l ? -1 : 1) * (W * 0.5 + g.R * 3), y: g.y - tall() * 0.55 };
      if (calm) finish();
      return new Promise((r) => {
        gone = r;
      });
    },
    vanish: finish,
    hold(x, y) {
      g.held = true;
      look = { x: 0, y: 0 };
      path = null;
      landed = false;
      goal = { x, y };
      snap();
      run();
    },
    move(x, y) {
      goal = { x, y };
    },
    carry(x, y) {
      goal = { x, y };
      look = { x: 0, y: 0 };
      if (!path) g.held = true;
    },
    drop() {
      g.held = false;
      landed = false;
      vx *= 0.5;
      vy *= 0.5;
    },
    snap,
    box,
    get grips() {
      return box.querySelectorAll('.grip');
    },
    get power() {
      return POWER;
    },
    measure,
  });
  measure();
  return g;
}
