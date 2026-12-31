// node tools/sanjo12/pack.mjs raw rebuilt.g12
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pack, unpack } from '../../packages/instruments/codec.js';

const [, , dir, file] = process.argv;
const rows = JSON.parse(readFileSync(join(dir, 'index.json')));
const blocks = [];
for (const z of rows) {
  const b = readFileSync(join(dir, z.id + '.raw'));
  const pcm = new Int16Array(b.buffer, b.byteOffset, z.n);
  const compressed = await pack([pcm]);
  const [test] = await unpack(compressed, z.n, 1);
  if (!Buffer.from(test.buffer).equals(b)) throw new Error(z.id);
  z.size = compressed.length;
  blocks.push(compressed);
}
const header = Buffer.from(JSON.stringify({
  version: 1, rate: 48000,
  source: '국립국악원 국악기 디지털 음원 · 산조가야금 단음 · 공공누리 제1유형 · 발췌 및 가공',
  url: 'https://www.gugak.go.kr/digitaleum/front/monotone/list.do', rows
}));
const length = Buffer.alloc(4);
length.writeUInt32LE(header.length);
const data = Buffer.concat([length, header, ...blocks]);
writeFileSync(file, data);
console.log(file, data.length, 'bytes');
