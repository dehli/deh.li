// Copies the finished posts from the notes into src/content/posts, because Netlify can't reach the notes.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { notesDir as from } from '../src/lib/notes.mjs';

const to = process.env.SITE_POSTS_DIR ?? 'src/content/posts';
const desk = process.env.DESK ?? join(homedir(), 'home/projects/deh.li-desk/desk');
const unchecked = process.argv.includes('--unchecked');

const stop = (lines) => {
  console.error(`Nothing was copied.\n- ${lines.join('\n- ')}`);
  process.exit(1);
};
const posts = (dir) => (existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.md') && !name.startsWith('_')) : []);
const header = (text) => text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] ?? '';
const field = (text, key) => header(text).match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].replace(/\s#.*$/, '').trim();
const tags = (text) => (header(text).match(/^tags:[ \t]*(\[[^\]]*\]|(?:\r?\n[ \t]*-[ \t]*.+)+)/m)?.[1].match(/[a-z0-9][a-z0-9-]*/gi) ?? []);
const onSite = ['title', 'tags', 'summary', 'date', 'updated'];
const inNotes = ['draft', 'evidence', 'x', 'thread', 'linkedin'];
/** The header's fields, each with the lines that belong to it. */
const fields = (text) => header(text).split(/\r?\n(?=[^\s#-])/).map((part) => [part.match(/^[^:\s]+/)?.[0] ?? '', part]);
/** The post with only the fields the site uses. The rest of the header is private. */
const forSite = (text) =>
  `---\n${fields(text).filter(([key]) => onSite.includes(key)).map(([, part]) => part.replace(/\n#.*/g, '')).join('\n')}\n---\n${text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')}`;
const images = (text) => [...text.matchAll(/\]\(\s*<?(?!https?:|\/)([^)>\s]+\.(?:png|jpe?g|gif|webp|avif|svg))/gi)].map((found) => normalize(found[1]));

if (!existsSync(from)) stop([`${from} doesn't exist. Set POSTS_DIR to the posts folder in your notes.`]);

const problems = [];
const notes = [];
const ready = new Map();
const held = [];
const live = new Set(posts(to));
for (const name of posts(from).sort()) {
  const text = readFileSync(join(from, name), 'utf8');
  // Anything but a plain `false` keeps a post back.
  if (!['false', undefined].includes(field(text, 'draft'))) {
    held.push(name);
    continue;
  }
  const missing = ['title', 'summary', 'tags', 'date'].filter((key) => field(text, key) === undefined);
  if (missing.length) {
    if (live.has(name)) problems.push(`${name} is on the site, but it has no ${missing.join(', ')} any more. To take it down, add draft: true.`);
    else notes.push(`${name} was left out: no ${missing.join(', ')}.`);
    continue;
  }
  if (!/^(?:\d{4}-\d\d-\d\d-[\w-]+|[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.test(name)) problems.push(`${name}: the file name becomes the address, so use lower-case words joined by hyphens.`);
  for (const image of images(forSite(text))) {
    if (image.startsWith('..')) problems.push(`${name}: ${image} is outside the posts folder.`);
    else if (!existsSync(join(from, image))) problems.push(`${name}: ${image} doesn't exist.`);
  }
  const unknown = fields(text).map(([key]) => key).filter((key) => ![...onSite, ...inNotes].includes(key));
  if (unknown.length) notes.push(`${name}: the site doesn't use ${unknown.join(', ')}, so it stayed in the notes.`);
  ready.set(name, forSite(text));
}
if (!ready.size) stop([...problems, `no finished posts in ${from}.`]);

const old = new Map([...live].map((name) => [name, readFileSync(join(to, name), 'utf8')]));
const added = [...ready.keys()].filter((name) => !live.has(name));
const changed = [...ready.keys()].filter((name) => live.has(name) && old.get(name) !== ready.get(name));
const gone = [...live].filter((name) => !ready.has(name));

for (const name of [...added, ...changed]) {
  if (!existsSync(desk)) {
    (unchecked ? notes : problems).push(`${name} wasn't checked for private details: there is no ${desk}. Add --unchecked to go ahead anyway.`);
    continue;
  }
  const published = live.has(name) ? ['--published', join(to, name)] : [];
  const result = spawnSync(desk, ['ready', join(from, name), ...published], { encoding: 'utf8' });
  const lines = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split('\n').filter(Boolean);
  if (result.status !== 0 && !lines.length) lines.push(`the check didn't run: ${result.error ?? `exit ${result.status}`}`);
  (result.status === 0 || unchecked ? notes : problems).push(...lines.map((line) => `${name}: ${line.replace(`${name}: `, '')}`));
}
if (problems.length) stop(problems);

const known = new Set([...old.values()].flatMap(tags));
const fresh = [...new Set([...ready.values()].flatMap(tags))].filter((tag) => !known.has(tag));
if (known.size && fresh.length) notes.push(`New tags: ${fresh.join(', ')}.`);

const pictures = new Set([...ready.values()].flatMap(images));
const put = (name) => {
  mkdirSync(dirname(join(to, name)), { recursive: true });
  copyFileSync(join(from, name), join(to, name));
};
mkdirSync(to, { recursive: true });
gone.forEach((name) => rmSync(join(to, name)));
[...added, ...changed].forEach((name) => writeFileSync(join(to, name), ready.get(name)));
pictures.forEach(put);
for (const folder of readdirSync(to, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
  for (const file of readdirSync(join(to, folder.name))) if (!pictures.has(join(folder.name, file))) rmSync(join(to, folder.name, file), { recursive: true });
}

const list = (label, names) => names.length && console.log(`${label}: ${names.map((name) => name.replace(/\.md$/, '')).join(', ')}`);
list('New', added);
list('Changed', changed);
list('Taken down', gone);
list('Still drafts', held);
if (notes.length) console.log(`Look at these:\n- ${notes.join('\n- ')}`);
console.log(`${ready.size} posts are on the site${added.length + changed.length + gone.length ? '.' : ', same as before.'}`);
try {
  console.log(`Your notes on this machine last came from the server ${execFileSync('git', ['-C', from, 'log', '-1', '--format=%cr', '@{upstream}'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()}.`);
} catch {}
