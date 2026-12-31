// 한 호흡. 부는 악기와 켜는 악기는 음을 하나씩 붙이지 않고, 숨 한 번(활 한 자락)을 통째로 한 소리로 낸다.
// 음이 바뀌어도 소리는 멎지 않는다: 음높이와 세기는 한 줄의 곡선이고, 녹음은 그 곡선을 따라 흐르다가 물결이 맞는 자리에서 다음 녹음으로 넘어간다.
import { RATE, biquad, filter, dice, hash } from './dsp.js';
import { INSTS, hz } from '@jangdan/score';
import { bend, line } from './engine.js';
import { course } from './course.js';
import { sob, slide } from './sob.js';
import { embody, linger, TAIL } from './gourd.js';

const SHAKES = new Set(['nong', 'gulg', 'yalp']);
const smooth = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
const LONG = { wind: 6.2, bow: 7.5 }, BOW = 2.6; // 한 숨의 길이, 활 한 번의 길이(초)

/** 악보의 음들을 숨으로 나눈다. notes: 소박으로 적힌 음, sec: 소박의 길이, bar: 한 장단의 소박 수
 *  → [{ notes: [{ t, d, p, v, o, deep, b, bow }], gap: 앞에 비어 있는 시간 }]. 쉼표에서 숨을 쉬고, 쉼표가 없으면 긴 음의 꼬리를 덜어 숨 쉴 틈을 낸다 */
export function breaths(notes, sec, bar, fam) {
  const all = [...notes].sort((a, b) => a.s - b.s || b.p - a.p), rows = [], extra = [];
  for (const n of all) { const was = rows.at(-1); if (was && n.s - was.s < 0.12) extra.push(n); else { if (was) was.l = Math.min(was.l, n.s - was.s); rows.push({ ...n, l: n.l ?? 1 }); } } // 한 사람은 한 번에 한 음을 낸다. 겹친 음은 다른 사람이 낸다
  const parts = []; let now = null;
  for (const n of rows) { const last = now?.at(-1), rest = last ? n.s - last.s - last.l : Infinity; if (rest * sec > 0.06) parts.push(now = []); now.push(n); }
  const out = [];
  const split = (l) => {
    const end = l.at(-1).s + l.at(-1).l, long = (end - l[0].s) * sec; if (long <= LONG[fam] || l.length < 2) return out.push(l);
    let best = 1, top = -Infinity; const pieces = Math.ceil(long / LONG[fam]), want = long / pieces;
    for (let i = 1; i < l.length; i++) { const at = (l[i].s - l[0].s) * sec, before = l[i - 1].l * sec; if (at > LONG[fam] * 1.15 || at < 1 || long - at < 0.8) continue; const score = Math.min(1.4, before) * 1.6 + (l[i].s % bar === 0 ? 0.7 : 0) + (l[i].s % (bar * 2) === 0 ? 0.7 : 0) - Math.abs(at - want) * 0.35; if (score > top) top = score, best = i; }
    if (top === -Infinity) best = Math.ceil(l.length / 2);
    const a = l.slice(0, best), n = a.at(-1), room = Math.min(fam === 'wind' ? 0.34 : 0.14, n.l * sec * 0.4); a[a.length - 1] = { ...n, l: n.l - room / sec }; out.push(a), split(l.slice(best));
  };
  for (const l of parts) split(l); for (const n of extra) out.push([{ ...n, l: n.l ?? 1 }]);
  out.sort((a, b) => a[0].s - b[0].s); let free = -Infinity;
  return out.map((l) => {
    const t0 = l[0].s * sec, gap = t0 - free; free = Math.max(free, (l.at(-1).s + l.at(-1).l) * sec); let stroke = 0;
    return { t: t0, gap, notes: l.map((n, i) => { const t = n.s * sec - t0, again = i > 0 && l[i - 1].p === n.p; let bow = false; if (fam === 'bow' && i && (again || t - stroke > BOW || (t - stroke > BOW * 0.55 && n.s % bar === 0))) bow = true, stroke = t; return { t, d: n.l * sec, p: n.p, v: n.v ?? 0.8, ...(n.o && { o: n.o }), ...(n.d && { deep: n.d }), ...(n.b && { b: n.b }), ...(n.q && { quick: n.q }), ...(n.still !== undefined && { still: n.still }), ...(bow && { bow }), ...(again && { again }) }; }) };
  });
}

const bodies = new WeakMap(), heads = new WeakMap(), W = 0.02;
/** 활이 줄을 무는 첫 자리. 앞의 빈 데를 건너뛰고, 긁히며 들어오는 소리는 그대로 살린다 */
function onset(zone) { const key = zone.pcm ?? zone.ch, had = heads.get(key); if (had !== undefined) return had; const x = zone.ch[0], e = Math.min(x.length, zone.rate); let top = 0; for (let i = 0; i < e; i++) top = Math.max(top, Math.abs(x[i])); let i = 0; while (i < e && Math.abs(x[i]) < top * 0.06) i++; const got = Math.max(0, i - Math.round(zone.rate * 0.012)); heads.set(key, got); return got; }
/** 녹음이 죽 울리는 몸통과 그 세기의 흐름. 끝에 딸린 빈 데는 뺀다 */
function body(zone) {
  const key = zone.pcm ?? zone.ch, had = bodies.get(key); if (had) return had;
  const x = zone.ch[0], w = Math.round(zone.rate * W), raw = []; let top = 0; for (let i = 0; i + w <= x.length; i += w) { let v = 0; for (let j = i; j < i + w; j += 2) v += x[j] * x[j]; raw.push(Math.sqrt(v / (w / 2))), top = Math.max(top, raw.at(-1)); }
  let end = raw.length; for (let i = 15; i + 5 < raw.length; i++) { let k = 0; while (k < 6 && raw[i + k] < top * 0.05) k++; if (k === 6) { end = i; break; } }
  // 음이 스러지는 꼬리도 뺀다
  const mid = raw.slice(Math.floor(end * 0.1), Math.ceil(end * 0.7)).sort((a, b) => a - b)[Math.floor(end * 0.3)] || top; while (end > 20 && raw[end - 1] < mid * 0.4) end--;
  const env = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) { let v = 0, n = 0; for (let j = Math.max(0, i - 4); j <= Math.min(end - 1, i + 4); j++) v += raw[j], n++; env[i] = n ? v / n : mid; }
  const from = Math.min(end - 1, Math.round(0.28 / W)); const calm = env[from]; for (let i = 0; i < from; i++) env[i] = Math.max(calm, env[i] * 0.85); // 첫머리가 여린 것은 그대로 두고, 터지는 숨만 조금 누른다
  for (let i = 0; i < env.length; i++) env[i] = Math.max(env[i], mid * 0.3);
  const got = { end: end * w, env, w }; bodies.set(key, got); return got;
}
/** x 에서 자리 a 의 물결과 가장 닮은 자리를 b 언저리에서 찾는다 → [자리, 닮은 만큼] */
function match(x, a, y, b, per, k = 1) {
  const n = Math.round(per * 2.5), step = Math.max(1, Math.floor(per / 48)); let best = b, top = -2;
  for (let o = -Math.ceil(per * 0.55); o <= per * 0.55; o += 1) { let s = 0, p = 1e-9, q = 1e-9; for (let i = 0; i < n; i += step) { const u = x[Math.round(a + i * k)] ?? 0, v = y[Math.round(b + o + i)] ?? 0; s += u * v, p += u * u, q += v * v; } const c = s / Math.sqrt(p * q); if (c > top) top = c, best = b + o; }
  return [best, Math.max(0, top)];
}
/** 녹음 하나를 따라 읽는 바늘. 몸통 끝에 닿으면 물결이 맞는 앞자리로 넘어가 끝없이 이어진다 */
class Needle {
  constructor(zone, at) { this.zone = zone, this.pos = at, this.b = body(zone), this.x = zone.ch, this.per = zone.rate / hz(zone.m); this.from = Math.min(this.b.end * 0.3, zone.rate * 0.5), this.stop = this.b.end - zone.rate * 0.05 - this.per * 3; }
  read(c, p) { const x = this.x[c] ?? this.x[0], j = Math.floor(p), r = p - j, m = x[j - 1] ?? 0, y = x[j] ?? 0, z = x[j + 1] ?? 0, u = x[j + 2] ?? 0; return y + 0.5 * r * (z - m + r * (2 * m - 5 * y + 4 * z - u + r * (3 * (y - z) + u - m))); }
  level(p) { const i = p / this.b.w, j = Math.floor(i), a = this.b.env[Math.min(this.b.env.length - 1, j)], b = this.b.env[Math.min(this.b.env.length - 1, j + 1)]; return 0.12 / Math.max(1e-5, a + (b - a) * (i - j)); }
  /** 한 점 나아간다. out 에 두 귀를 담는다 */
  next(step, out) {
    if (!this.over && this.pos > this.stop - this.zone.rate * 0.16) { const span = Math.max(0, this.stop - this.from) * 0.55, to = this.from + (this.turns = ((this.turns ?? 0) + 0.38) % 1) * span * 0.6, [at, like] = match(this.x[0], this.pos, this.x[0], Math.max(this.per * 2, to), this.per); this.over = { pos: at, like, i: 0, n: this.zone.rate * 0.12 }; }
    let g = this.level(this.pos), a = 1, b = 0; const o = this.over; if (o) { const w = smooth(o.i / o.n); a = 1 - w, b = w; const k = 1 / Math.sqrt(a * a + b * b + 2 * a * b * o.like); a *= k, b *= k * this.level(o.pos); }
    for (let c = 0; c < out.length; c++) out[c] = this.read(c, this.pos) * g * a + (o ? this.read(c, o.pos) * b : 0);
    this.pos += step; if (o) { o.pos += step, o.i += step; if (o.i >= o.n) this.pos = o.pos, this.over = null; }
  }
}

/** 한 호흡을 소리로. ev: { inst, line: breaths 의 notes, gap, ring, tone, seed }. pre 는 첫 음 앞의 들숨 */
export function phrase(bank, ev) {
  const { fam } = INSTS[ev.inst], shake = ev.shake ?? 1, wind = fam === 'wind', L = ev.line, r = dice(ev.seed ?? 1), mean = L.reduce((a, n) => a + n.v * n.d, 0) / L.reduce((a, n) => a + n.d, 0);
  const way = ev.life > 0 ? (wind ? course(L, dice((ev.seed ?? 1) + 77), ev.life, shake / 1.25) : sob(L, dice((ev.seed ?? 1) + 77), ev.life, shake)) : null, own = (o) => way && !wind && (SHAKES.has(o) || o === 'kkal' || o === 'toe' || o === 'chu'); // 음마다 한살이가 다르다
  const pull = !!way && !wind; // 줄을 당겨 음을 옮기는 악기
  // 음마다 쓸 녹음. 가까운 음은 쓰던 녹음을 그대로 미끄러뜨린다: 손가락만 바뀌고 숨은 그대로인 소리다
  let zone = null; const zones = L.map((n, i) => { if (zone && Math.abs(zone.m - n.p) <= (pull ? (way[i].fresh ? 0.6 : 3.2) : n.d < 0.3 ? 3.2 : 1.3)) return zone; return zone = bank.find(ev.inst, n.p, mean, 0) ?? zone; }); if (!zones[0]) return null;
  const end = L.at(-1).t + L.at(-1).d, hall = pull ? Math.min(2, ev.linger ?? 1) : 0, last = pull ? way.at(-1).after : null, thread = last?.thread && hall > 0.3, off = last ? (thread ? last.len : last.cut ? 0.09 : 0.15) : wind ? 0.13 : 0.11 + (ev.ring ?? 0.1) * 0.3, take = wind && ev.gap > 0.2 ? Math.min(0.42, ev.gap * 0.85) : 0, pre = take ? take + 0.03 : 0, n = Math.round((pre + end + off + (hall > 0.03 ? TAIL : 0)) * RATE), chs = Math.max(...zones.map((z) => z.ch.length)), out = Array.from({ length: chs }, () => new Float32Array(n)), a0 = Math.round(pre * RATE);
  const natural = !wind && zones[0].fake, move = wind ? 0.034 : 0.062, drift = [r() * 6.28, r() * 6.28], when = L.map((x, i) => i ? x.t + (r() - 0.5) * 0.014 : 0);
  /** 대금의 요성. 국악원 산조대금 녹음을 재어 보니 1초에 3.5~3.9번, 위아래로 90~290센트를 떨고 세기도 5dB 넘게 함께 일렁였다. [음높이 센트, 세기 데시벨] */
  const sway = L.map((x) => { const nong = x.o === 'nong' || x.o === 'gulg', last = x === L.at(-1); const thin = x.o === 'yalp'; return { cents: x.o === 'gulg' ? 125 * (x.deep ?? 1) : thin ? 42 * (x.deep ?? 1) : nong ? 105 * (x.deep ?? 1) ** 0.6 : x.d > 0.3 ? Math.min(46, 18 + 40 * (x.d - 0.3)) * (last ? 1.12 : 1) * (0.88 + r() * 0.24) * (x.still ?? 1) : 0, from: nong ? 0.05 : Math.min(0.32, 0.08 + x.d * 0.16), rate: (x.o === 'gulg' ? 3.6 : 3.35 + r() * 0.4) * (x.quick ?? 1), up: nong ? 0.5 : 0.35 }; });
  const over = (i, u, q) => { const v = way[i][q](u); const w = pull ? 0.07 : 0.03; if (!i || u > w) return v; const was = way[i - 1][q](L[i - 1].d); return was + (v - was) * smooth(u / w); }; // 앞 음의 끝에서 이 음의 처음으로 매끄럽게
  const wave = (i, u) => { const q = sway[i]; if (way || !wind || !q.cents || u <= q.from) return [0, 0]; const w = u - q.from, grow = smooth(w / Math.max(0.28, L[i].d * 0.45)), ph = 2 * Math.PI * (q.rate * w + q.up * 0.3 * w * w / (1 + w * 0.6)), v = -Math.sin(ph) - 0.12 * Math.sin(2 * ph); return [q.cents * shake * grow * v, Math.min(3, q.cents * 0.042) * shake * grow * Math.sin(-ph + 0.35)]; };
  // 사람의 숨은 가만히 있어도 고르지 않다
  const stir = (k, fast = 9) => { const n = Math.ceil((end + off) * fast) + 4, l = Array.from({ length: n }, () => (r() - 0.5) * 2 * k); return (t) => { const q = Math.max(0, t * fast), j = Math.floor(q), a = l[j] ?? 0, b = l[j + 1] ?? 0; return a + (b - a) * smooth(q - j); }; }, waver = stir(wind ? 6 : 3), breathy = stir(wind ? 0.9 : 0.4), shiver = pull ? stir(3.4, 40) : () => 0, rough1 = pull ? stir(0.45, 22) : () => 0; // 활 털이 줄을 물었다 놓는 잔 흔들림
  /** t 초의 음높이(midi) */
  const pitch = (t, i) => {
    const x = L[i]; let p = x.p, near = 1; if (i) { const was = L[i - 1], k = pull ? smooth(Math.max(0, Math.min(1, (t - when[i] + move * 0.4) / (way[i].fresh ? 0.03 : slide(was.p, x.p, way[i - 1].cross)))) ** (x.p > was.p ? 0.78 : 1)) : smooth((t - when[i] + move * 0.4) / (move * (Math.abs(was.p - x.p) > 4 ? 1.35 : 1))); near = k; p = was.p + tail(i - 1) + (x.p - was.p - tail(i - 1)) * k; }
    const u = t - when[i], cents = Math.max(0, u) ? (x.o && x.o !== 'seul' && !(wind && SHAKES.has(x.o)) && !own(x.o) ? bend(x.o, u, x.d, x.deep ?? 1, fam, x.quick) : 0) + (x.b ? line(x.b, u) : 0) : 0; let c = cents;
    if (wind) c += wave(i, u)[0] * (x.b ? 0.5 : x.o && !SHAKES.has(x.o) ? 0.5 : 1); else if (!way && !x.o && !x.b && x.d > 0.5 && !natural) c += 24 * shake * (x.still ?? 1) * smooth((u - 0.28) / 0.5) * (0.6 + 0.4 * smooth((x.d - 0.5) / 1.5)) * Math.sin(2 * Math.PI * (5.3 * u + 0.12 * Math.sin(u * 2.1 + drift[0]))); // 긴 음은 곧게 내다가 뒤에서 떤다
    if (way) c += way[i].c(u) * (pull ? near : 1);
    if (x.again && wind) c += 190 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u + 0.01) / 0.06))); // 같은 음이 거듭되면 혀가 아니라 손가락으로 한 번 친다
    if (!i && way?.[0].open !== 'top' && !(way && !wind)) c -= (wind ? 45 : 60) * (1 - smooth(u / 0.09)); if (i === L.length - 1) c -= (wind ? 38 : last ? 8 : 20) * smooth((t - end + 0.10) / 0.2);
    return p + (c + shiver(t) + waver(t) + 3.5 * Math.sin(t * 1.9 + drift[0]) + 2.5 * Math.sin(t * 4.3 + drift[1])) / 100;
  };
  const tail = (i) => { const x = L[i]; return (x.o && !SHAKES.has(x.o) && x.o !== 'seul' && !own(x.o) ? bend(x.o, x.d, x.d, x.deep ?? 1, fam) : 0) / 100 + (x.b ? line(x.b, x.d) / 100 : 0) + (way ? way[i].c(x.d) / 100 : 0); };
  /** t 초의 세기(데시벨) */
  const plain = (t, i) => {
    const say = (v) => 28 * Math.log10(Math.max(0.05, v * 0.55 + mean * 0.45)), x = L[i], u = t - when[i], next = L[i + 1]; let g = say(x.v); if (i) g = say(L[i - 1].v) + (g - say(L[i - 1].v)) * smooth((u + 0.05) / 0.12);
    const arch = way && !wind ? 0 : end > 1.2 ? 2.2 * Math.sin(Math.PI * Math.min(1, t / end) ** 0.8) - 2.6 * smooth((t / end - 0.72) / 0.28) : 0; g += arch;
    if (x.d > 0.8) g += 1.6 * Math.sin(Math.PI * smooth(u / x.d)) - 0.8;
    const dip = (at, deep, wide) => { const q = (t - at) / wide; return Math.abs(q) < 1 ? -deep * (0.5 + 0.5 * Math.cos(Math.PI * q)) : 0; };
    if (i) g += x.bow && !pull ? dip(when[i] - 0.012, 6.5, 0.05) + 1.2 * Math.exp(-Math.max(0, u) / 0.09) * (u > 0 ? 1 : 0) : dip(when[i], wind ? (x.again ? 3 : 1.4) : 0.8, wind ? 0.03 : 0.04); if (next && (pull || !next.bow)) g += dip(when[i + 1], wind ? (next.again ? 3 : 1.4) : 0.8, wind ? 0.03 : 0.04); else if (next) g += dip(when[i + 1] - 0.012, 6.5, 0.05);
    if (pull) { if (i && way[i].fresh) g += dip(when[i] - 0.02, 20, 0.042); if (next && way[i + 1].fresh) g += dip(when[i + 1] - 0.02, 20, 0.042); }
    if (!wind && !way && x.o === 'gulg') g += 7 * bend('gulg', u, x.d, 1, fam, x.quick) / 205;
    return g + (way ? over(i, u, 'g') : wave(i, u)[1]) + breathy(t) + rough1(t);
  };
  const base = 28 * Math.log10(Math.max(0.05, mean)), force = pull ? (t, i) => { const q = plain(t, i) - base - 3; return base + 3 + (q < 0 ? q * SHADE : q > 3 ? 3 + (q - 3) * 0.45 : q); } : plain; // 해금의 밝은 데와 어두운 데. 힘을 뺀 자리는 훨씬 어둡게 물러난다
  const m = Math.round((end + off) * RATE), one = new Float32Array(chs), two = new Float32Array(chs), soft = wind ? 0.05 : 0.035, fade = last ? (thread ? 0.3 : last.cut ? 0.09 : 0.15) : off + (wind ? 0.03 : 0.02), rough = !wind && (ev.wind ?? 0) > 0, flow = wind || rough ? new Float32Array(Math.ceil(m / 32) + 2) : null, tune = wind || rough ? new Float32Array(Math.ceil(m / 32) + 2) : null; let a = new Needle(zones[0], 0), b = null, i = 0, p = 0, dp = 0, g = 0, dg = 0; const reed = way && wind && new Float32Array(Math.ceil(m / 32) + 2), loud = way && wind && new Float32Array(Math.ceil(m / 32) + 2);
  const moved = pull && new Float32Array(Math.ceil(m / 32) + 1), pressed = pull && new Float32Array(Math.ceil(m / 32) + 1);
  for (let k = 0; k < m; k++) {
    if (k % 32 === 0) {
      const t = k / RATE, T = (k + 32) / RATE; while (i + 1 < L.length && t >= when[i + 1] - move * 0.4) { i++; if (pull && way[i].fresh) { if (b) a = b; b = new Needle(zones[i], onset(zones[i])), b.w = 0, b.like = 0, b.n = 0.014 * RATE; } else if (zones[i] !== a.zone && !(b && b.zone === zones[i])) {
        if (b) a = b; const q = zones[i], h = new Needle(q, 0), start = Math.max(h.per * 3, Math.min(q.rate * (0.32 + r() * 0.25), h.b.end * 0.4)), kk = 2 ** ((q.m - a.zone.m) / 12) * a.zone.rate / q.rate, [at, like] = match(a.x[0], a.pos, q.ch[0], start, h.per, kk); h.pos = at, b = h, b.w = 0, b.like = like, b.n = (wind ? 0.045 : 0.07) * RATE; } }
      let j = i, J = i; const v = pitch(t, j), w = pitch(T, J); p = v, dp = (w - v) / 32; const e = force(t, j), f = force(T, J); g = 10 ** (e / 20), dg = (10 ** (f / 20) - g) / 32; if (wind) { const u = t - when[i], turn = i ? Math.exp(-(((t - when[i]) / 0.045) ** 2)) : 0, n2 = L[i + 1] ? Math.exp(-(((t - when[i + 1]) / 0.045) ** 2)) : 0; flow[k >> 5] = 10 ** ((e * 0.55 + base * 0.45) / 20) * (1 + 0.9 * Math.max(turn, n2) + 0.35 * wave(i, u)[1] / 2.4 + 1.6 * Math.exp(-t / 0.07) + 0.5 * smooth((t - end + 0.35) / 0.35)), tune[k >> 5] = hz(v); if (way) reed[k >> 5] = over(i, t - when[i], 'b'), loud[k >> 5] = g; }
      if (rough) { let turn = Math.exp(-t / 0.05); for (const j of [i, i + 1]) if (L[j]?.bow) turn = Math.max(turn, Math.exp(-(((t - when[j]) / 0.05) ** 2))); flow[k >> 5] = g * (1 + 2.2 * turn + (way ? way[i].b(t - when[i]) : 0)), tune[k >> 5] = hz(v); }
      if (k === 0) a.pos = pull ? onset(a.zone) : 0; if (pull) { const z = b && b.w / b.n > 0.5 ? b : a; moved[k >> 5] = v - z.zone.m, pressed[k >> 5] = e - base + (t > end ? (thread ? -14 * smooth((t - end) / 0.4) : -40 * (t - end)) : 0); }
    }
    const t = k / RATE; a.next(2 ** ((p - a.zone.m) / 12) * a.zone.rate / RATE, one); let A = 1, B = 0;
    if (b) { b.next(2 ** ((p - b.zone.m) / 12) * b.zone.rate / RATE, two); const w = smooth(b.w / b.n), s = 1 / Math.sqrt((1 - w) ** 2 + w * w + 2 * w * (1 - w) * b.like); A = (1 - w) * s, B = w * s; }
    let G = g; if (t < soft) G *= Math.sin(t / soft * Math.PI / 2); if (t > end + off - fade) G *= Math.cos(Math.min(1, (t - end - off + fade) / fade) * Math.PI / 2) ** 1.4;
    if (thread && t > end) G *= 10 ** (-(16 * smooth((t - end) / 0.32) + 5 * (t - end)) / 20); // 활을 떼지 않고 힘만 뺀 실낱
    for (let c = 0; c < chs; c++) out[c][a0 + k] = (one[c] * A + (b ? two[c] * B : 0)) * G;
    if (b && ++b.w >= b.n) a = b, b = null; p += dp, g += dg;
  }
  if (pull) embody(out, a0, m, moved, pressed, r);
  if (way && wind) cheong(out, a0, m, reed, loud, tune);
  const cut = 1500 + 16500 * (0.35 + 0.65 * mean) * (ev.tone ?? 0.5) * 1.4; for (const x of out) { if (cut < 17000) filter(x, biquad('low', cut, 0.6)); for (let k = 0; k < n; k++) x[k] *= 1.6; }
  if (wind) air(out, a0, take, mean, r, flow, tune, m, fade, ev.wind ?? 1); else if (rough) rosin(out, a0, r, flow, tune, m, fade, ev.wind);
  if (hall > 0.03) linger(out, hall);
  return { ch: out, pre, fake: !!zones[0].fake };
}
/** 활 마찰: 송진 묻은 활이 줄을 잡았다 놓는 소리. 줄이 한 번 떨 때마다 한 번씩 긁히고, 활을 바꿀 때와 들어갈 때 거칠어진다 */
function rosin(out, a0, r, flow, tune, m, fade, much) {
  const n = out[0].length, x = new Float32Array(n), y = new Float32Array(n); let ph = 0, drag = 0;
  for (let k = 0; k < m; k++) {
    const q = k / 32, j = Math.floor(q), w = q - j, f = flow[j] + ((flow[j + 1] || flow[j]) - flow[j]) * w, f0 = tune[j] || 300, off = k > m - fade * RATE ? Math.max(0, (m - k) / (fade * RATE)) : 1; if (k % 256 === 0) drag = 0.75 + r() * 0.5;
    ph += f0 / RATE; ph -= Math.floor(ph); const slip = Math.exp(-ph * 9) + 0.18, v = (r() * 2 - 1) * f * 0.12 * drag * off * Math.min(1, k / 200); x[a0 + k] = v * slip, y[a0 + k] = v * 0.5;
  }
  filter(x, biquad('band', 3000, 0.55)), filter(x, biquad('high', 1300, 0.7)), filter(y, biquad('band', 900, 0.8)), filter(y, biquad('high', 420, 0.7));
  for (const c of out) for (let i = 0; i < n; i++) c[i] += (x[i] * 0.42 + y[i] * 0.16) * 1.6 * much;
}
/** 숨소리: 불기 앞의 들숨, 부는 내내 관을 지나는 바람, 음이 바뀔 때 새는 바람. 깊게 떠는 산조대금 녹음에서 잰 만큼(소리보다 20~30dB 아래)이고, 떨림을 따라 함께 일렁인다 */
function air(out, a0, take, mean, r, flow, tune, m, fade, much) {
  const n = out[0].length, inn = new Float32Array(n), base = 0.12 * 1.6 * mean ** 1.4;
  if (take) { const k = Math.round(take * RATE); for (let i = 0; i < k; i++) { const u = i / k, s = Math.sin(Math.PI * Math.min(1, u * 1.08)) ** 1.5 * (0.45 + 0.55 * u); inn[i] = (r() * 2 - 1) * base * 0.42 * s; } }
  filter(inn, biquad('high', 900, 0.7)), filter(inn, biquad('low', 4200, 0.7)), filter(inn, biquad('band', 2100, 0.5));
  // 바람은 두 겹: 취구에서 새는 쉿 소리와, 관에 울려 음의 배음 언저리에 맺히는 소리
  const his = new Float32Array(n), tube = new Float32Array(n), st = [[0, 0], [0, 0], [0, 0]];
  for (let k = 0; k < m; k++) {
    const q = k / 32, j = Math.floor(q), w = q - j, f = flow[j] + ((flow[j + 1] || flow[j]) - flow[j]) * w, f0 = tune[j] || tune[j - 1] || 800, off = k > m - fade * RATE ? Math.cos((k - m + fade * RATE) / (fade * RATE) * Math.PI / 2) : 1, x = (r() * 2 - 1) * f * 0.12 * off * Math.min(1, k / 240);
    his[a0 + k] = x; let y = 0; for (let h = 0; h < 3; h++) { const c = 2 * Math.sin(Math.PI * Math.min(9000, f0 * (h + 1)) / RATE), z = st[h], hp = x - z[0] - 0.16 * z[1]; z[1] += c * hp, z[0] += c * z[1]; y += z[1] * [0.10, 0.16, 0.13][h]; } tube[a0 + k] = y;
  }
  filter(his, biquad('high', 2600, 0.6)), filter(his, biquad('low', 9500, 0.6));
  for (const c of out) for (let i = 0; i < n; i++) c[i] += (inn[i] + his[i] * AIR.hiss + tube[i] * AIR.tube) * 1.6 * much;
}
/** 청(갈대 속청)의 울음. 세게 불면 얇은 막이 떨며 1~5kHz 의 배음이 돋아난다. 여린 데서는 거의 울지 않는다 */
function cheong(out, a0, m, reed, loud, tune) {
  const n = out[0].length, s = new Float32Array(n); for (let k = 0; k < m; k++) { const j = k >> 5, g = Math.max(1e-4, loud[j]) * 0.12, x = (out[0][a0 + k] + (out[1] ?? out[0])[a0 + k]) / 2 / g; s[a0 + k] = Math.tanh(2.4 * x + 0.7) + 0.35 * Math.tanh(6 * x - 1.5); }
  filter(s, biquad('high', 1250, 0.7)), filter(s, biquad('high', 900, 0.7)), filter(s, biquad('low', 5200, 0.6));
  for (let k = 0; k < m; k++) { const q = k / 32, j = Math.floor(q), w = q - j, b = reed[j] + ((reed[j + 1] || reed[j]) - reed[j]) * w, g = loud[j] + ((loud[j + 1] || loud[j]) - loud[j]) * w, y = s[a0 + k] * b ** 1.4 * g * CHEONG; for (const c of out) c[a0 + k] += y; }
}
const CHEONG = 0.16, SHADE = 1.8;
const AIR = { hiss: 0.20, tube: 0.9 };
export const seedOf = (id, s) => hash(id + ':' + s);
