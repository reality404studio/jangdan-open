// 국악 짓기. 장단, 토리, 악기 묶음을 고르면 그 규칙 안에서 한 곡을 짓는다. 씨앗이 같으면 늘 같은 곡이다.
// 화음을 쌓지 않는다. 한 가락을 악기마다 제 버릇대로 연주하고(이음 소리), 굵은 줄은 맺는 음을 짚는다.
import { JANGDAN, INSTS, stepsOf, TORI, ladder, degree, faults, dice, hash, newId, newTrack } from '@jangdan/score';
import { drums, pungmul } from './beat.js';
import { sanjo } from './sanjo.js';
import { suldae } from './geomungo.js';
import { wail } from './haegeum.js';
import { cut, places } from './danrak.js';
import { breathe, tint } from './yeobaek.js';

/** 악기 묶음 */
export const BANDS = {
  gyubang: { name: '규방', say: '가야금과 대금이 도란도란', insts: ['gayageum', 'daegeum', 'janggu'] },
  solo: { name: '가야금 혼자', say: '줄 하나로 조용히', insts: ['gayageum', 'janggu'] },
  geosanjo: { name: '거문고 산조', say: '술대가 딱딱 짚어 가요', insts: ['geomungo', 'janggu'] },
  julpungnyu: { name: '작은 풍류', say: '네 악기가 함께 숨 쉬어요', insts: ['gayageum', 'geomungo', 'daegeum', 'haegeum', 'janggu'] },
  haesanjo: { name: '해금 산조', say: '애끓는 긴 음으로 노래해요', insts: ['haegeum', 'janggu'] },
  sanjo: { name: '해금 마당', say: '해금이 앞에서 노래해요', insts: ['haegeum', 'gayageum', 'geomungo', 'janggu'] },
  madang: { name: '놀이마당', say: '북과 쇠까지 신명 나게', insts: ['daegeum', 'haegeum', 'gayageum', 'geomungo', 'janggu', 'pungmul'] },
};
export const MOODS = { old: ['옛 민요처럼', '내고 달고 맺고 풀어요'], now: ['요즘 노래처럼', '귀에 남는 마디가 되풀이돼요'] };
export const AIR = { 1: ['여백 있게', '한 음이 다 변할 때까지 기다려요'], 0: ['촘촘하게', '산조 결로 소박을 채워요'] };
export const RICH = { 0: '담백하게', 1: '알맞게', 2: '구성지게' };

const CELLS = { 3: [[[3], 3], [[2, 1], 6], [[1, 2], 1.6], [[1, 1, 1], 1.8]], 2: [[[2], 3], [[1, 1], 3.2]] }, SLOW = { 3: [[[3], 2], [[2, 1], 5], [[1, 2], 1.4], [[1, 1, 1], 2.6], [[1.5, 0.5, 1], 2], [[2, 0.5, 0.5], 1.6], [[1, 0.5, 0.5, 1], 1]], 2: [[[2], 2], [[1, 1], 3], [[1.5, 0.5], 1.6]] };
const pick = (r, l) => { let t = l.reduce((a, [, w]) => a + w, 0) * r(); for (const [x, w] of l) if ((t -= w) <= 0) return x; return l.at(-1)[0]; };

/** 한 장단의 리듬 → 길이들. kind: 'a' 흐르는 장단, 'z' 맺는 장단(뒤를 길게) */
function rhythm(r, jd, kind, now, slow) {
  const g = JANGDAN[jd].groups, cells = slow ? SLOW : CELLS, tail = Math.max(1, Math.round(g.length * (kind === 'z' ? 0.5 : g.length > 4 ? 0.34 : 0.25))), out = [];
  for (const [i, k] of g.entries()) {
    const rest = g.length - i, long = kind === 'z' ? rest <= tail : rest <= tail && (g.length > 4 || r() < 0.55);
    if (long) { const sum = g.slice(i).reduce((a, b) => a + b, 0); out.push(sum); break; }
    if (g.length > 8 && i && k === 2 && out.at(-1) <= 2 && r() < 0.5) { out[out.length - 1] += k; continue; } // 중모리처럼 박이 많은 장단은 두 박을 이어 숨이 길다
    if (g.length > 4 && k === 3 && i && out.at(-1) === 3 && r() < 0.3) { out[out.length - 1] += k; continue; }
    let c = pick(r, g.length > 8 && r() < 0.35 ? [[[k], 1]] : cells[k]); if (now && i && k === 3 && r() < 0.3) { out[out.length - 1] += 1; c = [1, 1]; } // 앞 박에 매달렸다가 들어가는 엇박
    out.push(...c);
  }
  return out;
}
const JUMP = { t_yuk: [[-1, 0], [0, -1], [3, 0], [0, 3]], t_men: [[-1, 0], [0, -1], [3, 0], [2, 0]], t_susim: [[0, 2], [2, 0], [0, -1]], t_nan: [[2, 0], [0, 2], [2, 4]], t_sin: [[-2, 0], [3, 1]], t_jin: [[2, 4], [4, 6], [0, 2]], t_ban: [[0, 2], [3, 5]] };
/** 두 음 사이를 토리의 걸음으로 잇는다. 이웃으로 걷고, 토리마다 즐겨 뛰는 자리에서만 뛴다 */
function walk(r, id, len, a, b, lo, hi) {
  const out = [a]; for (let i = 1; i < len; i++) {
    const left = len - 1 - i, at = out.at(-1), opts = []; if (!left) { out.push(b); break; }
    for (const [d, w] of [[-1, 5], [1, 4], [0, 0.9], [-2, 0.8], [2, 0.6]]) { const to = at + d; if (to < lo || to > hi || Math.abs(b - to) > left * 1.5) continue; opts.push([to, w * (Math.sign(b - at) === Math.sign(d) ? 1.3 : 1)]); }
    for (const [f, to] of JUMP[id] ?? []) if (f === at && to >= lo && to <= hi && Math.abs(b - to) <= left * 1.5) opts.push([to, 2.2]);
    out.push(opts.length ? pick(r, opts) : at + Math.sign(b - at));
  } return out;
}
/** 가락 한 도막의 좋고 나쁨. 높을수록 좋다 */
function taste(id, rows, lens) {
  let v = 0; const steps = rows.slice(1).map((x, i) => x - rows[i]), rare = TORI[id].rare ?? [];
  for (const [i, d] of steps.entries()) { v += d === 0 ? -0.9 : Math.abs(d) === 1 ? 0.35 : Math.abs(d) > 2 ? -1.4 : -0.1; const e = steps[i + 1]; if (e !== undefined) { if (Math.abs(d) > 1 && Math.sign(e) === Math.sign(d) && Math.abs(e) > 1) v -= 1.6; if (Math.abs(d) > 1 && Math.sign(e) === -Math.sign(d)) v += 0.6; if (d === 0 && e === 0) v -= 2; } if (steps[i + 2] !== undefined && d === -e && d === steps[i + 2] && d) v -= 1.5; } // 뛰면 되돌아오고, 같은 두 음 사이를 오락가락하지 않는다
  let run = 0; for (const [i, d] of steps.entries()) { run = d && Math.sign(d) === Math.sign(steps[i - 1] ?? 0) ? run + 1 : 0; if (run > 3) v -= 0.9; if (lens[i] <= 1 && lens[i + 1] <= 1 && lens[i + 2] <= 1 && lens[i + 3] <= 1) v -= 0.5; } // 고른 잔음이 줄줄이 달리면 다른 나라 음악이 된다
  for (const [i, x] of rows.entries()) if (rare.includes(x) && lens[i] > 1) v -= 1.2 * lens[i];
  return v + new Set(rows).size * 0.25;
}
/** 줄의 자리(맺는 음에서 몇 칸)로 적힌 한 장단. 여러 번 지어 보고 가장 나은 것을 고른다 */
function bar(r, id, lens, [a, b], lo, hi, base, home, rungs) {
  let best = null, top = -Infinity; const time = (rows) => { let s = 0; return rows.map((x, i) => { const n = { s, l: lens[i], p: rungs[home + x] }; s += lens[i]; return n; }); };
  for (let k = 0; k < 90; k++) { const rows = lens.length === 1 ? [b] : walk(r, id, lens.length, a, b, lo, hi); let v = taste(id, rows, lens) + r() * 0.8; v -= faults(id, base, time(rows)).length * 6; if (v > top) top = v, best = rows; }
  return time(best);
}
/** 내려올 때만 스치는 음(육자배기의 시, 메나리의 솔)을 끼운다 */
function pass(r, id, base, notes) {
  const t = TORI[id]; if (!t.pass) return notes; const out = [];
  for (const [i, n] of notes.entries()) {
    out.push(n); const next = notes[i + 1]; if (!next) continue;
    for (const [d, [from, to]] of Object.entries(t.pass)) if (degree(n.p, base) === from && degree(next.p, base) === to && next.p < n.p && n.p - next.p < 7 && n.l >= 1 && r() < 0.72) { const l = n.l >= 2 ? 1 : 0.5, p = n.p - (((from - Number(d)) % 12) + 12) % 12; n.l -= l; out.push({ s: n.s + n.l, l, p, v: (n.v ?? 0.7) * 0.92 }); }
  } return out;
}

/** 노래의 큰 틀 → 장단마다 [틀 이름, 틀 안의 자리, 되풀이 열쇠] */
export function plan(bars, mood, dan) {
  const now = mood === 'now', forms = now ? ['A', 'A', 'B', 'A', 'C', 'A', 'B', 'A'] : ['A', 'A2', 'B', 'A2', 'C', 'B', 'A', 'A2'], out = [];
  if (dan) { const ph = places(bars, dan), end = ph.at(-1).k; for (const { k, at, len, role } of ph) { const f = k === end && !now ? 'A2' : forms[k % 8], open = role === 3 && k < end && k % 2 === 0; out.push({ f, at: role, open, key: f + role + (role === 1 ? '.' + at : '') + (open ? 'o' : '') + (now && role === 2 ? 'h' : ''), sec: k }); } return out; }
  for (let b = 0; b < bars; b++) { const sec = Math.floor(b / 4), last = sec === Math.ceil(bars / 4) - 1, f = last && !now ? 'A2' : forms[sec % 8]; out.push({ f, at: b % 4, key: now ? f + (b % 4 === 2 ? 0 : b % 4) : f === 'A2' && b % 4 === 0 ? 'A0' : f + (b % 4), sec }); }
  return out;
}
/** 앞에서 부를 가락. → [{ s, p, l, v }], 한 장단의 소박으로 적는다 */
export function melody({ tori: id, jd, bars, seed, mood = 'old', bpm, base = 48, dan }) {
  const t = TORI[id], r = dice(seed), n = stepsOf(jd), slow = 60 / (bpm * n / JANGDAN[jd].groups.length) > 0.3, rungs = ladder(id, base, 28, 100), homes = rungs.map((p, i) => [p, i]).filter(([p]) => degree(p, base) === t.home), home = homes.reduce((a, x) => Math.abs(x[0] - base - 9) < Math.abs(a[0] - base - 9) ? x : a)[1];
  const now = mood === 'now', R = { a: rhythm(r, jd, 'a', now, slow), b: rhythm(r, jd, 'a', now, slow), z: rhythm(r, jd, 'z', now, slow) }, made = {}, out = [];
  for (const [b, q] of plan(bars, mood, dan).entries()) {
    const end = q.at === 3 || b === bars - 1, frame = b === bars - 1 ? [t[q.f][3][0], 0] : q.open ? [t[q.f][3][0], t[q.f][1][1] || 1] : t[q.f][q.at]; // 안쪽 단락 가운데 절반은 맺는 음에 닿지 않고 열어 두어 다음으로 넘긴다
    made[q.key] ??= (() => { const lens = end ? R.z : q.at === 1 ? R.b : R.a, lo = Math.max(t.floor, Math.min(...frame) - 1), hi = Math.max(...frame) + 1; return bar(r, id, lens, frame, lo, hi, base, home, rungs); })();
    const part = b === bars - 1 && made[q.key].at(-1).p !== rungs[home] ? bar(r, id, R.z, [frame[0], 0], Math.max(t.floor, Math.min(-1, frame[0])), Math.max(1, frame[0] + 1), base, home, rungs) : made[q.key];
    for (const [i, x] of part.entries()) out.push({ ...x, s: b * n + x.s, v: Math.min(100, Math.round((i ? 0.60 + (x.l >= 2 ? 0.08 : 0) + ((x.p - rungs[home]) / 60) + r() * 0.05 : q.at === 2 ? 0.86 : 0.78) * 100)) / 100 });
  }
  return mend(id, base, pass(r, id, base, out).map((x) => ({ ...x, l: Math.round(x.l * 100) / 100, s: Math.round(x.s * 100) / 100 })));
}
/** 이은 자리에서 걸린 음은 앞 음을 늘여 지운다 */
export function mend(id, base, notes) {
  const l = [...notes]; for (let k = 0; k < 8; k++) { const bad = faults(id, base, l); if (!bad.length) break; for (const { n: x } of bad) { const i = l.indexOf(x); if (i < 0) continue; if (i) l[i - 1] = { ...l[i - 1], l: Math.round((x.s + x.l - l[i - 1].s) * 100) / 100 }; l.splice(i, 1); } } return l;
}

/** 시김새를 토리의 말씨대로 붙인다. rich 0 담백, 1 알맞게, 2 구성지게. 손으로 고른 것(hand)은 두고 간다 */
export function dress(notes, { tori: id, base = 48, inst, rich = 1, seed = 1, sec = 0.3, air, n }) {
  if (air) return tint(notes, { tori: id, base, inst, rich, seed, sec, n }); // 여백 곡은 긴 음에만 붙인다
  const t = TORI[id], fam = INSTS[inst].fam, l = [...notes].sort((a, b) => a.s - b.s);
  const tiny = l.some((n) => n.v < 0.36), own = l.some((n) => n.k !== undefined); for (const [i, n] of l.entries()) {
    if (n.say) { n.o = n.say, n.d = inst === 'geomungo' ? 1.15 : 0.9, delete n.say; continue; } if (n.hand) continue; delete n.o, delete n.d; const r = dice(hash(id + inst + n.s) + seed), d = degree(n.p, base), way = t.say[d], was = l[i - 1], next = l[i + 1], long = n.l * sec, end = !next || next.s - n.s - n.l > 0.5, down = next && next.p < n.p, put = (o, deep = 1) => { n.o = o, n.d = Math.round(deep * (0.9 + r() * 0.2) * 100) / 100; };
    if (way === 'kkeok' && was && was.p > n.p) put('kkeok'); else if (way === 'gulg' && long > 0.42) put(long > 0.62 || rich ? 'gulg' : 'yalp', 0.8 + rich * 0.15); else if (way === 'toe' && down && long > 0.34 && r() < 0.35 + rich * 0.3) put('toe', 0.8);
    else if (way === 'yalp' && long > (rich ? 0.55 : 0.9) && r() < 0.45 + rich * 0.25) put('yalp', 0.7 + rich * 0.2);
    else if (way === 'flat' && inst !== 'haegeum' && long > 1.1 && end && rich) put('yalp', 0.55); // 맺는 음은 곧게 내다가 끝만 얇게
    else if (!rich) continue;
    else if (inst === 'haegeum' && long > 0.55 && next && next.s - n.s - n.l < 0.06 && next.p !== n.p && r() < (next.p > n.p ? 0.2 + rich * 0.2 : rich * 0.1)) put(next.p > n.p && r() < 0.5 ? 'chu' : 'kkal');
    else if (i && was.p === n.p && long > 0.2 && r() < 0.18 + rich * 0.12) put('jeon', 0.8); else if (fam === 'pluck' && !own && n.v >= 0.77 && r() < (0.12 + rich * 0.12) * (tiny ? 0.35 : 1)) put('seul'); else if (fam !== 'pluck' && down && long > 0.3 && r() < rich * 0.13) put('kku', 0.9); else if (long > 0.5 && next && next.p > n.p && r() < rich * 0.12) put('chu', 0.8); else if (long > 0.26 && r() < rich * 0.05) put('jeon', 0.7);
  } return notes;
}

const octave = (notes, lo, hi, want) => { if (!notes.length) return []; const mean = notes.reduce((a, n) => a + n.p, 0) / notes.length; let up = Math.round((want - mean) / 12) * 12; const out = (k) => notes.filter((n) => n.p + k < lo || n.p + k > hi).length; for (const k of [up - 12, up + 12]) if (out(k) < out(up)) up = k; return notes.map((n) => { let p = n.p + up; while (p < lo) p += 12; while (p > hi) p -= 12; return { ...n, p }; }); };
const SING = { gayageum: 60, haegeum: 71, daegeum: 74, ajaeng: 52, piri: 64, sogeum: 84, danso: 79, taepyeongso: 76, yanggeum: 66, geomungo: 46, bipa: 58, pyeon: 72 }, LEAD = ['daegeum', 'haegeum', 'piri', 'taepyeongso', 'sogeum', 'danso', 'gayageum', 'yanggeum', 'bipa', 'ajaeng', 'geomungo'];
const VOL = { gayageum: 0.85, geomungo: 0.62, daegeum: 0.54, haegeum: 0.38, ajaeng: 0.42, piri: 0.36, sogeum: 0.26, danso: 0.34, taepyeongso: 0.30, yanggeum: 0.4, bipa: 0.6, pyeon: 0.4, janggu: 0.52, pungmul: 0.34 }, PAN = { gayageum: -0.12, geomungo: -0.34, daegeum: 0.28, haegeum: -0.26, ajaeng: 0.36, piri: 0.12, sogeum: 0.4, danso: 0.3, taepyeongso: -0.1, yanggeum: 0.42, bipa: -0.4, pyeon: 0.45, janggu: 0.08, pungmul: -0.05 };

/** 앞에 선 가락에 다른 악기가 붙는 법 */
function follow(inst, lead, ctx) {
  const { n, bars, base, id, r, heads, leads } = ctx, t = TORI[id], fam = INSTS[inst].fam, { lo, hi } = INSTS[inst], out = [], at = (b) => lead.filter((x) => x.s >= b * n && x.s < (b + 1) * n), sound = (s) => lead.findLast((x) => x.s <= s + 0.01) ?? lead[0], flat = (p) => { const d = degree(p, base); return !t.pass?.[d]; };
  const low = ladder(id, base, lo, hi).filter((p) => degree(p, base) === t.home), root = low.reduce((a, p) => Math.abs(p - (SING[inst] - 6)) < Math.abs(a - SING[inst] + 6) ? p : a, low[0]), side = [root - 5, root + 7, root - 7, root + 5, root + 3].find((p) => p >= lo && p <= hi && t.up.includes(degree(p, base))) ?? root;
  for (let b = 0; b < bars; b++) {
    const ph = ctx.ph[b], mine = leads[ph.k] === inst, l = at(b), z = ph.role === 3 || b === bars - 1; if (mine) { out.push(...l.map((x) => ({ ...x }))); continue; }
    if (inst === 'geomungo' || inst === 'ajaeng') { const mid = heads[Math.floor(heads.length / 2)], near = (s) => { const d = degree(sound(b * n + s).p, base); return d === t.home || !t.up.includes(d) ? root : r() < 0.6 ? side : root; }; // 굵은 줄은 맺는 음과 그 네다섯째 음만 짚는다
      if (fam === 'bow') out.push({ s: b * n, p: z ? root : near(0), l: n - (z ? heads.at(-1) - mid : 0.5), v: 0.5, low: true }); else { out.push({ s: b * n, p: ph.role === 2 ? side : root, l: z ? n : mid, v: 0.66, low: true }); if (!z) out.push({ s: b * n + mid, p: near(mid), l: n - mid, v: 0.5, low: true }); if (!z && heads.length === 4 && r() < 0.35) out.push({ s: b * n + n - 1, p: side, l: 1, v: 0.4, low: true }); }
    } else if (fam === 'pluck') { // 뜯는 악기: 큰 박의 음을 짚고, 앞 악기가 길게 끌 때 잔가락으로 받는다
      for (const [i, h] of heads.entries()) { const x = sound(b * n + h); if (!flat(x.p) || (heads.length > 4 && i % 2 && r() < 0.5) || (i % 2 && r() < 0.25)) continue; out.push({ s: b * n + h, p: x.p, l: Math.min(n - h, (heads[i + 1] ?? n) - h), v: i ? 0.52 : 0.66 }); }
      const hold = l.findLast((x) => x.l >= Math.min(5, n / 2)); if (hold && r() < 0.75) { const g = JANGDAN[ctx.jd].groups.at(-1), rungs = ladder(id, base, 28, 100), k = rungs.indexOf(into(rungs, hold.p)), s = Math.max(hold.s + g, b * n + n - g); out.splice(0, out.length, ...out.filter((x) => x.s < s)); const steps = g === 3 ? [[0, 1, 2], [0, 2], [1, 2]][Math.floor(r() * 3)] : [0, 1]; for (const [j, u] of steps.entries()) out.push({ s: s + u, p: rungs[k + steps.length - 1 - j] ?? hold.p, l: (steps[j + 1] ?? g) - u, v: 0.46 + j * 0.04 }); }
    } else { // 부는 악기와 켜는 악기: 뒤로 물러나 긴 음으로 받치고, 묶음의 첫 장단은 쉬어 숨을 준다
      const deep = ctx.now ? 2 : 3; if (!ph.k || ph.role === 0 && r() < 0.6) continue; const cut = heads[Math.floor(heads.length / 2)]; for (const h of ph.role < deep ? [0, cut] : [cut]) { const x = sound(b * n + h), p = flat(x.p) ? x.p : sound(b * n + h - 1).p; const was = out.at(-1); if (was && was.p === p && was.s + was.l >= b * n + h - 0.01) was.l += (h ? n - cut : cut); else out.push({ s: b * n + h, p, l: h ? n - cut : cut, v: 0.5 }); }
    }
  }
  return out;
}
/** 대금은 음을 자주 바꾸지 않고 하나를 오래 끈다. 되돌아오는 짧은 음과 거듭되는 음은 앞 음에 묻고, 그 사이의 움직임은 소리가 맡는다(course.js) */
export function drag(notes, r, now) {
  const out = []; for (const [i, x] of notes.entries()) {
    const was = out.at(-1), next = notes[i + 1]; if (!was || x.s - was.s - was.l > 0.05 || was.l + x.l > 9) { out.push({ ...x }); continue; }
    if (x.p === was.p || (x.l <= 1.5 && next?.p === was.p && Math.abs(x.p - was.p) < 6 && r() < 0.9) || (x.l <= 1 && was.l >= 1.5 && r() < (now ? 0.2 : 0.4))) was.l = Math.round((x.s + x.l - was.s) * 100) / 100; else out.push({ ...x });
  } return out;
}
const into = (rungs, p) => rungs.reduce((a, x) => Math.abs(x - p) < Math.abs(a - p) ? x : a, rungs[0]);
/** 한 악기만 다시. 앞에 선 가락은 그대로 두고 그 악기가 붙는 법만 새로 짓는다 */
export function compose(b) {
  const n = stepsOf(b.jd), base = 48 + (b.key ?? 0), heads = []; let s = 0; for (const g of JANGDAN[b.jd].groups) heads.push(s), s += g;
  const lead = b.line?.length ? [...b.line].filter((x) => typeof x.p === 'number').sort((x, y) => x.s - y.s) : melody({ ...b, base }), singers = LEAD.filter((i) => b.insts.includes(i)), sung = singers.filter((i) => !['geomungo', 'ajaeng'].includes(i)), front = sung.length ? sung : singers, ph = places(b.bars, b.dan), leads = Array.from({ length: ph.at(-1).k + 1 }, (_, k) => b.front && singers.includes(b.front) ? b.front : front[Math.floor(k / (b.bars > 8 ? 2 : 1)) % front.length]), sec = 60 / (b.bpm * n / JANGDAN[b.jd].groups.length);
  return b.insts.map((inst) => {
    if (inst === 'janggu') return { inst, notes: Array.from({ length: b.bars }, (_, i) => drums(b.jd, i, b.bars, { form: b.form, seed: b.seed, jang: b.jang, role: ph[i].role })).flat() };
    if (inst === 'pungmul') return { inst, notes: Array.from({ length: b.bars }, (_, i) => pungmul(b.jd, i, b.bars, { jang: b.jang, heat: i >= b.bars / 2 && ['jajin', 'hwimori', 'gutgeori', 'dongsal'].includes(b.jd) ? 1 : 0 })).flat() };
    const { lo, hi } = INSTS[inst], ctx = { ph, n, bars: b.bars, base, id: b.tori, jd: b.jd, heads, leads, now: b.mood === 'now', r: dice(hash(inst) + b.seed) }, raw = inst === 'geomungo' && (b.geo ?? 'sanjo') === 'sanjo' ? suldae({ ...ctx, groups: JANGDAN[b.jd].groups, sec, lo, hi, sing: leads.includes(inst) ? 57 : 50, fine: b.geoFine ?? 1, lead: (s) => (lead.findLast((x) => x.s <= s + 0.01) ?? lead[0]).p, front: (k) => leads[ph[k].k] === inst }).map((x) => ({ ...x, low: true })) : inst === 'gayageum' && (b.gaya ?? 'sanjo') === 'sanjo' ? sanjo({ ...ctx, groups: JANGDAN[b.jd].groups, sec, lo, hi, sing: SING[inst], fine: b.fine ?? 1, lead: (s) => (lead.findLast((x) => x.s <= s + 0.01) ?? lead[0]).p, front: (k) => leads[ph[k].k] === inst }).map((x) => ({ ...x, low: true })) : follow(inst, lead, ctx), low = raw.filter((x) => x.low), top = raw.filter((x) => !x.low), notes = [...low, ...octave(top, lo, hi, SING[inst])].sort((x, y) => x.s - y.s).map(({ low: _, ...x }) => x), one = INSTS[inst].fam !== 'pluck';
    if (inst === 'daegeum') notes.splice(0, notes.length, ...drag(notes, ctx.r, ctx.now)); if (inst === 'haegeum' && (b.hae ?? 'sanjo') === 'sanjo') notes.splice(0, notes.length, ...wail(notes.map((x) => ({ ...x })), { ...ctx, groups: JANGDAN[b.jd].groups, sec, lo, hi, mine: (k) => leads[ph[k].k] === inst })); if (one) notes.forEach((x, i) => { const y = notes[i + 1]; if (y) x.l = Math.min(x.l, y.s - x.s); });
    return { inst, notes: dress(mend(b.tori, base, notes).map((x) => ({ s: x.s, p: x.p, l: x.l, v: Math.round(x.v * 100) / 100, ...(x.say && { say: x.say }), ...(x.k !== undefined && { k: x.k }) })), { tori: b.tori, base, inst, rich: b.rich, seed: b.seed, sec }) };
  }).map((x) => ({ ...x, front: leads.includes(x.inst) }));
}
export const START = { jd: 'gutgeori', tori: 't_sin', band: 'gyubang', insts: BANDS.gyubang.insts, mood: 'old', bars: 16, form: 'gibon', rich: 1, seed: 1, gaya: 'sanjo', fine: 1, geo: 'sanjo', geoFine: 1, hae: 'sanjo' };
/** 고른 것들 → 곡 */
export function construct(b, was) {
  const bpm = b.bpm ?? JANGDAN[b.jd].bpm, all = { ...START, ...b, bpm };
  // 장구 본의 판(beat.js). 새 곡이나 장단을 바꾼 곡은 4, 전에 지은 곡은 다시 지어도 옛 꼴 그대로
  all.jang = !was?.jd || was.jd !== all.jd ? 4 : was.build?.jang ?? 1;
  // 단락의 길이(danrak.js). 길이를 적은 것이 오면 그대로 쓰고, 1 이면 새로 정한다
  if (all.dan && !(Array.isArray(all.dan) && all.dan.reduce((a, x) => a + x, 0) === all.bars)) all.dan = cut(all.bars, all.seed, all.jd === 'jinyang');
  const made = (all.air ? breathe : compose)(all), quiet = (x, fam) => !x || fam === 'pluck' ? 1 : fam === 'hit' ? 0.5 : 0.72, old = Object.fromEntries((was?.tracks ?? []).map((t) => [t.inst, t]));
  return { v: 1, id: was?.id ?? newId(), name: was?.name ?? `${TORI[all.tori].name.replace('토리', '')} ${JANGDAN[all.jd].name}`, jd: all.jd, bpm, bars: all.bars, mode: all.tori, key: all.key ?? 0, room: was?.room ?? 'daecheong', wet: was?.wet ?? 0.5, hum: was?.hum ?? 0.6, rule: 1, build: { ...all, bpm: undefined, touched: undefined },
    tracks: made.map(({ inst, notes, front }) => { const k = old[inst], fresh = newTrack(inst, { tune: 'mode', ...(!k && inst === 'gayageum' && { sanjo12: b.sanjo12 ?? true }), vol: VOL[inst], pan: PAN[inst], sik: {}, ...({ wind: { wind: 0.4, shake: 1.25 }, bow: { wind: 0.5, shake: 1 }, hit: { str: 1.15, bal: 0 } }[INSTS[inst].fam] ?? {}) }); const fam = INSTS[inst].fam, size = (air, lead) => Math.round(VOL[inst] * (fam === 'hit' ? 1 : lead ? (fam === 'pluck' ? 0.92 : 1.12) : 0.8) * quiet(air, fam) * 100) / 100, own = k && { ...k };
      // 여백 곡의 장구는 꼴은 그대로 두고 물러선다. 이어 부는 악기와 켜는 악기는 드문드문 뜯는 가야금의 여운을 덮지 않게 줄인다. 크기를 손대지 않은 곡에서만 바꾼다
      fresh.vol = size(all.air, front); if (own && !!was.build?.air !== !!all.air && [true, false].some((x) => own.vol === size(was.build?.air, x))) own.vol = fresh.vol;
      return { ...fresh, ...own, inst, notes }; }) };
}
/** 가락의 생김새를 두고 다른 토리로 옮긴다. 맺는 음에서 몇 칸 떨어졌는지를 그대로 옮긴다 */
export function carry(notes, from, to, base) {
  const a = ladder(from, base, 24, 104), b = ladder(to, base, 24, 104), near = (l, p) => l.reduce((x, q, i) => Math.abs(q - p) < Math.abs(l[x] - p) ? i : x, 0), ha = near(a, base + 12 + TORI[from].home - (TORI[from].home > 6 ? 12 : 0)), hb = b.map((p, i) => i).filter((i) => degree(b[i], base) === TORI[to].home).reduce((x, i) => Math.abs(b[i] - a[ha]) < Math.abs(b[x] - a[ha]) ? i : x);
  const out = notes.map((n) => ({ ...n, p: b[Math.max(0, Math.min(b.length - 1, hb + near(a, n.p) - ha))] })); for (const { n } of faults(to, base, out)) { const i = b.indexOf(n.p); if (i > 0) n.p = b[i - 1]; } return out;
}
