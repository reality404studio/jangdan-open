// Arrange without a browser, a sampler or a network connection.
import { readFileSync } from 'node:fs';
import { arrange, readMidi, readSol, STAR } from '@jangdan/arranger';
import { serializeSong } from '@jangdan/score';

const [path, selected] = process.argv.slice(2);
let tune;
if (!path) tune = readSol(STAR);
else if (/\.midi?$/i.test(path)) {
  const { lines, best } = readMidi(readFileSync(path));
  tune = lines[selected === undefined ? best : Number(selected)];
  if (!tune) throw new RangeError('Missing MIDI line. Use an index from 0 to ' + (lines.length - 1));
} else tune = readSol(readFileSync(path, 'utf8'));

const versions = arrange(tune, { air: 1, level: 1, seed: 17 });
for (const { mood, tori, jd, kept, all, moved, cut } of versions) {
  console.error(mood, tori, jd, { kept, all, moved, cut });
}
console.log(serializeSong(versions[0].song));
