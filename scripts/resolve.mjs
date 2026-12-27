import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const isFile = (path) => existsSync(path) && statSync(path).isFile();

/** Reads `_redirects`, leaving out the rules that match on another domain. */
export function loadRedirects(root) {
  return readFileSync(join(root, '_redirects'), 'utf8')
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim())
    .filter(Boolean)
    .map((line) => {
      const [from, to, status = '301'] = line.split(/\s+/);
      return { from: from.replace(/^https:\/\/deh\.li(?=\/)/, ''), to, status: parseInt(status, 10), force: status.endsWith('!') };
    })
    .filter((rule) => rule.from.startsWith('/'));
}

function match(rule, path) {
  if (rule.from.endsWith('/*')) {
    const base = rule.from.slice(0, -2);
    return path === base || path.startsWith(`${base}/`);
  }
  return path === rule.from || path === `${rule.from}/`;
}

/** Follows Netlify's order: forced redirect, file on disk, redirect, 404. */
export function resolve(root, rules, url) {
  const path = decodeURIComponent(new URL(url, 'https://deh.li').pathname);
  const redirect = rules.find((rule) => match(rule, path));
  if (redirect?.force) return { status: redirect.status, to: redirect.to };
  const bare = path.replace(/\/$/, '');
  const file = [join(root, path), join(root, path, 'index.html'), join(root, `${bare}.html`)].find(isFile);
  if (file) return { status: 200, file };
  if (redirect) return { status: redirect.status, to: redirect.to };
  return { status: 404, file: join(root, '404.html') };
}
