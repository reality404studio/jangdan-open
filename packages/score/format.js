// A v1 document is the interchange format. Keep extension fields and old voice choices intact.
import { JANGDAN, INSTS } from './theory.js';

function requireField(condition, field) {
  if (!condition) throw new TypeError('Invalid v1 score at ' + field);
}

export function validateSong(song) {
  requireField(song?.v === 1, 'v');
  requireField(Object.hasOwn(JANGDAN, song.jd), 'jd');
  requireField(Number.isFinite(song.bpm) && song.bpm > 0, 'bpm');
  requireField(Number.isSafeInteger(song.bars) && song.bars > 0, 'bars');
  requireField(Array.isArray(song.tracks), 'tracks');
  const ids = new Set();
  for (const [i, track] of song.tracks.entries()) {
    const where = 'tracks[' + i + ']';
    requireField(typeof track?.id === 'string' && track.id && !ids.has(track.id), where + '.id');
    ids.add(track.id);
    requireField(Object.hasOwn(INSTS, track.inst), where + '.inst');
    requireField(track.sanjo12 === undefined || typeof track.sanjo12 === 'boolean', where + '.sanjo12');
    requireField(Array.isArray(track.notes), where + '.notes');
    for (const [j, note] of track.notes.entries()) {
      const path = where + '.notes[' + j + ']';
      requireField(Number.isFinite(note?.s) && note.s >= 0, path + '.s');
      requireField(note.l === undefined || (Number.isFinite(note.l) && note.l > 0), path + '.l');
      const stroke = INSTS[track.inst].fam === 'hit' || track.phrase;
      requireField((Number.isFinite(note.p) && note.p >= 0 && note.p <= 127) ||
        (stroke && typeof note.p === 'string' && note.p.length > 0), path + '.p');
      for (const key of ['v', 'd']) {
        requireField(note[key] === undefined || Number.isFinite(note[key]), path + '.' + key);
      }
    }
  }
  return song;
}

export const parseSong = text => validateSong(JSON.parse(text));
export const serializeSong = song => JSON.stringify(validateSong(song), null, 2);
