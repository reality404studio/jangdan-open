// 받은 녹음을 살핀다: 앞뒤 빈 곳 자르기, 몇 번 뜯었는지, 음높이, 크기. 파일 이름은 거드는 데만 쓴다.
import { filter, biquad, rms, peak } from './dsp.js';
import { INSTS, midiOf, hz } from '@jangdan/score';

export function mono(ch) { if (ch.length === 1) return ch[0]; const o = new Float32Array(ch[0].length); for (const c of ch) for (let i = 0; i < o.length; i++) o[i] += c[i] / ch.length; return o; }
/** 소리가 시작하고 끝나는 자리 */
export function edges(x, rate) {
  const w = Math.round(rate * 0.005), top = []; let max = 0;
  for (let i = 0; i < x.length; i += w) { const v = rms(x, i, Math.min(x.length, i + w)); top.push(v); if (v > max) max = v; }
  const a = top.findIndex((v) => v > max * 0.02), b = top.findLastIndex ? top.findLastIndex((v) => v > max * 0.0025) : (() => { let i = top.length - 1; while (i > 0 && top[i] <= max * 0.0025) i--; return i; })();
  return [Math.max(0, a * w - Math.round(rate * 0.004)), Math.min(x.length, (b + 2) * w)];
}
/** 새로 뜯거나 친 자리들(표본 번호) */
export function onsets(x, rate) {
  const h = filter(x, biquad('high', 900, 0.7, rate), new Float32Array(x.length)), w = Math.round(rate * 0.01), e = [], f = [];
  for (let i = 0; i < x.length; i += w) e.push(rms(h, i, Math.min(x.length, i + w))), f.push(rms(x, i, Math.min(x.length, i + w)));
  const max = Math.max(...e), top = Math.max(...f), out = [];
  for (let i = 0; i < e.length; i++) { const past = Math.max(1e-6, (e[i - 1] ?? 0) + (e[i - 2] ?? 0) + (e[i - 3] ?? 0)) / 3; if (e[i] > max * 0.10 && f[i] > top * 0.06 && e[i] > past * 1.7 && (!out.length || i * w - out.at(-1) > rate * 0.12)) out.push(Math.max(0, (i - 1) * w)); }
  return out.length ? out : [0];
}
/** 음높이(midi, 소수). 뜯은 뒤 자리를 잡은 여러 군데에서 재어 가운데 값을 쓴다. 음이 없으면 null.
 *  bow: 켜는 악기는 배음이 바탕음보다 커서, 처음 맞는 주기가 아니라 가장 잘 맞는 주기에 버금가는 것을 고른다 */
export function pitch(x, rate, lo = 45, hi = 1900, bow = false) {
  const down = Math.max(1, Math.round(rate / 24000)), r = rate / down, y = new Float32Array(Math.floor(x.length / down));
  const soft = down > 1 ? filter(x, biquad('low', 9000, 0.7, rate), new Float32Array(x.length)) : x;
  for (let i = 0; i < y.length; i++) y[i] = soft[i * down];
  const long = Math.floor(r / lo), win = 2048, got = [];
  for (const at of [0.10, 0.16, 0.24, 0.34, 0.46, 0.6, 0.8, 1.1]) {
    const s = Math.round(at * r); if (s + win + long >= y.length) break;
    if (rms(y, s, s + win) < 1e-4) continue;
    const d = new Float32Array(long + 1); let sum = 0;
    const short = Math.floor(r / hi); let best = -1;
    for (let t = 1; t <= long; t++) { let v = 0; for (let i = 0; i < win; i++) { const q = y[s + i] - y[s + i + t]; v += q * q; } sum += v; d[t] = sum ? v * t / sum : 1; }
    if (bow) { let m = 1; for (let t = Math.max(2, short); t < long; t++) if (d[t] < m) m = d[t]; if (m < 0.3) for (let t = Math.max(2, short); t < long; t++) if (d[t] <= m + 0.035 && d[t] <= d[t - 1] && d[t] <= d[t + 1]) { best = t; break; } if (best < 0) continue; }
    else for (let t = Math.max(2, short); t < long; t++) if (d[t] < 0.14) { while (t + 1 < long && d[t + 1] < d[t]) t++; best = t; break; }
    if (best < 0) { let m = 0.32; for (let t = Math.max(2, short); t < long; t++) if (d[t] < m) m = d[t], best = t; }
    if (best < 0) continue;
    const a = d[best - 1], b = d[best], c = d[best + 1] ?? b, move = (a - c) / (2 * (a - 2 * b + c) || 1); got.push(midiOf(r / (best + Math.max(-1, Math.min(1, move)))));
  }
  if (!got.length) return null;
  got.sort((a, b) => a - b); const mid = got[got.length >> 1], same = got.filter((v) => Math.abs(v - mid) < 0.7);
  return same.length * 2 >= got.length ? same.reduce((a, b) => a + b, 0) / same.length : null;
}
/** 악기를 알 때의 음높이. 켜는 악기는 그 악기의 음역 안에서만 찾는다 */
export function pitchOf(x, rate, inst) {
  const i = INSTS[inst]; if (i?.fam !== 'bow') return pitch(x, rate); let m = pitch(x, rate, hz(i.lo - 3), hz(i.hi + 3), true); if (m === null || m - 12 < i.lo - 3) return m;
  // 한 옥타브 아래가 바탕음이면 그 홀수 배음(1, 3, 5)이 들어 있다. 진짜 녹음에서 맞을 때 -23dB 위, 아닐 때 -38dB 아래였다
  const f = hz(m - 12), n = Math.min(x.length, Math.round(rate * 0.2)), at = Math.max(0, Math.min(x.length - n, Math.round(x.length * 0.35))), tone = (h) => { let top = 0; for (let c = -40; c <= 40; c += 5) { const w = 2 * Math.PI * h * f * 2 ** (c / 1200) / rate; let a = 0, b = 0; for (let k = 0; k < n; k++) { const v = x[at + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / n)); a += v * Math.cos(w * k), b += v * Math.sin(w * k); } top = Math.max(top, Math.hypot(a, b)); } return top; };
  const odd = Math.max(tone(1), tone(3), tone(5)), even = Math.max(tone(2), tone(4), tone(6)); if (odd > even * 0.028) m -= 12; return m;
}
export const HEAR = 3; // 음높이를 재는 법이 바뀌면 올린다. 켜는 악기의 재료에 pv 로 적어 두고, 옛것은 켤 때 다시 잰다
/** 크기를 고르게 맞추는 배수. 처음 0.4초의 세기로 잰다 */
export function level(ch, rate) { const x = mono(ch), r = rms(x, 0, Math.min(x.length, Math.round(rate * 0.4))), p = peak(ch); return Math.min(0.12 / Math.max(1e-6, r), 0.9 / Math.max(1e-6, p)); }

const clean = (name) => name.normalize('NFC').replace(/\.[^.]+$/, '');
/** 이름에서 악기 알아보기. 폴더 이름까지 본다. 못 알아보면 null */
export function guessInst(path) {
  const s = path.normalize('NFC').toLowerCase();
  let best = null, at = -1;
  for (const [id, inst] of Object.entries(INSTS)) for (const w of inst.words) { if (w.length === 1 && !new RegExp(`(^|[^가-힣])${w}([^가-힣]|$)`).test(s)) continue; if (w.length < 5 && /^[a-z]/.test(w) && !new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(s)) continue; const i = s.lastIndexOf(w); if (i > at) at = i, best = id; }
  return best;
}
export function guessStroke(inst, path) {
  const s = clean(path).toLowerCase(), all = INSTS[inst].strokes ?? [];
  const also = { 더러러러: ['더러러러', '더러', '굴림', 'roll'], 기덕: ['기덕', '겹채', 'gideok'], 덩: ['덩', '합장단', '합', 'deong'], 쿵: ['쿵', '궁', '북편', 'kung', 'gung'], 덕: ['덕', '채편', '편', '떡', 'deok'], 꽹과리: ['꽹과리', '꽹가리', 'kkwaeng'], 징: ['징', 'jing'], 북: ['북', '좌고', '용고', '소고', 'buk'], 박: ['박', 'bak'] };
  for (const k of Object.keys(also)) if (all.includes(k) && also[k].some((w) => s.includes(w))) return k;
  if (all.includes('더') && /(^|[^가-힣])더([^가-힣]|$)/.test(s)) return '더';
  return null;
}
const LONG = /riff|리프|arpeggio|아르페|glissando|글리산도|장단|악구|phrase|loop|technique|triad|ornament|도드리|산조_|bpm/i;

/** 묶음에 든 '음원 안내' 글을 읽는다. '덩 / 강 / Janggu_1_1.wav' → 파일 이름마다 { label, layer } */
export function readGuide(text) { const out = {}; for (const row of text.split(/\r?\n/)) { const part = row.split(' / ').map((v) => v.trim()), file = part.at(-1); if (part.length < 2 || !/\.(wav|mp3|m4a|aiff?|flac|ogg)$/i.test(file)) continue; const words = part.slice(0, -1), layer = { 약: 1, 중: 2, 강: 3 }[words.at(-1)]; out[file.normalize('NFC')] = { label: (layer ? words.slice(0, -1) : words).join(' '), layer }; } return out; }
/** 세게 울린 첫 자리: 기덕처럼 앞에 작은 소리가 붙은 것은 본 소리가 박에 놓여야 한다 */
function mainHit(x, rate, hits) { let top = 0; const e = hits.map((s) => { const v = rms(x, s, Math.min(x.length, s + Math.round(rate * 0.05))); if (v > top) top = v; return v; }); return hits[e.findIndex((v) => v > top * 0.75)] / rate; }

/** 파일 하나 → 재료 여럿. ch 는 Float32Array 들. told 는 안내 글이 알려 준 { label, layer } */
export function digest(path, ch, rate, forced, told = {}) {
  const name = told.label ? `${told.label}${told.layer ? ' ' + '약중강'[told.layer - 1] : ''}` : clean(path.split('/').at(-1)), inst = forced ?? guessInst(path), fam = INSTS[inst]?.fam, whole = mono(ch), [a, b] = edges(whole, rate), cut = ch.map((c) => c.slice(a, b)), x = mono(cut), sec = x.length / rate;
  if (sec < 0.02 || peak(cut) < 1e-4) return { name, inst, zones: [], why: '소리가 비어 있어요' };
  const hits = onsets(x, rate), bpm = Number(/bpm[ _-]*(\d{2,3})/i.exec(name)?.[1] ?? /(\d{2,3})[ _-]*bpm/i.exec(name)?.[1] ?? 0);
  const make = (from, to, more) => { const part = cut.map((c) => { const p = c.slice(from, to), n = Math.min(p.length, Math.round(rate * 0.02)); if (to < c.length) for (let i = 0; i < n; i++) p[p.length - 1 - i] *= i / n; return p; }); return { name, inst, ch: part, rate, gain: level(part, rate), top: peak(part), ...(fam === 'bow' && { pv: HEAR }), ...more }; };
  if (fam === 'hit') { const long = /장단/.test(told.label ?? name) || (sec > 3 && hits.length > 5 && inst === 'janggu'), stroke = guessStroke(inst, told.label ?? path); if (long) return { name, inst, zones: [make(0, x.length, { kind: 'phrase', p: name, bpm })] }; return { name, inst, zones: [make(0, x.length, { kind: 'hit', p: stroke ?? INSTS[inst].strokes[0], unsure: !stroke, bpm, layer: told.layer, ...(stroke === '기덕' && { pre: mainHit(x, rate, hits) }), ...(stroke === '더러러러' && { hits: hits.map((h) => h / rate) }) })] }; }
  const notes = hits.map((s, i) => ({ s, e: hits[i + 1] ?? x.length })).filter((n) => n.e - n.s > rate * 0.15).map((n) => ({ ...n, m: pitchOf(x.subarray(n.s, n.e), rate, inst) })), sure = notes.filter((n) => n.m !== null);
  const one = sure.length && sure.every((n) => Math.abs(n.m - sure[0].m) < 0.6), many = sure.length > 1 && !one;
  if (/음계/.test(told.label ?? name) && many) return { name, inst, zones: sure.map((n) => make(n.s, n.e, { kind: 'note', m: n.m })) }; // 음계를 죽 연주한 녹음은 음마다 나눈다
  if (LONG.test(name) && (many || sec > 5) || (many && sec > 2.5 && hits.length > 3)) return { name, inst, zones: [make(0, x.length, { kind: 'phrase', bpm, p: name })] };
  if (!sure.length) { const m = pitchOf(x, rate, inst); return { name, inst, zones: [make(0, x.length, m === null ? { kind: 'phrase', p: name, bpm, unsure: true } : { kind: 'note', m })] }; }
  if (one && sure.length > 1) return { name, inst, zones: sure.map((n) => make(n.s, n.e, { kind: 'note', m: n.m })) }; // 한 파일에 같은 음을 여리게, 세게 담은 것
  return { name, inst, zones: [make(0, x.length, { kind: 'note', m: sure[0].m })] };
}
/** 악구를 음마다 쪼갠다 */
export function slice(zone) { const x = mono(zone.ch), rate = zone.rate, hits = onsets(x, rate); return hits.map((s, i) => [s, hits[i + 1] ?? x.length]).filter(([s, e]) => e - s > rate * 0.12).map(([s, e]) => { const ch = zone.ch.map((c) => { const p = c.slice(s, e), n = Math.min(p.length, Math.round(rate * 0.02)); for (let i = 0; i < n; i++) p[p.length - 1 - i] *= i / n; return p; }); return { ...zone, ch, m: pitch(mono(ch), rate), kind: 'note', gain: level(ch, rate), top: peak(ch), bpm: 0 }; }).filter((z) => z.m !== null); }
