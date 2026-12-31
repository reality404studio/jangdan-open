// 자판 건반. 어느 자판이 어느 음인지, 화면의 건반이 어디에 있는지.
import { INSTS, MODES } from '@jangdan/score';
/** 맥의 개러지밴드와 같은 자리: 가운데 줄이 흰 건반, 윗줄이 검은 건반 */
const PIANO = [['KeyA', 'A'], ['KeyW', 'W'], ['KeyS', 'S'], ['KeyE', 'E'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyT', 'T'], ['KeyG', 'G'], ['KeyY', 'Y'], ['KeyH', 'H'], ['KeyU', 'U'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyO', 'O'], ['KeyL', 'L'], ['KeyP', 'P'], ['Semicolon', ';'], ['Quote', "'"]];
const ROW = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'"], CODE = { ';': 'Semicolon', "'": 'Quote' }, code = (c) => CODE[c] ?? 'Key' + c;
const BLACK = new Set([1, 3, 6, 8, 10]), START = { geomungo: 36, ajaeng: 48, daegeum: 72, sogeum: 72, danso: 72, taepyeongso: 72 };
export const startOf = (inst) => START[inst] ?? 60;
export const canMove = (inst, base, by) => { const { fam, lo, hi } = INSTS[inst]; return fam !== 'hit' && base + by + 17 >= lo && base + by <= hi; };

/** 지금 쓰는 건반들 [{ code, cap, p, home, off, black }]. layout: 'piano' | 'mode' */
export function keysOf(track, song, layout, base) {
  const inst = INSTS[track.inst];
  if (inst.fam === 'hit') return inst.strokes.map((p, i) => ({ code: code(ROW[i]), cap: ROW[i], p }));
  const { set, home } = MODES[song.mode], deg = (p) => (((p - song.key) % 12) + 12) % 12, mark = (p) => ({ p, home: deg(p) === home, off: !set.includes(deg(p)) });
  if (layout === 'piano') return PIANO.map(([c, cap], i) => ({ code: c, cap, ...mark(base + i), black: BLACK.has(i % 12) }));
  const list = [], caps = ROW; let p = base - 6; while (deg(p) !== home) p++;
  for (; list.length < caps.length && p <= inst.hi + 5; p++) if (set.includes(deg(p))) { const cap = caps[list.length]; list.push({ code: code(cap), cap, ...mark(p) }); }
  return list;
}
/** 건반마다 자리를 붙인다. 검은 건반은 뒤에 두어 위에 그려진다 */
export function lay(keys, W, H) {
  if (!keys.some((k) => k.black)) { const rows = keys.length > 11 ? 2 : 1, n = rows === 2 ? 11 : keys.length; return keys.map((k, i) => ({ ...k, x: (i % 11) * W / n, y: rows === 2 && i < 11 ? H / 2 : 0, w: W / n, h: H / rows })); }
  const white = keys.filter((k) => !k.black), w = W / white.length, out = white.map((k, i) => ({ ...k, x: i * w, y: 0, w, h: H }));
  let i = 0; for (const k of keys) { if (!k.black) i++; else out.push({ ...k, x: i * w - w * 0.31, y: 0, w: w * 0.62, h: H * 0.6 }); }
  return out;
}
export const keyAt = (map, x, y) => map.findLast((k) => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h);
