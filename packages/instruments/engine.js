// Playback and offline rendering share the same event scheduler and sound sources.
import { RING, INSTS, stepSec, stepsOf, rowsOf, MODES, hz, JANGDAN, TORI, ladder } from '@jangdan/score';
export { RING };
import { RATE, biquad, filter, dice, hash, convolve, room, peak, lufs, db } from './dsp.js';
import { breaths, phrase, seedOf } from './breath.js';
import { skin } from './skin.js';
import { uses12, finger12, pluck12 } from './gaya12.js';
import { drum, WARM } from './drum.js';
import { strikeBoard, hush } from './suldae.js';

/** 시김새: 시간 t 에서 음이 얼마나 움직였나(센트). d 는 음의 길이, k 는 깊이(1이 보통), quick 은 떠는 빠르기(1이 보통)
 *  켜는 악기의 굵은 농음은 국악원 해금 산조 녹음을 잰 꼴이다: 1초에 4.7번, 제 음에서 아래로만 205센트, 아래로 갈 때 7dB 여려지고, 다음 음으로 넘어가기 전에 곧게 멎는다 */
export function bend(orn, t, d, k, fam, quick = 1) {
  if (orn === 'gulg' || orn === 'yalp') {
    const big = orn === 'gulg', pluck = fam === 'pluck', from = pluck ? (big ? 0.05 : 0.12) : big ? 0.07 : Math.min(0.3, d * 0.3), s = t - from; if (s <= 0) return 0; const grow = Math.min(1, s / (big ? 0.10 : 0.3)), calm = pluck ? Math.exp(-s / (big ? 2.2 : 1.6)) : d > 0.7 ? Math.max(0, Math.min(1, (d * 0.84 - t) / 0.12)) : 1;
    if (pluck) return (big ? 235 : 48) * k * grow * calm * (1 - Math.cos(2 * Math.PI * (big ? 5.5 : 5.2) * quick * s)) / 2; // 줄은 눌러서만 떨 수 있어 위로만 움직인다
    return big ? -205 * k * grow * calm * (1 - Math.cos(2 * Math.PI * 4.7 * quick * s)) / 2 : 24 * k * grow * Math.sin(2 * Math.PI * 5 * quick * s);
  }
  if (orn === 'kku') { const s = Math.max(0, Math.min(1, (t - 0.055) / 0.05)); return 200 * k * (1 - s * s * (3 - 2 * s)); }
  if (orn === 'nong') { const from = Math.min(0.22, d * 0.25), s = t - from; if (s <= 0) return 0; const deep = Math.min(1, s / 0.35) * 95 * k * (fam === 'pluck' ? Math.exp(-s / 1.6) : 1); return fam === 'pluck' ? deep * (1 - Math.cos(2 * Math.PI * 5.1 * s)) / 2 : deep * 0.55 * Math.sin(2 * Math.PI * 5.4 * s); }
  if (orn === 'jeon') { const s = (t - Math.min(0.10, d * 0.2)) / 0.20; return s > 0 && s < 1 ? 200 * k * Math.sin(Math.PI * s) ** 2 : 0; }
  if (orn === 'kkal') { const s = Math.max(0, Math.min(1, (t - d + 0.13) / 0.07)); return 150 * k * s * s * (3 - 2 * s); }
  if (orn === 'chu') { const s = Math.max(0, Math.min(1, (t - d * 0.45) / Math.max(0.08, d * 0.4))); return 200 * k * s * s * (3 - 2 * s); }
  if (orn === 'toe') { const s = Math.max(0, Math.min(1, (t - d * 0.40) / Math.max(0.08, d * 0.5))); return -200 * k * s * s * (3 - 2 * s); }
  if (orn === 'kkeok') { const s = Math.max(0, Math.min(1, (t - 0.10) / 0.07)); return 100 * k * (1 - s * s * (3 - 2 * s)); }
  return 0;
}
export const line = (pts, t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (t - a) / Math.max(1e-4, b - a); } return pts.at(-1)[1]; };

/** 끌어 내는 소리가 정말 울리는 끝(표본 번호). 음계를 죽 연주한 녹음은 음 뒤에 몇 초씩 빈 데가 딸려 온다 */
const lives = new WeakMap();
function lived(zone) {
  const key = zone.pcm ?? zone.ch, had = lives.get(key); if (had) return had; const x = zone.ch[0], w = Math.max(1, Math.round(zone.rate * 0.05)), e = []; let top = 0;
  for (let i = 0; i + w <= x.length; i += w) { let v = 0; for (let j = i; j < i + w; j += 2) v += x[j] * x[j]; e.push(v), top = Math.max(top, v); }
  let end = x.length; for (let i = 8; i + 2 < e.length; i++) if (e[i] < top * 0.0016 && e[i + 1] < top * 0.0016 && e[i + 2] < top * 0.0016) { end = i * w; break; } // 가장 큰 데보다 28dB 넘게 작은 채로 0.15초
  // 크기는 첫머리가 아니라 죽 울리는 가운데로 맞춘다. 첫 숨이 세거나 여린 음이 섞여도 가락이 고르다
  const a = Math.floor(end * 0.06), b = Math.max(a + w, Math.floor(end * 0.7)); let v = 0, n = 0; for (let j = a; j < b && j < x.length; j += 2) v += x[j] * x[j], n++; const got = { end, gain: Math.min(0.12 / Math.max(1e-6, Math.sqrt(v / Math.max(1, n))), 0.9 / Math.max(1e-6, Math.sqrt(top / (w / 2)) * 1.6)) };
  lives.set(key, got); return got;
}

/** 소리 한 번을 계산한다 → 소리 하나나 둘(왼쪽, 오른쪽). 48kHz.
 *  v: { zone, p, dur, ring 놓은 뒤 사그라드는 시간, vel, orn, deep, b 손으로 그린 휨, slide 끝까지 미끄러질 반음, tone 밝기, hi 낮은 소리 깎기, rev 거꾸로, skip 앞 자르기, soft 서서히 커지기 } */
export function voice(v) {
  const { zone } = v, inst = INSTS[zone.inst], long = inst?.fam === 'bow' || inst?.fam === 'wind', semis = zone.kind === 'note' ? v.p - zone.m : v.shift ?? 0, base = 2 ** (semis / 12) * zone.rate / RATE, held = long && zone.kind === 'note', total = held ? lived(zone).end : zone.ch[0].length, skip = Math.min((v.skip ?? 0) * zone.rate, held ? total * 0.25 : Infinity);
  const natural = (total - skip) / (base * RATE), ring = v.ring ?? 0.4, stay = zone.kind !== 'note' ? natural : v.dur + ring * 4, sec = Math.min(24, held ? stay : Math.min(stay, natural / (v.slide < 0 ? 2 ** (v.slide / 12) : 1))), n = Math.max(1, Math.round(sec * RATE));
  // 이어지는 소리가 녹음보다 길면 가운데를 이어 돈다. 도는 길이는 떨림 한 번의 몇 배라 이은 자리가 어긋나지 않는다
  const per = zone.kind === 'note' ? zone.rate / hz(zone.m) : 1, ls = total * 0.35, le = ls + Math.max(1, Math.round(total * 0.42 / per)) * per, xf = Math.min(zone.rate * 0.12, ls * 0.8), wrap = held;
  const moves = v.orn || v.b || v.slide, out = zone.ch.map(() => new Float32Array(n)), a = Math.round((v.soft ?? 0) * RATE) || 0, hold = Math.round(v.dur * RATE), tail = ring * RATE / 1.2;
  let pos = skip, ratio = base;
  for (let i = 0; i < n; i++) {
    if (moves && i % 32 === 0) { const t = i / RATE; ratio = base * 2 ** ((bend(v.orn, t, v.dur, v.deep ?? 1, inst?.fam, v.quick) + (v.b ? line(v.b, t) : 0) + (v.slide ? v.slide * 100 * Math.min(1, t / Math.max(0.05, v.dur)) : 0)) / 1200); }
    if (wrap) while (pos >= le) pos -= le - ls;
    const p = v.rev ? total - 1 - pos : pos;
    if (p < 0 || p >= total) break;
    const j = Math.floor(p), f = p - j, w = wrap && pos > le - xf ? (pos - (le - xf)) / xf : 0;
    let g = 1;
    if (a && i < a) g = skip && held ? Math.sin(i / a * Math.PI / 2) : (i / a) ** 2; else if (i < 48) g = v.rev || skip ? i / 48 : 1;
    if (zone.kind === 'note' && i > hold) g *= Math.exp(-(i - hold) / tail);
    if (n - i < 960) g *= (n - i) / 960;
    for (let c = 0; c < out.length; c++) {
      const x = zone.ch[c], at = (q, r) => { const m = x[q - 1] ?? 0, y = x[q] ?? 0, z = x[q + 1] ?? 0, u = x[q + 2] ?? 0; return y + 0.5 * r * (z - m + r * (2 * m - 5 * y + 4 * z - u + r * (3 * (y - z) + u - m))); };
      let s = at(j, f);
      if (w) { const q = p - (le - ls), k = Math.floor(q); s = s * (1 - w) + at(k, q - k) * w; }
      out[c][i] = s * g;
    }
    pos += ratio;
  }
  const vel = v.vel ?? 0.8, tone = v.tone ?? 0.5, cut = (inst?.fam === 'hit' ? 5000 : 1500) + 16500 * (0.35 + 0.65 * vel) * tone * 1.4; // 여리게 뜯으면 어둡다
  const k = (held ? lived(zone).gain : zone.gain) * (vel ** 1.4) * 1.6;
  for (const x of out) { if (cut < 17000) filter(x, biquad('low', cut, 0.6)); if (v.hi > 20) filter(x, biquad('high', v.hi, 0.7)); for (let i = 0; i < n; i++) x[i] *= k; }
  return out;
}
/** 재료를 찾아 계산까지. 덩이 없으면 쿵과 덕을 겹치고, 기덕이 없으면 덕으로 굴린다 */
export function sound(bank, inst, v, turn = 0) { const s = strike(bank, inst, v, turn); if (s && v.body > 0 && !v.beats && !v.rev && INSTS[inst]?.fam === 'hit' && !v.phrase) s.ch = skin(s.ch, v.p, v.body, v.dur); return s; }
const TAK = 0.2; // '딱' 100% 의 크기. 굵은 음에 붙은 높은 소리가 잰 값(줄 소리보다 1.2킬로에서 4데시벨, 3.4킬로에서 11데시벨 아래)에 앉는 자리
export function strike(bank, inst, v, turn) {
  if (inst === 'gayageum' && v.sanjo12 && bank.gaya12 && !v.phrase) return pluck12(bank.gaya12, v);
  if (v.line) return phrase(bank, v); if (v.beats) return drum(bank, v);
  const zone = v.phrase ? bank.zones.find((z) => z.id === v.phrase) : bank.find(inst, v.p, v.vel, turn);
  if (!zone) return null;
  const sum = (list) => { const n = Math.max(...list.map(([x, at]) => x[0].length + at)), o = new Float32Array(n); for (const [x, at, g] of list) for (let i = 0; i < x[0].length; i++) o[i + at] += (x[0][i] + (x[1] ?? x[0])[i]) * 0.5 * g; return [o]; };
  if (zone.both) return { ch: sum(zone.both.map((z) => [voice({ ...v, zone: z }), 0, 0.85])), pre: 0, fake: false };
  if (zone.roll) { const x = voice({ ...v, zone: zone.roll }), at = zone.as === '기덕' ? [[0, 0.4], [0.075, 1]] : [[0, 0.9], [0.13, 0.62], [0.235, 0.5], [0.32, 0.42], [0.39, 0.3]]; return { ch: sum(at.map(([t, g]) => [x, Math.round(t * RATE), g])), pre: zone.as === '기덕' ? 0.075 : 0, fake: false }; }
  if (zone.hits?.length > 2 && !v.rev) return { ch: squeeze(voice({ ...v, zone }), zone.hits, v.dur), pre: 0, fake: false };
  const ch = voice({ ...v, zone }); if (v.tak !== undefined) (v.tak > 0 ? strikeBoard : hush)(ch, v.tak * TAK * (v.vel ?? 0.8) ** 1.2, turn); return { ch, pre: zone.pre ?? 0, fake: !!zone.fake };
}

/** 굴리는 소리(더러러러)를 다음 박 앞에 끝나도록 당긴다. 음높이는 그대로 두고 친 자리의 사이만 줄인다 */
function squeeze(ch, hits, room) {
  const k = Math.min(1, room * 0.86 / Math.max(0.1, hits.at(-1) - hits[0])); if (k > 0.97) return ch;
  const n = ch[0].length, at = hits.map((t) => Math.round(t * RATE)), to = at.map((s) => Math.round(at[0] + (s - at[0]) * k)), out = ch.map(() => new Float32Array(Math.max(1, to.at(-1) + n - at.at(-1))));
  for (const [i, s] of at.entries()) { const e = at[i + 1] ?? n, fade = Math.round(RATE * 0.012); for (const [c, x] of ch.entries()) for (let j = s; j < Math.min(n, e); j++) { const q = to[i] + j - s, g = Math.min(1, (j - s) / 24 + (i ? 0 : 1)) * (e < n ? Math.min(1, (e - j) / fade) : 1); if (q < out[c].length) out[c][q] += x[j] * g; } }
  return out;
}

/** 곡 → 소리 낼 때와 값. 손의 흔들림도 씨앗에서 나와 늘 같다 */
const REST = { bow: 0.12, wind: 0.6, pluck: 0 }; // 떠는 음이 아닌 긴 음에 저절로 붙는 떨림의 몫. 산조에서 곧게 내는 음은 5센트 안으로 곧았다
/** 짓기로 만든 곡(rule)의 시김새: 악기마다 정한 정도(sik)를 곱하고, 밀고 흘리고 스치는 폭은 토리의 이웃 음까지로 맞추고, 손의 고르지 않음을 얹는다 */
function manner(song, track, notes) {
  const t = TORI[song.mode]; if (!song.rule || !t) return notes; const base = 48 + song.key, inset = (p) => t.set.includes((((p - base) % 12) + 12) % 12), hum = song.hum ?? 0.5;
  return notes.map((n) => {
    const r = dice(hash(track.id + 'h' + n.s + n.p)), much = track.sik?.[n.o] ?? 1, wob = (k) => 1 + (r() - 0.5) * 2 * k * hum; let o = much > 0.03 ? n.o : undefined, d = (n.d ?? 1) * much; let up = 1, down = 1; while (up < 5 && !inset(n.p + up)) up++; while (down < 5 && !inset(n.p - down)) down++;
    if (o === 'jeon' || o === 'kku' || o === 'chu') d *= up / 2; else if (o === 'toe') d *= down / 2;
    return { ...n, o, d: o ? d * wob(0.2) : undefined, q: wob(0.13) * (n.k !== undefined ? 0.87 : 1), still: t.say[(((n.p - base) % 12) + 12) % 12] === 'gulg' ? 0.8 : REST[INSTS[track.inst].fam] };
  });
}
/** 장구의 강약: str 은 센 타와 여린 타의 차이, bal 은 궁편과 채편의 무게 */
const beatForce = (track, n) => { if (track.str === undefined && track.bal === undefined) return n.v ?? 0.8; const k = track.str ?? 1, b = track.bal ?? 0, v = 0.62 + ((n.v ?? 0.8) - 0.62) * k; return Math.max(0.06, Math.min(1, v * (n.p === '쿵' || n.p === '북' ? 1 - b * 0.35 : n.p === '덩' || n.p === '징' ? 1 : 1 + b * 0.35))); };
/** 풍물 장구는 세 소박을 똑같이 나누지 않는다. 뒤의 두 채를 조금 늦추고 다음 큰 박을 당겨 친다(이어 친 녹음에서 0.34 : 0.36 : 0.30) */
const sway = (jd, s) => { let k = s % stepsOf(jd); for (const g of JANGDAN[jd].groups) { if (k < g) return g === 3 ? (k >= 2 ? 0.09 : k >= 1 ? 0.03 : 0) : 0; k -= g; } return 0; };
/** 장구는 한 장단씩 도막 내어 짓되, 도막마다 앞의 떨림을 이어받는다. 잘라 이은 자리는 같은 소리라 들리지 않는다 */
function beaten(song, track, notes, loop) {
  const sec = stepSec(song), n = stepsOf(song.jd), end = song.bars * n, bar = n * sec, lap = end * sec, hum = song.hum ?? 0.5, body = bodyOf(song, track), pung = (track.kind ?? 'pung') === 'pung', all = notes.map((x, i) => {
    const r = dice(hash(track.id + x.s + x.p)), v = Math.max(0.08, Math.min(1, (x.v ?? 0.8) * (1 + (r() - 0.5) * 0.12 * hum))), late = x.s === 0 ? 0 : (r() - 0.4) * 0.018 * hum, lean = pung ? sway(song.jd, x.s) * Math.min(sec, 0.25) : 0; return { t: x.s * sec + late + lean, p: x.p, v, vel: Math.max(0.1, v), turn: i, dur: Math.min(4, Math.max(0.5, (notes.slice(i + 1).find((y) => y.s > x.s)?.s ?? end) - x.s)) * sec, shift: (r() - 0.5) * 0.3 * hum };
  }).map((x, i) => { const s = notes[i].s, next = notes.find((y) => y.s > s)?.s ?? end; return x.p === '덩' && s % n !== 0 && (next - s) * sec > 0.3 ? { ...x, shut: 0.09 } : x; }), big = all.filter((x) => ['덩', '쿵'].includes(x.p)).map((x) => x.t).sort((a, b) => a - b), room = big.slice(1).map((t, i) => t - big[i]).filter((g) => g > 0.05).sort((a, b) => a - b), gap = Math.round((room[room.length >> 1] ?? bar / 2) * 100) / 100, out = [];
  for (let b = 0; b < song.bars; b++) { const from = Math.round(b * bar * RATE) / RATE, last = b === song.bars - 1, beats = []; for (const k of loop ? [-2, -1, 0, 1] : [0]) for (const x of all) { const t = Math.round((x.t + k * lap) * RATE) / RATE - from; /* 표본 하나도 어긋나지 않게 */ if (t > -WARM + 0.2 && t < bar + (last && !loop ? 0 : 0.25)) beats.push({ ...x, t: Math.round(t * RATE) / RATE }); } if (beats.length) out.push({ track: track.id, inst: track.inst, t: from, p: beats[0].p, dur: bar, vel: 0.8, grid: Math.round(from * RATE) % 16, beats: beats.sort((x, y) => x.t - y.t), body, room: gap, spread: track.str ?? 1, bal: track.bal ?? 0, knit: track.knit ?? 1, cut: track.cut ?? 1, kind: pung ? 'pung' : 'jeong', ring: 0.4, tone: track.tone ?? 0.5, turn: b, ...(b === 0 && { first: true }), ...(loop ? { loop: true } : last && { tail: 3 }) }); }
  return out;
}
export function score(song, loop = true) {
  const sec = stepSec(song), end = song.bars * stepsOf(song.jd), out = [];
  for (const track of song.tracks) {
    const inst = INSTS[track.inst], hit = inst.fam === 'hit' || !!track.phrase, notes = (hit ? (l) => l : (l) => manner(song, track, l))(track.notes.filter((n) => n.s < end).sort((a, b) => a.s - b.s)), long = !hit && (inst.fam === 'bow' || inst.fam === 'wind'), scale = hit ? [] : rowsOf({ ...track, notes: [], tune: TUNE(track) }, song).map((r) => r.p).reverse();
    if (long) { // 부는 악기와 켜는 악기는 음이 아니라 숨마다 한 소리
      const hum = song.hum ?? 0.5, alive = lifeOf(song, track), t = TORI[song.mode], rungs = alive ? (t ? ladder(song.mode, 48 + (song.key ?? 0), 40, 100) : scale) : [], near = (p) => ({ hi: rungs.find((q) => q > p + 0.5) ?? p + 2, lo: rungs.findLast((q) => q < p - 0.5) ?? p - 2, far: rungs.filter((q) => q > p + 0.5)[1] ?? p + 4, way: t?.say[(((p - 48 - (song.key ?? 0)) % 12) + 12) % 12] }); for (const [i, b] of breaths(notes.map((n) => ({ ...n, l: Math.min(n.l ?? 1, end - n.s + 0.0001) })), sec, stepsOf(song.jd), inst.fam).entries()) { const r = dice(hash(track.id + b.t.toFixed(3))); out.push({ track: track.id, inst: track.inst, t: b.t + (b.t < 0.001 ? 0 : (r() - 0.4) * 0.018 * hum), p: b.notes[0].p, dur: b.notes.at(-1).t + b.notes.at(-1).d, vel: b.notes[0].v, line: alive ? b.notes.map((n) => ({ ...n, ...near(n.p) })) : b.notes, gap: b.gap, ...(alive && { life: alive }), ...(track.linger !== undefined && { linger: track.linger }), ring: track.ring ?? RING[inst.fam], tone: track.tone ?? 0.5, turn: i, seed: seedOf(track.id, i), shake: track.shake ?? BLOW[inst.fam].shake, wind: track.wind ?? BLOW[inst.fam].wind }); }
      continue;
    }
    if (track.inst === 'janggu' && !track.phrase && bodyOf(song, track) > 0) { out.push(...beaten(song, track, notes, loop)); continue; }
    const begin = out.length;
    for (const [i, n] of notes.entries()) {
      const r = dice(hash(track.id + n.s + n.p)), hum = song.hum ?? 0.5, first = n.s === 0, t = n.s * sec + (first ? 0 : (r() - 0.4) * 0.018 * hum), vel = Math.max(0.05, Math.min(1, (hit ? beatForce(track, n) : n.v ?? 0.8) * (1 + (r() - 0.5) * 0.16 * hum))), ev = { track: track.id, inst: track.inst, t, p: n.p, dur: (hit && !track.phrase ? Math.min(4, Math.max(1, (notes.slice(i + 1).find((x) => x.s > n.s)?.s ?? end) - n.s)) * sec : (n.l ?? 1) * sec), vel, orn: n.o === 'seul' ? '' : n.o, deep: n.d, ...(n.q && { quick: n.q }), ...(n.k !== undefined && { tak: n.k * (track.tak ?? 1) }), b: n.b, ring: track.ring ?? RING[inst.fam], tone: track.tone ?? 0.5, turn: i, ...(hit && !track.phrase && bodyOf(song, track) > 0 && { body: bodyOf(song, track) }), phrase: track.phrase, shift: (track.shift ?? 0) + (hit && !track.phrase ? (r() - 0.5) * 0.3 * hum : 0) };
      if (!hit && n.o === 'seul') { const at = scale.findIndex((p) => p >= n.p), lows = [scale[at - 2], scale[at - 1]].filter((p) => p !== undefined); lows.forEach((p, j) => out.push({ ...ev, t: Math.max(0, t - 0.085 * (lows.length - j)), p, vel: vel * (0.55 + j * 0.12), dur: 0.12, orn: '' })); }
      out.push(ev);
    }
    if (uses12(song, track)) {
      const hand = out.slice(begin).sort((a, b) => a.t - b.t);
      for (const e of hand) e.sanjo12 = true;
      finger12(hand, loop ? end * sec : 0);
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
/** 치는 악기의 여운. 골라 지은 곡은 1, 그 전의 곡은 손대지 않으면 0(녹음 그대로) */
export const bodyOf = (song, track) => track.body ?? (song.rule ? 1 : 0);
/** 변화구(대금)와 애끓는 맛(해금): 악기가 음 하나를 끌고 가며 얼마나 변하는가. 골라 지은 곡은 1, 그 전의 곡은 0 */
export const lifeOf = (song, track) => ['daegeum', 'haegeum'].includes(track.inst) ? track.life ?? (song.rule ? 1 : 0) : 0;
const TUNE = (track) => track.tune === 'all' ? 'mode' : track.tune;
/** 떨림과 바람 소리의 기본값. 대금 값은 청음으로 정했다 */
export const BLOW = { wind: { shake: 1.7, wind: 0.25 }, bow: { shake: 1, wind: 0 } };
export const pan2 = (p) => [Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2, Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2];
const breath = () => new Promise((r) => setTimeout(r));

/** 소리 낼 것들을 길이 n 의 두 귀 소리로 섞는다. list: [{ t, ch, pre, vol, pan, send }] */
async function mix(list, n, where, say) {
  const dry = [new Float32Array(n), new Float32Array(n)], wet = [new Float32Array(n), new Float32Array(n)];
  for (const { t, ch, pre, vol, pan, send } of list) { const g = pan2(pan ?? 0), at = Math.round((t - pre) * RATE); for (const e of [0, 1]) { const x = ch[e] ?? ch[0], d = dry[e], w = wet[e], a = vol * g[e] * (ch[1] ? 0.85 : 0.707), b = a * send; for (let i = Math.max(0, -at), m = Math.min(x.length, n - at); i < m; i++) d[at + i] += x[i] * a, w[at + i] += x[i] * b; } }
  const ir = room(where);
  for (const e of [0, 1]) { say?.(0.7 + e * 0.12); const r = await convolve(wet[e], ir[e], breath), d = dry[e]; for (let i = 0; i < n; i++) d[i] += r[i]; filter(d, biquad('high', 28, 0.7)); }
  return dry;
}
/** 크기를 맞춘다. 재어서 want LUFS 로, 꼭대기는 top dB 를 넘지 않게 */
export function settle(ch, want, top = -1.5) { const now = lufs(ch), g = Math.min(10 ** ((want - now) / 20), 10 ** (top / 20) / Math.max(1e-6, peak(ch))); for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g; return g; }

/** 곡을 두 귀 소리로. loop 면 두 바퀴를 돌려 둘째 바퀴를 떼어낸다: 앞 바퀴의 여운이 처음에 얹혀 이은 자리가 없다 */
export async function render(song, bank, { loop = true, only, want = -18, say } = {}) {
  if (bank.loading12 && song.tracks.some(t => uses12(song, t))) await bank.loading12;
  const lap = song.bars * stepsOf(song.jd) * stepSec(song), size = Math.round(lap * RATE), list = [], solo = song.tracks.some((t) => t.solo), byId = Object.fromEntries(song.tracks.map((t) => [t.id, t])), all = score(song, loop).filter((e) => { const t = byId[e.track]; return only ? only === t.id : solo ? t.solo : !t.mute; });
  let fakes = 0, last = lap;
  for (const [i, e] of all.entries()) {
    const s = sound(bank, e.inst, e, e.turn), t = byId[e.track];
    if (!s) continue;
    if (s.fake) fakes++;
    for (const k of loop ? [0, 1, 2] : [0]) list.push({ t: e.t + k * size / RATE, ch: s.ch, pre: s.pre, vol: t.vol, pan: t.pan, send: t.send * (song.wet ?? 0.5) * 2 });
    last = Math.max(last, e.t + s.ch[0].length / RATE);
    if (i % 6 === 0) say?.(0.7 * i / all.length), await breath();
  }
  const n = loop ? size * 2 + Math.round(RATE * 0.2) : Math.round((last + 2) * RATE), full = await mix(list, n, song.room, say);
  let ch = loop ? full.map((c) => c.slice(size, size * 2)) : full;
  if (!loop) { const x = ch[0]; let end = x.length; const p = peak(ch) * 0.0006; while (end > size && Math.abs(ch[0][end - 1]) < p && Math.abs(ch[1][end - 1]) < p) end -= 64; ch = ch.map((c) => { const y = c.slice(0, end), f = Math.min(y.length, RATE * 0.4); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; return y; }); }
  const gain = want === null ? 1 : settle(ch, want);
  say?.(1);
  return { ch, rate: RATE, sec: ch[0].length / RATE, fakes, count: all.length, gain, peak: db(peak(ch)), lufs: lufs(ch) };
}
