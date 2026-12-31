// 녹음을 한 점도 잃지 않고 작게 싸기. 앞의 열두 점으로 다음 점을 짐작하고, 짐작이 빗나간 만큼만 짧게 적는다(FLAC 와 같은 원리).
const BLOCK = 4096, PART = 256, ORDER = 12, SHIFT = 12;
class Out { constructor(n) { this.u = new Uint8Array(n), this.at = 0, this.cur = 0, this.left = 8; } byte(v) { if (this.at === this.u.length) { const b = new Uint8Array(this.u.length * 2); b.set(this.u), this.u = b; } this.u[this.at++] = v; }
  put(v, n) { while (n > 0) { const k = Math.min(n, this.left); this.cur = (this.cur << k) | (Math.floor(v / 2 ** (n - k)) & ((1 << k) - 1)); this.left -= k, n -= k; if (!this.left) this.byte(this.cur), this.cur = 0, this.left = 8; } }
  end() { if (this.left < 8) this.byte(this.cur << this.left); return this.u.subarray(0, this.at); } }
class In { constructor(u) { this.u = u, this.at = 0, this.bit = 0; }
  get(n) { let v = 0; while (n > 0) { const k = Math.min(n, 8 - this.bit), b = this.u[this.at]; if (b === undefined) throw new Error('모자란 녹음'); v = v * 2 ** k + ((b >> (8 - this.bit - k)) & ((1 << k) - 1)); this.bit += k, n -= k; if (this.bit === 8) this.bit = 0, this.at++; } return v; }
  ones() { let n = 0; for (;;) { const b = this.u[this.at]; if (b === undefined) throw new Error('모자란 녹음'); const rest = (b << this.bit) & 255; if (rest === (255 << this.bit & 255)) { n += 8 - this.bit, this.bit = 0, this.at++; continue; } const lead = Math.clz32(~rest & 255) - 24; n += lead, this.bit += lead + 1; if (this.bit >= 8) this.bit = 0, this.at++; return n; } } }
const W = Float64Array.from({ length: BLOCK }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / BLOCK));
/** 짐작할 때 쓰는 열두 수 */
function guess(x, s, n) {
  const w = new Float64Array(n), r = new Float64Array(ORDER + 1); for (let i = 0; i < n; i++) w[i] = x[s + i] * (n === BLOCK ? W[i] : 1); for (let k = 0; k <= ORDER; k++) for (let i = k; i < n; i++) r[k] += w[i] * w[i - k];
  const q = new Int32Array(ORDER); if (r[0] < 1) return q; r[0] = r[0] * 1.000001 + 1e-9; let a = [], e = r[0]; for (let i = 0; i < ORDER; i++) { let c = r[i + 1]; for (let j = 0; j < i; j++) c -= a[j] * r[i - j]; const k = c / e; a = [...a.map((v, j) => v - k * a[i - 1 - j]), k], e *= 1 - k * k; if (!(e > 0)) break; }
  if (a.some((v) => !Number.isFinite(v) || Math.abs(v) >= 7.9)) return q; for (let i = 0; i < a.length; i++) q[i] = Math.round(a[i] * 2 ** SHIFT); return q;
}
const next = (x, at, q) => { let v = 0; for (let j = 0; j < ORDER; j++) { const i = at - 1 - j; if (i < 0) break; v += q[j] * x[i]; } return Math.floor(v / 2 ** SHIFT); };
/** Int16 한두 줄 → 바이트. 두 귀는 가운데와 차이로 바꾸어 적는다. rest 는 사이사이 숨 돌리는 함수 */
export async function pack(pcm, rest) {
  const n = pcm[0].length, two = pcm.length === 2, rows = two ? [Int32Array.from(pcm[0], (v, i) => (v + pcm[1][i]) >> 1), Int32Array.from(pcm[0], (v, i) => v - pcm[1][i])] : pcm.map((p) => Int32Array.from(p)), out = new Out(Math.max(1024, n)), e = new Uint32Array(BLOCK); let turn = 0;
  for (const x of rows) for (let s = 0; s < n; s += BLOCK) {
    const m = Math.min(BLOCK, n - s), q = guess(x, s, m); for (let j = 0; j < ORDER; j++) out.put(q[j] + 32768, 16);
    for (let i = 0; i < m; i++) { const d = x[s + i] - next(x, s + i, q); e[i] = d < 0 ? -d * 2 - 1 : d * 2; }
    for (let a = 0; a < m; a += PART) { const b = Math.min(m, a + PART); let sum = 0; for (let i = a; i < b; i++) sum += e[i]; let k = Math.max(0, Math.min(24, Math.floor(Math.log2(sum / (b - a) * 0.7 + 1e-9)))); out.put(k, 5); for (let i = a; i < b; i++) { let u = Math.floor(e[i] / 2 ** k); if (u >= 40) { out.put(2 ** 20 - 1, 20), out.put(2 ** 20 - 1, 20), out.put(0, 1), out.put(e[i], 32); continue; } while (u >= 16) out.put(65535, 16), u -= 16; out.put(2 ** (u + 1) - 2, u + 1), k && out.put(e[i] % 2 ** k, k); } }
    if (++turn % 60 === 0) await rest?.();
  }
  return out.end();
}
function readBlock(f, x, q, s, n) {
  const m = Math.min(BLOCK, n - s);
  for (let j = 0; j < ORDER; j++) q[j] = f.get(16) - 32768;
  for (let a = 0; a < m; a += PART) {
    const b = Math.min(m, a + PART), k = f.get(5);
    for (let i = a; i < b; i++) {
      const o = f.ones(), v = o === 40 ? f.get(32) : o * 2 ** k + (k ? f.get(k) : 0);
      x[s + i] = next(x, s + i, q) + (v % 2 ? -(v + 1) / 2 : v / 2);
    }
  }
}
// 5초 이하 모노 단음 전용. 손이 닿은 한 줄만 즉시 푼다.
export function unpackNote(u, n) {
  if (!(n > 0 && n <= 240000)) throw Error('단음 길이');
  const f = new In(u), x = new Int16Array(n), q = new Int32Array(ORDER);
  for (let s = 0; s < n; s += BLOCK) readBlock(f, x, q, s, n);
  return x;
}
export async function unpack(u, n, c, rest) {
  const f = new In(u), rows = [];
  let turn = 0;
  for (let r = 0; r < c; r++) {
    const x = new Int32Array(n), q = new Int32Array(ORDER);
    rows.push(x);
    for (let s = 0; s < n; s += BLOCK) {
      readBlock(f, x, q, s, n);
      if (++turn % 90 === 0) await rest?.();
    }
  }
  if (c !== 2) return rows.map((x) => Int16Array.from(x)); const l = new Int16Array(n), r = new Int16Array(n); for (let i = 0; i < n; i++) { const d = rows[1][i], m = rows[0][i] * 2 + (d & 1); l[i] = (m + d) >> 1, r[i] = (m - d) >> 1; } return [l, r];
}
