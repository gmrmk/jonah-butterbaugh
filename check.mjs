// Runnable check for the resume site: its words, its files and its safety rules.
// Usage: node check.mjs [folder]   (exit 0 = every rule holds, exit 1 = one line per failure)
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2] || dirname(fileURLToPath(import.meta.url)),
  at = (f) => join(root, f),
  fails = [],
  bad = (m) => fails.push(m);
const read = (f) => (existsSync(at(f)) ? readFileSync(at(f), 'utf8') : (bad(`missing file: ${f}`), ''));
const size = (f) => (existsSync(at(f)) ? statSync(at(f)).size : (bad(`missing file: ${f}`), 0));
const SITE = 'https://gmrmk.github.io/jonah-butterbaugh/',
  html = read('index.html');

// 1. Every text file that is served
const walk = (d) =>
  existsSync(at(d))
    ? readdirSync(at(d), { withFileTypes: true }).flatMap((e) =>
        e.name.startsWith('.') ? [] : e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)],
      )
    : [];
const files = walk('.')
    .map(normalize)
    .filter((f) => !/^(docs|node_modules|tools)\//.test(f)),
  served = files.filter((f) => /\.(html|css|js|json|svg|xml|txt|webmanifest)$/.test(f));
for (const f of served) {
  const t = read(f);
  if (/[\u2013\u2014]/.test(t)) bad(`${f}: contains an em or en dash`);
  if (/tel:|(\(\d{3}\)\s*|\b\d{3}[-. ])\d{3}[-. ]\d{4}\b/.test(t)) bad(`${f}: contains a phone number, the page stays without one`);
  if (/googletagmanager|google-analytics|plausible|segment\.com|hotjar|fonts\.(googleapis|gstatic)\.com/i.test(t))
    bad(`${f}: loads a tracker or a remote font`);
  if (
    /<script[^>]+src=["'](https?:)?\/\//i.test(t) ||
    /url\(\s*["']?(https?:)?\/\//i.test(t) ||
    /@import\s+["'(]\s*(url\()?["']?https?:/i.test(t) ||
    /(fetch|import)\(\s*["'`]https?:/.test(t)
  )
    bad(`${f}: loads something from another server`);
}

// 2. What the page has to say
const plain = html
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&nbsp;|&#160;/g, ' ')
  .replace(/&(rsquo|#39|apos);/g, "'")
  .replace(/\s+/g, ' ');
for (const s of [
  'Jonah Butterbaugh',
  'Account and Supplier Risk Investigator',
  'Expedia Group',
  'JPMorgan Chase',
  'TTEC for USAA',
  'July 2024 to now',
  'August 2022 to July 2024',
  'August 2021 to June 2022',
  'March 2018 to June 2021',
  'March 2015 to March 2018',
  'Gatekeeper',
  'Fraud Forensic Replay',
  'Stratum',
  'Certified Fraud Examiner (CFE) exam',
  'one business day',
  'Open to relocation',
  'jonah.m.butterbaugh@gmail.com',
])
  if (!plain.toLowerCase().includes(s.toLowerCase())) bad(`index.html: does not say "${s}"`);
const courses = [
  'How to Conduct a Phishing Email Investigation',
  'DSA Risk Assessment and Mitigation for Platform Operators',
  'GDPR Compliance: Essential Training',
  'Claude Code in Action',
  'Mastering AI-Assisted Development',
].map((c) => plain.indexOf(c));
if (courses.some((v, i) => v < 0 || (i && v < courses[i - 1]))) bad('index.html: a course is missing or out of order');
for (const s of [
  'linkedin.com/in/jonah-butterbaugh-2288033b1',
  'https://github.com/gmrmk',
  'https://gmrmk.github.io/mythos-gatekeeper/',
  'https://gmrmk.github.io/fraud-forensic-replay/',
  'https://gmrmk.github.io/stratum/',
  'Jonah_Butterbaugh_Resume.pdf',
  'mailto:jonah.m.butterbaugh@gmail.com',
])
  if (!html.includes(s)) bad(`index.html: no link to ${s}`);

// 3. How the page is built
for (const s of [
  '<main',
  'lang="en"',
  'aria-hidden="true"',
  'name="viewport"',
  'rel="canonical"',
  'name="description"',
  'property="og:image"',
])
  if (!html.includes(s)) bad(`index.html: missing ${s}`);
if ((html.match(/<h1[\s>]/g) || []).length !== 1) bad('index.html: needs exactly one h1');
if (/maximum-scale|user-scalable=no/.test(html)) bad('index.html: blocks zooming');
for (const m of html.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) bad(`index.html: picture without alt text: ${m[0].slice(0, 80)}`);
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
if (ids.size !== [...html.matchAll(/\bid="/g)].length) bad('index.html: an id is used twice');
for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!ids.has(m[1])) bad(`index.html: link to #${m[1]}, which is not there`);
for (const m of html.matchAll(/target="_blank"[^>]*>/g))
  if (!/noopener/.test(html.slice(html.lastIndexOf('<', m.index), m.index + m[0].length)))
    bad('index.html: a new-tab link without rel="noopener"');
const css = files
  .filter((f) => f.endsWith('.css'))
  .map(read)
  .join('\n');
for (const s of ['prefers-reduced-motion', '@media print', ':focus-visible']) if (!css.includes(s)) bad(`styles: missing ${s}`);

// 4. Every local file that the page, the styles or the scripts name
const local = [...html.matchAll(/(?:src|href|poster|data-[a-z]+)="([^"#?:\s]+\.[a-z][a-z0-9]{1,4})(?:\?v=[0-9a-f]+)?"/g)]
  .map((m) => m[1])
  .concat(
    [...html.matchAll(/srcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' ')[0])),
    [...css.matchAll(/url\(\s*["']?([^"')#:]+)/g)].map((m) => m[1]),
  );
for (const f of new Set(local.map((f) => f.split('?')[0]))) if (!existsSync(at(f))) bad(`missing file: ${f}`);

for (const f of files.filter((f) => /^[\w-]+\.(js|css)$/.test(f)))
  if (!read('README.md').includes('`' + f + '`')) bad(`README.md: does not say what ${f} is`);

// 5. The film: every piece there, none too heavy
const most = { phone: 135e6, notebook: 200e6, fine: 300e6 }; // the wide film comes twice: "fine" is the larger one, for windows with more pixels
for (const shape of ['phone', 'notebook', 'fine'])
  if (!new RegExp(`"${shape}": ?"film/`).test(html))
    console.log(shape === 'fine' ? 'one wide film' : `${shape}: no film, still pictures only`);
  else
    for (const set of ['', '/av1']) {
      // each film twice: H.264 for every device, AV1 (lighter) where the chip plays it
      const dir = (html.match(new RegExp(`film/${shape}[\\w-]*`))?.[0] || `film/${shape}`) + set;
      if (!existsSync(at(`${dir}/film.json`))) {
        if (!set) bad(`missing file: ${dir}/film.json`);
        continue;
      }
      const m = JSON.parse(read(`${dir}/film.json`)),
        pieces = files.filter((f) => dirname(f) === normalize(dir) && f.endsWith('.mp4')),
        all = pieces.reduce((s, f) => s + size(f), 0);
      if (pieces.length !== m.files.length) bad(`${dir}: ${pieces.length} pieces, film.json knows ${m.files.length}`);
      if (!set)
        for (const f of [
          ...(m.slides || []).map((p) => `${dir}/slides/${p}.webp`),
          ...(m.rest || []).map((k) => `${dir}/still-${String(k).padStart(4, '0')}.webp`),
        ]) {
          if (!existsSync(at(f))) bad(`missing file: ${f}`);
          else if (size(f) > (shape === 'fine' ? 980e3 : 460e3)) bad(`${f}: too heavy for a still picture`);
        }
      m.files.forEach((n, i) => {
        const f = `${dir}/${typeof n === 'number' ? i + '.mp4' : n.name || n}`;
        if (typeof n === 'number' && size(f) !== n) bad(`${f}: not the size that film.json says`);
      });
      if (all > most[shape] * (set ? 0.6 : 1)) bad(`${dir}: ${(all / 1e6).toFixed(1)} MB is too heavy`);
      if (size(`${dir}/0.mp4`) > (shape === 'fine' ? 2.6e6 : 1.9e6)) bad(`${dir}/0.mp4: too heavy for a first piece`);
      console.log(`${dir}: ${m.frames} pictures, ${pieces.length} pieces, ${(all / 1e6).toFixed(1)} MB`);
    }

{
  // still pictures for phones that ask for less motion: they stand beside the phone film and use its places and its sharp pictures
  const d = html.match(/"pocket": ?"(film\/[\w-]+)\//)?.[1];
  if (d) {
    const own = html.match(/film\/phone[\w-]*/)?.[0],
      m = JSON.parse(read(`${d}/film.json`)),
      f = JSON.parse(read(`${own}/film.json`));
    if (JSON.stringify([m.marks, m.rest, m.frames]) !== JSON.stringify([f.marks, f.rest, f.frames]))
      bad(`${d}: belongs to another film than ${own}`);
    for (const p of m.slides)
      if (!existsSync(at(`${d}/slides/${p}.webp`))) bad(`missing file: ${d}/slides/${p}.webp`);
      else if (size(`${d}/slides/${p}.webp`) > 460e3) bad(`${d}/slides/${p}.webp: too heavy for a still picture`);
    console.log(`${d}: ${m.slides.length} still pictures for phones`);
  }
}

// 6. The first load, without the film
const first = [
    'index.html',
    ...local.filter((f) => /\.(css|js|woff2)$/.test(f)),
    ...files.filter((f) => /^[^/]+\.js$/.test(f) && f !== 'check.mjs'),
  ],
  kb = [...new Set(first)].filter((f) => existsSync(at(f))).reduce((s, f) => s + size(f), 0) / 1024;
if (kb > 420) bad(`words, styles, scripts and letters weigh ${kb.toFixed(0)} KB`);
console.log(`words, styles, scripts and letters: ${kb.toFixed(0)} KB`);

// 7. What search engines, messages and hiring software see
for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))
  try {
    const d = JSON.parse(m[1]);
    if (!d.name && !d.mainEntity) bad('structured data: no name');
  } catch {
    bad('structured data: not valid JSON');
  }
if (!/application\/ld\+json/.test(html)) bad('index.html: no structured data');
const og = html.match(/property="og:image" content="([^"]+)"/)?.[1] || '';
if (!og.startsWith(SITE)) bad('og:image: has to be a full address');
else if (!size(og.slice(SITE.length))) bad('og:image: empty');
if (og && size(og.slice(SITE.length)) > 600e3) bad('og:image: over 600 KB, some messengers will not show it');
if (!/<lastmod>20\d\d-\d\d-\d\d<\/lastmod>/.test(read('sitemap.xml'))) bad('sitemap.xml: no date');
const pdf = existsSync(at('Jonah_Butterbaugh_Resume.pdf')) ? readFileSync(at('Jonah_Butterbaugh_Resume.pdf')) : Buffer.alloc(0);
if (pdf.subarray(0, 5).toString() !== '%PDF-' || pdf.length > 400e3) bad('resume PDF: missing, broken or too heavy');

if (fails.length) {
  console.log([...new Set(fails)].join('\n'));
  process.exit(1);
}
console.log('check.mjs: all rules hold');
