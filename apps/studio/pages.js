// 악보 칸의 두 보기. 옆으로 밀면 '모든 악기'와 '악기별'이 넘어간다. 고른 보기는 방을 옮겨도 이어진다.
// 악기별 보기 안에서는 옆으로 밀기가 곡을 넘기는 손짓이라, 곡의 처음에서 더 밀거나 왼쪽 목록을 밀어야 보기가 넘어간다. 단추로도 바꾼다.
import { el } from './dom.js';
const KEYS = ['all', 'one'], NAME = { all: '모든 악기', one: '악기별' };
let memo; const rooms = [], pick = (d) => memo.get('view') ?? d;
/** box 두 장이 든 칸, bar 단추 자리, first 처음 보일 장, paint 보기가 바뀌거나 넘어가는 동안 부른다 */
export function openPages({ box, bar, first, paint, memo: m }) {
  memo = m; let on = pick(first), timer;
  const buttons = Object.fromEntries(KEYS.map((k) => [k, el('button', { textContent: NAME[k], onclick: () => set(k) })])); bar.replaceChildren(...Object.values(buttons));
  const mark = () => { for (const k of KEYS) buttons[k].setAttribute('aria-pressed', String(k === on)); }, left = () => KEYS.indexOf(on) * box.clientWidth;
  function set(k, smooth = true) { if (k !== on) on = k, memo.put('view', k); mark(); if (smooth && box.scrollTo && !matchMedia('(prefers-reduced-motion: reduce)').matches) box.scrollTo({ left: left(), behavior: 'smooth' }); else box.scrollLeft = left(); paint(); }
  box.addEventListener('scroll', (e) => { if (e.target !== box) return; paint(), clearTimeout(timer), timer = setTimeout(() => { const w = box.clientWidth, k = w && KEYS[Math.round(box.scrollLeft / w)]; if (k && k !== on) on = k, memo.put('view', k), mark(); }, 140); });
  addEventListener('resize', () => { box.scrollLeft = left(); }); mark();
  return { set, get on() { return on; }, /** 방을 열 때 그 자리로 */ sync() { on = pick(first), mark(), box.scrollLeft = left(); },
    /** 지금 화면에 조금이라도 보이는 장인가 */ shows(k) { const i = KEYS.indexOf(k), w = box.clientWidth; return on === k || Math.abs(box.scrollLeft - i * w) < w - 1; } };
}
