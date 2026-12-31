import { readFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';

const manifest = file => JSON.parse(readFileSync(file, 'utf8')).zones;
export const base = manifest('samples/kit/kit.json');
export const ensemble = manifest('samples/ensemble.json');
export const bank = {
  file: 'sanjo12.g12', bytes: 21556280,
  sha256: 'bb56f85b099cb008f569fd8418a3336b97aa8b72647c972d119238251b066750',
};
if (base.length !== 20 || ensemble.length !== 151) throw new Error('Incomplete sample manifest');
const known = new Set();
for (const zone of [...base, ...ensemble]) {
  if (!/^[a-z0-9-]+\.(flac|wav)$/.test(zone.file) || zone.from !== 'gugak' ||
      !zone.src || known.has(zone.file)) throw new Error('Invalid sample entry ' + zone.file);
  known.add(zone.file);
}

export function verify(data, meta) {
  if (data.length !== meta.bytes || createHash('sha256').update(data).digest('hex') !== meta.sha256) {
    throw new Error('Recording size or checksum mismatch for ' + meta.file);
  }
  return data;
}

export function readSample(dir, meta) {
  const file = dir + '/' + meta.file;
  if (!lstatSync(file).isFile()) throw new Error('Expected a regular file at ' + file);
  return verify(readFileSync(file), meta);
}

// One binary per articulation in Git. Preserve the original v1 row order at runtime.
export function readBank() {
  const dir = 'samples/sanjo12/';
  const header = Buffer.from(readFileSync(dir + 'index.json', 'utf8').trimEnd());
  const { rows } = JSON.parse(header);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(header.length);
  const blocks = [size, header];
  const parts = new Map();
  for (const { art, size } of rows) {
    if (!/^(plain|deep|light|break|rise|roll|pair)$/.test(art)) throw new Error('Unknown articulation');
    const part = parts.get(art) ?? readFileSync(dir + art + '.bin');
    blocks.push(part.subarray(0, size));
    parts.set(art, part.subarray(size));
  }
  if ([...parts.values()].some(part => part.length)) throw new Error('Unused sample bytes');
  return verify(Buffer.concat(blocks), bank);
}
