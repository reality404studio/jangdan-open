// 임시 소리. 녹음이 들어오기 전까지 자리를 지키는, 계산으로 지어낸 소리다. 진짜 국악기 녹음이 아니다.
import { RATE, dice, filter, biquad, hash } from './dsp.js';
import { hz } from '@jangdan/score';
const buf = (sec) => new Float32Array(Math.round(RATE * sec));

/** 뜯은 줄. 줄의 길이를 소수점까지 맞춰 음이 정확하다 */
function string(f, { sec, t60, soft, pick, tone, knock, seed }) {
  const out = buf(sec), r = dice(seed), want = RATE / f - soft, n = Math.floor(want - 0.2), frac = want - n, ap = (1 - frac) / (1 + frac), keep = 10 ** (-3 / (f * t60));
  const line = new Float32Array(n); let low = 0;
  for (let i = 0; i < n; i++) low += ((r() * 2 - 1) - low) * tone, line[i] = low;
  let mean = 0; for (const v of line) mean += v / n;
  const cut = Math.max(1, Math.round(n * pick)), raw = line.map((v) => v - mean);
  for (let i = 0; i < n; i++) line[i] = raw[i] - 0.9 * raw[(i - cut + n) % n]; // 뜯은 자리
  let k = 0, was = 0, x1 = 0, y1 = 0;
  for (let i = 0; i < out.length; i++) {
    const v = line[k], s = (1 - soft) * v + soft * was; was = v;
    const y = ap * s + x1 - ap * y1; x1 = s, y1 = y; // 소수점만큼 더 늦추기
    line[k] = y * keep, out[i] = v, k = k + 1 === n ? 0 : k + 1;
  }
  const a = filter(out, biquad('band', 210, 1.6), new Float32Array(out.length)), b = filter(out, biquad('band', 430, 2.2), new Float32Array(out.length)); // 오동나무 통
  let hit = 0;
  for (let i = 0; i < out.length; i++) { hit = i < RATE * 0.03 ? hit * 0.86 + (r() * 2 - 1) * 0.14 : 0; out[i] = (out[i] + a[i] * 0.7 + b[i] * 0.45 + hit * knock * Math.exp(-i / (RATE * 0.006))) * Math.min(1, i / 24) * Math.min(1, (out.length - i) / (RATE * 0.25)); }
  return out;
}
/** 이어지는 소리(활, 숨). 배음을 하나씩 더한다 */
function tone(f, { sec, amps, rise, noise, nf, seed }) {
  const out = buf(sec), r = dice(seed), hiss = buf(sec);
  for (const [i, a] of amps.entries()) { const h = f * (i + 1); if (h > RATE * 0.42 || a < 0.002) continue; const w = 2 * Math.PI * h / RATE, ph = r() * 6.28, lag = rise * (1 + i * 0.05), c = 2 * Math.cos(w); let p = Math.sin(ph - w), q = Math.sin(ph - 2 * w); for (let k = 0; k < out.length; k++) { const s = c * p - q; q = p, p = s, out[k] += s * a * (1 - Math.exp(-k / (RATE * lag))); } }
  for (let i = 0; i < hiss.length; i++) hiss[i] = r() * 2 - 1;
  filter(hiss, biquad('band', nf, 1.1));
  let slow = 0;
  for (let i = 0; i < out.length; i++) { slow += ((r() * 2 - 1) - slow) * 0.0009; const puff = 1 + 1.6 * Math.exp(-i / (RATE * 0.05)); out[i] = (out[i] * (1 + slow * 2.2) + hiss[i] * noise * puff * Math.min(1, i / (RATE * 0.015))) * Math.min(1, (out.length - i) / (RATE * 0.12)); }
  return out;
}
const near = (h, f, w) => Math.exp(-(((h - f) / w) ** 2));
function add(out, at, gain, f0, f1, dec, bend = 0.04) { const s = Math.round(at * RATE); let ph = 0; for (let i = 0; s + i < out.length; i++) { const t = i / RATE; if (t > dec * 7) break; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / bend)) / RATE; out[s + i] += gain * Math.sin(ph) * Math.exp(-t / dec) * Math.min(1, i / 20); } }
function burst(out, at, gain, f, q, dec, r) { const x = buf(dec * 7); for (let i = 0; i < x.length; i++) x[i] = (r() * 2 - 1) * Math.exp(-i / (RATE * dec)) * Math.min(1, i / 8); filter(x, biquad('band', f, q)); const s = Math.round(at * RATE); for (let i = 0; i < x.length && s + i < out.length; i++) out[s + i] += x[i] * gain; }
const kung = (o, at, k, r) => { add(o, at, 0.95 * k, 150, 98, 0.16), add(o, at, 0.32 * k, 236, 168, 0.09), add(o, at, 0.14 * k, 330, 262, 0.05), burst(o, at, 0.9 * k, 420, 0.8, 0.012, r); };
const deok = (o, at, k, r) => { add(o, at, 0.34 * k, 420, 330, 0.045), add(o, at, 0.20 * k, 760, 640, 0.028), burst(o, at, 1.7 * k, 2300, 0.8, 0.012, r), burst(o, at, 1.0 * k, 4300, 1.2, 0.006, r); };
const HITS = {
  덩: (r) => { const o = buf(0.9); kung(o, 0, 0.95, r), deok(o, 0.002, 0.8, r); return [o, 0]; }, 쿵: (r) => { const o = buf(0.9); kung(o, 0, 1, r); return [o, 0]; }, 덕: (r) => { const o = buf(0.45); deok(o, 0, 1, r); return [o, 0]; },
  기덕: (r) => { const o = buf(0.55); deok(o, 0, 0.38, r), deok(o, 0.075, 1, r); return [o, 0.075]; }, 더러러러: (r) => { const o = buf(0.9); [0, 0.13, 0.235, 0.32, 0.39].forEach((t, i) => deok(o, t, [0.85, 0.6, 0.5, 0.42, 0.3][i], r)); return [o, 0]; },
  더: (r) => { const o = buf(0.4); deok(o, 0, 0.6, r); return [o, 0]; },
  북: (r) => { const o = buf(1.3); add(o, 0, 1, 128, 82, 0.30), add(o, 0, 0.35, 200, 142, 0.14), burst(o, 0, 0.8, 300, 0.8, 0.02, r); return [o, 0]; },
  징: (r) => { const o = buf(6.5); [[1, 1, 2.0], [1.008, 0.7, 1.9], [1.52, 0.42, 1.3], [2.03, 0.40, 1.1], [2.74, 0.22, 0.7], [3.61, 0.12, 0.4]].forEach(([k, g, d]) => add(o, 0, g * 0.6, 168 * k, 172 * k, d, 0.5)), burst(o, 0, 0.6, 500, 0.7, 0.02, r); const n = RATE * 0.03; for (let i = 0; i < n; i++) o[i] *= i / n; return [o, 0]; },
  꽹과리: (r) => { const o = buf(1.4); [[1, 1, 0.24], [1.34, 0.7, 0.2], [2.17, 0.6, 0.13], [2.94, 0.45, 0.09], [4.1, 0.3, 0.06], [5.35, 0.2, 0.04]].forEach(([k, g, d]) => add(o, 0, g * 0.4, 905 * k, 890 * k, d)), burst(o, 0, 0.7, 5200, 0.7, 0.008, r); return [o, 0]; },
  박: (r) => { const o = buf(0.4); for (let i = 0; i < 6; i++) add(o, i * 0.006, 0.4, 1180 + i * 90, 1120 + i * 90, 0.02), burst(o, i * 0.006, 0.8, 2100 + i * 200, 1.4, 0.007, r); return [o, 0]; },
};
/** 임시 소리 하나 → { ch:[소리], rate, midi, pre }. 없으면 null */
export function temp(inst, p) {
  const seed = hash(inst + p);
  if (typeof p === 'string') { const one = HITS[p]?.(dice(seed)); return one ? { ch: [one[0]], rate: RATE, pre: one[1] } : null; }
  const f = hz(p), up = Math.max(0, (p - 43) / 36);
  if (inst === 'gayageum') return { ch: [string(f, { sec: 4, t60: 4.6 - 2.2 * up, soft: 0.34 - 0.08 * up, pick: 0.13, tone: 0.46, knock: 0.5, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'geomungo') return { ch: [string(f, { sec: 3.4, t60: 2.9, soft: 0.42, pick: 0.09, tone: 0.34, knock: 2.6, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'haegeum') return { ch: [tone(f, { sec: 5, amps: Array.from({ length: 24 }, (_, i) => { const h = f * (i + 1); return (0.16 + near(h, 850, 420) + 0.75 * near(h, 1900, 650) + 0.4 * near(h, 3300, 800)) / (1 + i * 0.22) * 0.5; }), rise: 0.045, noise: 0.10, nf: 2600, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'daegeum') { const buzz = Math.max(0, Math.min(1, (p - 68) / 10)); return { ch: [tone(f, { sec: 5, amps: [1, 0.42, 0.30, 0.10, 0.06, 0.03, 0.02, 0.012].map((a, i) => a + (i > 1 ? buzz * 0.10 : 0)), rise: 0.055, noise: 0.42, nf: Math.min(5000, f * 2.2), seed })], rate: RATE, midi: p, pre: 0 }; }
  const reed = (n, peaks, fall) => Array.from({ length: n }, (_, i) => { const h = f * (i + 1); return peaks.reduce((v, [c, w, g]) => v + g * near(h, c, w), 0.14) / (1 + i * fall) * 0.55; });
  if (inst === 'ajaeng') return { ch: [tone(f, { sec: 5, amps: reed(30, [[420, 260, 1], [980, 420, 0.8], [2300, 700, 0.4]], 0.14), rise: 0.07, noise: 0.26, nf: 1500, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'piri') return { ch: [tone(f, { sec: 5, amps: reed(26, [[1150, 420, 1.1], [2600, 700, 0.6]], 0.10), rise: 0.03, noise: 0.10, nf: 3000, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'taepyeongso') return { ch: [tone(f, { sec: 5, amps: reed(24, [[1500, 600, 1.2], [3200, 900, 0.9]], 0.06), rise: 0.018, noise: 0.07, nf: 4200, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'sogeum') return { ch: [tone(f, { sec: 5, amps: [1, 0.28, 0.12, 0.03], rise: 0.035, noise: 0.34, nf: Math.min(7000, f * 2), seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'danso') return { ch: [tone(f, { sec: 5, amps: [1, 0.20, 0.22, 0.05, 0.05], rise: 0.05, noise: 0.40, nf: Math.min(6000, f * 2.4), seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'bipa') return { ch: [string(f, { sec: 2.4, t60: 1.7 - 0.7 * up, soft: 0.38, pick: 0.11, tone: 0.5, knock: 1.4, seed })], rate: RATE, midi: p, pre: 0 };
  if (inst === 'yanggeum') { const a = string(f, { sec: 3, t60: 2.4, soft: 0.16, pick: 0.07, tone: 0.8, knock: 0.9, seed }), b = string(f * 1.0016, { sec: 3, t60: 2.2, soft: 0.16, pick: 0.07, tone: 0.8, knock: 0, seed: seed + 1 }); for (let i = 0; i < a.length; i++) a[i] = (a[i] + b[i] * 0.8) * 0.6; return { ch: [a], rate: RATE, midi: p, pre: 0 }; }
  if (inst === 'pyeon') { const o = buf(3.5), r = dice(seed); for (const [k, g, d] of [[1, 1, 0.8], [2.0, 0.35, 0.5], [2.76, 0.42, 0.35], [5.4, 0.18, 0.12]]) if (f * k < RATE * 0.42) add(o, 0, g * 0.6, f * k, f * k, d); burst(o, 0, 0.35, 3800, 0.9, 0.006, r); return { ch: [o], rate: RATE, midi: p, pre: 0 }; }
  return null;
}
