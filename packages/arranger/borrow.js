// 바깥에서 가져온 가락 하나 → 국악 편곡. 화면 없이 도는 셈만 있다.
// 차례: 읽기(계이름, MIDI) → 토리와 도의 높이 고르기 → 토리에 없는 음 옮기기 → 장단의 소박에 앉히기 → 사이를 꾸미기 → 다른 악기 붙이기.
// 원곡의 음은 '뼈'다. 뼈는 때도 높이도 지키고, 꾸미는 음은 그 사이에만 놓는다. 앞에 선 악기의 가락은 여기서 정한 그대로 쓰고, 나머지 악기만 build.js 가 붙인다.
import { JANGDAN, INSTS, stepsOf, barSec, TORI, ladder, degree, faults, dice, newId, newTrack } from '@jangdan/score';
import { construct, dress } from './build.js';

const mod = (x) => ((x % 12) + 12) % 12, round = (x) => Math.round(x * 100) / 100;
export const LEVELS = { 0: ['원곡 그대로', '음을 더하지 않고 장단에만 앉혀요'], 1: ['알맞게', '긴 음 끝에 잔 음을 조금 넣고 떨어요'], 2: ['국악답게', '사이사이 잔 음과 시김새를 많이 넣어요'] };
/** 여백 있게 지을 때의 말. 음은 어느 쪽도 더하지 않고, 떠는 양만 다르다 */
export const AIRY = { 0: '음을 더하지 않고, 긴 음을 조금만 떨어요', 1: '음을 더하지 않고, 긴 음을 토리의 말씨대로 떨어요', 2: '음을 더하지 않고, 긴 음을 더 자주 떨고 흘려요' };
export const STAR = '도 도 솔 솔 | 라 라 솔 - | 파 파 미 미 | 레 레 도 -\n솔 솔 파 파 | 미 미 레 - | 솔 솔 파 파 | 미 미 레 -\n도 도 솔 솔 | 라 라 솔 - | 파 파 미 미 | 레 레 도 -';
export const MOST = 32; // 곡의 장단 수는 여기까지

// ---------------------------------------------------------------- 읽기. 꼴: { beats: 모두 몇 박, meter: 한 마디의 박, notes: [{ t 박, l 박, p midi }] }
const SYL = { 도: 0, 레: 2, 미: 4, 파: 5, 솔: 7, 라: 9, 시: 11 };
/** 계이름 읽기. 한 칸이 한 박. - 이어지기, . 쉬기, 붙여 쓴 '솔라'는 한 박을 나눈다. ' 나 ↑ 는 한 옥타브 위, _ 나 ↓ 는 아래. 못 읽은 말은 bad 에 */
export function readSol(text, meter = 4) {
  const notes = [], bad = []; let t = 0;
  for (const word of text.normalize('NFC').replace(/[|,\n\r\t/]/g, ' ').split(' ').filter(Boolean)) {
    if (/^[-–—~]+$/.test(word)) { if (notes.length && Math.abs(notes.at(-1).t + notes.at(-1).l - t) < 0.001) notes.at(-1).l += word.length; t += word.length; continue; }
    if (/^\.+$/.test(word) || word === '쉼') { t += word === '쉼' ? 1 : word.length; continue; }
    const tail = /[-–—]+$/.exec(word)?.[0].length ?? 0, body = tail ? word.slice(0, -tail) : word, cells = [...body.matchAll(/([도레미파솔라시])([#♯b♭]?)(['’↑]*)([_↓]*)|[-.]/g)];
    if (!cells.length || cells.map((c) => c[0]).join('') !== body) { bad.push(word); continue; }
    const l = 1 / cells.length; for (const [i, c] of cells.entries()) { const at = t + i * l; if (c[0] === '-') { if (notes.length) notes.at(-1).l += l; } else if (c[0] !== '.') notes.push({ t: at, l, p: 60 + SYL[c[1]] + (c[2] ? ('#♯'.includes(c[2]) ? 1 : -1) : 0) + 12 * (c[3].length - c[4].length) }); }
    if (tail && notes.length) notes.at(-1).l += tail; t += 1 + tail;
  }
  return { beats: t, meter, notes, bad };
}
/** MIDI 파일 읽기 → { meter, lines: [{ name, beats, meter, notes }], best }. 음이 든 줄마다 가장 높은 소리만 남긴다. best 는 노래로 보이는 줄의 차례 */
export function readMidi(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), word = (o) => String.fromCharCode(...bytes.subarray(o, o + 4)); if (bytes.length < 14 || word(0) !== 'MThd') throw new Error('MIDI 파일이 아니에요');
  const div = v.getUint16(12); if (div & 0x8000 || !div) throw new Error('박자가 적혀 있지 않은 MIDI라 읽을 수 없어요'); let o = 8 + v.getUint32(4), sig = null; const raw = new Map();
  for (let track = 0; o + 8 <= bytes.length; track++) {
    const id = word(o), end = o + 8 + v.getUint32(o + 4); if (end > bytes.length) throw new Error('끝이 잘린 MIDI 파일이에요'); o += 8; if (id !== 'MTrk') { o = end; continue; }
    let t = 0, run = 0, name = ''; const on = new Map(), len = () => { let x = 0, b, size = 0; do { if (o >= end || ++size > 4) throw new Error('깨진 MIDI 파일이에요'); b = bytes[o++]; x = x * 128 + (b & 127); } while (b & 128); return x; };
    while (o < end) {
      t += len(); let s = bytes[o]; if (s & 128) o++; else s = run; if (s < 128) throw new Error('깨진 MIDI 파일이에요');
      if (s === 0xff) { const kind = bytes[o++], n = len(); if (o+n > end || (kind === 0x58 && (n < 2 || !bytes[o] || bytes[o+1] > 7))) throw new Error('깨진 MIDI 파일이에요'); if (kind === 3) name = new TextDecoder().decode(bytes.subarray(o, o + n)).trim(); if (kind === 0x58 && !sig) sig = [bytes[o], 2 ** bytes[o + 1]]; o += n; if (kind === 0x2f) break; continue; }
      if (s === 0xf0 || s === 0xf7) { const n = len(); if (o+n > end) throw new Error('깨진 MIDI 파일이에요'); o += n; continue; } run = s;
      const kind = s >> 4, ch = s & 15, short = kind === 12 || kind === 13;
      if (kind === 15 || o + (short ? 1 : 2) > end) throw new Error('깨진 MIDI 파일이에요');
      const a = bytes[o++], b = short ? 0 : bytes[o++];
      if (a > 127 || b > 127) throw new Error('깨진 MIDI 파일이에요'); if (ch === 9 || (kind !== 8 && kind !== 9)) continue;
      const key = ch * 128 + a, was = on.get(key); if (was) { was.l = (t - was.t) / div; on.delete(key); } if (kind === 9 && b) { const k = `${track}:${ch}`, n = { t, l: 0, p: a }; if (!raw.has(k)) raw.set(k, { get name() { return name; }, notes: [] }); raw.get(k).notes.push(n), on.set(key, n); }
    } o = end;
  }
  const [top, low] = sig ?? [4, 4], triple = low === 8 && top % 3 === 0, unit = triple ? 1.5 : 4 / low, meter = triple ? top / 3 : top, snap = (x) => Math.round(x * 12) / 12, lines = [];
  for (const { name, notes } of raw.values()) {
    const l = notes.map((n) => ({ t: snap(n.t / div / unit), l: Math.max(1 / 12, snap(n.l / unit)), p: n.p })).sort((a, b) => a.t - b.t || b.p - a.p), sky = []; let same = 0;
    for (const n of l) { const was = sky.at(-1); if (was && n.t === was.t) { same++; continue; } if (was && n.t < was.t + was.l - 0.01) { if (n.p < was.p - 2 && was.t + was.l >= n.t + n.l) { same++; continue; } was.l = n.t - was.t; } sky.push(n); }
    const skip = Math.floor(sky[0].t / meter + 0.001) * meter; for (const n of sky) n.t -= skip; // 앞의 빈 마디는 뺀다
    lines.push({ name: name || `${lines.length + 1}째 줄`, meter, beats: Math.ceil((sky.at(-1).t + sky.at(-1).l) / meter - 0.001) * meter, notes: sky, score: (/melod|vocal|voice|lead|sing|멜로디|노래|가락/i.test(name) ? 30 : 0) + sky.reduce((a, n) => a + n.p, 0) / sky.length - 25 * same / l.length + Math.min(10, sky.length / 4) });
  }
  if (!lines.length) throw new Error('이 MIDI에는 가락이 없어요'); return { meter, lines, best: lines.reduce((a, x, i) => x.score > lines[a].score ? i : a, 0) };
}

// ---------------------------------------------------------------- 토리에 맞추기
/** 토리에 없는 음을 옮긴다. 가까이 옮기되, 오르내리는 꼴과 거듭되는 꼴을 함께 지키는 길을 고른다 → { cost, ps } */
export function fitTori(notes, tori, key) {
  const base = 48 + key, all = ladder(tori, base, 0, 127); let rows = [];
  for (const [i, n] of notes.entries()) {
    const was = notes[i - 1], gap = was ? n.p - was.p : 0;
    rows.push(all.filter((p) => Math.abs(p - n.p) <= 4).map((p) => { const far = Math.abs(p - n.p), own = far ? (0.5 + 0.7 * far) * (0.6 + 0.4 * Math.min(3, n.l)) : 0; let from = -1, cost = own; if (was) { cost = Infinity; for (const [j, q] of rows[i - 1].entries()) { const d = p - q.p, c = q.cost + own + (gap && !d ? 1.6 : !gap && d ? 1.1 : gap * d < 0 ? 4 : 0) + 0.12 * Math.abs(d - gap); if (c < cost) cost = c, from = j; } } return { p, cost, from }; }));
  }
  let k = rows.at(-1).reduce((a, x, j, l) => x.cost < l[a].cost ? j : a, 0); const cost = rows.at(-1)[k].cost, ps = []; for (let i = notes.length - 1; i >= 0; i--) ps[i] = rows[i][k].p, k = rows[i][k].from; return { cost, ps };
}
/** 토리마다 가장 덜 바꾸는 도의 높이. 가락이 그 토리의 맺는 음에서 끝나면 더 좋게 본다 → 덜 바꾸는 차례 */
export function rank(notes) {
  return Object.keys(TORI).map((tori) => { let best = null; for (let key = -5; key <= 6; key++) { const f = fitTori(notes, tori, key), c = f.cost + (degree(f.ps.at(-1), 48 + key) === TORI[tori].home ? 0 : 5); if (!best || c < best.cost) best = { tori, key, cost: c, ps: f.ps }; } return best; }).sort((a, b) => a.cost - b.cost);
}

// ---------------------------------------------------------------- 장단에 앉히기
/** 한 박 안의 자리 → 소박. 둘로 나눈 박은 세 소박에서 길고 짧게(2:1), 셋으로 나눈 박은 그대로 */
export const seat = (f, g) => g !== 3 ? f * g : Math.abs(f * 3 - Math.round(f * 3)) < 0.05 ? Math.round(f * 3) : f <= 0.5 ? f * 4 : 2 + (f - 0.5) * 2;
/** 박(실수) → 곡의 처음부터 센 소박. 원곡의 한 박이 장단의 큰 박 하나다 */
export function toStep(beat, jd) { const g = JANGDAN[jd].groups, b = Math.floor(beat + 1e-6), i = b % g.length; return round(Math.floor(b / g.length) * stepsOf(jd) + g.slice(0, i).reduce((a, x) => a + x, 0) + seat(Math.max(0, beat - b), g[i])); }
/** 큰 박 하나에 원곡의 한 박을 앉힐 수 있는 장단 */
export const suits = (meter) => Object.keys(JANGDAN).filter((k) => { const n = JANGDAN[k].groups.length; return n <= 6 && n % meter === 0; });

/** 뼈 사이를 꾸민다. 뼈의 자리와 높이는 그대로 두고 뒤를 조금 덜어 잔 음을 넣는다. 새로 솔라솔미 꼴이 되면 넣지 않는다 */
export function adorn(bones, { tori, key, level, seed, jd }) {
  if (!level) return bones; const r = dice(seed), base = 48 + key, rungs = ladder(tori, base, 0, 127), out = [], big = Math.max(...JANGDAN[jd].groups);
  for (const [i, n] of bones.entries()) {
    const next = bones[i + 1], one = { ...n }; out.push(one); if (!next || next.s - n.s - n.l > 0.05 || n.l < big - 0.01) continue; const a = rungs.indexOf(n.p), b = rungs.indexOf(next.p), long = n.l > big + 0.01; if (a < 0 || b < 0 || r() > (long ? [0, 0.7, 0.95][level] : [0, 0.12, 0.5][level])) continue;
    const near = Math.abs(b - a) > 1 ? b - Math.sign(b - a) : a === b ? a + (r() < 0.65 ? 1 : -1) : b + Math.sign(b - a), l = long && level > 1 && Math.abs(b - a) > 2 ? [near - Math.sign(b - a), near] : [near]; // 건너뛰는 자리는 사이 음으로 잇고, 거듭되는 자리는 이웃 음을 스친다
    const add = l.map((k, j) => ({ s: round(n.s + n.l - l.length + j), l: 1, p: rungs[k], v: round(n.v * 0.72), add: true })); if (add.some((x) => x.p === undefined)) continue;
    const bad = (x) => faults(tori, base, x).length, tail = bones.slice(i + 1, i + 4), head = out.slice(-4); if (bad([...head, ...add, ...tail]) > bad([...head, ...tail])) continue; one.l = round(n.l - l.length), out.push(...add);
  } return out;
}

// ---------------------------------------------------------------- 덜기
const LONG = 4.5; // 한 음에 맡기는 가장 긴 시간(초). 넘으면 다시 뜯는다
/** 여백 있게. 음높이가 바뀌는 자리는 모두 뜯고, 거듭되는 같은 음은 앞 음의 여운으로 남긴다. sec 은 소박의 초, first 면 노래 맨 처음의 거듭되는 음은 둔다
 *  반음 위의 음을 토리 음으로 옮긴 자리에 바로 그 음이 이어지면(파파 미미) 윗음에서 꺾어 내리는 한 음으로 낸다. 옮기며 잃은 음높이가 꺾는 소리로 남는다 */
export function thin(bones, tune, { tori, base, sec, first }) {
  const own = (x) => tune.notes[x.i].p, out = [], add = (x) => out.push({ ...x, ate: [] }), eat = (to, x) => { to.l = round(x.s + x.l - to.s), to.ate.push(x); };
  for (const [k, x] of bones.entries()) {
    const was = out.at(-1), before = bones[k - 1], joined = was && x.s - was.s - was.l < 0.05 && before.p === x.p && (x.s + x.l - was.s) * sec <= LONG;
    if (joined && own(before) === own(x) && !(first && k === 1)) eat(was, x);
    else if (joined && own(before) === x.p + 1 && own(x) === x.p && !was.o && own(was) === x.p + 1) was.o = 'kkeok', was.d = 1, was.hand = true, eat(was, x);
    else if (joined && was.o === 'kkeok' && own(x) === x.p) eat(was, x); else add(x);
  }
  // 거듭되는 음을 덜어 솔라솔미 꼴이 새로 이웃하게 되면 하나를 도로 뜯는다. 원곡에 있던 것과 꺾어 내는 음은 둔다
  const had = new Set(faults(tori, base, bones).map((f) => f.n.i)); for (let q = 0; q < 200; q++) {
    const hit = faults(tori, base, out).find((f) => f.why === '솔라솔미 꼴' && !had.has(f.n.i) && f.n.o !== 'kkeok' && !f.n.kept), i = hit ? out.indexOf(hit.n) : -1; if (i < 0) break; const from = [i - 1, i - 2, i - 3].map((j) => out[j]).find((x) => x?.ate.length && !x.o); if (!from) { hit.n.kept = true; continue; }
    const back = from.ate.pop(); from.l = round(back.s - from.s), out.splice(out.indexOf(from) + 1, 0, { ...back, ate: [] });
  } return out;
}

// ---------------------------------------------------------------- 편곡
const RECIPES = [
  { name: '다정하게', jd: ['gutgeori', 'semachi'], bpm: [80, 80], insts: ['daegeum', 'gayageum', 'janggu'], lead: ['daegeum', 'gayageum'], room: 'daecheong' },
  { name: '신나게', jd: ['jajin', 'semachi'], bpm: [100, 116], insts: ['gayageum', 'geomungo', 'daegeum', 'janggu'], lead: ['gayageum', 'daegeum'], room: 'madang' },
  { name: '구성지게', jd: ['jungjung', 'dodeuri'], bpm: [72, 72], insts: ['haegeum', 'gayageum', 'geomungo', 'janggu'], lead: ['haegeum', 'gayageum'], room: 'daecheong', from: ['t_yuk', 't_men', 't_susim'] },
];
const SING = { daegeum: 75, haegeum: 72, gayageum: 66 };
/** 악기의 음역으로 통째로 옮긴다. 넘치는 음만 따로 옥타브를 바꾼다 */
function register(notes, inst, { lo, hi } = INSTS[inst]) { const mean = notes.reduce((a, n) => a + n.p, 0) / notes.length, out = (k) => notes.filter((n) => n.p + k < lo || n.p + k > hi).length; let up = Math.round((SING[inst] - mean) / 12) * 12; for (const k of [up - 12, up + 12]) if (out(k) < out(up)) up = k; return notes.map((n) => { let p = n.p + up; while (p < lo) p += 12; while (p > hi) p -= 12; return { ...n, p }; }); }
/** 가락 하나 → 서로 다른 편곡 셋. [{ song, title, tori, jd, moved 옮긴 음, added 더한 음, kept 제자리에 남은 음, all, once 원곡 한 번의 장단 수, cut 잘린 박 }] */
export function arrange(tune, { level = 1, seed = 1, name = '가져온 가락', air = 1, sanjo12 = true } = {}) {
  if (!Array.isArray(tune?.notes) || !tune.notes.length) throw new TypeError('가락에 음이 없어요');
  if (tune.bad?.length) throw new TypeError('읽지 못한 음이 있어요');
  if (!Number.isFinite(tune.beats) || tune.beats <= 0 || !Number.isInteger(tune.meter) || tune.meter <= 0 ||
      tune.notes.some(n => !Number.isFinite(n.t) || n.t < 0 || !Number.isFinite(n.l) || n.l <= 0 || !Number.isInteger(n.p) || n.p < 0 || n.p > 127))
    throw new RangeError('가락의 박자나 음높이를 확인해 주세요');
  if (![0,1,2].includes(level)) throw new RangeError('level must be 0, 1 or 2');
  if (![0,1,false,true].includes(air) || typeof sanjo12 !== 'boolean' || !Number.isSafeInteger(seed))
    throw new TypeError('Check air, seed and sanjo12 options');
  const order = rank(tune.notes), used = new Set();
  return RECIPES.map((q, i) => {
    const pool = q.from ? order.filter((x) => q.from.includes(x.tori)) : order.filter((x) => !['t_yuk', 't_men', 't_susim'].includes(x.tori)), fit = pool.find((x) => !used.has(x.tori)) ?? pool[0]; used.add(fit.tori);
    const three = !(4 % tune.meter === 0) && suits(tune.meter).includes(q.jd[1]), jd = q.jd[Number(three)], bpm = q.bpm[Number(three)]; const variant = (air ? airUp : dressUp)(tune, fit, { ...q, mood: q.name, jd, bpm, level, seed: seed + i * 101, name });
    // The sample bank is a playback choice, independent of note density or ornament level.
    for (const track of variant.song.tracks) {
      if (track.inst === 'gayageum') track.sanjo12 = sanjo12;
    }
    return variant;
  });
}
/** 원곡의 음을 장단에 앉힌다 */
function seated(tune, ps, jd, end) { const G = JANGDAN[jd].groups.length, beat = (t) => t % G < 0.01 ? 0.88 : t % 1 < 0.01 ? 0.78 : 0.68; return tune.notes.map((x, i) => { const s = toStep(x.t, jd), e = Math.min(end, toStep(x.t + x.l, jd)); return { s, l: round(e - s), p: ps[i], v: beat(x.t), i }; }).filter((x) => x.s < end && x.l > 0); }
/** 여백 있게 편곡한다(yeobaek.js). 앞에 선 악기만 가락을 부르고, 나머지는 빈 데에 드물게 받친다 */
function airUp(tune, { tori, key, ps }, { mood, jd, bpm, insts, lead, room, level, seed, name }) {
  const G = JANGDAN[jd].groups.length, n = stepsOf(jd), once = Math.min(MOST, Math.max(1, Math.ceil(tune.beats / G - 0.001))), end = once * n, base = 48 + key, cut = Math.max(0, tune.beats - once * G), lap = barSec({ jd, bpm }) * once, turns = lap < 60 && once * 2 <= MOST ? 2 : 1, bars = once * turns, sec = barSec({ jd, bpm }) / n, bones = seated(tune, ps, jd, end);
  const passes = Array.from({ length: turns }, (_, k) => ({ inst: lead[k % lead.length], notes: thin(bones, tune, { tori, base, sec, first: k === 0 }) })), force = (x) => round((x.l * sec >= 1.1 ? 0.54 : 0.42) + (x.v - 0.68) * 0.5);
  const parts = passes.map(({ inst, notes }, k) => ({ inst, from: k * end, to: (k + 1) * end, notes: register(notes, inst, inst === 'gayageum' ? { lo: 43, hi: 76 } : undefined).map((x) => ({ s: round(x.s + k * end), l: x.l, p: x.p, v: force(x), ...(x.o && { o: x.o, d: x.d, hand: true }) })) }));
  const song = construct({ tori, jd, bpm, key, bars, insts, front: passes[0].inst, seed, air: 1, parts, rich: level }, { name: `${name}, ${mood}` }); song.id = newId(), song.named = true, song.room = room, delete song.build.parts;
  for (const t of song.tracks) { if (passes.some((x) => x.inst === t.inst)) t.hand = true; if (['daegeum', 'haegeum'].includes(t.inst)) t.life = [0.45, 0.75, 1][level]; }
  const one = passes[0].notes; return { song, air: 1, mood, tori, jd, once, turns, cut, lead: passes.map((x) => x.inst), all: bones.length, kept: one.length, bent: one.filter((x) => x.o === 'kkeok').length, shaken: song.tracks.reduce((a, t) => a + t.notes.filter((x) => typeof x.p === 'number' && x.o && x.o !== 'kkeok').length, 0), moved: bones.filter((x) => x.p !== tune.notes[x.i].p).length, added: 0, ps, line: one.map((x) => ({ s: x.s, l: x.l, p: x.p, i: x.i, add: false })) };
}
function dressUp(tune, { tori, key, ps }, { mood, jd, bpm, insts, lead, room, level, seed, name }) {
  const G = JANGDAN[jd].groups.length, n = stepsOf(jd), once = Math.min(MOST, Math.max(1, Math.ceil(tune.beats / G - 0.001))), end = once * n, base = 48 + key, cut = Math.max(0, tune.beats - once * G);
  const bones = seated(tune, ps, jd, end);
  const lap = barSec({ jd, bpm }) * once, turns = lap < 60 && once * 2 <= MOST ? 2 : 1, bars = once * turns, passes = Array.from({ length: turns }, (_, k) => ({ inst: lead[k % lead.length], notes: adorn(bones, { tori, key, level, seed: seed + k * 7, jd }).map((x) => ({ ...x, s: round(x.s + k * end) })) })), line = passes.flatMap((x) => x.notes).map(({ s, l, p, v }) => ({ s, l, p, v }));
  const grain = level > 1 ? 'sanjo' : 'plain', made = passes.map(({ inst }) => construct({ tori, jd, bpm, key, bars, insts, front: inst, seed, line, gaya: grain, geo: grain, hae: 'plain', rich: level }, { name: `${name}, ${mood}` })), song = made[0]; song.id = newId(), song.named = true, song.room = room, delete song.build.line;
  for (const t of song.tracks) {
    t.notes = passes.flatMap(({ inst, notes }, k) => inst === t.inst ? dress(register(notes, inst).map(({ s, l, p, v }) => ({ s, l, p, v })), { tori, base, inst, rich: level, seed, sec: barSec(song) / n }) : made[k].tracks.find((x) => x.inst === t.inst).notes.filter((x) => x.s >= k * end - 0.001 && x.s < (k + 1) * end - 0.001).map((x) => ({ ...x, l: round(Math.min(x.l, (k + 1) * end - x.s)) })));
    if (passes.some((x) => x.inst === t.inst)) t.hand = true, t.vol = round(Math.max(...made.map((m) => m.tracks.find((x) => x.inst === t.inst).vol))); // 앞에 선 가락은 다른 카드를 골라도 남는다
    if (['daegeum', 'haegeum'].includes(t.inst)) t.life = [0.45, 0.75, 1][level]; // 원곡에 가까울수록 음을 덜 흔든다
  }
  const first = passes[0].notes, at = (x) => first.find((y) => !y.add && y.i === x.i); return { song, mood, tori, jd, once, turns, cut, ps, lead: passes.map((x) => x.inst), all: bones.length, kept: bones.filter((x) => { const y = at(x); return y && y.s === x.s && y.p === x.p; }).length, moved: bones.filter((x) => x.p !== tune.notes[x.i].p).length, added: first.filter((x) => x.add).length, line: first.map((x) => ({ s: x.s, l: x.l, p: x.p, add: !!x.add })) };
}
/** 원곡을 가야금 한 줄로. 토리도 장단도 입히지 않는다. 한 박이 두 소박이다 */
export function plain(tune, bpm = 100, { sanjo12 = true } = {}) { const bars = Math.max(1, Math.ceil(tune.beats / 4 - 0.001)); return { v: 1, id: newId(), name: '원곡', performanceVersion: 1, jd: 'hwimori', bpm, bars, mode: 'seven', key: 0, room: 'bang', wet: 0.3, hum: 0, tracks: [newTrack('gayageum', { sanjo12, tune: 'all', notes: register(tune.notes, 'gayageum').map((x) => ({ s: round(x.t * 2), l: round(x.l * 2), p: x.p, v: x.t % tune.meter < 0.01 ? 0.85 : 0.75 })) })] }; }
/** 한쪽에서 듣던 자리를 다른 쪽의 자리로. 원곡의 몇째 박인지로 맞춘다 */
export const beatAt = (step, jd) => { const g = JANGDAN[jd].groups, n = stepsOf(jd); let k = step % n, i = 0; while (i < g.length - 1 && k >= g[i]) k -= g[i++]; return Math.floor(step / n) * g.length + i; };
