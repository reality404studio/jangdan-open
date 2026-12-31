// Only download on explicit request. A directory argument selects offline installation.
import { mkdirSync, existsSync, renameSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { ensemble, readSample, verify } from './samples.mjs';

const source = process.argv[2];
const endpoint = 'https://jangdan.reality404studio.workers.dev/kit/';
const dest = '.cache/ensemble';
if (existsSync(dest)) {
  for (const z of ensemble) readSample(dest, z);
  console.log('Verified existing ensemble files.');
} else {
  mkdirSync('.cache', { recursive: true });
  const tmp = mkdtempSync('.cache/download-');
  try {
    let count = 0;
    for (const zone of ensemble) {
      let bytes;
      if (source) bytes = readSample(source, zone);
      else {
        const response = await fetch(endpoint + zone.file, {
          redirect: 'error', signal: AbortSignal.timeout(45_000),
        });
        if (!response.ok) throw new Error(zone.file + ' HTTP ' + response.status);
        bytes = verify(Buffer.from(await response.arrayBuffer()), zone);
      }
      writeFileSync(tmp + '/' + zone.file, bytes, { flag: 'wx' });
      if (++count % 10 === 0) console.log(count, '/', ensemble.length);
    }
    renameSync(tmp, dest);
    console.log('Verified ' + count + ' ensemble recordings. Run npm run build or npm run serve.');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
