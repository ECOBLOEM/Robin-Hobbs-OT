// Tiny zero-dependency static build: src/ → dist/, in English (the default) and Afrikaans (/af/).
//
// In any .html file under src/:
//   ---                       optional front matter at the very top
//   title: Page title           (key: value per line, available as {{page.key}})
//   ---
//   {{> header}}              insert src/_partials/header.html (partials may nest)
//   [[English text]]          translatable text: English as written, Afrikaans from i18n/af.mjs
//                             (the build fails if a [[…]] has no translation, so both stay in sync)
//   {{key}}                   value from site.config.js (or derived, see `dataFor` below)
//   {{#key}}…{{/key}}         render only if key is truthy   (e.g. {{#LAUNCHED}})
//   {{^key}}…{{/key}}         render only if key is falsy    (e.g. {{^LAUNCHED}})
// Page titles and descriptions (front matter) are translated too. On Afrikaans pages every link to
// another page goes to its Afrikaans twin (i18n/af.mjs `routes`), except the EN | AF switch.
// Everything else in src/ (except _partials) is copied as-is.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'src'), OUT = path.join(root, 'dist');
const fresh = f => import(pathToFileURL(path.join(root, f)).href + '?' + Date.now());
const config = (await fresh('site.config.js')).default;
const AF = await fresh('i18n/af.mjs');
const ROUTES = AF.routes, STRINGS = new Map(AF.strings);

// ---- translation ----
const missing = new Set(), used = new Set();
const tr = (s, lang) => {
  if (lang === 'en') return s;
  used.add(s);
  if (!STRINGS.has(s)) { missing.add(s); return s; }
  return STRINGS.get(s);
};
const translate = (tpl, lang) => tpl.replace(/\[\[([\s\S]*?)\]\]/g, (_, s) => tr(s, lang));

const nb = s => s.replace(/ /g, ' ');
function dataFor(lang) {
  const t = s => tr(s, lang), a = config.address, room = lang === 'af' ? a.af.room : a.room, street = lang === 'af' ? a.af.street : a.street;
  const message = t(config.whatsappMessage);
  return {
    ...config,
    ...Object.fromEntries(['name', 'openingText', 'hours', 'hoursShort', 'languages', 'payment'].map(k => [k, t(config[k])])),
    year: new Date().getFullYear(),
    whatsapp: `https://wa.me/${config.phoneIntl.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`,
    tel: `tel:${config.phoneIntl}`,
    areasList: config.areas.join(' · '),
    areasSentence: config.areas.slice(0, -1).join(', ') + (lang === 'af' ? ' en ' : ' and ') + config.areas.at(-1),
    // no-break spaces keep "Room 1" and "2 Vos Street" whole when the line wraps
    addressStreet: `${nb(room)}, ${nb(street)}`,
    addressLine: `${nb(room)}, ${nb(street)}, ${a.town}, ${a.province}`,
    maps: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${a.street}, ${a.town}, ${a.province}, South Africa`),
    cta: t(config.LAUNCHED ? 'Book a Session' : 'Join the List'),
  };
}
const partial = name => fs.readFileSync(path.join(SRC, '_partials', name + '.html'), 'utf8');
const get = (ctx, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), ctx);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function expand(tpl) {
  for (let i = 0; i < 10 && /\{\{>\s*[\w-]+\s*\}\}/.test(tpl); i++)
    tpl = tpl.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, n) => partial(n));
  return tpl;
}
function render(tpl, ctx) {
  const truthy = v => Array.isArray(v) ? v.length > 0 : !!v;
  let prev;
  do { // sections (repeat so nested ones resolve)
    prev = tpl;
    tpl = tpl.replace(/\{\{([#^])([\w.]+)\}\}([\s\S]*?)\{\{\/\2\}\}/g,
      (_, op, key, body) => (truthy(get(ctx, key)) === (op === '#') ? body : ''));
  } while (tpl !== prev);
  return tpl.replace(/\{\{\{?\s*([\w.]+)\s*\}?\}\}/g, (m, key) => {
    const v = get(ctx, key) ?? (key.startsWith('page.') ? '' : undefined);
    if (v === undefined) throw new Error(`Unknown template key {{${key}}}`);
    return m.startsWith('{{{') ? String(v) : esc(v);
  });
}

function frontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return [{}, src];
  const meta = Object.fromEntries(m[1].split('\n').filter(Boolean).map(l => {
    const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }));
  return [meta, src.slice(m[0].length)];
}

// ---- structured data (JSON-LD) ----
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function schemaFor(page, html) {
  if (page.schema === 'business') {
    const c = config, d = dataFor(page.lang), a = page.lang === 'af' ? c.address.af : c.address;
    return {
      '@context': 'https://schema.org', '@type': 'MedicalBusiness', '@id': `${c.siteUrl}/#practice`,
      name: d.name, url: page.url, description: page.description, inLanguage: page.htmlLang,
      telephone: c.phoneIntl, ...(c.email && { email: c.email }),
      image: c.siteUrl + page.og, logo: `${c.siteUrl}/assets/icons/icon-512.png`,
      address: { '@type': 'PostalAddress', streetAddress: `${a.room}, ${a.street}`, addressLocality: c.address.town, addressRegion: c.address.province, ...(c.address.postalCode && { postalCode: c.address.postalCode }), addressCountry: 'ZA' },
      hasMap: d.maps,
      areaServed: c.areas.map(name => ({ '@type': 'City', name })),
      openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: c.openingHours.days, opens: c.openingHours.opens, closes: c.openingHours.closes }],
      knowsLanguage: c.languageCodes,
      employee: { '@type': 'Person', name: c.therapist, jobTitle: 'Occupational Therapist', url: c.siteUrl + (page.lang === 'af' ? ROUTES['/about/'] : '/about/') },
    };
  }
  if (page.schema === 'faq') {
    const qs = [...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><div>([\s\S]*?)<\/div><\/details>/g)];
    return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.map(([, q, a]) => ({ '@type': 'Question', name: strip(q), acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) };
  }
}

// Afrikaans pages link to Afrikaans pages: /services/#adults → /af/dienste/#adults (the EN | AF switch is marked data-lang and left alone)
const badLinks = [];
function localiseLinks(html, from) {
  return html.replace(/<(?:a|form)\b[^>]*>/g, tag => tag.includes('data-lang') ? tag :
    tag.replace(/\b(href|action)="(\/[^"#?]*)([^"]*)"/, (m, attr, p, rest) => {
      if (ROUTES[p]) return `${attr}="${ROUTES[p]}${rest}"`;
      if (!p.startsWith('/assets/') && !p.startsWith('/af/')) badLinks.push(`${from} → ${p}`);
      return m;
    }));
}

const pages = [], htmlFiles = [];
fs.rmSync(OUT, { recursive: true, force: true });
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name), rel = path.relative(SRC, abs);
    if (ent.name.startsWith('_') || ent.name === '.DS_Store') continue;
    const dest = path.join(OUT, rel);
    if (ent.isDirectory()) { walk(abs); continue; }
    if (!ent.name.endsWith('.html')) fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!ent.name.endsWith('.html')) { fs.copyFileSync(abs, dest); continue; }
    const [meta, body] = frontMatter(fs.readFileSync(abs, 'utf8'));
    const enPath = '/' + rel.replace(/index\.html$/, '').split(path.sep).join('/'), afPath = ROUTES[enPath];
    if (!afPath) throw new Error(`No Afrikaans route for ${enPath} (add it to routes in i18n/af.mjs)`);
    const tpl = expand(body);
    for (const lang of ['en', 'af']) {
      const urlPath = lang === 'en' ? enPath : afPath;
      const page = { ...meta, title: tr(meta.title, lang), description: tr(meta.description, lang),
        lang, htmlLang: lang === 'en' ? 'en-ZA' : 'af-ZA', locale: lang === 'en' ? 'en_ZA' : 'af_ZA', altLocale: lang === 'en' ? 'af_ZA' : 'en_ZA',
        langName: lang === 'en' ? 'English' : 'Afrikaans', isEn: lang === 'en', isAf: lang === 'af',
        og: lang === 'en' ? '/assets/og.png' : '/assets/og-af.png',
        path: urlPath, url: config.siteUrl + urlPath, enPath, afPath, enUrl: config.siteUrl + enPath, afUrl: config.siteUrl + afPath };
      let html = render(translate(tpl, lang), { ...dataFor(lang), page });
      if (lang === 'af') html = localiseLinks(html, urlPath);
      // mark the current page in the nav
      html = html.replace(new RegExp(`(<a href="${urlPath}" data-nav)`, 'g'), '$1 aria-current="page"');
      // inline the (small) stylesheets: no render-blocking CSS requests
      html = html.replace(/<link rel="stylesheet" href="\/assets\/css\/([\w-]+)\.css">/g, (_, n) =>
        `<style>${fs.readFileSync(path.join(SRC, 'assets/css', n + '.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim()}</style>`);
      const ld = schemaFor(page, html);
      if (ld) html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
      const out = path.join(OUT, urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, html);
      pages.push(page); htmlFiles.push(out);
    }
  }
})(SRC);

if (missing.size) throw new Error('Missing Afrikaans translations (add them to i18n/af.mjs):\n  ' + [...missing].join('\n  '));
if (badLinks.length) throw new Error('Links with no Afrikaans page (add to routes in i18n/af.mjs):\n  ' + badLinks.join('\n  '));
const unused = AF.strings.map(([en]) => en).filter(en => !used.has(en));
if (unused.length) console.warn('Unused Afrikaans strings (safe to delete from i18n/af.mjs):\n  ' + unused.join('\n  '));

// ---- sitemap, robots, manifest ----
const today = new Date().toISOString().slice(0, 10);
const indexable = pages.filter(p => !p.noindex).sort((a, b) => a.path.localeCompare(b.path));
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${indexable.map(p => `  <url><loc>${p.url}</loc><lastmod>${today}</lastmod><xhtml:link rel="alternate" hreflang="en-ZA" href="${p.enUrl}"/><xhtml:link rel="alternate" hreflang="af-ZA" href="${p.afUrl}"/><xhtml:link rel="alternate" hreflang="x-default" href="${p.enUrl}"/></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, 'site.webmanifest'), JSON.stringify({
  name: config.name, short_name: 'Robin Hobbs OT', start_url: '/', display: 'browser',
  background_color: '#F5EFE4', theme_color: '#F5EFE4',
  icons: [192, 512].map(s => ({ src: `/assets/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
}, null, 2));

// ---- cache busting: every asset URL gets ?v=<content hash>, so each deploy is picked up immediately
// (assets are cached for a week; a changed file gets a new URL, an unchanged one keeps its cache)
const hashes = new Map();
const version = url => {
  const file = path.join(OUT, url);
  if (!fs.existsSync(file)) return null;
  if (!hashes.has(url)) hashes.set(url, crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 10));
  return hashes.get(url);
};
const ASSET = /(\/(?:assets\/[\w\-/.]+|favicon\.(?:ico|svg)|apple-touch-icon\.png|site\.webmanifest))(?![\w\-/.?])/g;
const unversioned = [];
for (const file of [path.join(OUT, 'site.webmanifest'), ...htmlFiles]) { // manifest first: pages link to it by its final hash
  const src = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, m => m.replace(/\//g, '\u0000')); // leave commented-out URLs alone
  const out = src.replace(ASSET, (m, url) => { const v = version(url); if (!v) { unversioned.push(`${path.relative(OUT, file)}: ${url}`); return m; } return `${url}?v=${v}`; });
  fs.writeFileSync(file, out.replace(/\u0000/g, '/'));
}
if (unversioned.length) throw new Error('Asset URLs with no matching file (fix the path):\n  ' + unversioned.join('\n  '));

console.log(`Built ${pages.length} pages (English + Afrikaans) → dist/ (LAUNCHED: ${config.LAUNCHED})`);
