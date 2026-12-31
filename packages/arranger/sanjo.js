// 가야금 산조의 결. 참고용 가야금 연주 40초를 소박(0.33초)에 앉혀 센 값으로 짓는다.
//  · 굵은 음은 소박 위에만 놓인다. 두세 맥을 이어 뜯고 한 맥을 비운다(비기 전까지 두 맥이 가장 많고, 다섯 맥을 넘기는 일은 드물다. 비는 맥이 넷에 하나).
//  · 빈 맥의 뒤쪽(0.6 자리)에서 잔 음 하나가 살짝 튀어나와 다음 굵은 음을 부른다. 잔 음은 굵은 음보다 14데시벨쯤 여리다.
//  · 같은 줄을 '여리게 여리게 굵게' 거듭 뜯어 다가가고, 높은 줄에서 놀다가 한 옥타브 아래 줄을 '둥' 하고 짚는다.
//  · 네댓 맥짜리 말 하나(라 라 미 솔~)가 여섯 맥 언저리마다 조금씩 바뀌며 돌아온다. 말의 끝 음은 크게 농현한다.
import { TORI, ladder, degree, faults } from '@jangdan/score';
const BIG = 0.92, MID = 0.60, TINY = 0.27;
const pick = (r, l) => { let t = l.reduce((a, [, w]) => a + w, 0) * r(); for (const [x, w] of l) if ((t -= w) <= 0) return x; return l.at(-1)[0]; };
/** 세 맥, 두 맥짜리 결. S 굵게, m 보통, w 잔 음 둘(같은 줄), 1 잔 음 하나, B 낮은 줄, - 비움, , 비우다가 뒤에서 잔 음 하나 */
const THREE = [['SS,', 10], ['SSm', 7], ['Sm,', 7], ['S,S', 7], ['m,S', 5], ['wSS', 5], ['wS,', 5], ['S,m', 4], ['SB,', 4], ['B,S', 3], ['11S', 3], ['w1S', 2], ['mm,', 3], ['1w1', 2], ['Sww', 2]], TWO = [['SS', 7], ['S,', 8], ['m,', 4], ['wS', 6], ['Sm', 5], ['B,', 3], ['Sw', 2], ['11', 1]];
const CALL = { 3: [['SSS', 6], ['SSm', 3], ['wSS', 3]], 2: [['SS', 5], ['wS', 2]] }, REST = { 3: [['S,-', 3], ['B--', 3], ['SB-', 3], ['S--', 3]], 2: [['S-', 3], ['B-', 3]] };

/** 한 악기의 가락 → [{ s, p, l, v }]. ctx: { n, bars, base, id, r, groups, sec, lo, hi, sing, lead(s) 그 자리에서 앞에 선 가락의 음, front(b) 그 장단을 앞에서 이끄는가, fine 잔가락의 양(1 이 보통) } */
export function sanjo(ctx) {
  const { n, bars, base, id, r, groups, sec, lo, hi, sing, lead, front, fine = 1 } = ctx, t = TORI[id], rungs = ladder(id, base, lo, hi), at = (p) => rungs.reduce((a, x, i) => Math.abs(x - p) < Math.abs(rungs[a] - p) ? i : a, 0), clamp = (i) => Math.max(0, Math.min(rungs.length - 1, i));
  const quick = sec < 0.26, late = sec > 0.42 ? 0.72 : 0.6, shaky = rungs.filter((p) => t.say[degree(p, base)] === 'gulg'), soft = shaky.length ? shaky : rungs.filter((p) => t.say[degree(p, base)] === 'yalp'), homes = rungs.filter((p) => degree(p, base) === t.home), out = [];
  const near = (l, p) => l.length ? l.reduce((a, x) => Math.abs(x - p) < Math.abs(a - p) ? x : a) : p, put = (s, p, l, v, say) => out.push({ ...(say && { say }), s: Math.round(s * 100) / 100, p, l: Math.round(l * 100) / 100, v: Math.round(Math.max(0.12, Math.min(1, v * (v < 0.4 ? 0.72 + r() * 0.5 : 0.93 + r() * 0.12))) * 100) / 100 });
  let word = null, now = at(sing), lows = 0, last = '';
  /** 말 하나를 새로 만든다: 높은 줄을 두 번, 아래로 건너뛰고, 떠는 음에 앉는다. 칸은 떠는 음에서 잰 거리 */
  const speak = () => { const top = 1 + Math.floor(r() * 2), under = -1 - (r() < 0.35 ? 1 : 0); return pick(r, [[[top, top, under, 0], 5], [[top, under, 0], 3], [[top, top + 1, top, 0], 2], [[under, top, top, 0], 2], [[top, top, 0, under, 0], 2]]); };
  for (let b = 0; b < bars; b++) {
    const ph = ctx.ph[b], role = b === bars - 1 ? 3 : ph.role, mine = front(b), sec4 = ph.k, lift = [0, 0, 5, -2][role] + (sec4 % 3 === 1 ? 3 : 0); if ((!ph.at && ph.k % 2 === 0) || !word) word = speak();
    const seat = near(soft, near(rungs, sing + lift)), plan = []; let s0 = b * n, k = 0;
    // 말이 돌아오는 자리: 내는 장단의 첫머리, 다는 장단의 가운데, 맺는 장단의 첫머리(높은 데서)
    const from = role === 0 || role === 2 ? 0 : role === 1 ? groups.slice(0, Math.floor(groups.length / 2)).reduce((a, x) => a + x, 0) : -1, talk = mine && from >= 0 && word.length + 1 <= n - from;
    for (const [gi, g] of groups.entries()) {
      const end = gi === groups.length - 1, tail = role === 3 && gi >= groups.length - Math.max(1, Math.round(groups.length * 0.34)), table = tail ? REST[g] : gi === 0 ? CALL[g] : g === 3 ? THREE : TWO;
      let cell = pick(r, table.map(([c, w]) => [c, w * (c === last ? 0.25 : 1) * (/[w1]/.test(c) ? fine * (mine ? 1.9 : 1.2) * (quick ? 0.5 : 1) : 1) * (/B/.test(c) && lows < 2 ? 0.35 : 1) * (!mine && /-|,/.test(c) ? 1.8 : 1)])); last = cell;
      if (tail && gi > groups.length - Math.max(1, Math.round(groups.length * 0.34))) cell = '-'.repeat(g); if (end && role !== 3 && !/[,\-]$/.test(cell) && r() < 0.6) cell = cell.slice(0, -1) + ',';
      for (const c of cell) plan.push({ c, k: k++, head: false }); plan[k - g].head = true;
    }
    if (talk) for (let j = 0; j <= word.length; j++) { const q = plan[from + j]; if (q) q.c = j === word.length ? (r() < 0.55 ? ',' : '-') : j === word.length - 1 ? 'S' : 'S', q.word = j < word.length ? word[j] : undefined, q.bend = j === word.length - 1 && r() < 0.4; }
    let run = 0; for (const q of plan) { if ('-,'.includes(q.c)) { run = 0; continue; } if (++run > 4 && !q.head && q.word === undefined && r() < 0.75) q.c = ',', run = 0; else if (q.c === 'S' && !q.head && q.word === undefined && r() < 0.42) q.c = r() < 0.7 ? 'm' : '1'; } // 다섯 맥을 넘기면 숨을 비운다
    // 줄을 고른다. 굵은 음은 이웃 줄로 걸어가고, 큰 박에서는 앞에 선 가락에 기댄다
    const line = plan.map((q) => {
      if (q.c === '-' || q.c === ',') return null; if (q.word !== undefined) { now = clamp(at(seat) + q.word); return rungs[now]; }
      if (q.c === 'B') { lows = 0; const p = near(homes.concat(rungs.filter((x) => t.up.includes(degree(x, base)) && [7, 5].includes((((x - base - t.home) % 12) + 12) % 12))), Math.max(lo + 3, rungs[now] - 12)); return p; } lows++;
      const want = q.head ? at(near(rungs, fold(lead(s0 + q.k), sing + lift))) : null, step = pick(r, [[0, 14], [-1, 24], [1, 21], [-2, 14], [2, 13], [-3, 5], [3, 6]]), pull = Math.sign(at(near(rungs, sing + lift)) - now); // 노는 자리에서 멀어지면 돌아온다
      now = clamp(want !== null && r() < 0.6 ? want : now + step + (Math.abs(now - at(near(rungs, sing + lift))) > 3 ? 2 * pull : 0)); return role === 3 && q.k >= n - groups.at(-1) - 1 ? near(homes, rungs[now]) : rungs[now];
    });
    const ahead = (i) => { for (let j = i + 1; j < line.length; j++) if (line[j] !== null) return line[j]; return null; };
    for (const [i, q] of plan.entries()) {
      const s = s0 + q.k; let l = 1; while (plan[i + l] && '-'.includes(plan[i + l].c)) l++; if (plan[i + 1]?.c === ',') l = 1 + late; const p = line[i], coming = ahead(i) ?? lead(s0 + n), gain = mine ? 1 : 0.82;
      if (q.c === 'S') put(s, p, l, (q.head || i === 0 ? BIG + 0.04 : BIG - 0.05) * gain, q.word !== undefined && plan[i + 1]?.word === undefined && l * sec > 0.3 ? 'gulg' : undefined); else if (q.c === 'B') put(s, p, Math.max(l, 1.5), 0.86 * gain); else if (q.c === 'm') put(s, p, l, MID * gain);
      else if (q.c === '1') put(s, p, 1, TINY * 1.1); else if (q.c === 'w') { const same = r() < 0.6 && ahead(i) !== null ? ahead(i) : p; now = at(same); if (quick) put(s, same, 1, TINY); else put(s, same, 0.5, TINY * 0.95), put(s + 0.5, r() < 0.75 ? same : p, 0.5, TINY * 1.1); }
      else if (q.c === ',' && r() < (quick ? 0.5 : 0.78) * Math.min(1.25, fine)) { const j = at(coming), x = pick(r, [[j, 5], [j + 1, 6], [j - 1, 2.5], [at(rungs[j] + 12), 1.6]]); put(s + (quick ? 0 : late), rungs[clamp(x)], quick ? 1 : 1 - late, TINY); }
    }
  }
  return settle(id, base, out.filter((x) => x.p >= lo && x.p <= hi).sort((a, x) => a.s - x.s), rungs);
}
/** 앞에 선 가락의 음을 노는 자리 언저리로 옮긴다 */
const fold = (p, want) => { let q = p; while (q < want - 6) q += 12; while (q > want + 6) q -= 12; return q; };
/** 솔라솔미 꼴이 되면 그 음만 이웃 줄로 옮긴다. 자리와 세기의 결은 그대로 둔다 */
function settle(id, base, l, rungs) {
  for (let k = 0; k < 12; k++) { const bad = faults(id, base, l); if (!bad.length) break; for (const { n: x } of bad) { const i = rungs.indexOf(x.p); x.p = rungs[k % 2 ? i + 1 : i - 1] ?? rungs[k % 2 ? i - 1 : i + 1] ?? x.p; } } return l;
}
