import { createServer } from 'node:http';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const root = realpathSync('dist');
const types = {
  '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.wav': 'audio/wav', '.flac': 'audio/flac', '.csv': 'text/csv; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '': 'text/plain; charset=utf-8',
};
export const server = createServer((req, res) => {
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
  try {
    const url = new URL(req.url, 'http://127.0.0.1/');
    const path = decodeURIComponent(url.pathname);
    const file = realpathSync(resolve(root, path === '/' ? 'index.html' : '.' + path));
    if (!file.startsWith(root + sep)) throw Error();
    const stat = statSync(file);
    if (!stat.isFile()) throw Error();
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Content-Length': stat.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end('Not found');
  }
});
if (import.meta.main) server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/');
});
