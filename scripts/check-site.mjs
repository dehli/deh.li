// Fails the build when an old address breaks, a link goes nowhere, or a page is missing what a link preview needs.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadRedirects, resolve } from './resolve.mjs';

const root = process.argv[2] ?? 'dist';
const problems = [];
const rules = loadRedirects(root);

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]));
const files = walk(root);
const pages = files.filter((file) => file.endsWith('.html'));

function check(url, from) {
  const found = resolve(root, rules, url);
  if (found.status === 404) return problems.push(`${from}: ${url} is a 404`);
  if (found.to?.startsWith('/')) {
    const landed = resolve(root, rules, found.to);
    if (landed.status !== 200) problems.push(`${from}: ${url} redirects to ${found.to}, which gives ${landed.status}`);
    return checkHash(found.to, landed.file, from);
  }
  if (found.file) checkHash(url, found.file, from);
}

function checkHash(url, file, from) {
  const hash = new URL(url, 'https://deh.li').hash.slice(1);
  if (hash && file.endsWith('.html') && !readFileSync(file, 'utf8').includes(`id="${decodeURIComponent(hash)}"`)) {
    problems.push(`${from}: ${url} points at a missing section`);
  }
}

const oldUrls = readFileSync(new URL('./old-urls.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
oldUrls.forEach((url) => check(url, 'old address'));

for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const name = relative(root, file);
  const meta = (attribute, key) => html.match(new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"`))?.[1];

  if (!/<title>[^<]+<\/title>/.test(html)) problems.push(`${name}: no title`);
  if (!/<html lang="en"/.test(html)) problems.push(`${name}: no language`);
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) problems.push(`${name}: needs exactly one h1`);
  if (!meta('name', 'description')) problems.push(`${name}: no description`);
  if (!html.includes('rel="canonical"')) problems.push(`${name}: no canonical address`);

  const image = meta('property', 'og:image');
  if (!image) problems.push(`${name}: no preview image`);
  else {
    check(image, `${name} preview image`);
    const picture = resolve(root, rules, image).file;
    const bytes = readFileSync(picture);
    if (picture.endsWith('.png') && (bytes.length < 5000 || bytes.readUInt32BE(16) !== 1200 || bytes.readUInt32BE(20) !== 630)) problems.push(`${name}: the preview image isn't a 1200 x 630 PNG`);
  }

  for (const [, tag, url] of html.matchAll(/<(a|img|source|link|script|iframe)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    if (url.startsWith('#')) {
      if (url.length > 1 && !html.includes(`id="${url.slice(1)}"`)) problems.push(`${name}: ${url} points at a missing section`);
    } else if (url.startsWith('/') || url.startsWith('https://deh.li/')) check(url, name);
    else if (tag === 'script' || (tag === 'link' && !url.startsWith('https://deh.li')) || tag === 'img') problems.push(`${name}: loads ${url} from another site`);
  }
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) if (!/\salt="[^"]+"/.test(img)) problems.push(`${name}: image without a description`);
  if (/class="draft-note"/.test(html)) problems.push(`${name}: a draft got into the published site`);
}

const read = (name) => (existsSync(join(root, name)) ? readFileSync(join(root, name), 'utf8') : (problems.push(`${name} is missing`), ''));
const wellFormed = (name, xml, outer) => {
  if (!xml.startsWith('<?xml') || !xml.trimEnd().endsWith(`</${outer}>`)) problems.push(`${name}: cut off or not XML`);
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/i.test(xml)) problems.push(`${name}: an unescaped &`);
};
const address = (file) => `https://deh.li/${relative(root, file).replace(/(^|\/)index\.html$/, '$1')}`;
const listed = pages.filter((file) => !file.endsWith('404.html')).map(address);

const sitemap = read('sitemap.xml');
wellFormed('sitemap.xml', sitemap, 'urlset');
for (const url of listed) if (!sitemap.includes(`<loc>${url}</loc>`)) problems.push(`sitemap.xml: ${url} is missing`);

const blog = read('blog/index.html');
const feed = read('feed.xml');
wellFormed('feed.xml', feed, 'feed');
const entries = feed.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
const articles = listed.filter((url) => !/^https:\/\/deh\.li\/(?:$|blog\/$|tags\/)/.test(url));
if (entries.length !== Math.min(10, articles.length)) problems.push(`feed.xml: ${entries.length} entries, expected ${Math.min(10, articles.length)}`);
for (const url of articles) if (!blog.includes(`href="${url.slice('https://deh.li'.length)}"`)) problems.push(`blog/index.html: ${url} isn't in the list`);
for (const entry of entries) {
  const link = entry.match(/<link href="([^"]+)"/)?.[1] ?? '';
  // Jekyll's ids had no .html. If they change, feed readers show old posts as new.
  const id = link.replace(/\.html$/, '');
  if (!articles.includes(link)) problems.push(`feed.xml: ${link || 'an entry'} isn't a post`);
  if (!entry.includes(`<id>${id}</id>`)) problems.push(`feed.xml: the id of ${link} should be ${id}`);
  for (const [part, least] of [['title', 1], ['updated', 20], ['content', 200]]) {
    if ((entry.match(new RegExp(`<${part}[^>]*>([\\s\\S]*?)</${part}>`))?.[1].length ?? 0) < least) problems.push(`feed.xml: ${link} has no ${part}`);
  }
}
if (/(?:src|href)=&quot;\//.test(feed)) problems.push('feed.xml: a relative address');

if (existsSync('src/site.ts') && /mode: 'placeholder',/.test(readFileSync('src/site.ts', 'utf8'))) {
  console.log('Note: the email sign-up is still the placeholder (src/site.ts).');
}
const heaviest = pages.map((file) => [statSync(file).size, relative(root, file)]).sort((a, b) => b[0] - a[0])[0];
if (problems.length) {
  console.error(`${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Checked ${pages.length} pages and ${oldUrls.length} old addresses: no problems. Largest page: ${heaviest[1]}, ${Math.round(heaviest[0] / 1024)} KB of HTML.`);
