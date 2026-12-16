// Local preview: README layout at GitHub's width, light and dark side by side.
// Usage: node profile/preview.mjs [port]   (run render.mjs first)
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? process.env.PORT ?? 8787);
const TYPES = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png' };

function page() {
  const md = readFileSync(join(root, 'README.md'), 'utf8');
  // Force one variant per column: <picture> would follow the OS setting.
  const variant = (mode) =>
    md
      .replace(/<source[^>]*>/g, '')
      .replace(/-light\.svg/g, `-${mode}.svg`)
      .replace(/<!--[\s\S]*?-->/g, '');
  const col = (mode, bg, fg) => `
    <section style="background:${bg};color:${fg}">
      <h2>${mode}</h2>
      <article class="readme">${variant(mode)}</article>
    </section>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Profile preview</title>
<style>
  body{margin:0;font:14px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;display:flex;flex-wrap:wrap;gap:0}
  section{flex:1 1 900px;padding:24px 0 48px;display:flex;flex-direction:column;align-items:center}
  h2{font-weight:600;margin:0 0 16px;opacity:.7;text-transform:uppercase;letter-spacing:.1em;font-size:12px}
  /* GitHub profile README box: 838px of content inside 16px padding */
  .readme{width:838px;padding:16px;box-sizing:content-box;border:1px solid #8884;border-radius:6px}
  .readme p{margin:0 0 16px}
  .readme img{max-width:100%;vertical-align:middle}
  .readme a{text-decoration:none}
</style></head><body>
${col('light', '#ffffff', '#1f2328')}
${col('dark', '#0d1117', '#e6edf3')}
</body></html>`;
}

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
    return res.end(page());
  }
  const file = normalize(join(root, url));
  if (!file.startsWith(join(root, 'profile')) || !existsSync(file)) {
    res.writeHead(404);
    return res.end('not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`preview: http://localhost:${port}/`));
