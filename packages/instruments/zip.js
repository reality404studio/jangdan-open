// zip 풀기와 묶기, WAV 쓰기.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const read = (u, flag) => { if (!(flag & 0x800)) try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { try { return new TextDecoder('euc-kr').decode(u); } catch { /* 그냥 읽는다 */ } } return new TextDecoder().decode(u); };

/** zip → [{ name, data: () => Promise<Uint8Array> }] */
export function unzip(buffer) {
  const u = new Uint8Array(buffer), v = new DataView(buffer); let e = u.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip 파일이 온전하지 않아요');
  const n = v.getUint16(e + 10, true), out = []; let at = v.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    if (v.getUint32(at, true) !== 0x02014b50) break;
    const flag = v.getUint16(at + 8, true), how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), a = v.getUint16(at + 28, true), b = v.getUint16(at + 30, true), c = v.getUint16(at + 32, true), head = v.getUint32(at + 42, true), name = read(u.subarray(at + 46, at + 46 + a), flag);
    at += 46 + a + b + c;
    if (name.endsWith('/') || name.includes('__MACOSX')) continue;
    out.push({ name, data: async () => {
      const s = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true), raw = u.subarray(s, s + size);
      if (how === 0) return raw.slice();
      if (how !== 8) throw new Error('모르는 압축 방식이에요');
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    } });
  }
  return out;
}
/** [{ name, data: Uint8Array }] → zip(압축 없음) */
export function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  for (const { name, data } of files) {
    const nm = enc.encode(name.normalize('NFC')), sum = crc(data), h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true), h.setUint16(4, 20, true), h.setUint16(6, 0x800, true), h.setUint16(12, 0x21, true), h.setUint32(14, sum, true), h.setUint32(18, data.length, true), h.setUint32(22, data.length, true), h.setUint16(26, nm.length, true);
    d.setUint32(0, 0x02014b50, true), d.setUint16(4, 20, true), d.setUint16(6, 20, true), d.setUint16(8, 0x800, true), d.setUint16(14, 0x21, true), d.setUint32(16, sum, true), d.setUint32(20, data.length, true), d.setUint32(24, data.length, true), d.setUint16(28, nm.length, true), d.setUint32(42, at, true);
    parts.push(new Uint8Array(h.buffer), nm, data), dir.push(new Uint8Array(d.buffer), nm), at += 30 + nm.length + data.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true), end.setUint16(8, files.length, true), end.setUint16(10, files.length, true), end.setUint32(12, size, true), end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
/** 소리 → WAV. bits 16 이나 24. loop 면 끝에서 처음으로 도는 표시(smpl)를 함께 적는다 */
export function wav(ch, rate, { bits = 16, loop = false } = {}) {
  const n = ch[0].length, c = ch.length, by = bits / 8, body = n * c * by, extra = loop ? 68 : 0, b = new ArrayBuffer(44 + body + (body & 1) + extra), v = new DataView(b), tag = (at, s) => { for (let i = 0; i < 4; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'), v.setUint32(4, b.byteLength - 8, true), tag(8, 'WAVE'), tag(12, 'fmt '), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, c, true), v.setUint32(24, rate, true), v.setUint32(28, rate * c * by, true), v.setUint16(32, c * by, true), v.setUint16(34, bits, true), tag(36, 'data'), v.setUint32(40, body, true);
  let at = 44, k = 1;
  const top = bits === 16 ? 32767 : 8388607;
  for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) {
    k = (Math.imul(k, 1103515245) + 12345) >>> 0; const r1 = k / 4294967296; k = (Math.imul(k, 1103515245) + 12345) >>> 0; // 아주 여린 끝소리가 거칠어지지 않게 하는 난수
    const s = Math.max(-top - 1, Math.min(top, Math.round(ch[j][i] * top + (ch[j][i] ? r1 - k / 4294967296 : 0))));
    if (bits === 16) v.setInt16(at, s, true); else v.setUint8(at, s & 255), v.setUint8(at + 1, (s >> 8) & 255), v.setInt8(at + 2, s >> 16);
    at += by;
  }
  if (loop) { at = 44 + body + (body & 1); tag(at, 'smpl'), v.setUint32(at + 4, 60, true), v.setUint32(at + 16, Math.round(1e9 / rate), true), v.setUint32(at + 20, 60, true), v.setUint32(at + 36, 1, true), v.setUint32(at + 56, n - 1, true); }
  return new Uint8Array(b);
}
