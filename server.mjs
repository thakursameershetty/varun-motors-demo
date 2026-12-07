// Tiny static server for the prototype. No dependencies, no backend: all data lives in the browser (localStorage).
//   /                -> dashboard (Overview, Inbox, Contacts, Numbers, Templates, Settings)
//   /whatsapp-demo   -> the customer's phone (WhatsApp look)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const port = Number(process.env.PORT) || 5180;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon',
};
const pages = new Set(['', 'overview', 'inbox', 'contacts', 'campaigns', 'numbers', 'templates', 'settings']);

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/+$/, '');
  let file;
  if (path === '/whatsapp-demo') file = 'whatsapp-demo.html';
  else if (pages.has(path.slice(1))) file = 'index.html';
  else file = normalize(path).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, file));
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}).listen(port, () => {
  console.log(`\n  Varun Motors prototype\n  Dashboard:      http://localhost:${port}/\n  WhatsApp demo:  http://localhost:${port}/whatsapp-demo\n`);
});
