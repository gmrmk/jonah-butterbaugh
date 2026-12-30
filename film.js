// A film that the reader's thumb moves: forwards, backwards, at any speed, to any moment. The pictures between two frames are made here.
//   import { film, nextFrame } from './film.js?v=1f11890c';
//   const f = await film(canvas, 'film/phone-35c973b5/', { max: 3e6, onready });   // null when this browser cannot do it, has no graphics chip or gets no film: keep your still pictures, and take a fresh canvas if you try again
//   f.at(t)          t = frame number, 57.25 is a quarter of the way to frame 58. Draws the best picture there is now, returns how far off it is (0 = exact)
//   f.want(t, dir)   where the reader will be next, to load and decode ahead. f.focus(x, y): the point (0..1) that stays in view in a canvas of another shape
//   f.settle(t)      promise: the exact picture for t is on the screen, with its sharp still if it has one. f.frames: how many. f.close(): give everything back. f.close(true): the graphics memory of the canvas too, for a canvas that is not used again
//   f.redraw()       the same moment once more, for a page that wants to read the canvas right now. f.marks, f.whole: lists of numbers that came with the film, or null
//   nextFrame(fn)    use it in place of requestAnimationFrame: Safari halves that one inside other pages
// Options: max = most pixels to draw, at = the picture to begin with (a page that opens in the middle), onready = the first picture is on the screen, ease = a slow chip may draw fewer pixels while the film moves, av1 = the folder has a lighter copy of the film in av1/ (taken where a chip or a computer can play it), wide = stronger colours on screens that have them.
// Every video picture holds a frame and, below it, how everything in it moves until the next one: the two can never get out of step. When t stands still and f.at(t) has returned 0, nothing runs any more: no frames, no decoding, no timers.

const VERT = `#version 300 es
uniform vec4 view; out vec2 p;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(c * 2. - 1., 0, 1); p = view.xy + vec2(c.x, 1. - c.y) * view.zw; }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp isampler2D;
in vec2 p; uniform mat4 pure;`;

// Reads the grey panels under a picture into a small table: motion in 1/16 pixel, in which frame a thing can be seen (0 this one, 1 both, 2 the next), and whether the place is soft.
const UNPACK =
  HEAD +
  `
uniform sampler2D A; uniform ivec3 strip; uniform vec2 curve, fit[6]; out ivec4 o;
float panel(int k) { return (pure * vec4(texelFetch(A, ivec2(gl_FragCoord.xy) + ivec2(k * strip.x, strip.z), 0).rgb, 1)).g * 219. - 109.; }
void main() {
  vec2 c = gl_FragCoord.xy / vec2(strip.xy) - .5, g = vec2(panel(0), panel(1)) / 109., v = sign(g) * 3. * (exp(abs(g) * curve) - 1.); float s = panel(2);
  v += fit[0] + fit[1] * c.x + fit[2] * c.y + fit[3] * c.x * c.x + fit[4] * c.x * c.y + fit[5] * c.y * c.y;
  o = ivec4(ivec2(round(v * 16.)), s < -12. ? 0 : s > 12. && s < 48. ? 2 : 1, s < 48. ? 0 : 1);
}`;
// Packed pictures turn a clear sky into steps of one shade. So every picture gets a small twin, 16 times smaller: first the mean colour of each cell and how flat it is there ...
const SIEVE =
  HEAD +
  `
uniform sampler2D A; uniform vec3 size; out vec4 o;
void main() {
  vec3 x[16], m = vec3(0); float d = 0.; for (int i = 0; i < 16; i++) { x[i] = texture(A, min(floor(gl_FragCoord.xy) * 16. + vec2(i & 3, i >> 2) * 4. + 2., size.xy - 1.) / size.xy * vec2(1, size.z)).rgb; m += x[i] / 16.; }
  for (int i = 0; i < 16; i++) { vec3 e = abs(x[i] - m); d = max(d, max(e.r, max(e.g, e.b))); } o = vec4(m, 1. - smoothstep(1.25, 2.4, d * 255.));
}`;
// ... then flat cells are mixed with the flat cells round them that have nearly the same colour. The picture takes its flat places from there.
const SPREAD =
  HEAD +
  `
uniform sampler2D A; out vec4 o;
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), n = textureSize(A, 0) - 1; vec4 c = texelFetch(A, i, 0), s = vec4(c.rgb, 1) * .01;
  for (int y = -3; y < 4; y++) for (int x = -3; x < 4; x++) { vec4 e = texelFetch(A, clamp(i + ivec2(x, y), ivec2(0), n), 0); vec3 d = abs(e.rgb - c.rgb) * 255.; s += vec4(e.rgb, 1) * e.a * exp(-float(x * x + y * y) / 8.) * (1. - smoothstep(2., 4., max(d.r, max(d.g, d.b)))); }
  o = vec4(s.rgb / s.w, c.a);
}`;
// Some places no motion explains: a wing that turns, a patch of light that wanders over paper. First, for cells of 16 pixels: how unlike the two pictures are there, even with the best motion round it, and how much can be said at all ...
const DOUBT =
  HEAD +
  `
uniform sampler2D A, B; uniform isampler2D M; uniform vec3 size; out ivec4 o;
vec3 pick(sampler2D s, vec2 q) { vec2 a = vec2(.5), b = size.xy - .5, z = vec2(1. / size.x, size.z / size.y); return (texture(s, clamp(q - .5, a, b) * z).rgb + texture(s, clamp(q + .5, a, b) * z).rgb) / 2.; }
void main() {
  ivec2 n = textureSize(M, 0) - 1, i = ivec2(gl_FragCoord.xy) * 2; vec2 v = vec2(0); float bad = 0., know = 0.;
  for (int k = 0; k < 8; k++) {
    ivec2 c = min(i + ivec2(k & 1, k >> 1 & 1), n); vec2 q = vec2(c) * 8. + 4. + (k < 4 ? vec2(-2, -1) : vec2(2, 1)); float best = 9.; v += vec2(texelFetch(M, c, 0).xy) / 8.;
    for (int j = 0; j < 5; j++) {
      ivec4 m = texelFetch(M, clamp(c + ivec2(j == 1 ? 1 : j == 2 ? -1 : 0, j == 3 ? 1 : j == 4 ? -1 : 0), ivec2(0), n), 0); if (m.z != 1) continue;
      vec3 d = abs(pick(A, q - vec2(m.xy) / 32.) - pick(B, q + vec2(m.xy) / 32.)); best = min(best, max(d.r, max(d.g, d.b)));
    }
    if (best < 8.) { know += 1.; bad += clamp((best - .04) / .06, 0., 1.); }
  }
  o = ivec4(round(v), round(1000. * bad / max(know, 1.)), round(125. * know));
}`;
// ... then the same for whole regions (blue), and how what is round them moves (red and green, .5 = not at all). Such a region moves as a whole and one picture dissolves into the other: better a soft moment than shreds.
const REGION =
  HEAD +
  `
uniform isampler2D M; uniform vec3 size; out vec4 o;
void main() {
  ivec2 n = textureSize(M, 0) - 1, i = ivec2(gl_FragCoord.xy); vec3 v = vec3(0); vec2 e = vec2(0);
  for (int y = -3; y < 4; y++) for (int x = -3; x < 4; x++) { vec4 m = vec4(texelFetch(M, clamp(i + ivec2(x, y), ivec2(0), n), 0)) / vec4(16, 16, 1000, 1000); float r = float(x * x + y * y); v += vec3(m.xy, 1) * exp(-r / 8.) * (m.w * (1. - m.z) + .001); e += vec2(m.z, 1) * m.w * exp(-r / 2.4); }
  o = vec4(v.xy / v.z / size.x * 4. + .5, smoothstep(.18, .42, e.x / max(e.y, .001)), 1);
}`;
// The colour patches at the foot of a picture, one pixel of each.
const PATCH =
  HEAD +
  `
uniform sampler2D A; uniform ivec3 paint; out vec4 o;
void main() { o = texelFetch(A, paint.xy + ivec2(int(gl_FragCoord.x) * paint.z, 0), 0); }`;
// The picture at moment t between frame A (t = 0) and frame B (t = 1).
const SHOW =
  HEAD +
  `
uniform sampler2D A, B, R, C, D, Z; uniform isampler2D M; uniform vec3 size; uniform float t, still; uniform int four; out vec4 o;
vec3 look(sampler2D s, vec2 q) {                                             // a sharp look-up between pixels (Catmull-Rom from five reads); exact on a pixel
  vec2 x = clamp(q * size.xy, vec2(.5), size.xy - .5), c = floor(x - .5) + .5, f = x - c, e = size.xy - .5, z = vec2(1. / size.x, size.z / size.y);
  vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (1.5 * f - 2.5), g = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (.5 * f - .5), m = b + g;
  vec2 u = max(c - 1., .5) * z, v = (c + g / m) * z, w = min(c + 2., e) * z; float k0 = m.x * a.y, k1 = a.x * m.y, k2 = m.x * m.y, k3 = d.x * m.y, k4 = m.x * d.y;
  vec3 r = k0 * texture(s, vec2(v.x, u.y)).rgb + k1 * texture(s, vec2(u.x, v.y)).rgb + k2 * texture(s, v).rgb + k3 * texture(s, vec2(w.x, v.y)).rgb + k4 * texture(s, vec2(v.x, w.y)).rgb;
  return clamp(r / (k0 + k1 + k2 + k3 + k4), 0., 1.);
}
vec3 c[4]; float w[4]; bool soft;                                                       // the four cells round a point: motion in 1/16 pixel, who can see it (0, 1, 2), and how near they are
int near(vec2 q) {
  soft = false; ivec2 n = textureSize(M, 0); vec2 g = clamp(q, 0., 1.) * vec2(n) - .5, f = fract(g); ivec2 i = ivec2(floor(g));
  for (int k = 0; k < 4; k++) { ivec2 d = ivec2(k & 1, k >> 1); vec2 h = mix(1. - f, f, vec2(d)); ivec4 m = texelFetch(M, clamp(i + d, ivec2(0), n - 1), 0); c[k] = vec3(m.xyz); w[k] = h.x * h.y; soft = soft || m.w > 0; }
  return int(step(.5, f.x)) + 2 * int(step(.5, f.y));                        // the nearest
}
float like(int j, int k) { return soft ? 1. : step(distance(c[j].xy, c[k].xy), 24.); }                      // beside a soft cell nothing is chosen: all four motions are mixed, so nothing can tear
vec4 group(int k) {                                                          // cell k and the neighbours that move like it, mixed; last: their share of this place. What comes from outside one picture is seen in the other, and near a border already more and more
  vec4 s = vec4(0); for (int j = 0; j < 4; j++) s += (w[j] + 1e-3) * like(j, k) * vec4(c[j], 1); s.xyz /= s.w; vec2 m = s.xy / 16. / size.xy, a = p - t * m, b = p + (1. - t) * m;
  a = min(a, 1. - a) * size.xy / 48.; b = min(b, 1. - b) * size.xy / 48.; float x = clamp(min(a.x, a.y), 0., 1.), y = clamp(min(b.x, b.y), 0., 1.); return vec4(s.xy, s.z + (1. - x) * y * (2. - s.z) - (1. - y) * x * s.z, min(s.w, 1.));
}
vec3 mixed(vec3 a, vec3 b, float who) {                                      // seen in both frames: close to a frame its own pixels, moved; a mixture only in the middle. Seen in one: that one, but it comes and goes softly beside a whole frame
  float u = smoothstep(.1, .9, t); return mix(a, b, who < 1. ? mix(smoothstep(.7, .92, t), u, who) : mix(u, smoothstep(.08, .3, t), who - 1.));
}
vec2 inside(vec2 q) { return clamp(q, .5 / size.xy, 1. - .5 / size.xy) * vec2(1, size.z); }
vec4 fit(vec4 g) {                                                           // what a motion would show here, and how badly it explains this place: five points in both frames must look alike, all the better if they are distinct
  vec3 a[5], b[5], x = vec3(0), y = vec3(0); vec2 m = g.xy / 16. / size.xy; float d = 0., same = 0.;
  for (int i = 0; i < 5; i++) { vec2 e = vec2(i == 1 ? 1.5 : i == 2 ? -1.5 : 0., i == 3 ? 1.5 : i == 4 ? -1.5 : 0.) / size.xy; a[i] = textureLod(A, inside(p - t * m + e), 0.).rgb; b[i] = textureLod(B, inside(p + (1. - t) * m + e), 0.).rgb; x += a[i] * .2; y += b[i] * .2; }
  for (int i = 0; i < 5; i++) { vec3 u = a[i] - x, v = b[i] - y; d += dot(abs(a[i] - b[i]), vec3(1. / 15.)); same += dot(min(abs(u), abs(v)) * step(0., u * v), vec3(1. / 15.)); }
  return vec4(mixed(a[0], b[0], g.z), abs(g.z - 1.) > .5 ? .17 - .1 * g.w : min(d, .2) - 2. * same - .03 * min(length(g.xy) / 640., 1.) - .01 * g.w);          // of two that fit, the faster one is nearer to us. In one frame only: nothing to compare, its place decides
}
float rnd(uvec2 v) { v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; return float((v.x ^ (v.x >> 16u)) & 65535u) / 65535.; }
void main() {
  vec3 o3; if (t == 0.) o3 = look(A, p);
  else {                                                                     // find what is here at t and fetch it from both frames
    vec2 q = p; for (int i = 0; i < 2; i++) q = p - (t - .5) * group(near(q)).xy / 16. / size.xy;
    int k = near(q), lead = k; vec4 g = group(k);
    if (g.w > .99) o3 = mixed(look(A, p - t * g.xy / 16. / size.xy), look(B, p + (1. - t) * g.xy / 16. / size.xy), g.z);
    else {                                                                   // an edge: things move differently here. What fits best is shown, what fits nearly as well is mixed in
      vec4 f[4], s = vec4(0); float n[4], best = 9.;
      for (int j = 0; j < ${/Windows/.test(navigator.userAgent) ? 'four' : 4}; j++) { n[j] = 0.; bool first = true; for (int i = 0; i < 4; i++) { float l = like(i, j); n[j] += l; if (l > 0. && i < j) first = false; } if (!first) { n[j] = 0.; continue; } vec4 h = group(j); f[j] = fit(h); if (f[j].w < best) { best = f[j].w; lead = j; g = h; } }
      vec3 hit = mixed(look(A, p - t * g.xy / 16. / size.xy), look(B, p + (1. - t) * g.xy / 16. / size.xy), g.z); for (int j = 0; j < 4; j++) if (n[j] > 0.) s += exp((best - f[j].w) / .03) * vec4(j == lead ? hit : f[j].rgb, 1);
      o3 = s.rgb / s.w;
    }
    vec3 z = texture(Z, p * size.xy / 16. / vec2(textureSize(Z, 0))).rgb;
    if (z.b > 0.) { vec2 m = (z.rg - .5) * .25 * vec2(1, size.x / size.y), a = p - t * m, b = p + (1. - t) * m; o3 = mix(o3, mix(look(A, a), look(B, b), a != clamp(a, 0., 1.) ? 1. : b != clamp(b, 0., 1.) ? 0. : smoothstep(.3, .7, t)), z.b); }
  }
  vec2 e = p * size.xy / 16. / vec2(textureSize(C, 0)); vec4 x = texture(C, e), y = texture(D, e); x *= vec4(vec3(x.a * (1. - t)), 1. - t); y *= vec4(vec3(y.a * t), t); x += y; y.rgb = abs(o3 - x.rgb / max(x.a, .01)) * 255.;           // flat places come from the small twins, where they have no steps
  o3 = mix(o3, x.rgb / max(x.a, .01), x.a * (1. - smoothstep(1.25, 2.5, max(y.r, max(y.g, y.b))))); o3 = (pure * vec4(o3, 1)).rgb; if (still > 0.) o3 = mix(o3, texture(R, p).rgb, still);
  uvec2 g = uvec2(gl_FragCoord.xy); o = vec4(o3 + (rnd(g) + rnd(g + 7919u) - 1.) * .01, 1);          // a trace of grain hides banding; it depends on the place only
}`;
const SAME = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// requestAnimationFrame at full speed. Safari calls a page inside another page only 30 times a second until the reader has tapped, and scrolling doesn't count. Its resize observer is not slowed down: a dot that changes its size after every picture wakes it for the next one. Everywhere else this is requestAnimationFrame itself.
let jobs = [],
  beat = 0,
  wake = null,
  served = false;
function run(now) {
  const all = jobs;
  jobs = [];
  for (const f of all)
    try {
      f(now);
    } catch (e) {
      reportError(e);
    }
}
export function nextFrame(f) {
  jobs.push(f);
  beat ||= requestAnimationFrame((t) => {
    beat = 0;
    served = true;
    run(t);
  });
  if (jobs.length > 1 || self === top || navigator.userActivation?.hasBeenActive) return;
  if (!wake) {
    const dot = document.createElement('i'),
      line = new MessageChannel();
    let big = false;
    dot.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none';
    document.documentElement.append(dot);
    line.port1.onmessage = () => {
      served = false;
      big = !big;
      dot.style.height = big ? '2px' : '1px';
    };
    new ResizeObserver(() => {
      if (!served) run(performance.now());
    }).observe(dot);
    wake = () => line.port2.postMessage(0);
  }
  wake();
}

async function light() {
  // can this device play AV1 with ease? A computer reckons it out, a phone needs a chip for it
  const codec = 'av01.0.12M.08',
    width = 1088,
    height = 2448;
  try {
    if (!(await VideoDecoder.isConfigSupported({ codec, codedWidth: width, codedHeight: height })).supported) return false;
    if (!matchMedia('(pointer: coarse)').matches) return true;
    const can = await navigator.mediaCapabilities.decodingInfo({
      type: 'file',
      video: { contentType: `video/mp4; codecs="${codec}"`, width, height, bitrate: 4e6, framerate: 60 },
    });
    return can.supported && can.powerEfficient;
  } catch {
    return false;
  }
}
const empty = (canvas, gl) => {
  canvas.width = canvas.height = 1;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}; // first one pixel, then lost: Safari keeps the drawing buffers of a lost context until the canvas itself is swept away
export async function film(canvas, folder, { av1, ...options } = {}) {
  if (!self.VideoDecoder || !self.EncodedVideoChunk) return null;
  const root = new URL(folder.replace(/\/?$/, '/'), document.baseURI),
    chip = {};
  const f =
    (av1 && (await light()) && (await play(canvas, new URL('av1/', root), root, options, chip))) ||
    (await play(canvas, root, root, options, chip));
  if (!f && chip.gl) empty(canvas, chip.gl);
  return f; // no film: the graphics memory goes back at once. Only here at the end, because both sets draw on the same canvas and a context that was given back never comes again
}
const often = 250,
  PATIENCE = 32,
  soonOr = (x) => {
    let id,
      n = 0;
    return Promise.race([
      x,
      new Promise((_, no) => {
        id = setInterval(() => {
          if (!document.hidden && ++n > PATIENCE) no('silence');
        }, often);
      }),
    ]).finally(() => clearInterval(id));
  },
  never = (e) => e >= 400 && e < 500 && ![408, 425, 429].includes(e); // 8 seconds of silence, counted only while the page is seen and awake. never: asking again won't help

async function play(canvas, root, main, { at: begin = 0, max = 3e6, onready, wide = false, pictures, ease = false }, used) {
  const start0 = new AbortController(),
    early = begin < 1 ? fetch(new URL('0.mp4', root), { signal: start0.signal }) : Promise.reject('elsewhere'),
    no = () => {
      start0.abort();
      return null;
    };
  let meta;
  early.catch(() => {}); // the first piece sets out together with film.json
  const setup = (m) => ({
    codec: m.codec,
    codedWidth: m.width,
    codedHeight: m.codedHeight,
    optimizeForLatency: true,
    ...(m.description && { description: Uint8Array.from(atob(m.description), (c) => c.charCodeAt(0)) }),
  });
  try {
    for (let i = 0; !meta; i++)
      try {
        const r = await soonOr(fetch(new URL('film.json', root), { cache: 'no-cache' }));
        if (!r.ok) throw r.status;
        meta = await soonOr(r.json());
      } catch (e) {
        if (i > 2 || never(e) || e === 'silence') return no();
        await sleep(300 * 2 ** i);
      }
    if (!(meta.format >= 2 && meta.format <= 5)) {
      console.warn(`film: ${root} has a format that this player does not know.`);
      return no();
    }
    if (!(await VideoDecoder.isConfigSupported(setup(meta))).supported) return no();
  } catch {
    return no();
  }
  const gl = (used.gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  }));
  if (!gl) return no();
  const chip = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER));
  if (/swiftshader|basic render|llvmpipe|software/i.test(chip) && !navigator.webdriver) return no(); // no graphics chip: the processor would draw, and the page would stand still for seconds (tests draw like that too, they get the film)
  if (/PowerVR (?!D)|Mali-(T\d|G3\d|G5[127]\b)|Adreno \(TM\) ([345]|6[01])\d/.test(chip))
    max = Math.min(max, /Rogue/.test(chip) ? 7e5 : 1.3e6); // weak chips of cheap phones draw fewer pixels, so that the film stays fluent
  const N = meta.frames,
    fw = meta.width,
    fh = meta.height,
    tracks = [];
  let big,
    small = null,
    on; // big: the film. small: the whole of it once more, tiny and blurred, for places whose sharp pictures aren't loaded yet. on: whose picture is on the screen
  let want = clamp(begin || 0, 0, N - 1),
    dir = 1,
    lean = 1,
    turn = 0,
    speed = 0,
    moved = 0,
    stood = 0,
    shown = -1,
    last = '',
    closed = false,
    lost = false,
    first = null,
    slowest = 0,
    soonId = 0,
    fx = 0.5,
    fy = 0.5,
    waiting = [],
    melt = 0,
    calm = 0,
    hush = 0,
    mute = 0,
    origin = 0,
    reach = 0,
    alone = false;

  // ---- the graphics chip ------------------------------------------------------------------------------------------------------------------
  let show,
    unpack,
    patch,
    sieve,
    spread,
    doubt,
    region,
    gear = [],
    box,
    serial = 0;
  function program(frag) {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, frag],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getProgramInfoLog(p));
    const u = { p };
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name;
      u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
    }
    gl.useProgram(p);
    ['A', 'B', 'M', 'R', 'C', 'D', 'Z'].forEach((n, i) => u[n] && gl.uniform1i(u[n], i));
    gl.uniform4f(u.view, 0, 0, 1, 1);
    if (u.four) gl.uniform1i(u.four, 4);
    return u;
  }
  function texture(kind, w, h, smooth = gl.LINEAR) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function start() {
    last = '';
    box = gl.createFramebuffer();
    [show, unpack, patch, sieve, spread, doubt, region] = gear = [SHOW, UNPACK, PATCH, SIEVE, SPREAD, DOUBT, REGION].map(program);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    tracks.forEach((t) => t.reset());
    if (wide && 'drawingBufferColorSpace' in gl && matchMedia('(color-gamut: p3)').matches) gl.drawingBufferColorSpace = 'display-p3';
  }
  const paint = () => gl.drawArrays(gl.TRIANGLES, 0, 3),
    bind = (unit, t) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    };
  function into(target, w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target && box);
    if (target) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, w, h);
  }
  function solve(rows, y) {
    // least squares, four unknowns
    const a = [0, 1, 2, 3].map((i) =>
      [0, 1, 2, 3]
        .map((j) => rows.reduce((s, r) => s + r[i] * r[j], i === j ? 1e-6 : 0))
        .concat(rows.reduce((s, r, k) => s + r[i] * y[k], 0)),
    );
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        if (j !== i) {
          const q = a[j][i] / a[i][i];
          for (let k = i; k < 5; k++) a[j][k] -= q * a[i][k];
        }
    return a.map((r, i) => r[4] / r[i]);
  }

  // ---- one film: its pieces, its decoder, its pictures on the graphics chip. The small one holds every so many-th picture ------------------------------
  function track(meta, root, pictures) {
    const n = meta.frames,
      W = meta.width,
      H = meta.height,
      [PW, PH] = meta.panel,
      size = [W, H, H / meta.codedHeight],
      FW = Math.ceil(W / 16),
      FH = Math.ceil(H / 16),
      config = setup(meta),
      list = meta.at,
      every = meta.every || 1,
      end = Math.floor((N - 1) / every);
    const place = (t) => {
      // moment of the film -> number in this track: every so many-th picture, or those that the list names
      if (!list) return t <= end * every ? t / every : end + (t - end * every) / (N - 1 - end * every);
      let a = 0,
        b = n - 1;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (list[m] <= t) a = m;
        else b = m;
      }
      return a + (t - list[a]) / (list[b] - list[a]);
    };
    const rows = meta.index || Array(n),
      home = new Uint16Array(n),
      have = new Map(),
      flying = new Map(),
      names = new Map(); // rows: of every picture its piece, where it lies in it, how long it is, is it a key, and the numbers of its motion. names: which picture a packet is, packets are counted because some decoders lose their way when time runs backwards. home: its piece. have: what is on the chip. flying: what the decoder is working on and since when
    if (meta.first) meta.files.forEach((_, i) => home.fill(i, meta.first[i], meta.first[i + 1]));
    else
      rows.forEach((r, k) => {
        home[k] = r[0];
      });
    let slots = [],
      half = null,
      cells = null,
      via = null,
      pure = SAME,
      colour = '',
      decoder = null,
      fed = -9,
      count = 0,
      failed = 0,
      bad = 0,
      push = 0,
      kept = 0,
      emptying = false,
      pace = 9,
      came = 0,
      late = 25; // kept: how many pictures the decoder sits on until it gets more, pace: ms per picture, late: ms from asking to having
    const files = meta.files
        .slice(0, meta.first ? meta.first.length - 1 : undefined)
        .map((size, i) => ({ i, size, data: null, got: 0, stop: null, tries: 0, after: 0 })),
      here = (k) => rows[k] && files[home[k]].got >= rows[k][1] + rows[k][2],
      both = (f, x) => f(Math.floor(x)) && f(Math.ceil(x)); // here: are the bytes of picture k here?
    const drop = (s) => [s.tex, s.map, s.calm, s.soft].forEach((t) => gl.deleteTexture(t)),
      use = (u) => {
        gl.useProgram(u.p);
        gl.uniform3fv(u.size, size);
        gl.uniformMatrix4fv(u.pure, false, pure);
      };
    const aim = () => place(clamp(want + (performance.now() - moved < 60 ? speed * late : 0), 0, N - 1)); // where the reader will be when a picture asked for now is ready
    const need = (k) => {
      const d = (k - aim()) * lean,
        s = on === t ? place(shown) : -9;
      return k === Math.floor(s) || k === Math.ceil(s) || Math.abs(k - place(want)) < 1 ? -1 : d >= 0 ? d : -d * 1.6;
    }; // small = needed now
    function upload(tex, frame) {
      if (via) {
        via.getContext('2d', { willReadFrequently: true }).drawImage(frame, 0, 0);
        frame = via;
      } // in memory: from a canvas on the graphics chip WebKit hands over torn pictures
      bind(0, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
    }
    function keep(k, frame) {
      // a decoded picture goes to the graphics chip at once, in place of the least useful one
      let s = null;
      half ||= texture(gl.RGB10_A2, FW, FH);
      cells ||= texture(gl.RGBA16I, FW, FH, gl.NEAREST);
      if (slots.length < pictures)
        slots.push(
          (s = {
            tex: texture(),
            map: texture(gl.RGBA16I, PW, PH, gl.NEAREST),
            calm: texture(gl.RGB10_A2, FW, FH),
            soft: texture(gl.RGB10_A2, FW, FH),
          }),
        );
      else {
        let far = -1,
          c = need(k) - 0.5;
        for (const n of have.keys())
          if (need(n) > c) {
            c = need(n);
            far = n;
          }
        if (far < 0) return;
        s = have.get(far);
        have.delete(far);
      }
      try {
        if (colour) upload(s.tex, frame);
        else judge(s.tex, frame);
      } catch (e) {
        colour = '';
        slots.splice(slots.indexOf(s), 1);
        drop(s);
        throw e;
      } // the place is given back, the next picture finds a new way in
      const r = rows[k],
        pass = (u, from, to, w, h) => {
          bind(0, from);
          into(to, w, h);
          paint();
        };
      use(unpack);
      gl.uniform3i(unpack.strip, PW, PH, meta.strip);
      gl.uniform2fv(unpack.curve, r[4]);
      gl.uniform2fv(unpack.fit, r[5]);
      pass(unpack, s.tex, s.map, PW, PH);
      use(sieve);
      pass(sieve, s.tex, half, FW, FH);
      use(spread);
      pass(spread, half, s.calm, FW, FH);
      into(null);
      s.id = ++serial;
      s.next = 0;
      have.set(k, s);
    }
    // true colours: every picture carries twelve patches whose colours are known; one tiny read-back tells what this browser made of them
    function judge(tex, frame) {
      via = null;
      const read = () => {
        const t = texture(gl.RGBA8, 12, 1),
          px = new Uint8Array(48);
        try {
          upload(tex, frame);
        } catch (e) {
          bind(0, tex);
          if (via) {
            gl.deleteTexture(t);
            throw e;
          }
        }
        gl.useProgram(patch.p);
        gl.uniform3iv(patch.paint, meta.paint || [32, meta.strip + PH + 8, 64]);
        into(t, 12, 1);
        paint();
        gl.readPixels(0, 0, 12, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        into(null);
        gl.deleteTexture(t);
        const got = [...Array(12)].map((_, i) => [px[4 * i], px[4 * i + 1], px[4 * i + 2]]),
          off = (m) =>
            Math.max(
              ...got.flatMap((g, i) =>
                meta.patches[i].map((w, c) => Math.abs(w - (m ? g[0] * m[c] + g[1] * m[4 + c] + g[2] * m[8 + c] + 255 * m[12 + c] : g[c]))),
              ),
            );
        const m = SAME.slice();
        for (let c = 0; c < 3; c++)
          solve(
            got.map((g) => [g[0], g[1], g[2], 255]),
            meta.patches.map((w) => w[c]),
          ).forEach((x, i) => {
            m[4 * i + c] = x;
          });
        return { plain: off(), mended: off(m), m };
      };
      let r = read();
      colour = 'direct';
      pure = SAME;
      if (r.plain > 2 && !(r.mended <= 3)) {
        via = Object.assign(document.createElement('canvas'), { width: W, height: meta.codedHeight });
        const s = read();
        if (Math.min(s.plain, s.mended || 999) < Math.min(r.plain, r.mended || 999)) {
          r = s;
          colour = 'canvas';
        } else {
          via = null;
          upload(tex, frame);
        }
      }
      colour += `, off by ${r.plain.toFixed(0)}`;
      if (r.plain > 2) {
        if (!(r.mended < 12)) throw new Error('no true picture');
        pure = r.m;
        colour += `, mended to ${r.mended.toFixed(1)}`;
      }
    }
    function put(s, f = 1) {
      // the moment s on the canvas. f < 1: blended over what is there
      const x = place(s),
        i = Math.floor(x),
        a = have.get(i),
        b = have.get(i + 1) || a,
        cw = canvas.width,
        ch = canvas.height,
        k = Math.max(cw / fw, ch / fh),
        vw = cw / fw / k,
        vh = ch / fh / k;
      [a.tex, b.tex, a.map, sharp.tex || a.tex, a.calm, b.calm, a.soft].forEach((x, i) => bind(i, x));
      if (x > i && a.next !== b.id) {
        a.next = b.id;
        use(doubt);
        into(cells, FW, FH);
        paint();
        use(region);
        bind(2, cells);
        into(a.soft, FW, FH);
        paint();
        bind(2, a.map);
      } // once for every two neighbours
      into(null, cw, ch);
      use(show);
      gl.uniform4f(show.view, (1 - vw) * fx, (1 - vh) * fy, vw, vh);
      gl.uniform1f(show.t, x - i);
      gl.uniform1f(show.still, sharp.fade);
      if (f < 1) {
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, f);
      }
      paint();
      gl.disable(gl.BLEND);
    }

    // decoding
    function open() {
      fed = -9;
      flying.clear();
      emptying = false;
      came = 0;
      push = clearTimeout(push) || 0;
      const d = (decoder = new VideoDecoder({
        output(frame) {
          const n = Math.round(frame.timestamp / 1000),
            k = names.get(n),
            now = performance.now(),
            due = d === decoder && flying.has(k);
          names.delete(n);
          if (due) {
            late += (Math.min(150, now - flying.get(k)) - late) * 0.15;
            flying.delete(k);
            push = clearTimeout(push) || 0;
            if (came) pace += (Math.min(60, now - came) - pace) * 0.2;
            came = flying.size > kept ? now : 0;
          }
          try {
            if (due && !closed && !lost && !have.has(k)) {
              keep(k, frame);
              failed = 0;
              if (t === big && Math.abs(k - want) < 1) first?.(true);
              if (waiting.length) draw();
              else if (shown !== want || on !== big) soon();
            }
          } catch (e) {
            if (!gl.isContextLost() && now - (bad ||= now) > 1200) {
              console.warn('film:', e);
              if (t === big) first?.(false);
            }
          } finally {
            frame.close();
          } // due: some decoders mix up the numbers when they are emptied, what wasn't asked for is not taken. One black picture at the start happens, a second of them means no
          pump();
        },
        error(e) {
          gone(d, e);
        },
      }));
      d.configure(config);
    }
    function gone(d, e) {
      // happens after a long stay in another app: start again
      if (d !== decoder) return;
      decoder = null;
      flying.clear();
      if (d.state !== 'closed') d.close();
      if (++failed > 4) {
        if (t === big) first?.(false);
        console.warn('film:', e);
        if (t === small) return;
      }
      setTimeout(
        () => {
          if (!closed && !decoder && !document.hidden) {
            open();
            pump();
          }
        },
        Math.min(2000, 80 * failed ** 2),
      );
    }
    const keyOf = (k) => {
      if (meta.first) return k - ((k - meta.first[home[k]]) % meta.gop);
      while (!rows[k][3]) k--;
      return k;
    };
    function next() {
      // which picture the decoder should get now, -1: none
      const back = pictures - 2,
        ahead = Math.ceil(back * 0.62),
        x = aim(),
        lo = clamp(Math.floor(x) - (lean > 0 ? back - ahead : ahead), 0, n - 1),
        hi = clamp(Math.ceil(x) + (lean > 0 ? ahead : back - ahead), 0, n - 1);
      let pick = -1,
        c = Infinity,
        gaps = 0;
      for (let k = lo; k <= hi; k++)
        if (!have.has(k) && !flying.has(k) && here(k)) {
          const d = Math.abs(k - x) < 1 ? -1 : need(k);
          gaps++;
          if (d < c) {
            c = d;
            pick = k;
          }
        }
      if (pick < 0 || [...have.keys(), ...flying.keys()].filter((k) => need(k) < c + 0.5).length >= pictures) return -1; // all the places are taken by better ones
      const key = keyOf(pick);
      return fed >= key && fed < pick
        ? fed + 1
        : pick - key < gaps || gaps > 6 || performance.now() - stood > 250 || c < 3 + Math.abs(speed) * pace * meta.gop
          ? key
          : -1; // a new start costs a whole group: only for several pictures at once, at rest, or when it is urgent
    }
    function pump() {
      if (lost || closed || emptying || (t === small && on !== small && big.loaded(want) && big.loaded(big.aim()))) return;
      if (!decoder) {
        if (failed || t === big) return;
        open();
      } // the small film works only where the big one has nothing yet
      while (flying.size < kept + clamp(50 / pace, 2, 6)) {
        // about 50 ms of work at a time: enough to keep the decoder busy, little enough to turn round at once
        const k = next();
        if (k < 0) break;
        const [f, at, len, key] = rows[k];
        try {
          decoder.decode(
            new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: ++count * 1000, data: files[f].data.subarray(at, at + len) }),
          );
        } catch (e) {
          return gone(decoder, e);
        }
        fed = k;
        names.set(count, k);
        flying.set(k, performance.now()); // a phone may close it while the page sleeps, without a word
      }
      if (flying.size)
        push ||= setTimeout(
          () => {
            push = setTimeout(() => {
              // nothing has come for a while, not even right after a page that was busy: a decoder that sits on its pictures. It is emptied, and from now on gets as many more at a time
              push = 0;
              const d = decoder,
                n = flying.size,
                t0 = performance.now();
              if (!d || !n) return;
              fed = -9;
              emptying = true;
              const dead = setTimeout(gone, 5000, d, 'silent decoder');
              d.flush()
                .finally(() => clearTimeout(dead))
                .then(
                  () => {
                    if (d !== decoder) return;
                    if (performance.now() - t0 < 50) kept = Math.min(16, Math.max(kept, n - flying.size));
                    emptying = false;
                    flying.clear();
                    pump();
                  },
                  (e) => gone(d, e),
                );
            }, 50);
          },
          clamp(pace * 20, 400, 1200),
        );
    }

    // reading
    function table(f) {
      // in front of a piece: how long each of its pictures is and how its motion is to be read
      const v = new DataView(f.data.buffer),
        k0 = meta.first[f.i],
        n = meta.first[f.i + 1] - k0,
        all = [];
      let i = f.got > 4 && v.getUint32(0);
      if (!i || f.got < i + 16 + 32 * n) return;
      const box = v.getUint32(i);
      let at = v.getUint32(i + 12, true);
      i += 16;
      for (let k = 0; k < n; k++, i += 32) {
        const long = v.getUint32(i, true),
          q = [...new Int16Array(f.data.buffer, i + 4, 14)];
        all.push([f.i, at, long, k % meta.gop === 0, q.slice(0, 2).map((x) => x / 4096), q.slice(2).map((x) => x / 16)]);
        at += long;
      }
      if (box !== 16 + 32 * n || at !== f.size) {
        f.got = 0;
        throw 'another film';
      }
      all.forEach((r, k) => {
        rows[k0 + k] = r;
      }); // a piece of an older film, from the browser's memory: asked for again
    }
    async function read(f, signal) {
      // a piece is of use from its first bytes on, long before all of it is here. A line that says nothing for a while is dropped and asked again
      const r = await soonOr(
        signal === start0.signal
          ? early
          : fetch(new URL(meta.file || f.i + '.mp4', root), { signal, cache: f.tries ? 'reload' : 'default' }),
      );
      if (!r.ok) throw r.status;
      const data = (f.data ||= new Uint8Array(f.size)),
        from = r.body.getReader();
      let at = 0;
      for (;;) {
        const { done, value } = await soonOr(from.read());
        if (done) break;
        if (at + value.length > f.size || (!at && value.length > 7 && String.fromCharCode(...value.subarray(4, 8)) !== 'ftyp'))
          throw 'not a film';
        data.set(value, at);
        at += value.length;
        hush = 0;
        if (at > f.got) {
          f.got = at;
          if (!rows[meta.first?.[f.i]] && meta.first) table(f);
          pump();
          if (alone && big.loaded(want)) load();
        }
      }
      if (at < f.size) throw 'cut off';
    }
    const t = {
      files,
      read,
      pump,
      put,
      aim,
      have,
      at: (s = want) => home[Math.floor(place(s))],
      exact: (s) => both((k) => have.has(k), place(s)),
      loaded: (s) => both(here, place(s)),
      again() {
        failed = 0;
        fed = -9;
        colour = '';
        if (!decoder && t === big) open();
        pump();
      },
      reset() {
        have.clear();
        slots = [];
        half = cells = null;
        fed = -9;
        colour = '';
        pump();
      },
      close() {
        clearTimeout(push);
        for (const f of files) f.stop?.abort();
        if (decoder?.state !== 'closed') decoder?.close();
        decoder = null;
        slots.forEach(drop);
        gl.deleteTexture(half);
        gl.deleteTexture(cells);
        have.clear();
      },
      get state() {
        return { queue: flying.size, pace, pictures: have.size, colour };
      },
    };
    tracks.push(t);
    return t;
  }

  // ---- drawing ------------------------------------------------------------------------------------------------------------------------------
  function best() {
    // whose picture, and of which moment: the wanted one if it is here, blurred where the sharp one isn't loaded, else the nearest the reader is coming from: never a step against the thumb
    const blur = small?.exact(want);
    if (big.exact(want) && (on !== small || !blur || performance.now() - stood > 100 || big.loaded(clamp(want + 9 * lean, 0, N - 1))))
      return [big, want];
    if (blur && (on === small || !big.loaded(want))) return [small, want];
    let b = shown,
      d = shown < 0 ? Infinity : (want - shown) * dir;
    for (const k of big.have.keys()) {
      const x = (want - k) * dir;
      if ((x >= 0 && x < d) || (shown < 0 && -x < d)) {
        b = k;
        d = Math.abs(x);
      }
    }
    return [b === shown ? on : big, b];
  }
  function draw() {
    if (lost || closed) return N;
    const [t, s] = best(),
      now = performance.now();
    if (s < 0 || !t.exact(s)) return s < 0 ? N : Math.abs(want - s);
    if (t !== on) {
      melt = on === small && small?.exact(s) ? now : 0;
      on = t;
    }
    const f = melt ? clamp((now - melt) / 160, 0.01, 1) : 1,
      id = [t === small, s, canvas.width, canvas.height, fx, fy, sharp.fade, f].join();
    if (f === 1) melt = 0; // the sharp picture comes softly over the blurred one
    if (id !== last) {
      if (f < 1 && small.exact(s)) {
        small.put(s);
        t.put(s, f);
      } else t.put(s);
      shown = s;
      last = id;
      slowest = Math.max(slowest, performance.now() - now);
      if (onready) {
        queueMicrotask(onready);
        onready = null;
      }
    }
    if (f < 1) soon();
    else if (t === small) {
      if (big.exact(want)) {
        clearTimeout(calm);
        calm = setTimeout(soon, 110);
      }
    } else if (s === want) rest();
    return Math.max(Math.abs(want - s), t === small || f < 1 ? 0.1 : 0);
  }
  const soon = () => {
    if (!soonId) {
      soonId = 1;
      nextFrame(() => {
        soonId = 0;
        draw();
      });
    }
  };
  let quick = 1,
    before = 1,
    trial = 0,
    asked = 0,
    beat = 16,
    beats = 0,
    risen = false,
    runs = 0; // quick: share of the pixels that a slow chip draws while the film moves. runs: the timer that ends when it stands
  const share = (q) => {
    before = quick;
    quick = q;
    beats = 0;
    if (runs) measure();
  };
  function pulse() {
    // how fast the page asks for one picture after the other, also for the same one: slow hands are not a slow chip
    const now = performance.now(),
      gap = now - asked;
    asked = now;
    if (!ease || gap > 250) return;
    beat += (gap - beat) * 0.08;
    if (++beats < 46) return;
    if (trial) {
      const slow = beat > trial * 0.85;
      trial = 0;
      beats = 0;
      if (slow) {
        share(before);
        ease = false;
      }
    } // 45 in a row slower than 37 a second: does it go faster with fewer pixels? If not (a computer that saves power), it stays as it was
    else if (beat > 27 && quick > 0.35) {
      trial = beat;
      share(quick * 0.64);
      if (risen) risen = null;
    } else if (quick < 1 && beat < 21 && beats > 240 && risen !== null) {
      share(Math.min(1, quick / 0.64));
      risen = true;
    } // four good seconds: the computer was only busy for a while, the pixels come back. A step that was too much is not tried again
  }
  function measure() {
    // drawing buffer: css size x device pixels, never more than max
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const full = Math.min(devicePixelRatio || 1, Math.sqrt(max / (w * h))),
      q = runs ? Math.max(full * Math.sqrt(quick), Math.min(full, Math.sqrt(Math.min(7.8e5 / (w * h), 0.5)))) : full,
      cw = Math.round(w * q),
      ch = Math.round(h * q);
    if (cw !== canvas.width || ch !== canvas.height) {
      canvas.width = cw;
      canvas.height = ch;
      draw();
    }
  }

  // ---- sharp stills: some frames have one; it fades in when the reader rests there and goes as soon as the film moves -----------------------------------
  const stills = new Map((meta.rest || []).map((k) => [k, null])),
    sharp = { tex: null, fade: 0, timer: 0, none: -1 },
    name = (k) => new URL(`still-${String(meta.still?.[meta.rest.indexOf(k)] ?? k).padStart(4, '0')}.webp`, main);
  const fetchStill = (k) => {
    if (stills.get(k)) return stills.get(k);
    const p = soonOr(fetch(name(k)))
      .then((r) => {
        if (!r.ok) throw r.status;
        return soonOr(r.blob());
      })
      .then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' }))
      .catch((e) => {
        if (!never(e))
          setTimeout(() => {
            if (stills.get(k) !== p) return;
            stills.set(k, null);
            if (sharp.none === k) {
              sharp.none = -1;
              sharp.timer = 0;
              soon();
            }
          }, 4000);
        return null;
      });
    stills.set(k, p);
    return p;
  };
  const answer = () => waiting.splice(0).forEach((done) => done());
  function rest() {
    if (stills.has(want) && !sharp.fade && sharp.none !== want) {
      if (waiting.length) return raise(want, 0);
      sharp.timer ||= setTimeout(raise, 150, want, 120);
      return;
    }
    if (!sharp.fade || sharp.fade === 1) {
      answer();
    }
  }
  async function raise(k, ms) {
    const image = await fetchStill(k),
      t0 = performance.now();
    if (closed || lost || want !== k || shown !== k || on !== big || sharp.fade) return;
    if (!image) {
      sharp.none = k;
      return rest();
    }
    if (sharp.tex) gl.deleteTexture(sharp.tex);
    bind(3, (sharp.tex = texture()));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    const step = () => {
      if (want !== k || !sharp.tex) return;
      sharp.fade = ms ? clamp((performance.now() - t0) / ms, 0.01, 1) : 1;
      draw();
      if (sharp.fade < 1) nextFrame(step);
    };
    step();
  }
  function leave() {
    // the film moves: drop the still, get the next one ready (not when only flying past), forget those far away
    clearTimeout(sharp.timer);
    sharp.timer = 0;
    sharp.fade = 0;
    sharp.none = -1;
    for (const [k, image] of stills)
      if (Math.abs(k - want) < 8) {
        if (Math.abs(speed) < 0.05 && big.loaded(k)) fetchStill(k);
      } else if (image && Math.abs(k - want) > 24) {
        stills.set(k, null);
        image.then((i) => i?.close());
      }
  }

  // ---- loading: the first two pieces, the small film, then outwards from the reader, three at a time. Who only looks at the beginning loads eight pieces, who travels loads further and further ahead
  function load() {
    if (closed) return;
    const at = big.at(),
      now = performance.now(),
      drop = (x) => {
        x.f.stop.abort();
        x.f.stop = null;
      };
    reach = Math.max(reach, 8 + 3 * (begin < 1 ? Math.max(0, at - origin) : Math.abs(at - origin)));
    const todo = tracks
      .flatMap((t) =>
        t.files
          .filter((f) => f.got < f.size && f.after <= now && (t === small || Math.abs(f.i - at) <= reach))
          .map((f) => {
            const d = Math.abs(f.i - t.at());
            return {
              f,
              t,
              far:
                t === small ? (begin < 1 ? -5 : 0.4) + d * 0.01 : f.i < 2 && !at ? f.i - 9 : d + (Math.sign(f.i - at) === lean ? 0 : 0.5),
            };
          }),
      )
      .sort((a, b) => a.far - b.far);
    alone = !big.loaded(want) && big.files[at].after <= now;
    if (alone) for (const x of todo) if (x.f.stop && x.far > 2) drop(x);
    const busy = todo.filter((x) => x.f.stop); // the bytes for the reader's own place are missing: its piece gets the whole line
    for (const { f, t, far } of todo.slice(0, !alone ? 3 : todo[0]?.t === small && small.loaded(want) ? 2 : 1)) {
      if (f.stop) continue;
      if (busy.length >= 3) {
        const x = busy.pop();
        if (x.far < far + 3) return;
        drop(x);
      } // what is far away can wait
      const stop = (f.stop = t === small || f.i || f.tries || begin >= 1 || start0.signal.aborted ? new AbortController() : start0);
      busy.unshift({ f, far });
      t.read(f, stop.signal).then(
        () => {
          f.stop = null;
          f.tries = 0;
          t.pump();
          load();
        },
        (e) => {
          if (f.stop !== stop) return;
          stop.abort();
          f.stop = null;
          if (t === big && (never(e) || (e === 'another film' && f.tries > 1))) first?.(false);
          const wait = Math.min(8000, 400 * 2 ** f.tries++);
          f.after = never(e) && t === small ? Infinity : performance.now() + wait - 5;
          setTimeout(load, wait);
        },
      );
    }
  }
  function go(t, d) {
    t = clamp(t, 0, N - 1);
    if (t !== t) t = want;
    d = Math.sign(d || t - want);
    if (d) dir = d;
    if ((t - turn) * lean > 0) turn = t;
    else if (Math.abs(t - turn) >= 1) {
      lean = -lean;
      turn = t;
    }
    const now = performance.now(),
      dt = now - moved;
    speed = dt < 100 && t !== want && Math.abs(t - want) < 40 ? speed * 0.5 + (0.5 * (t - want)) / Math.max(dt, 4) : 0;
    moved = now;
    if (t !== want) {
      if (quick < 1) {
        const first_ = !runs;
        clearTimeout(runs);
        runs = setTimeout(() => {
          runs = 0;
          if (!closed) measure();
        }, 160);
        if (first_) measure();
      }
      const from = big.at();
      want = t;
      stood = now;
      leave();
      if (big.at() !== from) load();
    }
    tracks.forEach((t) => t.pump());
  }

  // ---- life ---------------------------------------------------------------------------------------------------------------------------------
  const watch = new ResizeObserver(measure),
    again = (e) => {
      if (document.hidden || e.persisted === false) return;
      last = '';
      sharp.none = -1;
      sharp.timer = clearTimeout(sharp.timer) || 0;
      for (const t of tracks) {
        for (const f of t.files) f.after = 0;
        t.again();
      }
      load();
      soon();
    };
  const events = [
    [
      canvas,
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        lost = true;
        shown = -1;
        tracks.forEach((t) => t.have.clear());
        sharp.tex = null;
        sharp.fade = 0;
        sharp.timer = clearTimeout(sharp.timer) || 0;
      },
    ],
    [
      canvas,
      'webglcontextrestored',
      () => {
        lost = false;
        start();
      },
    ],
    [document, 'visibilitychange', again],
    [self, 'pageshow', again],
    [self, 'online', again],
    [self, 'resize', measure],
  ];
  const player = {
    frames: N,
    marks: meta.marks || null,
    inner: meta.inner || null,
    whole: meta.whole || null,
    rest: [...stills.keys()],
    at(t) {
      pulse();
      go(t);
      return draw();
    },
    want(t, d) {
      moved = 0;
      go(t, d);
    },
    focus(x, y) {
      fx = x;
      fy = y;
      soon();
    },
    redraw() {
      last = '';
      return draw();
    },
    ready: (t) => big.exact(clamp(t, 0, N - 1)),
    loaded(a, b = a) {
      a = Math.floor(clamp(a, 0, N - 1));
      b = Math.ceil(clamp(b, 0, N - 1));
      const far = Math.max(Math.abs(big.at(a) - big.at()), Math.abs(big.at(b) - big.at()));
      if (far > reach) {
        reach = far;
        load();
      }
      while (a <= b) if (!big.loaded(a++)) return false;
      return true;
    }, // who asks for them gets them, however far away they are
    settle(t) {
      return new Promise((done) => {
        if (closed) return done();
        moved = 0;
        go(t);
        waiting.push(done);
        sharp.timer = clearTimeout(sharp.timer) || 0;
        draw();
      });
    },
    close(gone) {
      closed = true;
      answer();
      clearTimeout(runs);
      clearTimeout(sharp.timer);
      clearTimeout(calm);
      watch.disconnect();
      for (const [o, k, f] of events) o.removeEventListener(k, f);
      tracks.forEach((t) => t.close());
      gear.forEach((u) => gl.deleteProgram(u.p));
      gl.deleteFramebuffer(box);
      gl.deleteTexture(sharp.tex);
      for (const i of stills.values()) i?.then((b) => b?.close());
      if (gone) empty(canvas, gl);
    },
    get state() {
      return {
        want,
        shown,
        ...big.state,
        megabytes: tracks.reduce((s, t) => t.files.reduce((s, f) => s + f.got, s), 0) / 1e6,
        slowest,
        still: sharp.fade,
        codec: meta.codec.slice(0, 4),
        blurred: on === small,
        quick,
        beat: Math.round(beat * 10) / 10,
        loading: tracks.some((t) => t.files.some((f) => f.stop)),
      };
    },
  };
  try {
    big = track(meta, root, pictures || clamp(Math.floor(17e7 / (4 * meta.width * meta.codedHeight)), 14, 24));
    origin = big.at(begin < 1 ? meta.rest?.[0] : undefined);
    for (const [o, k, f] of events) o.addEventListener(k, f);
    load();
    start();
    measure();
    watch.observe(canvas);
    const ok = new Promise((done) => {
        first = done;
      }),
      quiet = setInterval(() => {
        if (document.hidden) return;
        mute = big.state.queue ? mute + 1 : 0;
        if (++hush > PATIENCE || mute > (root === main ? PATIENCE : 16)) first?.(false);
      }, often);
    big.again(); // a slow line may take its time, a silent one may not, and a silent decoder even less: there is the other set
    const fine = await ok;
    clearInterval(quiet);
    if (!fine) {
      player.close();
      return null;
    }
    first = null;
    leave();
    draw();
    if (meta.small) {
      small = track(meta.small, main, 14);
      load();
      if (!lost && big.exact(shown)) {
        big.put(shown);
        big.put(shown, 0);
      }
    }
    return player; // (the first drawing of this kind takes a while on some chips: now, before anything moves)
  } catch (e) {
    console.warn('film:', e);
    player.close();
    return null;
  }
}
