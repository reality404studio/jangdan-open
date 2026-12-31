import { RATE, biquad, filter, dice } from './dsp.js';
// ------------------------------------------------------------------ '딱': 술대가 판을 치는 소리. 녹음이 아니라 잰 꼴대로 계산한 소리다
/** [높이, 크기(dB), 처음 꺼지는 시간, 남는 몫(dB), 남은 것이 꺼지는 시간]. '딱'이 붙은 음 81개와 안 붙은 음 55개의 차이에서 */
export const BOARD = [[370, 4, 0.012, -16, 0.03], [545, 4, 0.012, -16, 0.03], [850, 0, 0.008, -12, 0.035], [1200, 0, 0.006, -12, 0.04], [1700, 0, 0.005, -12, 0.045], [2400, 1, 0.0045, -9, 0.055], [3400, 1, 0.004, -8, 0.06], [4800, 0, 0.004, -8, 0.06], [6800, -1, 0.003, -11, 0.05], [9500, -3, 0.003, -11, 0.045]];
const kept = new Map(), db = (x) => 10 ** (x / 20);
export function tak(turn = 0) {
  const key = turn % 7; if (kept.has(key)) return kept.get(key); const r = dice(9100 + key * 31), n = Math.round(RATE * 0.22), out = new Float32Array(n), shift = 0.95 + r() * 0.1; // 칠 때마다 닿는 자리가 조금씩 다르다
  for (const [f, g, a, s, b] of BOARD) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; filter(x, biquad('band', f * shift, 2)); const k = db(g + (r() - 0.5) * 3), left = db(s); for (let i = 0; i < n; i++) { const t = i / RATE; out[i] += x[i] * k * (Math.exp(-t / a) + left * Math.exp(-t / b)); } }
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, i / 14) * Math.min(1, (n - i) / 1200); kept.set(key, out); return out;
}
/** 녹음마다 앞에 빈 데가 조금씩 달라, 줄이 튕기는 자리를 찾는다 */
const pluckAt = (y) => { const end = Math.min(y.length, Math.round(RATE * 0.08)); let top = 0, from = 0; for (let i = 0; i < end; i++) top = Math.max(top, Math.abs(y[i])); while (from < end && Math.abs(y[from]) < top * 0.25) from++; return Math.max(0, from - 48); };
/** '딱'이 붙지 않은 음: 술대가 판에 닿지 않게 살짝 뜯거나 왼손으로 울린다. 첫머리의 높은 소리가 훨씬 적다(1킬로에서 13, 2킬로 위에서 20데시벨쯤) */
export function hush(ch) {
  const from = pluckAt(ch[0]); for (const c of ch) { const a = filter(c, biquad('low', 620, 0.55), new Float32Array(c.length)), b = filter(c, biquad('low', 2600, 0.6), new Float32Array(c.length)); for (let i = 0; i < c.length; i++) { const t = Math.max(0, i - from) / RATE, w = t < 0.02 ? 1 : Math.exp(-(t - 0.02) / 0.05); c[i] = a[i] * w + b[i] * (1 - w); } } return ch;
}
/** 뜯은 소리 위에 '딱'을 얹는다. 음과 한 몸이라 같은 자리에서 시작한다 */
export function strikeBoard(ch, much, turn) {
  const x = tak(turn), from = pluckAt(ch[0]);
  for (const c of ch) for (let i = 0; i < x.length && i + from < c.length; i++) c[i + from] += x[i] * much;
  return ch;
}
