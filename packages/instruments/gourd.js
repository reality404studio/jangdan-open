// 해금의 울림통과 자리. 국립국악원 해금 녹음 스물네 벌의 배음을 음마다 따라가, '활이 만든 소리'와 '울림통이 입힌 색'을 갈라 쟀다.
//  · 울림통의 색(BODY)은 600Hz, 1570Hz, 2600Hz, 3700Hz 언저리에 봉우리가 있고 음이 움직여도 제자리에 있다. 녹음을 늘이거나 줄여 음을 옮기면 봉우리까지 따라가 기계 소리가 된다. 그래서 옮긴 만큼 되돌린다.
//  · 활을 세게 누르면 높은 배음이 더 빨리 자란다. 산조 가락 녹음에서 전체가 1dB 커질 때 3kHz 위는 1.3dB, 900Hz 아래는 0.85dB 커졌다. 크기만 키우면 전자 악기처럼 들린다.
import { RATE, dice, fft } from './dsp.js';
const LOW = 180, STEP = 24, BODY = [-5,-7,-8,-10,-11,-13,-14,-16,-17,-18,-18,-18,-18,-16,-15,-14,-14,-15,-17,-20,-23,-24,-27,-25,-24,-20,-15,-10,-9,-8,-12,-12,-10,-7,-5,-4,-1,2,6,11,11,9,8,8,8,7,2,1,1,1,3,4,5,4,-1,-4,-6,-4,-5,-5,-3,-1,-1,0,1,7,9,9,13,13,13,16,21,23,26,30,29,29,21,16,12,12,10,11,10,10,8,8,9,10,9,8,12,12,7,6,5,6,6,4,6,9,5,6,10,9,10,11,7,6,7,4,1,2,1,3,1,0,-1,-3,-3,-3,-4,-4,-4,-2,0,-1,0,-2,0,2,3,2,0,-1,-3,-1,-4,-4,-7,-7,-6,-7,-7,-7,-8,-9,-9];
const N = 1024, HOP = 256, GAIN = 0.90 / (N * 2),  HALF = N / 2, win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + 0.5) / N)), rev = new Uint16Array(N), cs = new Float64Array(HALF), sn = new Float64Array(HALF);
for (let i = 0; i < HALF; i++) cs[i] = Math.cos(2 * Math.PI * i / N), sn[i] = Math.sin(2 * Math.PI * i / N); for (let i = 0; i < N; i++) { let v = i, q = 0; for (let b = N >> 1; b; b >>= 1) { if (v & 1) q |= b; v >>= 1; } rev[i] = q; }
function turn(re, im, back) { for (let i = 0; i < N; i++) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j], re[j] = t, t = im[i], im[i] = im[j], im[j] = t; } } const sg = back ? 1 : -1; for (let half = 1, step = HALF; half < N; half <<= 1, step >>= 1) for (let i = 0; i < N; i += half * 2) for (let k = 0, w = 0; k < half; k++, w += step) { const a = i + k, b = a + half, c = cs[w], s = sg * sn[w], xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c; re[b] = re[a] - xr, im[b] = im[a] - xi, re[a] += xr, im[a] += xi; } }
const oct = Float64Array.from({ length: HALF + 1 }, (_, i) => STEP * Math.log2(Math.max(1, i) * RATE / N / LOW)), hzOf = Float64Array.from({ length: HALF + 1 }, (_, i) => i * RATE / N);
const at = (q) => { if (q <= 0) return BODY[0]; if (q >= BODY.length - 1) return BODY.at(-1); const i = Math.floor(q); return BODY[i] + (BODY[i + 1] - BODY[i]) * (q - i); };
const ramp = (x, a, b) => x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
/** 세기 1dB 에 따라 더 자라는 몫 */
const press = Float64Array.from(hzOf, (f) => 0.72 * ramp(Math.log2(Math.max(f, 60)), Math.log2(1900), Math.log2(3300)) - 0.14 * ramp(-Math.log2(Math.max(f, 60)), -Math.log2(1150), -Math.log2(700)));
/** out 의 a0 부터 m 점을 울림통에 통과시킨다. shift[j]: 녹음에서 옮긴 반음, force[j]: 보통보다 센 정도(dB), 둘 다 32점마다 */
export function embody(out, a0, m, shift, force, r) {
  const n = out[0].length, two = out[1] ?? null, acc = out.map(() => new Float32Array(n)), bare = new Float64Array(HALF + 1), re = new Float64Array(N), im = new Float64Array(N), gain = new Float64Array(HALF + 1), LANES = 9, from = new Float64Array(LANES), to = new Float64Array(LANES), lane = Float64Array.from(oct, (q) => Math.max(0, Math.min(LANES - 1.001, q / STEP * 1.45))); let tick = 0, fill = 0;
  for (let s = a0 - N + HOP; s < a0 + m; s += HOP) {
    const j = Math.max(0, Math.min(shift.length - 1, (s + HALF - a0) >> 5)), move = STEP * shift[j] / 12, hard = Math.max(-24, Math.min(10, force[j]));
    if (tick % 12 === 0) from.set(to), to.forEach((_, i) => { to[i] = (r() + r() - 1) * 1.5; }); const w = (tick % 12) / 12; tick++; // 활은 고르지 않다: 배음마다 따로 일렁인다
    for (let k = 0; k <= HALF; k++) { const q = oct[k], l = lane[k], i = Math.floor(l), a = from[i] + (to[i] - from[i]) * w, b = from[i + 1] + (to[i + 1] - from[i + 1]) * w; let d = 0.9 * (at(q) - at(q - move)); d = d > 17 ? 17 : d < -17 ? -17 : d; bare[k] = d; gain[k] = Math.exp(0.1151292546 * (d + press[k] * hard + a + (b - a) * (l - i))); }
    for (let k = 0; k < N; k++) { const v = s + k; re[k] = (out[0][v] ?? 0) * win[k], im[k] = two ? (two[v] ?? 0) * win[k] : 0; }
    turn(re, im, false);
    // 줄을 당기면 활에도 힘이 실린다. 배음이 봉우리에서 비켜나며 작아지는 만큼을 거의 메워, 올라갈 때 맥이 빠지지 않게 한다
    let had = 1e-12, now = 1e-12; for (let k = 6; k < HALF; k++) { const e = re[k] * re[k] + im[k] * im[k] + re[N - k] * re[N - k] + im[N - k] * im[N - k]; had += e, now += e * Math.exp(0.2302585 * bare[k]); } const want = Math.max(-9, Math.min(9, 0.8 * 4.3429448 * Math.log(had / now))); fill += (want - fill) * 0.5; const lift = Math.exp(0.1151292546 * fill);
    for (let k = 0; k <= HALF; k++) { gain[k] *= lift; re[k] *= gain[k], im[k] *= gain[k]; if (k && k < HALF) re[N - k] *= gain[k], im[N - k] *= gain[k]; } turn(re, im, true);
    for (let k = 0; k < N; k++) { const v = s + k; if (v < 0 || v >= n) continue; const g = win[k] * GAIN; acc[0][v] += re[k] * g; if (two) acc[1][v] += im[k] * g; }
  }
  for (const [c, x] of acc.entries()) out[c].set(x);
}
let halls = null; const BIG = 1 << 17, SEC = 1.5;
/** 활을 뗀 뒤에 남는 울림. 소리 하나를 어둡게 줄이는 것이 아니라, 빈 방에 흩어진 소리가 저마다 다른 때에 돌아온다. much 1 이 보통 */
export const TAIL = SEC;
export function linger(out, much) {
  halls ??= [3, 8].map((seed) => { const len = Math.round(SEC * RATE), r = dice(seed), hr = new Float64Array(BIG), hi = new Float64Array(BIG); let low = 0, high = 0, sum = 0; for (let i = 0; i < len; i++) { const t = i / RATE, k = 0.62 - 0.42 * Math.min(1, t / 0.9); low += ((r() * 2 - 1) - low) * k; high += (low - high) * 0.028; const v = (low - high) * 10 ** (-3 * t / 1.7) * Math.min(1, Math.max(0, (t - 0.006) / 0.018)) * (t > SEC - 0.25 ? (SEC - t) / 0.25 : 1); hr[i] = v, sum += v * v; } const g = 0.21 / Math.sqrt(sum); for (let i = 0; i < len; i++) hr[i] *= g; fft(hr, hi); return [hr, hi]; });
  const n = out[0].length, hop = BIG - Math.round(SEC * RATE); out.forEach((x, c) => { const add = new Float32Array(n), [hr, hi] = halls[c % 2]; for (let s = 0; s < n; s += hop) { const re = new Float64Array(BIG), im = new Float64Array(BIG); re.set(x.subarray(s, Math.min(n, s + hop))); fft(re, im); for (let k = 0; k < BIG; k++) { const v = re[k] * hr[k] - im[k] * hi[k]; im[k] = re[k] * hi[k] + im[k] * hr[k], re[k] = v; } fft(re, im, true); for (let i = 0, e = Math.min(BIG, n - s); i < e; i++) add[s + i] += re[i]; } for (let i = 0; i < n; i++) x[i] += add[i] * much; });
}
