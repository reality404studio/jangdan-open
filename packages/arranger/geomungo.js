// 거문고 산조의 결과 술대 소리. 참고용 거문고 연주 156초(소리 258개)를 0.41초 맥에 앉혀 센 값으로 짓는다.
//  · 술대로 줄을 세게 내리칠 때 술대가 줄을 지나 판(대모)까지 '딱' 하고 친다. '딱'은 늘 음과 함께 나고(3밀리초 안), 혼자 나지 않는다.
//  · '딱'은 굵은 음의 65%에 붙고 여린 음에는 4%만 붙는다. 이어서 나는 것은 한 번(절반)이나 두 번(셋에 하나)이고 셋 넘게 잇는 일은 드물다.
//  · 여섯 박이 한 묶음으로 돈다: 딱, 딱이나 굵게, 여리게, 딱, 여리게, 여리게. 박과 박 사이의 맥은 셋에 둘이 빈다.
//  · 낮은 줄은 장단의 한가운데 박에서 가장 자주 짚는다. 그때 낮은 줄에서 높은 줄로 훑어 뜯기도 한다(0.05~0.07초 사이).
//  · '딱' 붙은 음으로는 올라가고, 여린 음으로는 내려온다. 한 옥타브를 건너뛰는 일이 잦다. 낮은 데서 시작해 가운데에서 높아졌다가 낮은 데로 돌아와 맺는다.
import { TORI, ladder, degree, faults } from '@jangdan/score';
const pick = (r, l) => { let t = l.reduce((a, [, w]) => a + w, 0) * r(); for (const [x, w] of l) if ((t -= w) <= 0) return x; return l.at(-1)[0]; };
/** 여섯 박 묶음의 자리마다 무엇이 오나. T 굵게 딱, o 굵게(딱 없이), w 여리게, - 비움 */
const HEAD = [{ T: 70, o: 22, w: 5, '-': 3 }, { T: 38, o: 30, w: 12, '-': 19 }, { T: 16, o: 30, w: 42, '-': 12 }, { T: 56, o: 13, w: 18, '-': 13 }, { T: 30, o: 21, w: 42, '-': 5 }, { T: 13, o: 10, w: 60, '-': 17 }];
/** 박 뒤의 맥 */
const REST = [{ T: 21, o: 2, w: 14, '-': 59 }, { T: 7, o: 9, w: 24, '-': 60 }, { T: 11, o: 2, w: 20, '-': 67 }, { T: 17, o: 8, w: 20, '-': 55 }, { T: 11, o: 2, w: 17, '-': 70 }, { T: 11, o: 6, w: 17, '-': 66 }];
const seats = (n) => n > 6 ? (i) => i % 6 : n === 3 ? (i) => [0, 1, 5][i] : n === 5 ? (i) => [0, 1, 2, 4, 5][i] : (i) => Math.floor(i * 6 / n);
const ARC = [-5, -6, 0, -3, -1, 3, 4, 3, 5, 3, 0, -7];

/** 거문고 가락 → [{ s, p, l, v, k }]. k 는 '딱'의 세기(0 이면 줄 소리만). ctx 는 sanjo 와 같고, late 앞의 mine 이 아니면 받치는 자리라 성기게 짚는다 */
export function suldae(ctx) {
  const { n, bars, base, id, r, groups, sec, lo, hi, lead, front, fine = 1 } = ctx, t = TORI[id], rungs = ladder(id, base, lo, hi), at = (p) => rungs.reduce((a, x, i) => Math.abs(x - p) < Math.abs(rungs[a] - p) ? i : a, 0), clamp = (i) => Math.max(0, Math.min(rungs.length - 1, i)), near = (l, p) => l.length ? l.reduce((a, x) => Math.abs(x - p) < Math.abs(a - p) ? x : a) : p;
  const quick = sec < 0.26, G = groups.length, seat = seats(G), half = Math.floor(G / 2), shaky = rungs.filter((p) => t.say[degree(p, base)] === 'gulg'), soft = shaky.length ? shaky : rungs.filter((p) => t.say[degree(p, base)] === 'yalp'), homes = rungs.filter((p) => degree(p, base) === t.home), deep = rungs.filter((p) => p <= lo + 13 && [0, 5, 7].includes((((degree(p, base) - t.home) % 12) + 12) % 12)), out = [];
  const round = (x) => Math.round(x * 100) / 100, put = (s, p, l, v, k, say) => out.push({ ...(say && { say }), s: round(Math.max(0, s)), p, l: round(Math.max(0.1, l)), v: round(Math.max(0.12, Math.min(1, v * (v < 0.45 ? 0.75 + r() * 0.5 : 0.93 + r() * 0.12)))), k: k ? round(k * (0.8 + r() * 0.35)) : 0 });
  let now = at(ctx.sing), word = null, run = 0; const starts = []; let q0 = 0; for (const g of groups) starts.push(q0), q0 += g;
  /** 말 하나: 옥타브를 건너뛰거나 두 번 거듭 짚고 떠는 음에 앉는다 */
  const speak = () => { const u = 1 + Math.floor(r() * 2); return pick(r, [[[u, u, 0], 5], [['^', u, 0], 4], [[u, '^', 0], 3], [[u, u + 1, u, 0], 2], [['_', u, 0], 2]]); };
  for (let b = 0; b < bars; b++) {
    const ph = ctx.ph[b], mine = front(b), phase = bars > 1 ? b / (bars - 1) : 0, x = phase * (ARC.length - 1), arc = ARC[Math.floor(x)] + (ARC[Math.min(ARC.length - 1, Math.ceil(x))] - ARC[Math.floor(x)]) * (x % 1), end = b === bars - 1, close = end || ph.role === 3, want = ctx.sing + (mine ? arc + [0, 0, 3, -2][ph.role] : 0), busy = (mine ? 0.95 + 0.7 * phase : 0.42) * (quick ? 0.55 : 1), s0 = b * n, plan = [];
    if ((!ph.at && ph.k % 2 === 0) || !word) word = speak(); const talk = mine && !close && ph.at % 2 === 0 && G >= 3;
    for (const [i, g] of groups.entries()) for (let j = 0; j < g; j++) {
      const m = seat(i), w = { ...(j ? REST : HEAD)[m] }; if (j) { w['-'] /= busy; if (quick) w.T *= 0.4; if (g === 3 && j === 1) w['-'] *= 1.15; w.w *= fine; } else { w.w *= 0.55 + 0.45 * fine; if (!mine) w['-'] = w['-'] * 1.6 + [0, 26, 60, 8, 45, 40][m], w.T *= 0.8; }
      if (run >= 2) w.T *= run > 2 ? 0.12 : 0.55; if (close && i >= G - Math.max(1, Math.round(G * 0.34))) w['-'] += 260, w.w *= 0.3; if (end && i >= half) w['-'] += j || i > half ? 9999 : 0, i === half && !j && (w['-'] = 0, w.w = 0);
      let c = pick(r, Object.entries(w)); if (i === 0 && j === 0 && c === '-') c = mine || r() < 0.8 ? 'o' : '-'; plan.push({ c, i, j, m, k: plan.length }); if (c === 'T') run++; else if (c !== '-') run = 0;
    }
    if (talk) { let j = 0; const from = ph.role === 2 ? starts[half] : 0; for (const q of plan) if (q.k >= from && j < word.length && (q.j === 0 || (G < 5 && q.j === 2))) { q.word = word[j++]; if (q.c === '-' || q.c === 'w') q.c = j === word.length ? 'T' : 'o'; if (j === 1) q.c = 'T'; q.last = j === word.length; } }
    const live = plan.filter((q) => q.c !== '-');
    for (const [z, q] of live.entries()) {
      const s = s0 + q.k, next = live[z + 1]?.k ?? n, l = next - q.k, hard = q.c === 'T', strong = q.c !== 'w', mid = at(near(rungs, want)), low = strong && !q.word && q.j === 0 && r() < (q.i === half ? (mine ? 0.8 : 0.6) : q.i === 0 ? (mine ? 0.42 : 0.45) : 0.16);
      if (q.word !== undefined) { const seatAt = at(near(soft, near(rungs, want))); now = q.word === '^' ? at(rungs[clamp(seatAt)] + 12) : q.word === '_' ? at(rungs[clamp(seatAt)] - 12) : clamp(seatAt + q.word); }
      else if (end && q.i >= half) now = at(near(homes, want - 3));
      else {
        const lean = q.j === 0 && r() < (mine ? 0.4 : 0.75) ? at(near(rungs, fold(lead(s), want))) : null, up = hard ? 0.62 : 0.4, d = pick(r, [[0, 15], [1, 34], [2, 20], [3, 9], [9, mine ? 24 : 9]]), sign = r() < up ? 1 : -1, back = Math.abs(now - mid) > 3 ? Math.sign(mid - now) : 0;
        now = lean !== null ? lean : d === 9 ? at(rungs[now] + 12 * (back || sign)) : clamp(now + (back || sign) * d); if (rungs[now] > want + 13 || rungs[now] < want - 13) now = mid; if (q.m === 0 && strong && r() < 0.3) now = at(near(homes, rungs[now]));
      }
      const p = rungs[now], say = q.last && l * sec > 0.3 ? 'gulg' : undefined, v = hard ? 0.94 : strong ? 0.8 : 0.33, gain = mine ? 1 : 0.86;
      if (low) { const d = near(deep.length ? deep : homes, lo + (r() < 0.6 ? 3 : 9)), sweep = r() < 0.5 && p > d + 6 && l * sec > 0.2; if (sweep) { const gap = (0.052 + r() * 0.02) / sec, open = near(rungs, (d + p) / 2), three = r() < 0.35 && open > d + 2 && open < p - 2, first = q.k === 0 && b === 0 ? 0 : -gap * (three ? 2 : 1); put(s + first, d, Math.max(l, 1) - first, 0.86 * gain, 0.45); if (three) put(s + first + gap, open, l, 0.62 * gain, 0); put(s + first + gap * (three ? 2 : 1), p, l, v * gain, 1, say); } else put(s, d, Math.max(l, 1.6), 0.9 * gain, hard ? 1 : 0); }
      else put(s, p, l, v * gain, hard ? 1 : !strong && r() < 0.04 ? 0.5 : 0, say);
      // 빈 맥의 가운데에서 다음 음을 부르는 음. 넷에 하나는 '딱'까지 붙는다
      if (l > 1 && !quick && r() < (mine ? 0.2 : 0.06) * fine * Math.min(2, l - 0.5)) { const hit = r() < 0.24, e = clamp(now + pick(r, [[0, 4], [-1, 5], [1, 3], [-2, 2]])); out.at(-1).l = round(Math.min(out.at(-1).l, l - 0.45)); put(s + l - 0.45, rungs[e], 0.45, hit ? 0.72 : 0.36, hit ? 0.7 : 0); }
    }
  }
  const l = out.filter((x) => x.p >= lo && x.p <= hi && x.s < bars * n).sort((a, x) => a.s - x.s); for (let k = 0; k < 14; k++) { const bad = faults(id, base, l); if (!bad.length) break; for (const { n: x } of bad) { const i = rungs.indexOf(x.p); x.p = rungs[k % 2 ? i + 1 : i - 1] ?? rungs[k % 2 ? i - 1 : i + 1] ?? x.p; } } return l;
}
const fold = (p, want) => { let q = p; while (q < want - 6) q += 12; while (q > want + 6) q -= 12; return q; };
