// 소리 계산. 화면도 브라우저도 필요 없는 셈뿐이라 node 에서도 그대로 돈다.
export const RATE = 48000;
export const db = (x) => 20 * Math.log10(Math.max(1e-9, x));
import { dice, hash } from '@jangdan/score';
export { dice, hash };

/** 두 번째 차수 거르개의 계수 [b0 b1 b2 a1 a2] */
export function biquad(type, f, q, rate = RATE, gain = 0) {
  const w = 2 * Math.PI * Math.min(f, rate * 0.47) / rate, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (gain / 40);
  let b;
  if (type === 'low') b = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === 'high') b = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === 'band') b = [al, 0, -al, 1 + al, -2 * c, 1 - al];
  else if (type === 'peak') b = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]; // 한 자리만 올리기. 크기를 뒤집으면 꼭 그만큼 되돌린다
  else { const r = 2 * Math.sqrt(A) * al; b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r), (A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]; } // 높은 쪽 올리기
  return [b[0] / b[3], b[1] / b[3], b[2] / b[3], b[4] / b[3], b[5] / b[3]];
}
export function filter(x, [b0, b1, b2, a1, a2], out = x) {
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2, z2 = b2 * v - a2 * y, out[i] = y; }
  return out;
}
export const peak = (chs) => { let p = 0; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; };
export const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };

/** 귀에 들리는 크기(LUFS, ITU-R BS.1770 의 걸러 재기). 48kHz 에서만 맞다 */
export function lufs(chs) {
  const pre = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], rlb = [1, -2, 1, -1.99004745483398, 0.99007225036621];
  const w = chs.map((c) => filter(filter(c, pre, new Float32Array(c.length)), rlb)), size = Math.round(RATE * 0.4), hop = Math.round(RATE * 0.1), blocks = [];
  for (let at = 0; at + size <= w[0].length || at === 0; at += hop) { let z = 0; for (const c of w) z += rms(c, at, Math.min(c.length, at + size)) ** 2; blocks.push(z); }
  const loud = (z) => -0.691 + 10 * Math.log10(Math.max(1e-12, z)), mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const one = blocks.filter((z) => loud(z) > -70), gate = loud(mean(one)) - 10;
  return loud(mean(one.filter((z) => loud(z) > gate)));
}

// ---------------------------------------------------------------- 울림
export function fft(re, im, back) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j], re[j] = t, t = im[i], im[i] = im[j], im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (back ? 2 : -2) * Math.PI / len, half = len >> 1, cs = new Float64Array(half), sn = new Float64Array(half);
    for (let k = 0; k < half; k++) cs[k] = Math.cos(ang * k), sn[k] = Math.sin(ang * k);
    for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) { const a = i + k, b = a + half, xr = re[b] * cs[k] - im[b] * sn[k], xi = re[b] * sn[k] + im[b] * cs[k]; re[b] = re[a] - xr, im[b] = im[a] - xi, re[a] += xr, im[a] += xi; }
  }
  if (back) for (let i = 0; i < n; i++) re[i] /= n, im[i] /= n;
}
/** x 를 ir 의 방에서 울린다. 길이는 x 와 같다 */
export async function convolve(x, ir, rest = async () => {}) {
  let n = 1; while (n < ir.length * 2) n <<= 1;
  const hop = n - ir.length, hr = new Float64Array(n), hi = new Float64Array(n), out = new Float32Array(x.length);
  hr.set(ir), fft(hr, hi);
  for (let at = 0; at < x.length; at += hop) {
    const re = new Float64Array(n), im = new Float64Array(n);
    re.set(x.subarray(at, Math.min(x.length, at + hop))), fft(re, im);
    for (let k = 0; k < n; k++) { const r = re[k] * hr[k] - im[k] * hi[k]; im[k] = re[k] * hi[k] + im[k] * hr[k], re[k] = r; }
    fft(re, im, true);
    for (let i = 0, m = Math.min(n, x.length - at); i < m; i++) out[at + i] += re[i];
    await rest();
  }
  return out;
}
export const ROOMS = {
  bang: { name: '규방', sec: 0.7, dark: 0.30, early: [0.007, 0.013, 0.019], amt: 0.9 }, daecheong: { name: '대청마루', sec: 1.7, dark: 0.36, early: [0.011, 0.023, 0.037], amt: 1 },
  madang: { name: '마당', sec: 0.45, dark: 0.5, early: [0.021, 0.043], amt: 0.7 }, san: { name: '산사의 밤', sec: 3.4, dark: 0.22, early: [0.031, 0.067, 0.11], amt: 1.1 },
};
const irs = {};
/** 방의 울림. 두 귀가 조금 다르다 */
export function room(id) {
  if (irs[id]) return irs[id];
  const { sec, dark, early, amt } = ROOMS[id] ?? ROOMS.daecheong, len = Math.round(RATE * sec);
  return irs[id] = [1, 2].map((side) => {
    const r = dice(hash(id) + side), d = new Float32Array(len); let low = 0, sum = 0;
    for (let i = 0; i < len; i++) { const t = i / len, k = dark * (1 - 0.6 * t); low += ((r() * 2 - 1) - low) * k; d[i] = low * 10 ** (-3 * t) * Math.min(1, i / (RATE * 0.012)); }
    for (const [i, t] of early.entries()) d[Math.round((t + side * 0.0013) * RATE)] += 0.35 / (i + 1);
    for (let i = 0; i < len; i++) sum += d[i] * d[i];
    const k = 0.5 * amt / Math.sqrt(sum); for (let i = 0; i < len; i++) d[i] *= k;
    return d;
  });
}
