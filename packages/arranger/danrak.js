// 단락. 가락이 몇 장단마다 한 번 맺나. 네 장단으로 고정하지 않고 3~6장단을 섞는다.
// 국악원 1969 채보, 산조 자진모리 가야금 한 곡의 장 길이가 4, 5, 5, 6, 3, 5, 6, 6장단이다. 한 곡에서 센 값이라 폭만 빌렸다.
// 곡에는 build.dan 에 길이를 적어 둔다. dan 이 없는 곡은 전처럼 네 장단이다.
import { dice, hash } from '@jangdan/score';
const WEIGH = { 3: 2, 4: 1.4, 5: 3, 6: 2.6 };
/** 장단 수 → 단락 길이들. 같은 길이를 잇대지 않고, 3 5 3 5 처럼 번갈아 돌지도 않는다(여덟 장단짜리 틀이 된다). 느린 장단은 한 단락이 다섯 장단을 넘지 않는다 */
export function cut(bars, seed, slow = false) {
  if (bars < 6) return [bars]; const r = dice(hash('dan' + bars) + seed), most = slow ? 5 : 6, all = [];
  const go = (left, l, w) => { if (!left) { all.push([l, w ** (2 / l.length)]); return; } for (let k = 3; k <= most; k++) if (k <= left && k !== l.at(-1) && !(l.length > 2 && k === l.at(-2) && l.at(-1) === l.at(-3)) && (left === k || left - k >= 3)) go(left - k, [...l, k], w * WEIGH[k]); }; go(bars, [], 1);
  if (!all.length) return bars === 6 ? [3, 3] : [Math.ceil(bars / 2), Math.floor(bars / 2)]; let t = all.reduce((a, [, w]) => a + w, 0) * r(); for (const [l, w] of all) if ((t -= w) <= 0) return l; return all[0][0];
}
/** 장단마다의 자리 → [{ k 몇째 단락, at 그 안의 자리, len, from, role 0 내고 1 달고 2 맺고 3 푼다 }] */
export function places(bars, dan) {
  const lens = Array.isArray(dan) && dan.reduce((a, x) => a + x, 0) === bars ? dan : null, out = []; if (!lens) { for (let b = 0; b < bars; b++) out.push({ k: Math.floor(b / 4), at: b % 4, len: Math.min(4, bars - Math.floor(b / 4) * 4), from: Math.floor(b / 4) * 4, role: b % 4 }); return out; }
  for (const [k, len] of lens.entries()) { const from = out.length; for (let at = 0; at < len; at++) out.push({ k, at, len, from, role: at === len - 1 ? 3 : at === 0 ? 0 : at === len - 2 ? 2 : 1 }); } return out;
}
