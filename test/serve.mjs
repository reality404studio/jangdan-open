// Run in CI after the static build. Only loopback connections are made.
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { server } from '../scripts/serve.mjs';

server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const base = 'http://127.0.0.1:' + server.address().port;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<script type="importmap">/);
  const script = await fetch(base + '/app.js');
  assert.match(script.headers.get('content-type'), /javascript/);
  assert.match(await script.text(), /@jangdan\/instruments/);
  assert.equal((await fetch(base + '/.env')).status, 404);
  console.log('Loopback HTTP passed.');
} finally {
  server.close();
  server.closeAllConnections();
}
