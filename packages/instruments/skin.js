// 가죽과 통의 여운. 국악원 장구 녹음은 마이크를 바짝 대고 울림 없는 방에서 받아, 200Hz 위의 소리가 0.1초 남짓이면 사라지고 여운은 82Hz 언저리에만 1초쯤 남는다.
// 낮은 소리를 못 내는 스피커(전화기, 노트북)에서는 치는 소리만 '띡' 하고 들린다. 그래서 세 가지를 보탠다:
// 가죽과 통이 저마다의 높이로 더 오래 울게 하고(높이는 녹음에서 쟀다), 낮은 여운의 배음을 들리는 높이에 얹고, 악기 바로 곁의 마루와 벽에 되울린 소리를 섞는다.
// 다음 타가 바로 오면 여운이 저절로 짧아진다. 빠른 장단에서 뭉치지 않게 하려는 것이다.
import { RATE, biquad, filter } from './dsp.js';
const LOW = [[82, 1], [156, 0.16], [248, 0.08], [324, 0.04]], UP = [[322, 1], [434, 0.5], [634, 0.4], [861, 0.22]], DRUM = [[84, 1], [131, 0.5], [214, 0.24]];
/** 구음마다: 우는 높이들, 우는 크기(친 소리에 견주어), 우는 길이(초), 곁울림의 크기 */
const KIND = { 덩: [LOW, 0.20, 2.6, 0.18], 쿵: [LOW, 0.22, 2.6, 0.18], 북: [DRUM, 0.4, 3.0, 0.55], 덕: [UP, 0.05, 0.45, 0.20], 기덕: [UP, 0.05, 0.45, 0.20], 더: [UP, 0.04, 0.4, 0.20], 더러러러: [UP, 0.03, 0.4, 0.20], 징: [[], 0, 1, 0.40], 꽹과리: [[], 0, 1, 0.55], 박: [[], 0, 1, 0.60] };
const rms = (x, a, b) => { let v = 0, n = 0; for (let i = Math.max(0, a); i < Math.min(x.length, b); i++) v += x[i] * x[i], n++; return Math.sqrt(v / Math.max(1, n)); };
/** ch: 한 번 친 소리, p: 구음, much: 여운의 양(1 이 보통, 0 이면 녹음 그대로, 3 까지), room: 다음 타까지의 시간(초) → 두 귀 소리 */
export function skin(ch, p, much, room = 2) {
  const [modes, loud, long, near] = KIND[p] ?? [[], 0, 1, 0.3], free = 0.22 + Math.min(4, Math.max(0.1, room)) * 1.5, stretch = much ** 0.6, t60 = Math.min(5, long * stretch, free * Math.max(1, stretch ** 0.7)), wide = Math.min(2.6, 1.6 * stretch, free * 0.8 * Math.max(1, stretch ** 0.7)), n = Math.max(ch[0].length + Math.round(RATE * 0.05), Math.round(RATE * Math.max(t60 * 0.85, wide * 0.8) + RATE * 0.05));
  const src = [0, 1].map((i) => { const y = new Float32Array(n), x = ch[i] ?? ch[0], end = x.length, f = RATE * 0.12; for (let k = 0; k < end; k++) y[k] = x[k] * (k > end - f ? (end - k) / f : 1); return y; }), mono = src[0].map((v, i) => (v + src[1][i]) / 2); let at = 0; for (let i = 1; i < n; i++) if (Math.abs(mono[i]) > Math.abs(mono[at])) at = i;
  const hit = rms(mono, at, at + RATE * 0.04), hum = new Float32Array(n), one = new Float32Array(n);
  for (const [j, [f, g]] of modes.entries()) { // 저마다의 높이로 우는 가죽. 높은 것일수록 먼저 멎는다
    const q = Math.exp(-6.91 / (t60 * (f / modes[0][0]) ** -0.35 * RATE)), a = 2 * q * Math.cos(2 * Math.PI * f / RATE), b = q * q; let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = mono[i] + a * y1 - b * y2; y2 = y1, y1 = y, one[i] = y; }
    const k = hit * loud * g * Math.min(1.7, much ** 0.7) / Math.max(1e-9, rms(one, at + RATE * 0.05, at + RATE * 0.11)); for (let i = at; i < n; i++) hum[i] += one[i] * k * Math.min(1, (i - at) / (RATE * 0.035));
  }
  // 낮은 여운의 둘째부터 다섯째 배음. 크기는 여운을 그대로 따라간다
  const over = new Float32Array(n), deep = modes[0]?.[0] < 100; if (deep) { const low = mono.map((v, i) => v + hum[i]); for (let k = 0; k < 2; k++) filter(low, biquad('low', 130, 0.7)), filter(low, biquad('high', 45, 0.7)); let env = 0; for (let i = 0; i < n; i++) { const v = Math.abs(low[i]); env = v > env ? env + (v - env) * 0.02 : env * 0.99955; const u = env > 1e-5 ? Math.max(-1, Math.min(1, low[i] / env)) : 0, c2 = 2 * u * u - 1, c3 = u * (2 * c2 - 1), c4 = 2 * c2 * c2 - 1; over[i] = env * (0.7 * c2 + 0.75 * c3 + 0.45 * c4 + 0.28 * (2 * u * c4 - c3)) * Math.min(1, Math.max(0, (i - at) / (RATE * 0.03))); } filter(over, biquad('high', 150, 0.7)), filter(over, biquad('low', 900, 0.7)); }
  const g = (p === '북' ? 0.8 : 0.35) * Math.min(1.5, much), w = near * Math.min(2.2, much), before = rms(mono, at, at + RATE * 0.4), out = [0, 1].map((i) => { const wet = comb(src[i], i, wide), y = src[i]; for (let k = 0; k < n; k++) y[k] = (y[k] + hum[k] + over[k] * g + wet[k] * w) * Math.min(1, (n - k) / (RATE * 0.06)); return y; });
  const level = Math.min(1, (before / Math.max(1e-9, rms(out[0], at, at + RATE * 0.4)))) * 10 ** (-1.2 * Math.min(2, much) / 20); for (const x of out) for (let i = 0; i < n; i++) x[i] *= level; return out; // 여운을 늘려도 크기는 그대로 들리게
}
/** 짧은 되울림: 길이가 서로 다른 메아리 여섯 줄과 흩뜨리기 두 번 */
export function comb(x, side, sec) {
  const y = new Float32Array(x.length); for (const [j, ms] of [11.3, 13.7, 17.9, 19.3, 23.1, 28.7].entries()) { const n = Math.round((ms + side * 0.61) * RATE / 1000), b = new Float32Array(n), g = 10 ** (-3 * ms / 1000 / sec); let low = 0; for (let i = 0, k = 0; i < x.length; i++) { const v = b[k]; low += (v - low) * 0.42, b[k] = x[i] + low * g, y[i] += (j % 2 ? -v : v), k = k + 1 === n ? 0 : k + 1; } }
  for (const ms of [5.1, 1.7]) { const n = Math.round((ms + side * 0.13) * RATE / 1000), b = new Float32Array(n); for (let i = 0, k = 0; i < y.length; i++) { const v = b[k], u = y[i] + v * 0.6; b[k] = u, y[i] = v - u * 0.6, k = k + 1 === n ? 0 : k + 1; } }
  filter(y, biquad('high', 170, 0.7)), filter(y, biquad('low', 5200, 0.6)); return y;
}
