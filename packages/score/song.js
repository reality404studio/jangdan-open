// Version 1 song records contain plain data. Timing is in subdivisions of the jangdan.
import { JANGDAN, INSTS, toMidi } from './theory.js';
export const RING = { pluck: 0.55, bow: 0.10, wind: 0.10, hit: 0.4 };
export const newId = () => Math.random().toString(36).slice(2, 9);
const MARK = { '~': 'nong', '^': 'jeon', '/': 'chu', '\\': 'toe', '`': 'kkeok', '"': 'seul' };

/** 한 줄 악보 읽기. 'G4~ - . A4' : 음, 시김새 표시, - 이어지기, . 쉬기. | 는 눈금일 뿐이다 */
export function read(text, { from = 0, v = 0.8, key = 0 } = {}) { const out = []; let s = from; for (const w of text.trim().split(/\s+/)) { if (w === '|') continue; if (w === '-') { if (out.length) out.at(-1).l++; } else if (w !== '.') { const o = MARK[w.at(-1)], n = o ? w.slice(0, -1) : w; out.push({ s, p: toMidi(n) + key, l: 1, v, ...(o && { o }) }); } s++; } return out; }

export function newTrack(inst, more = {}) { const fam = INSTS[inst].fam; return { id: newId(), inst, tune: inst === 'gayageum' ? 'sanjo' : 'mode', vol: fam === 'hit' ? 0.6 : fam === 'pluck' ? 0.9 : 0.5, pan: 0, send: { pluck: 0.4, bow: 0.55, wind: 0.6, hit: 0.3 }[fam], ring: RING[fam], tone: 0.5, notes: [], ...more }; }
export function newSong(more = {}) { return { v: 1, id: newId(), name: '새 곡', jd: 'gutgeori', bpm: JANGDAN.gutgeori.bpm, bars: 8, mode: 'pyeong', key: 0, room: 'daecheong', wet: 0.5, hum: 0.5, tracks: [newTrack('gayageum'), newTrack('janggu')], ...more }; }
