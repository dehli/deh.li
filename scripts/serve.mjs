// Serves a built site the way Netlify does, redirects included: node scripts/serve.mjs [dist] [port]
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { loadRedirects, resolve } from './resolve.mjs';

const [root = 'dist', port = '4381'] = process.argv.slice(2);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const rules = loadRedirects(root);

createServer((request, response) => {
  const found = resolve(root, rules, request.url);
  if (found.to) return response.writeHead(found.status, { Location: found.to }).end();
  response.writeHead(found.status, { 'Content-Type': types[extname(found.file)] ?? 'application/octet-stream' });
  response.end(readFileSync(found.file));
}).listen(Number(port), '127.0.0.1', () => console.log(`http://localhost:${port} (serving ${root})`));
