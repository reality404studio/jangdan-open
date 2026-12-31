// Walk the browser's native ES module graph after a static build. No npm resolution here.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { verify, bank } from '../scripts/samples.mjs';

const root = resolve('dist');
const html = readFileSync('dist/index.html', 'utf8');
const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
const entry = html.match(/<script type="module" src="([^"]+)"/)[1];
const seen = new Set();
function walk(file) {
  if (seen.has(file)) return;
  seen.add(file);
  assert.ok(file.startsWith(root + sep));
  const src = readFileSync(file, 'utf8');
  for (const [, spec] of src.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g)) {
    if (spec.startsWith('.')) walk(resolve(dirname(file), spec));
    else {
      assert.ok(Object.hasOwn(imports, spec), 'Unmapped import ' + spec);
      walk(resolve(root, imports[spec]));
    }
  }
}
walk(resolve(root, entry));
assert.ok(seen.size > 35);
assert.ok(existsSync('dist/style.css'));
assert.ok(!existsSync('dist/.env'));
verify(readFileSync('dist/' + bank.file), bank);
const credits = readFileSync('dist/credits.html', 'utf8');
const { zones } = JSON.parse(readFileSync('dist/kit/kit.json', 'utf8'));
assert.ok([20, 171].includes(zones.length));
for (const z of zones) {
  verify(readFileSync('dist/kit/' + z.file), z);
  assert.ok(credits.includes(z.src));
}
console.log('Static web build checked', seen.size, 'modules and', zones.length, 'kit files.');

// Check the same HTTP handler in-process, including environments that cannot bind a port.
const { server } = await import('../scripts/serve.mjs');
for (const [path, expected] of [
  ['/', 200], ['/app.js?cache=1', 200], ['/packages/score/index.js', 200],
  ['/credits.html', 200], ['/kit/kit.json', 200], ['/sanjo12.g12', 200],
  ['/.env', 404], ['/%2e%2e%2fpackage.json', 404], ['/%zz', 404], ['/kit/', 404],
]) {
  let actual;
  const res = { writeHead(status) { actual = status; return this; }, end() {} };
  server.emit('request', { url: path, method: 'HEAD' }, res);
  assert.equal(actual, expected, path);
}
console.log('Static HTTP handler checked.');
