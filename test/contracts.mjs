import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseSong, serializeSong, validateSong, newSong, faults, TORI } from '@jangdan/score';
import { arrange, readSol, plain, readMidi, STAR } from '@jangdan/arranger';
import { score, uses12 } from '@jangdan/instruments';
import { Shelf } from '../apps/studio/save.js';

// The two libraries can be used separately. Static imports cannot reach a sibling implementation.
for (const folder of ['score', 'arranger', 'instruments']) {
  const dir = 'packages/' + folder + '/';
  const manifest = JSON.parse(readFileSync(dir + 'package.json'));
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), folder === 'score' ? [] : ['@jangdan/score']);
  for (const name of readdirSync(dir).filter(s => s.endsWith('.js'))) {
    const code = readFileSync(dir + name, 'utf8');
    for (const [, spec] of code.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g)) {
      assert.ok(/^\.\/[\w-]+\.js$/.test(spec) || (folder !== 'score' && spec === '@jangdan/score'), dir + name + ' imports ' + spec);
    }
  }
}

const original = readSol(STAR);
const snapshot = structuredClone(original);
for (const air of [0, 1]) for (const level of [0, 1, 2]) {
  const opts = { air, level, seed: 42 };
  const versions = arrange(original, opts);
  const other = arrange(original, { ...opts, sanjo12: false });
  assert.equal(versions.length, 3);
  for (const [i, { song }] of versions.entries()) {
    const before = JSON.stringify(song);
    const parsed = parseSong(serializeSong(song));
    assert.deepEqual(parsed, JSON.parse(before));
    assert.deepEqual(song.tracks.map(t => t.notes), other[i].song.tracks.map(t => t.notes));
    for (const track of song.tracks.filter(t => t.inst === 'gayageum')) assert.ok(uses12(song, track));
    assert.ok(!score(other[i].song, false).some(e => e.sanjo12));
    assert.deepEqual(score(parsed, false), score(song, false));
    assert.equal(JSON.stringify(song), before);
  }
}
assert.deepEqual(original, snapshot);
assert.ok(score(plain(original)).some(n => n.sanjo12));
assert.ok(!score(plain(original, 100, { sanjo12: false })).some(n => n.sanjo12));
assert.throws(() => arrange(readSol('없는음')));
assert.throws(() => arrange(original, { level: -1 }));
assert.throws(() => readMidi(Uint8Array.of(0)));
assert.throws(() => validateSong({ ...newSong(), bpm: Infinity }), /bpm/);
const old = newSong({ extension: { keep: true } });
old.tracks[0].notes.push({ s: 0, p: 60, l: 2 });
old.tracks[1].notes.push({ s: 0, p: '쿵' });
assert.deepEqual(parseSong(serializeSong(old)), old);
assert.ok(!score(old).some(n => n.sanjo12));
assert.throws(() => validateSong({ ...old, tracks: [old.tracks[0], old.tracks[0]] }), /id/);
assert.throws(() => validateSong({ ...old, tracks: [{ ...old.tracks[0], notes: [{ s: 0, p: NaN }] }] }), /\.p/);

// Project-specific melodic preference can be switched off for analysis of user input.
const line = [67, 69, 67, 64].map((p,s) => ({ p, s }));
const tori = Object.keys(TORI).find(key => faults(key, 60, line).some(x => x.why === '솔라솔미 꼴'));
assert.ok(tori);
assert.equal(faults(tori, 60, line, { style: false }).length, faults(tori, 60, line).length - 1);

const key = 'gugak:songs:' + old.id;
const saved = JSON.stringify({ body: old, at: 1 });
const data = new Map([[key, saved]]);
globalThis.localStorage = {
  get length() { return data.size; }, key: i => [...data.keys()][i],
  getItem: k => data.get(k), setItem: (k, v) => data.set(k, v),
};
const shelf = new Shelf('songs', () => {});
assert.deepEqual(shelf.body(old.id), old);
assert.equal(data.get(key), saved);
shelf.set('copy', { ...old, id: 'copy' });
assert.equal(data.get(key), saved);
assert.deepEqual(new Shelf('songs', () => {}).body('copy').tracks, old.tracks);
console.log('Package boundaries, independent voices, v1 score and saved-song compatibility passed.');
