// 여백으로 짓기. 이 프로젝트의 작곡 순서를 셈으로 옮긴 것이다: 도착할 음을 먼저 정하고, 거기까지 가는 음만 놓고, 그 음이 다 변할 때까지 떠나지 않는다.
//  · 한 말(word)은 3~9초. 다가가는 음 0~3개 뒤에 긴 음 하나. 시간은 소박이 아니라 초로 잰다. 빠른 장단에서는 여러 장단이 한 말이다.
//  · 앞에 서는 악기는 단락마다 하나뿐이다. 단락은 3~6장단을 섞는다(danrak.js). 나머지는 빈 데에 드물게 한 음만 놓고, 굵게 떠는 동안에는 아무도 새로 들어오지 않는다.
//  · 떠는 폭은 토리표를 따른다. 얇게 떠는 자리를 굵게 떨지 않고, 곧은 음은 곧게 둔다. 긴 음마다 떨지 않는다.
// 산조 결(sanjo.js)을 솎은 것이 아니라 다른 작곡법이다. build.air 가 있는 곡에만 쓴다. 검사 test/air.mjs
import { JANGDAN, INSTS, stepsOf, TORI, ladder, degree, faults, dice, hash } from '@jangdan/score';
import { drums, pungmul } from './beat.js';
import { places } from './danrak.js';

const R2 = (x) => Math.round(x * 100) / 100, pick = (r, l) => { let t = l.reduce((a, [, w]) => a + w, 0) * r(); for (const [x, w] of l) if ((t -= w) <= 0) return x; return l.at(-1)[0]; };
const HOLD = 2.2; // 굵은 농현을 지켜 주는 시간(초)
/** 굵게 떠는 음이 지켜 달라는 동안 [처음, 끝] (소박) */
export const guarded = (notes, sec) => notes.filter((x) => x.o === 'gulg').map((x) => [x.s, x.s + Math.min(x.l, HOLD / sec)]);
const REST = 1.8; // 긴 음을 낸 뒤 받치는 음이 기다리는 시간(초)
const inside = (s, spans) => spans.some(([a, z]) => s > a + 0.01 && s < z - 0.01);

/** 한 단락을 말로 나눈다 → [{ from, to, a 들어가는 줄, z 닿는 줄 }] */
function words(r, jd, bars, sec, frames) {
  const n = stepsOf(jd), g = JANGDAN[jd].groups, half = g.slice(0, Math.floor(g.length / 2)).reduce((a, x) => a + x, 0), cuts = []; for (let b = 0; b < bars; b++) { cuts.push(b * n); if (n * sec > 5.2) cuts.push(b * n + half); } cuts.push(bars * n);
  const out = []; let i = 0; while (i < cuts.length - 1) {
    const opts = []; for (let j = i + 1; j < cuts.length; j++) { const d = (cuts[j] - cuts[i]) * sec, left = (cuts.at(-1) - cuts[j]) * sec; if (d >= 2.8 && d <= 9.2 && (left === 0 || left >= 2.8)) opts.push([j, d < 3.4 ? 0.7 : d < 6.2 ? 1.6 : d < 7 ? 0.8 : 0.45]); }
    const j = opts.length ? pick(r, opts) : Math.min(cuts.length - 1, Math.max(i + 1, cuts.findIndex((c) => (c - cuts[i]) * sec >= 2.8) === -1 ? cuts.length - 1 : cuts.findIndex((c) => (c - cuts[i]) * sec >= 2.8))), first = Math.floor(cuts[i] / n), last = Math.ceil(cuts[j] / n) - 1, whole = cuts[j] % n === 0;
    out.push({ from: cuts[i], to: cuts[j], a: frames[first % frames.length][cuts[i] % n ? 1 : 0], z: whole ? frames[last % frames.length][1] : frames[last % frames.length][0] }), i = j;
  } return out;
}
/** 말 하나의 자리 → { at: 다가가는 음의 자리들, d: 긴 음의 자리 }. 앞의 세 말(old)과 같은 꼴은 피한다 */
function shape(r, jd, w, sec, old) {
  const n = stepsOf(jd), heads = [], len = w.to - w.from; for (let s = w.from; s < w.to;) for (const [i, g] of JANGDAN[jd].groups.entries()) { const at = Math.floor(w.from / n) * n + JANGDAN[jd].groups.slice(0, i).reduce((a, x) => a + x, 0) + Math.floor((s - Math.floor(w.from / n) * n) / n) * n; if (at >= w.from && at < w.to && !heads.some((h) => h[0] === at - w.from)) heads.push([at - w.from, g]); if (i === JANGDAN[jd].groups.length - 1) s += n; }
  heads.sort((a, b) => a[0] - b[0]); const stay = Math.max(1.5, len * sec * 0.42), ends = heads.filter(([h]) => (len - h) * sec >= stay && h * sec <= 3.4), min = 0.32 / sec; let best = null, top = -Infinity;
  for (let k = 0; k < 24; k++) {
    const d = ends[Math.floor(r() * ends.length)]?.[0] ?? 0, spots = heads.filter(([h]) => h < d).map(([h]) => [h, 3]).concat(heads.filter(([h]) => h && h <= d).map(([h]) => [h - 1, 1])), want = d ? pick(r, [[1, 3.5], [2, 3], [3, 1]]) : 0, at = [];
    for (let q = 0; q < want; q++) { const free = spots.filter(([s]) => d - s >= min && at.every((x) => Math.abs(x - s) >= min) && !(heads.every(([h]) => h !== s) && at.some((x) => heads.every(([h]) => h !== x)))); if (free.length) at.push(pick(r, free)); }
    at.sort((a, b) => a - b); const key = [...at.map((x) => d - x), '|', w.to - w.from - d].join(), v = r() * 1.6 + (d ? 0.7 : 0) - old.reduce((a, x, i) => a + (x.key === key ? 4 - i : 0), 0) - ((d + w.from) % n === old[0]?.place ? 0.9 : 0) + (at[0] === 0 && !w.late ? 0.5 : 0) + (w.late && at[0] > 0 ? 0.6 : 0); if (v > top) top = v, best = { at, d, key, place: (d + w.from) % n };
  } return best;
}
/** 앞에 선 가락 하나 → [{ s, p, l, v, long }] */
function sing(b, base, sec) {
  const { tori: id, jd, bars, seed, mood, dan } = b, ph = places(bars, dan), t = TORI[id], r = dice(hash('air' + id + jd) + seed), n = stepsOf(jd), rungs = ladder(id, base, 28, 100), home = rungs.map((p, i) => [p, i]).filter(([p]) => degree(p, base) === t.home).reduce((a, x) => Math.abs(x[0] - base - 9) < Math.abs(a[0] - base - 9) ? x : a)[1];
  const forms = mood === 'now' ? ['A', 'A', 'B', 'A', 'C', 'A', 'B', 'A'] : ['A', 'A2', 'B', 'A2', 'C', 'B', 'A', 'A2'], made = {}, out = []; let before = null, graced = 0; const old = [];
  const hook = {}; for (const { k, len: size, from: start } of ph.filter((x) => !x.at)) {
    const last = start + size >= bars, f = last && mood !== 'now' ? 'A2' : forms[k % 8], open = !!dan && !last && r() < 0.6, key = dan ? 'k' + k : f + size + (last ? 'z' : ''), frames = dan ? ph.slice(start, start + size).map((x) => [...t[f][x.role]]) : t[f].map((x) => [...x]); if (last) frames[size - 1][1] = 0;
    // 안쪽 단락은 맺는 음에 다 닿지 않고 열어 둔 채 넘어가기도 하고, 다음 단락은 앞이 멈춘 음의 이웃에서 이어받는다
    if (open) frames[size - 1][1] = [t[f][1][1], t[f][2][1], 1].find((x) => x && !t.rare?.includes(x)) ?? 1; if (dan && before !== null) frames[0][0] = before;
    made[key] ??= (() => { const part = [];
      const again = dan && hook[f], list = words(r, jd, size, sec, frames); // 같은 꼴의 단락이 돌아오면 첫 말을 그대로 불러 알아듣게 한다. 뒤는 새로 잇는다
      for (const [j, w] of list.entries()) {
        if (!j && again && again.to === w.to && list.length > 1) { part.push(...again.notes.map((x) => ({ ...x }))), before = again.before; continue; } w.late = dan && !j && k > 0;
        const s = shape(r, jd, w, sec, old), end = last && w.to === size * n; old.unshift(s), old.length > 3 && old.pop(); let z = w.z; if (!end && z === before) z += r() < 0.5 && z - 1 >= t.floor ? -1 : 1; before = z;
        const count = s.at.length + 1, lo = Math.max(t.floor, Math.min(w.a, z) - 1), hi = Math.max(w.a, z) + 1, tail = part.slice(-3).map((x) => x.p); let line = [z], top = -Infinity;
        if (count > 1) for (let q = 0; q < 70; q++) {
          const c = [w.a + pick(r, [[0, 5], [1, 1], [-1, 1]])]; while (c.length < count - 1) c.push(c.at(-1) + pick(r, [[-1, 5], [1, 4], [-2, 1.4], [2, 1.2]])); c.push(z); if (c.some((x) => x < lo || x > hi)) continue;
          let v = r(); for (let i = 1; i < c.length; i++) { const d = Math.abs(c[i] - c[i - 1]); v -= d === 0 ? 2.5 : d > 2 ? d * 0.8 : d === 2 ? 0.3 : 0; if (i > 1 && c[i] === c[i - 2]) v -= 0.8; } if (tail.length && rungs[home + c[0]] === tail.at(-1)) v -= 0.8; for (const x of c.slice(0, -1)) if (t.rare?.includes(x)) v -= 0.8;
          v -= 8 * faults(id, base, [...tail, ...c.map((x) => rungs[home + x])].map((p, i) => ({ s: i, p }))).length; if (v > top) top = v, line = c;
        }
        const from = Math.max(0, line.length - count), at = s.at.slice(line.length < count ? s.at.length : 0), spots = [...at, s.d];
        for (const [i, x] of spots.entries()) { const long = i === spots.length - 1, p = rungs[home + line[from + i]]; part.push({ s: w.from + x, p, l: (spots[i + 1] ?? w.to - w.from) - x, v: long ? 0.56 + r() * 0.13 : (i ? 0.38 : 0.44) + r() * 0.08, long }); }
        if (dan && !j && !hook[f]) hook[f] = { to: w.to, before, notes: part.map((x) => ({ ...x })) };
      }
      // 내려올 때만 스치는 음(육자배기의 시, 메나리의 솔). 이것이 빠지면 토리의 말씨가 사라진다
      for (let i = part.length - 2; i >= 0; i--) { const x = part[i], y = part[i + 1], l = sec >= 0.2 ? 1 : 1.5; for (const [d, [a, z]] of Object.entries(t.pass ?? {})) if (degree(x.p, base) === a && degree(y.p, base) === z && y.p < x.p && x.p - y.p < 7 && (x.l - l) * sec >= 0.3 && r() < 0.85) { x.l -= l, part.splice(i + 1, 0, { s: x.s + x.l, p: x.p - (((a - Number(d)) % 12) + 12) % 12, l, v: 0.34, pass: true }); break; } }
      // 떠는 긴 음을 부르는 작은 음. 드물게만, 그리고 앞 음이 충분히 울린 뒤에만
      for (let i = part.length - 1; i > 0; i--) { const y = part[i], x = part[i - 1], g = 0.14 / sec; if (!y.long || x.pass || !['gulg', 'yalp'].includes(t.say[degree(y.p, base)]) || y.l * sec < 1.8 || (x.l - g) * sec < 0.6) continue; graced++; if (graced % 3 !== 1 || r() < 0.3) continue; const j = rungs.indexOf(y.p), p = rungs[j + (x.p > y.p ? 1 : -1)]; if (p === undefined || p === x.p || faults(id, base, [...part.slice(Math.max(0, i - 3), i), { s: y.s - 0.01, p }, ...part.slice(i, i + 3)]).length) continue; x.l -= g, part.splice(i, 0, { s: y.s - g, p, l: g, v: 0.23, grace: true }); }
      return part; })();
    for (const x of made[key]) out.push({ ...x, s: x.s + start * n, v: x.v * (0.95 + r() * 0.1) });
  } return out;
}
/** 시김새. 긴 음에만, 토리의 말씨대로. rich 는 얇은 떨림을 얼마나 자주 붙일까. 손으로 고른 것(hand)은 둔다 */
export function tint(notes, { tori: id, base = 48, inst, rich = 1, seed = 1, sec = 0.3, n = 12 }) {
  const t = TORI[id], l = [...notes].sort((a, b) => a.s - b.s), places = [];
  for (const [i, x] of l.entries()) {
    if (x.hand) continue; delete x.o, delete x.d; const r = dice(hash(id + inst + x.s) + seed), way = t.say[degree(x.p, base)], was = l[i - 1], next = l[i + 1], long = x.l * sec, put = (o, d) => { x.o = o, x.d = R2(d * (0.9 + r() * 0.2)); };
    if (way === 'kkeok' && was && was.p > x.p) { put('kkeok', 1); continue; } if (long < 1.1 || x.v < 0.5) continue;
    const place = R2(x.s % n), tired = places.length > 1 && places.slice(-2).every((q) => q === place), big = way === 'gulg', thin = way === 'yalp' && r() < [0.3, 0.6, 0.8][rich];
    if ((big || thin) && !tired) put(way, big ? 0.95 : 0.8), places.push(place); else if (way === 'toe' && next && next.p < x.p && r() < [0.3, 0.55, 0.75][rich]) put('toe', 0.8); else if (!way && rich === 2 && next && next.p > x.p && r() < 0.25) put('chu', 0.7);
  } return notes;
}
/** 솔라솔미 꼴과 잘못 놓인 스치는 음을 없앤다. 긴 음은 두고 사이의 음을 던다. 윗가락만 따로도, 되풀이되는 이음매도 본다 */
function mendAir(id, base, l, end) {
  for (let k = 0; k < 20; k++) {
    const views = [l, l.filter((x) => x.p >= base + 5)]; let gone = null;
    for (const v of views) { const loop = [...v, ...v.slice(0, 3).map((x) => ({ ...x, s: x.s + end, of: x }))], bad = faults(id, base, loop).find((f) => f.why === '솔라솔미 꼴' || !f.n.of); if (!bad) continue; const i = loop.indexOf(bad.n), near = bad.why === '솔라솔미 꼴' ? [loop[i - 1], loop[i - 2], loop[i - 3], loop[i]] : [loop[i]]; gone = near.find((x) => !x.long) ?? near[0]; gone = gone.of ?? gone; break; }
    if (!gone) break; const i = l.indexOf(gone), was = l[i - 1]; if (was && Math.abs(was.s + was.l - gone.s) < 0.05) was.l = gone.s + gone.l - was.s; l.splice(i, 1);
  } return l;
}
/** 가져온 가락에 붙인 받침음 가운데 솔라솔미 꼴이나 토리 밖 자리를 새로 만드는 것만 뺀다. 가락의 음은 건드리지 않는다 */
function mendLow(id, base, l, end) {
  const count = (x) => [x, x.filter((y) => y.p >= base + 5)].reduce((a, v) => a + faults(id, base, [...v, ...v.slice(0, 3).map((y) => ({ ...y, s: y.s + end }))]).length, 0);
  for (const x of l.filter((y) => y.low)) { const less = l.filter((y) => y !== x); if (count(less) < count(l)) l.splice(l.indexOf(x), 1); } return l;
}
/** 고른 것들 → 악기마다의 가락. compose(build.js)와 같은 꼴로 돌려준다 */
export function breathe(b) {
  const n = stepsOf(b.jd), groups = JANGDAN[b.jd].groups, base = 48 + (b.key ?? 0), sec = 60 / (b.bpm * n / groups.length), end = b.bars * n, heads = groups.map((_, i) => groups.slice(0, i).reduce((a, x) => a + x, 0)), t = TORI[b.tori], r = dice(hash('air-band') + b.seed);
  const order = ['gayageum', 'daegeum', 'haegeum', 'piri', 'sogeum', 'danso', 'taepyeongso', 'yanggeum', 'bipa', 'pyeon'], mel = b.insts.filter((i) => INSTS[i].fam !== 'hit'), able = order.filter((i) => mel.includes(i)), front = able.length ? able : mel, ph = places(b.bars, b.dan), leads = Array.from({ length: ph.at(-1).k + 1 }, (_, k) => b.front && mel.includes(b.front) ? b.front : front[k % front.length]);
  // parts: 가락 넣기(borrow.js)가 정해 준 토막 [{ inst, from, to, notes }]. 자리도 높이도 그대로 쓰고 받침음만 붙인다
  const parts = b.parts, whoAt = (s) => parts ? parts.find((x) => s >= x.from - 0.01 && s < x.to - 0.01)?.inst : leads[ph[Math.min(b.bars - 1, Math.floor(s / n + 1e-6))].k], isLead = (i) => parts ? parts.some((x) => x.inst === i) : leads.includes(i);
  const line = parts ? [] : b.line?.length ? [...b.line].filter((x) => typeof x.p === 'number').sort((x, y) => x.s - y.s).map((x) => ({ ...x, long: x.l * sec >= 1.1 })) : mel.length ? sing(b, base, sec) : [], tracks = Object.fromEntries(mel.map((i) => [i, []]));
  const room = (i) => ({ lo: i === 'gayageum' ? 43 : INSTS[i].lo, hi: i === 'gayageum' ? 76 : INSTS[i].hi }), SING = { gayageum: 60, daegeum: 74, haegeum: 71, geomungo: 48, ajaeng: 52, piri: 64, sogeum: 84, danso: 79, taepyeongso: 76, yanggeum: 66, bipa: 58, pyeon: 72 };
  for (const i of new Set(leads)) { // 앞에 서는 토막. 악기의 음역으로 통째로 옮긴다
    const mine = line.filter((x) => whoAt(x.s) === i); if (!mine.length) continue; const { lo, hi } = room(i), off = (k) => mine.filter((x) => x.p + k < lo || x.p + k > hi).length, mean = mine.reduce((a, x) => a + x.p, 0) / mine.length; let up = b.line ? 0 : Math.round(((SING[i] ?? 64) - mean) / 12) * 12; for (const k of [up - 12, up + 12]) if (off(k) < off(up)) up = k;
    const one = INSTS[i].fam !== 'pluck'; tracks[i].push(...mine.map((x) => { let p = x.p + up; while (p < lo) p += 12; while (p > hi) p -= 12; let l = Math.min(x.l, 5 / sec); if (one && x.long && !b.line) l = Math.max(l * 0.6, l - 0.35 / sec); return { ...x, p, l, v: one && !b.line ? Math.min(0.66, x.v + 0.04) : x.v }; }));
  }
  for (const x of parts ?? []) tracks[x.inst].push(...x.notes.map((y) => ({ ...y, long: y.l * sec >= 1.1 })));
  const color = (i) => tint(tracks[i], { tori: b.tori, base, inst: i, rich: b.rich, seed: b.seed, sec, n }); for (const i of mel) { if (!parts) mendAir(b.tori, base, tracks[i], end); color(i); }
  // 받치는 음. 넷에 하나꼴로 쉬고, 적어도 4초는 띄우고, 앞 가락이 새로 뜯는 때와 굵게 떠는 동안을 피한다
  const lead = () => mel.flatMap((i) => tracks[i]).filter((x) => !x.low).sort((x, y) => x.s - y.s), song = lead(), spans = guarded(song, sec), spots = [], seen = [];
  for (let k = 0; k < b.bars; k++) for (const h of heads) { const s = k * n + h, near = song.some((x) => Math.abs(x.s - s) * sec < 0.28), fresh = song.some((x) => (x.long || x.l * sec >= 1.4) && s > x.s && (s - x.s) * sec < REST && s < x.s + x.l - 0.01); if (!inside(s, spans) && !spans.some(([a]) => Math.abs(a - s) < 0.01) && !fresh && !near) spots.push(s); }
  if (!spots.length) for (let k = 0; k < b.bars; k++) if (!inside(k * n, spans) && !spans.some(([a]) => Math.abs(a - k * n) < 0.01)) spots.push(k * n);
  const place = (i, s) => {
    const { lo, hi } = room(i), pluck = INSTS[i].fam === 'pluck', deep = ['gayageum', 'geomungo', 'ajaeng'].includes(i), now = song.findLast((x) => x.s <= s) ?? song[0], next = song.find((x) => x.s > s + 0.01)?.s ?? end, all = ladder(b.tori, base, lo, hi).filter((p) => !t.pass?.[degree(p, base)]); let p;
    if (deep) { const homes = all.filter((x) => degree(x, base) === t.home), root = homes.reduce((a, x) => Math.abs(x - (i === 'geomungo' ? 41 : 48)) < Math.abs(a - (i === 'geomungo' ? 41 : 48)) ? x : a, homes[0] ?? all[0]), side = [root + 7, root - 5, root + 5, root - 7].find((x) => all.includes(x)) ?? root; p = r() < 0.6 ? root : side; if (now && now.s + now.l > s && tracks[i].includes(now) && now.p === p) p = p === root ? side : root; if (tracks[i].some((x) => x.p === p && x.s < s && x.s + x.l > s + 0.01)) return; }
    else { const want = SING[i] ?? 64; p = all.filter((x) => degree(x, base) === degree(now?.p ?? base, base)).reduce((a, x) => a === null || Math.abs(x - want) < Math.abs(a - want) ? x : a, null) ?? all[0]; }
    const l = Math.min(end - s, pluck ? 2.4 / sec : Math.max(0.9 / sec, Math.min(2.4 / sec, next - s))); tracks[i].push({ s, p, l, v: (deep ? 0.42 : 0.36) + r() * 0.07, low: true });
  };
  const open = (i, s) => !tracks[i].some((x) => Math.abs(x.s - s) * sec < 0.28 || (INSTS[i].fam !== 'pluck' && x.s < s + 0.9 / sec && x.s + x.l > s)); let at = -99, turn = 0;
  for (const s of spots) { if ((s - at) * sec < 4 || r() < 0.35 || (seen.length > 1 && seen.slice(-2).every((x) => x === s % n))) continue; const who = mel.filter((i) => (whoAt(s) !== i || i === 'gayageum') && open(i, s)); if (!who.length) continue; place(who[turn++ % who.length], s), at = s, seen.push(s % n); }
  for (const i of mel) if (!tracks[i].length && spots.length) { const free = spots.filter((s) => mel.every((k) => !tracks[k].some((x) => x.low && Math.abs(x.s - s) < 0.01))), from = free.length ? free : spots; place(i, from[Math.floor(r() * from.length)]); }
  return b.insts.map((inst) => {
    if (inst === 'janggu') return { inst, notes: Array.from({ length: b.bars }, (_, i) => drums(b.jd, i, b.bars, { form: b.form, seed: b.seed, jang: b.jang, role: ph[i].role })).flat(), front: false };
    if (inst === 'pungmul') return { inst, notes: Array.from({ length: b.bars }, (_, i) => pungmul(b.jd, i, b.bars, { jang: b.jang })).flat(), front: false };
    const l = (parts ? mendLow : mendAir)(b.tori, base, tracks[inst].sort((x, y) => x.s - y.s), end); if (INSTS[inst].fam !== 'pluck') l.forEach((x, i) => { const y = l[i + 1]; if (y) x.l = Math.min(x.l, y.s - x.s); }); color(inst);
    return { inst, front: isLead(inst), notes: l.map((x) => ({ s: R2(x.s), p: x.p, l: R2(Math.min(x.l, end - x.s)), v: R2(x.v), ...(x.o && { o: x.o, d: x.d }), ...(x.hand && { hand: true }) })) };
  });
}
/** 한 악기만 다시 지었을 때: 남들이 굵게 떠는 동안에 든 음은 빼고, 내 굵은 농현 위로 남이 지나가면 곧게 낸다 */
export function giveWay(notes, others, sec) {
  const spans = guarded(others, sec), kept = notes.filter((x) => !inside(x.s, spans)), l = kept.length ? kept : notes; for (const x of l) if (x.o === 'gulg' && !x.hand && others.some((y) => inside(y.s, guarded([x], sec)))) delete x.o, delete x.d; return l;
}
