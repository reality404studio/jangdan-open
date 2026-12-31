// 장구 한 채. 타마다 따로 난 소리를 늘어놓지 않고, 두 가죽과 통이 곡 내내 이어서 떨게 한다.
// 세게 치면 가죽이 팽팽해져 음이 살짝 솟았다 내려앉고 배음이 많아진다. 그 떨림이 남은 채로 여리게 치면 닿은 채가 떨림의 힘을 덜어 배음 쪽으로 옮긴다.
// 이어 친 국악원 녹음(도드리, 가곡)을 재 보면 여운은 궁편의 아주 낮은 소리(60~130Hz)에만 1초쯤 남고, 채 소리는 0.1초면 20데시벨 넘게 떨어진다. 다음 큰 타가 오면 그 울림마저 0.1초 만에 끊긴다.
// 울림과 끊김이 번갈아 와야 맺고 끊는 맛이 난다. 그래서 여운은 궁편에만 두고, 큰 타와 막는 덩이 앞의 울림을 끊는다.
import { RATE, biquad, filter } from './dsp.js';
import { strike } from './engine.js';
import { comb } from './skin.js';
const BASE = 82, GUNG = [[82, 1, 1], [156, 0.16, 0.5], [248, 0.08, 0.35], [324, 0.04, 0.3]], CHAE = [[322, 1, 1], [434, 0.5, 0.86], [634, 0.4, 0.72], [861, 0.22, 0.6]], OVER = [[2, 0.62], [3, 0.85], [4, 0.6], [5, 0.42], [6, 0.24]]; // 녹음에서 잰 높이. [헤르츠, 크기, 길이], 배음은 [몇째, 옮겨 받는 몫]
/** 구음마다: 궁편을 우는 만큼, 채편을 우는 만큼, 가죽에 닿아 덜어 내는 몫 */
const KIND = { 덩: [0.20, 0.02, 0.34], 쿵: [0.22, 0.01, 0.32], 덕: [0.01, 0.05, 0.22], 기덕: [0.01, 0.05, 0.26], 더: [0.01, 0.04, 0.16], 더러러러: [0.01, 0.03, 0.30] };
/** 세기 → 데시벨. 1 이 가장 센 타. spread 가 1 이면 0.5 로 적은 타는 16데시벨 여리다 */
export const weight = (v, spread = 1) => -(1 - v) * 33 * spread;
export const WARM = 3.2, SEAM = 0.006; // 앞에서 미리 떨게 두는 시간, 이음새(초)
const rms = (x, a, b) => { let v = 0, n = 0; for (let i = Math.max(0, a); i < Math.min(x.length, b); i++) v += x[i] * x[i], n++; return Math.sqrt(v / Math.max(1, n)); };

/** 한 타의 녹음. 같은 타가 이웃한 도막에도 들어가므로 요즘 지은 것은 들고 있는다 */
const had = new Map(); let mark = '';
function one(bank, ev, b) {
  const now = `${bank.stamp}`; if (now !== mark || had.bank !== bank) had.clear(), mark = now, had.bank = bank; const key = [b.p, b.vel.toFixed(4), b.turn, b.shift, b.dur, ev.tone].join(); let s = had.get(key); if (!s) { s = strike(bank, ev.inst, { p: b.p, vel: b.vel, dur: b.dur, tone: ev.tone ?? 0.5, ring: ev.ring, shift: b.shift }, b.turn); had.set(key, s); if (had.size > 60) had.delete(had.keys().next().value); } return s;
}
/** 풍물 장구의 소리로 다듬는다. 참고용 이어 친 풍물 장구 녹음을 재 맞춘 값이다: 궁편은 98Hz 의 웅 소리보다 180Hz 의 둥 소리가 앞서고, 궁채가 둥글어 700Hz 위가 적고, 두 쪽 다 0.1초면 15~30데시벨 떨어진다 */
function tight(x, gung) {
  const deep = Float32Array.from(x); for (let k = 0; k < 2; k++) filter(deep, biquad('low', gung ? 128 : 290, 0.7)), deep.reverse();
  for (let i = 0; i < x.length; i++) x[i] -= deep[i]; if (gung) filter(x, biquad('high', 150, 1.3)), filter(x, biquad('high', 110, 0.8)), filter(x, biquad('low', 330, 0.6)), filter(x, biquad('low', 900, 0.7)); else filter(x, biquad('shelf', 3800, 0.7, RATE, -6));
  let head = 0; for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[head])) head = i;
  const from = head + Math.round(RATE * 0.006), k = 10 ** (-(gung ? TIGHT[0] : TIGHT[1]) / 20 / RATE); let g = 1; const w = gung ? TIGHT[2] : TIGHT[3], push = gung ? TIGHT[4] : TIGHT[5]; for (let i = 0; i < x.length; i++) { if (i > from) g *= k; x[i] = (x[i] * g + deep[i] * w) * push; }
}
/** 세게 이어 칠 때의 단단함. 봉우리만 눌러 몸통이 앞으로 나오게 한다 */
const press = (x) => Math.tanh(x) * 1.45;
const PUSH = 1.4;
const RAISE = 98 / 82, SEMI = 12 * Math.log2(RAISE), TIGHT = [115, 170, 0.05, 0.42, 2.7, 1.15]; // 궁편과 채편이 1초에 더 줄어드는 데시벨, 남기는 낮은 울림, 크기
/** ev: { beats: [{ t 이 도막의 첫머리에서 잰 때(앞은 음수), p, v 세기, vel 녹음을 고르는 세기, turn, shift, dur, shut 치고 이만큼 뒤에 손으로 막는다(초) }], dur 도막의 길이, room 큰 타 사이의 시간, tail 뒤에 더 울릴 시간, body 여운, spread 강약, bal, knit 두 떨림이 엉키는 만큼, cut 맺고 끊기 } */
export function drum(bank, ev) {
  const start = Math.round((ev.first && !ev.loop ? 0.25 : WARM) * RATE) + (ev.grid ?? 0), len = Math.round((ev.dur + (ev.tail || SEAM)) * RATE), n = start + len, cut = ev.cut ?? 1, hits = []; let fake = false;
  const pung = ev.kind === 'pung', base = pung ? 98 : BASE, low = pung ? GUNG.map(([f, g, l]) => [f * RAISE, g, l]) : GUNG, list = pung ? ev.beats.flatMap((b) => b.p === '덩' ? [{ ...b, p: '쿵' }, { ...b, t: b.t + 0.004, p: '덕', v: Math.max(0.1, b.v - 0.06), shut: undefined }] : [b]).map((b) => b.p === '쿵' ? { ...b, shift: b.shift + SEMI } : b) : ev.beats;
  for (const b of list) {
    const s = one(bank, ev, b); if (!s) continue; fake ||= s.fake;
    // 고른 녹음의 크기를 세기 1 로 되돌린 뒤, 적힌 세기만큼만 준다. 여린 타는 채와 손이 부드럽게 닿아 높은 소리도 준다
    const g = 10 ** ((weight(b.v, ev.spread) * (pung ? 0.72 : 1) + (b.p === '쿵' ? -1 : b.p === '덩' ? 0 : 1) * (ev.bal ?? 0) * 5) / 20) / b.vel ** 1.4, x = s.ch.length > 1 ? s.ch[0].map((v, i) => (v + s.ch[1][i]) / 2 * g) : s.ch[0].map((v) => v * g);
    if (b.v < 0.8) filter(x, biquad('low', 1500 + 9000 * b.v ** 1.8, 0.6)); else { const top = 0.55; for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.25 / top) * top * 0.93; } // 아주 센 타는 가죽이 더 못 늘어나 단단하게 뭉친다
    if (pung) tight(x, b.p === '쿵');
    const at = start + Math.round((b.t - s.pre) * RATE); if (at >= n || at + x.length <= 0) continue; let head = 0; for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[head])) head = i;
    let on = head; const lo = Math.abs(x[head]) * 0.04; for (let i = Math.max(0, head - 4800); i < head; i++) if (Math.abs(x[i]) > lo) { on = i; break; } // 닿기 시작한 자리. 그때까지 남아 있던 떨림만 덜어 낸다
    const [gung, chae, touch] = KIND[b.p] ?? [0.05, 0.03, 0.1], sing = pung ? 0.2 : 1; hits.push({ side: b.p === '쿵' || b.p === '덩' ? 0 : 1, x, at, on: at + Math.max(0, on - 48), head, hit: rms(x, head, head + RATE * 0.04), gung: gung * sing, chae: chae * sing, touch, v: b.v, stops: b.v >= FIRM && b.p !== '더', shut: b.shut ? at + head + Math.round(b.shut * RATE) : Infinity });
  }
  hits.sort((a, b) => a.on - b.on);
  // 큰 타는 앞의 울림을 끊고 들어온다. 여린 타는 끊지 않고 그 위에 얹힌다. 막는 덩은 치자마자 손을 대어 스스로 끊는다
  const ends = hits.map((h, i) => Math.min(h.shut, hits.slice(i + 1).find((k) => k.stops)?.on ?? Infinity)), quiet = (i, at) => { const t = (i - at) / RATE; return t <= 0 ? 1 : 10 ** (-t * STOP * cut / 20); };
  const dry = new Float32Array(n), deep = new Float32Array(n); for (const [j, h] of hits.entries()) { const low = Float32Array.from(h.x); for (let k = 0; k < 2; k++) filter(low, biquad('low', 230, 0.7)), low.reverse(); /* 앞뒤로 한 번씩 걸러야 때가 어긋나지 않아 깨끗이 덜린다 */ let q = quiet(Math.max(0, h.at), ends[j]); const step = 10 ** (-STOP * cut / 20 / RATE); for (let i = Math.max(0, -h.at); i < h.x.length && h.at + i < n; i++) { if (h.at + i > ends[j]) q *= step; dry[h.at + i] += h.x[i] - low[i] * (1 - q), deep[h.at + i] += low[i] * q; } }
  const much = ev.body, knit = ev.knit ?? 1, stretch = much ** 0.6, amp = Math.min(1.7, much ** 0.7), free = 0.35 + 1.7 * (ev.room ?? 1.5), T = [Math.min(5, 2.6 * stretch, free * Math.max(1, stretch ** 0.7)), 0.45 * stretch], big = 0.12, B = 16, blocks = Math.ceil(n / B), pull = new Float32Array(blocks), ring = new Float32Array(n), snap = new Float32Array(n);
  const events = hits.map((h) => ({ at: h.on, h })); for (const h of hits) if (h.shut < n) events.push({ at: h.shut }); events.sort((a, b) => a.at - b.at);
  /** 한 높이의 떨림을 처음부터 끝까지. onto: 여리게 닿을 때 덜려 나간 떨림을 받는 곳 */
  function mode([f, g, life], side, out, onto) {
    const t60 = Math.max(0.08, T[side] * life), r = Math.exp(-6.91 / (t60 * RATE)), feed = new Float32Array(n);
    for (const [j, h] of hits.entries()) { const want = h.hit * (side ? h.chae : h.gung) * g * amp; if (want < 1e-6) continue; let re = 0, im = 0, e = 0, m = 0; const w = 2 * Math.PI * f / RATE, c = Math.cos(w) * r, s = Math.sin(w) * r, a = h.head + Math.round(RATE * 0.05), z = h.head + Math.round(RATE * 0.11); for (let i = 0; i < z; i++) { const x = h.x[i] ?? 0, q = re * c - im * s + x; im = re * s + im * c, re = q; if (i >= a) e += re * re, m++; } const k = want / Math.max(1e-9, Math.sqrt(e / m)); for (let i = Math.max(0, -h.at); i < h.x.length && h.at + i < n && h.at + i < ends[j] + RATE * 0.3; i++) feed[h.at + i] += h.x[i] * k * (h.at + i > ends[j] ? quiet(h.at + i, ends[j]) : 1); } // 녹음마다 이 높이를 얼마나 울리는지 재서 맞춘다
    let re = 0, im = 0, next = 0, drop = 1, left = 0;
    for (let b = 0; b < blocks; b++) {
      const i0 = b * B; while (next < events.length && events[next].at < i0 + B) { const { h } = events[next++]; if (!h || h.stops) { const slow = !h || h.gung < 0.1; left = slow ? 420 : 36, drop = 10 ** (-(slow ? 42 : 30) * cut / 20 / (left * B)); } else { const c = Math.min(0.5, h.touch * (0.8 + 0.4 * h.v)); if (left < 24) left = 24, drop = (1 - c) ** (1 / (24 * B)); onto?.push([i0, Math.hypot(re, im) * c * (1.25 - 0.8 * h.v), Math.atan2(im, re)]); } }
      const hold = left ? (left--, r * drop) : r, lift = side ? pull[b] * 0.5 : pull[b], w = 2 * Math.PI * f * (1 + lift) / RATE, c = Math.cos(w) * hold, s = Math.sin(w) * hold; // 한 점씩 눌러 지직거림이 없게
      for (let i = i0; i < Math.min(n, i0 + B); i++) { const q = re * c - im * s + feed[i]; im = re * s + im * c, re = q, out[i] += re; }
      if (!side && f === base) { const a = Math.min(1.3, Math.hypot(re, im) / big); if (b + 1 < blocks) pull[b + 1] = 0.045 * a * a; } // 크게 떨수록 팽팽해져 음이 솟는다
    }
  }
  const moved = []; mode(low[0], 0, ring, moved); for (let i = 0; i < n; i++) deep[i] += ring[i]; for (const m of low.slice(1)) mode(m, 0, ring); for (const m of CHAE) mode(m, 1, snap);
  // 여리게 닿을수록 큰 떨림이 덜어 낸 힘이 배음으로 옮겨 가 잠깐 운다. 다음 큰 타가 오면 함께 끊긴다
  for (const [i0, a, ph] of moved) if (a > 1e-4) { const stop = events.find((e) => e.at > i0 + 48 && (!e.h || e.h.stops))?.at ?? Infinity; for (const [k, g] of OVER) { const r = Math.exp(-6.91 / (Math.min(0.9, T[0] * 0.4) * k ** -0.35 * RATE)), q = a * g * 7 * Math.sqrt(knit) * Math.min(1, knit); if (q < 2e-5) continue; let y = q * Math.cos(ph * k), x = q * Math.sin(ph * k); for (let i = i0, till = Math.min(n, i0 + Math.log(q / 2e-5) / -Math.log(r), stop + RATE * 0.15); i < till;) { const w = 2 * Math.PI * base * k * (1 + pull[i >> 4]) / RATE, c = Math.cos(w) * r, s = Math.sin(w) * r; for (const z = Math.min(till, i + B); i < z; i++) { const t = y * c - x * s; x = y * s + x * c, y = t, snap[i] += x * Math.min(1, (i - i0) / 220) * quiet(i, stop); } } } }
  // 궁편 울림의 배음. 아주 낮은 소리를 못 내는 스피커에서도 여운이 들리게 한다. 울림이 끊기면 함께 끊긴다
  for (let k = 0; k < 2; k++) filter(deep, biquad('low', 125, 0.7)), filter(deep, biquad('high', 50, 0.7));
  const over = new Float32Array(n); let env = 0; for (let i = 0; i < n; i++) { const v = Math.abs(deep[i]); env = v > env ? env + (v - env) * 0.02 : env * 0.9992; const u = env > 1e-5 ? Math.max(-1, Math.min(1, deep[i] / env)) : 0, c2 = 2 * u * u - 1, c3 = u * (2 * c2 - 1), c4 = 2 * c2 * c2 - 1; over[i] = env * (0.8 * c2 + 0.6 * c3 + 0.3 * c4 + 0.12 * (2 * u * c4 - c3)); } filter(over, biquad('high', 130, 0.7)), filter(over, biquad('low', 700, 0.7));
  const g = OVERTONE * Math.min(1.6, much), all = new Float32Array(n); for (let i = 0; i < n; i++) all[i] = dry[i] + ring[i] + snap[i] + over[i] * g; const w = 0.10 * Math.min(1.8, much), wide = Math.min(0.6, 0.35 * stretch);
  const ch = [0, 1].map((side) => { const wet = comb(dry, side, wide), y = new Float32Array(len), fade = Math.round(SEAM * RATE), end = ev.tail ? Math.round(RATE * 0.3) : fade; for (let i = 0; i < len; i++) y[i] = (pung ? press((all[start + i] + wet[start + i] * w) * PUSH) : (all[start + i] + wet[start + i] * w) * LOUD) * Math.min(1, ev.first && !ev.loop ? 1 : i / fade) * Math.min(1, (len - i) / end); return y; });
  return { ch, pre: 0, fake };
}
const FIRM = 0.42, STOP = 260, OVERTONE = 0.35; // 앞을 끊는 타의 세기, 1초에 줄어드는 데시벨(국악원 도드리에서 0.1초에 25쯤), 배음의 몫
const LOUD = 1.38;
