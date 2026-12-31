import { JANGDAN, MODES, INSTS, TUNES, stepsOf, rowsOf, dice } from '@jangdan/score';
import { drums } from './beat.js';
/** 가락을 다른 악기에 맞춘다. 원래 음들은 고치지 않고 새로 지어 준다.
 *  line: 옮길 음, rest: 원래 악기에 남길 음(부는 악기와 켜는 악기는 한 번에 한 음이라, 함께 울리는 낮은 음은 남긴다), up: 통째로 옮긴 반음 수, fold: 음역을 넘어 따로 옥타브를 옮긴 음의 수 */
export function recast(notes, inst) {
  const { fam, lo, hi } = INSTS[inst], one = fam === 'bow' || fam === 'wind', all = [...notes].sort((a, b) => a.s - b.s || b.p - a.p); let line = all, rest = [];
  if (one) {
    line = []; for (const n of all) { const under = line.slice(-3).some((m) => n.p <= m.p && (n.s - m.s < 0.12 || m.s + m.l - n.s >= Math.min(n.l, m.l) / 2)); (under ? rest : line).push(n); }
    line = line.filter((n, i) => { const next = line[i + 1]; if (next && next.s - n.s < 0.12) return rest.push(n), false; return true; }); // 살짝 먼저 닿은 화음의 아랫음
  }
  const out = (k) => line.filter((n) => n.p + k < lo || n.p + k > hi).length, up = [0, 12, -12, 24, -24, 36, -36].reduce((a, k) => out(k) < out(a) ? k : a, 0);
  if (rest.length) { const far = line.filter((n) => n.p + up < lo || n.p + up > hi); line = line.filter((n) => !far.includes(n)), rest.push(...far); }
  let fold = 0; const made = line.map((n) => { let p = n.p + up; const was = p; while (p < lo) p += 12; while (p > hi) p -= 12; if (p !== was) fold++; return { ...n, p }; });
  if (one) made.forEach((n, i) => { const next = made[i + 1]; if (next) n.l = Math.min(n.l, Math.max(0.1, Math.round((next.s - n.s) * 100) / 100)); });
  return { line: made, rest: rest.sort((a, b) => a.s - b.s), up, fold };
}
/** 한 장단의 가락을 지어 본다. 선법의 음 사이를 이웃으로 걷고, 끝은 본청으로 돌아온다 */
export function tune(track, song, bar, seed) {
  const r = dice(seed), n = stepsOf(song.jd), hit = INSTS[track.inst].fam === 'hit';
  if (hit) return track.inst === 'janggu' ? drums(song.jd, bar, song.bars, { jang: 3 }) : [{ s: bar * n, p: r() < 0.6 ? '북' : '징', l: 1, v: 0.7 }];
  const { set, home, shake, fall } = MODES[song.mode], base = 48 + song.key, all = rowsOf({ ...track, notes: [], tune: TUNES[track.tune] ? track.tune : 'mode' }, song).filter((x) => !x.off).map((x) => x.p).reverse(), low = track.inst === 'geomungo', [a, b] = low ? [0.05, 0.6] : [0.35, 1], pool = all.slice(Math.floor(all.length * a), Math.ceil(all.length * b));
  if (!pool.length) return [];
  const deg = (p) => (((p - base) % 12) + 12) % 12, before = track.notes.filter((x) => x.s < bar * n && pool.includes(x.p)).sort((x, y) => y.s - x.s)[0], out = []; let i = before ? pool.indexOf(before.p) : Math.max(0, pool.findIndex((p) => deg(p) === home)), s = 0; const slow = low || INSTS[track.inst].fam !== 'pluck', groups = JANGDAN[song.jd].groups, last = bar % 2 === 1;
  for (const [k, g] of groups.entries()) {
    const end = last && k >= groups.length - Math.max(1, Math.floor(groups.length / 3)), cells = end || (slow && r() < 0.6) ? [g] : g === 3 ? [[2, 1], [3], [2, 1], [1, 2], [1, 1, 1]][Math.floor(r() * (k ? 5 : 3))] : [[2], [1, 1]][Math.floor(r() * 2)];
    if (end && out.length && k > groups.length - Math.max(1, Math.floor(groups.length / 3))) { out.at(-1).l += g, s += g; continue; }
    for (const l of cells) {
      if (end) { let best = i; for (const [j, p] of pool.entries()) if (deg(p) === home && Math.abs(j - i) < Math.abs(best - i || 99)) best = j; i = deg(pool[i]) === home ? i : best; } else if (out.length || before) { const go = [-1, 1, -1, 1, 2, -2, 0][Math.floor(r() * 7)], to = i + go; i = to < 0 || to >= pool.length ? i - Math.sign(go) : to; }
      i = Math.max(0, Math.min(pool.length - 1, i));
      const p = pool[i], d = deg(p), o = d === shake && l > 1 ? 'nong' : d === fall && out.length ? 'kkeok' : l >= 3 && r() < 0.6 ? 'nong' : r() < 0.06 ? 'jeon' : '';
      out.push({ s: bar * n + s, p, l, v: k === 0 && s === 0 ? 0.85 : 0.6 + r() * 0.2, ...(o && { o }) }), s += l;
    }
  }
  return out;
}
