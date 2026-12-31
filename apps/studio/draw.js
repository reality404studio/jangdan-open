// 그림: 곡의 칸, 악보 격자, 연주 판. 받은 ctx 에 그리기만 하고 상태는 바꾸지 않는다.
import { places } from '@jangdan/arranger';
import { INSTS, JANGDAN, MODES, stepsOf, rowsOf, solfa, yul, letter, ORN } from '@jangdan/score';
export const HEAD = 24, ROW = 54, SIDE = 66;
import { INK, LIGHT, PAPER, SHADE, DIM, RED, DISPLAY as SERIF, TEXT as FONT, ink, red, ruled, goose, anjok } from './ink.js';
const CREAM = '#f7eedb', BRASS = '#f2bf4b'; // 나무 판 위에 쓰는 밝은 색
const box = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)), g.beginPath(), g.moveTo(x + r, y), g.arcTo(x + w, y, x + w, y + h, r), g.arcTo(x + w, y + h, x, y + h, r), g.arcTo(x, y + h, x, y, r), g.arcTo(x, y, x + w, y, r), g.closePath(); };
export const nameOf = (p, song, how) => typeof p === 'string' ? p : how === 'yul' ? yul(p) : how === 'let' ? letter(p) : solfa(p, song.key) || letter(p);
export const beats = (jd) => { const out = []; let s = 0; for (const g of JANGDAN[jd].groups) out.push(s), s += g; return out; };

export function arrange(g, W, H, song, { sel, at = -1 }) {
  const n = stepsOf(song.jd), cw = W / song.bars;
  g.clearRect(0, 0, W, H), g.fillStyle = LIGHT, g.fillRect(0, HEAD, W, H - HEAD);
  g.font = `14px ${SERIF}`, g.textBaseline = 'middle';
  const ph = places(song.bars, song.build?.dan); for (let b = 0; b < song.bars; b++) { g.fillStyle = ph[b].at ? DIM : INK; g.fillText(String(b + 1), b * cw + 7, HEAD / 2 + 1); }
  for (const [i, t] of song.tracks.entries()) {
    const y = HEAD + i * ROW, inst = INSTS[t.inst], ps = t.notes.map((x) => typeof x.p === 'number' ? x.p : (inst.strokes ?? [x.p]).length - Math.max(0, (inst.strokes ?? []).indexOf(x.p))), lo = Math.min(...ps), hi = Math.max(...ps, lo + 1);
    for (let b = 0; b < song.bars; b++) { const has = t.notes.some((x) => x.s >= b * n && x.s < (b + 1) * n); if (!has) g.fillStyle = ink(0.06), g.fillRect(b * cw, y, cw, ROW); }
    g.fillStyle = inst.color;
    for (const [k, x] of t.notes.entries()) { if (x.s >= song.bars * n) continue; const px = x.s / n * cw, w = Math.max(2.5, Math.min(x.l, 60) / n * cw - 1.5), py = y + ROW - 13 - (ps[k] - lo) / (hi - lo) * (ROW - 26); g.globalAlpha = (t.mute ? 0.3 : 1) * (0.45 + 0.55 * (x.v ?? 0.8)), g.fillRect(px + 2, py, Math.min(w, song.bars * cw - px - 3), 4); }
    g.globalAlpha = 1;
    if (sel?.track === t.id) { g.strokeStyle = RED, g.lineWidth = 2.5, g.strokeRect(sel.bar * cw + 3, y + 3, cw - 6, ROW - 6); }
    ruled(g, 0, y, W, y, i ? 1 : 3);
  }
  for (let b = 0; b <= song.bars; b++) ruled(g, Math.min(W - 1, Math.max(1, b * cw)), HEAD, Math.min(W - 1, Math.max(1, b * cw)), H, ph[b]?.at ? 0.8 : 2.4); ruled(g, 0, H - 1.5, W, H - 1.5, 3);
  if (at >= 0) { g.fillStyle = RED, g.fillRect(at / (song.bars * n) * W - 1, 0, 2, H); }
}

export const gridSize = (rows) => Math.max(18, Math.min(30, Math.floor(400 / rows.length)));
export function grid(g, W, song, track, { bar, span, rows, sel, at = -1, names, real, cur }) {
  const n = stepsOf(song.jd), rh = gridSize(rows), cw = (W - SIDE) / (n * span), H = rows.length * rh + 22, inst = INSTS[track.inst], bs = beats(song.jd);
  g.clearRect(0, 0, W, H), g.fillStyle = PAPER, g.fillRect(0, 0, W, H), g.textBaseline = 'middle';
  for (const [i, r] of rows.entries()) {
    const y = 22 + i * rh;
    g.fillStyle = r.home ? '#e9d3bd' : r.off ? SHADE : LIGHT, g.fillRect(SIDE, y, W - SIDE, rh - 1);
    g.fillStyle = r.home ? RED : r.off ? DIM : INK, g.font = `${Math.min(16, rh - 4)}px ${SERIF}`, g.textAlign = 'right';
    g.fillText(r.name ?? nameOf(r.p, song, names), SIDE - 18, y + rh / 2);
    if (r.string) g.font = `11px ${FONT}`, g.fillStyle = DIM, g.textAlign = 'left', g.fillText(String(r.string), 5, y + rh / 2);
    if (real?.(r.p)) g.fillStyle = '#3f7a48', g.beginPath(), g.arc(SIDE - 9, y + rh / 2, 3, 0, 7), g.fill();
  }
  g.textAlign = 'left', g.font = `13px ${FONT}`;
  for (let b = 0; b < span; b++) {
    for (let s = 0; s < n; s++) { const x = SIDE + (b * n + s) * cw, beat = bs.indexOf(s); g.fillStyle = beat >= 0 ? INK : ink(0.28), g.fillRect(x - (s === 0 ? 1.5 : beat >= 0 ? 0.75 : 0.5), s === 0 ? 0 : beat >= 0 ? 14 : 22, s === 0 ? 3 : beat >= 0 ? 1.5 : 1, H); }
    g.fillStyle = INK, bar + b < song.bars && g.fillText(`${bar + b + 1}장단`, SIDE + b * n * cw + 6, 10);
  }
  if (cur) { const s = cur.s - bar * n; if (s >= 0 && s < span * n) g.fillStyle = red(0.14), g.fillRect(SIDE + s * cw, 22, cur.l * cw, H), g.fillStyle = RED, g.fillRect(SIDE + s * cw, 14, cur.l * cw, 8); } // 다음 음이 놓일 자리
  for (const x of track.notes) {
    const s = x.s - bar * n; if (s + x.l <= 0 || s >= span * n) continue;
    const i = rows.findIndex((r) => r.p === x.p); if (i < 0) continue;
    const left = SIDE + Math.max(0, s) * cw, w = Math.max(9, Math.min(span * n, s + x.l) * cw + SIDE - left - 2), y = 22 + i * rh, on = sel === x;
    g.globalAlpha = 0.5 + 0.5 * (x.v ?? 0.8), g.fillStyle = inst.color, box(g, left + 1, y + 1.5, w, rh - 4, 2), g.fill(), g.globalAlpha = 1;
    if (on) g.strokeStyle = RED, g.lineWidth = 3, box(g, left + 1, y + 1.5, w, rh - 4, 2), g.stroke();
    const mark = x.b ? '손' : x.o === 'pair' ? 'Ⅱ' : ORN[x.o ?? '']?.mark; if (mark) g.fillStyle = LIGHT, g.font = `${Math.min(17, rh - 5)}px ${FONT}`, g.fillText(mark, left + 5, y + rh / 2);
  }
  if (at >= 0) { const s = at - bar * n; if (s >= 0 && s < span * n) g.fillStyle = RED, g.fillRect(SIDE + s * cw - 1, 0, 2, H); }
}

/** 연주 판의 자리. 줄은 왼쪽이 낮고 오른쪽이 높다. bridge 위쪽은 뜯는 곳, 아래쪽은 눌러 떠는 곳 */
export function boardMap(W, H, rows, inst) {
  const list = [...rows].reverse(), fam = INSTS[inst].fam;
  if (fam === 'hit') { const n = list.length, r = Math.min(H * 0.36, W / n * 0.41); return list.reverse().map((row, i) => ({ row, x: W * (i + 0.5) / n, y: H * 0.52, r: r * (row.p === '덩' || row.p === '징' ? 1.06 : row.p === '박' || row.p === '꽹과리' ? 0.78 : 0.94) })); }
  return list.map((row, i) => { const w = W / list.length, k = list.length > 1 ? i / (list.length - 1) : 0; return { row, x: (i + 0.5) * w, w, bridge: fam === 'pluck' ? H * (0.80 - 0.26 * k) : H }; });
}
let grain;
export function board(g, W, H, map, inst, { song, names, live = {}, now = 0, real, still }) {
  const fam = INSTS[inst].fam, color = INSTS[inst].color;
  if (fam === 'hit') {
    g.fillStyle = SHADE, g.fillRect(0, 0, W, H), ruled(g, 0, 2, W, 2, 3), ruled(g, 0, H - 2, W, H - 2, 3);
    for (const { row, x, y, r } of map) {
      const t = now - (live[row.p]?.t ?? -9), hit = Math.max(0, 1 - t / 0.35), metal = ['징', '꽹과리'].includes(row.p), wood = row.p === '박', q = r * (1 + 0.04 * hit);
      const c = g.createRadialGradient(x - q * 0.3, y - q * 0.3, q * 0.1, x, y, q); c.addColorStop(0, metal ? '#ffe6a0' : wood ? '#d79a5e' : '#fff7e2'), c.addColorStop(1, metal ? '#b5812c' : wood ? '#8a5028' : '#dcc291');
      g.fillStyle = metal ? '#7a531a' : '#8c2a20', g.beginPath(), g.arc(x, y, q + 9, 0, 7), g.fill(), g.fillStyle = c, g.beginPath(), g.arc(x, y, q, 0, 7), g.fill();
      if (!metal && !wood) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.fillStyle = '#f2bf4b', g.beginPath(), g.arc(x + Math.cos(a) * (q + 5), y + Math.sin(a) * (q + 5), 2.4, 0, 7), g.fill(); }
      if (hit) g.globalAlpha = hit * 0.5, g.strokeStyle = '#fff', g.lineWidth = 4, g.beginPath(), g.arc(x, y, q * (1.1 + t), 0, 7), g.stroke(), g.globalAlpha = 1;
      g.fillStyle = '#40221a', g.textAlign = 'center', g.textBaseline = 'middle', g.font = `${Math.min(34, r * 0.42)}px ${SERIF}`, g.fillText(row.p, x, y + 2);
      if (real?.(row.p)) g.fillStyle = '#3d7a2c', g.beginPath(), g.arc(x, y + r * 0.42, 4, 0, 7), g.fill();
    }
    return;
  }
  const wood = fam === 'pluck', bg = g.createLinearGradient(0, 0, 0, H), [a, b, c] = wood ? (inst === 'geomungo' ? ['#5a3420', '#7b4a2c', '#4a2919'] : ['#a86a3a', '#c98a50', '#8f5429']) : [SHADE, PAPER, SHADE];
  bg.addColorStop(0, a), bg.addColorStop(0.5, b), bg.addColorStop(1, c), g.fillStyle = bg, g.fillRect(0, 0, W, H);
  if (wood) { // 나뭇결
    grain ??= Array.from({ length: 34 }, (_, i) => [((i * 97) % 101) / 101, 0.4 + ((i * 53) % 17) / 17, (i * 31) % 7]);
    g.lineWidth = 1.2; for (const [x, k, p] of grain) { g.strokeStyle = `rgba(70,32,12,${0.10 + 0.16 * k})`, g.beginPath(); for (let y = 0; y <= H; y += 16) { const px = x * W + Math.sin(y / 90 + p) * 9 * k + Math.sin(y / 31 + p * 2) * 2; y ? g.lineTo(px, y) : g.moveTo(px, y); } g.stroke(); }
    g.fillStyle = '#5b2a18', g.fillRect(0, 0, W, 34), g.fillStyle = '#f0ddb4', g.fillRect(0, 34, W, 5); // 현침
  }
  g.textAlign = 'center', g.textBaseline = 'middle';
  for (const { row, x, w, bridge } of map) {
    const on = live[row.p], t = on ? now - on.t : 9, held = on?.held, swing = still || t > 2.6 ? 0 : Math.exp(-t * 1.5) * Math.min(7, w * 0.16) * (on.v ?? 0.8), shift = on ? Math.max(-26, Math.min(26, (on.bend ?? 0) / 9)) : 0;
    if (wood) {
      const thick = 1.4 + 2.2 * (1 - (row.p - 34) / 46), top = 39, yy = bridge;
      g.lineCap = 'round', g.strokeStyle = 'rgba(40,16,6,.38)', g.lineWidth = thick + 1, g.beginPath(), g.moveTo(x + 4, top), g.lineTo(x + 4, H), g.stroke(); // 그림자
anjok(g, x, yy - 6, Math.min(30, w * 0.62), { color: '#ecd3a0', line: 'rgba(90,45,15,.6)' }); if (on && !still && t < 1.5) { const u = t / 1.5; g.globalAlpha = (1 - u) ** 0.7, goose(g, x + u ** 1.4 * 120, yy - 14 - u * yy * 0.62, Math.min(58, Math.max(30, w * 0.8)), { flap: Math.cos(t * 16), color: CREAM, tilt: -0.35 }), g.globalAlpha = 1; } // 안족
      g.strokeStyle = row.home ? '#ffe9a8' : '#fbf3de', g.lineWidth = thick, g.beginPath(), g.moveTo(x, top), g.quadraticCurveTo(x + Math.sin(now * 70) * swing * 2, (top + yy) / 2, x, yy - 6), g.quadraticCurveTo(x + shift, (yy + H) / 2, x, H), g.stroke();
      if (swing > 0.4) g.globalAlpha = 0.28, g.lineWidth = thick + swing * 1.6, g.beginPath(), g.moveTo(x, top), g.lineTo(x, yy - 6), g.stroke(), g.globalAlpha = 1;
    } else {
      g.fillStyle = held ? color : row.home ? '#e9d3bd' : LIGHT, g.fillRect(x - w / 2, 44, w, H - 54), g.strokeStyle = INK, g.lineWidth = 1, g.strokeRect(x - w / 2, 44, w, H - 54);
      if (held && shift) g.fillStyle = '#fff', g.fillRect(x - w / 2 + 8, H / 2 - shift * 2, w - 16, 3);
    }
    g.fillStyle = wood ? (row.home ? BRASS : row.off ? '#cdb596' : CREAM) : row.home ? RED : row.off ? DIM : INK, g.font = `${Math.max(12, Math.min(19, w * 0.42))}px ${SERIF}`, g.fillText(nameOf(row.p, song, names), x, 18);
    if (real?.(row.p)) g.fillStyle = '#3f7a48', g.beginPath(), g.arc(x, 31, 2.6, 0, 7), g.fill();
  }
}

export function wave(g, W, H, ch, color, at) {
  g.fillStyle = LIGHT, g.fillRect(0, 0, W, H), g.strokeStyle = ink(0.4), g.beginPath(), g.moveTo(0, H / 2), g.lineTo(W, H / 2), g.stroke();
  if (!ch) return; const n = ch[0].length; g.fillStyle = color;
  for (let x = 0; x < W; x += 2) { let m = 0; for (let i = Math.floor(x / W * n), e = Math.floor((x + 2) / W * n); i < e; i++) { const v = Math.max(Math.abs(ch[0][i]), Math.abs(ch[1][i])); if (v > m) m = v; } const h = Math.max(1, m * H * 0.92); g.fillRect(x, (H - h) / 2, 1.5, h); }
  if (at >= 0) g.fillStyle = INK, g.fillRect(at * W, 0, 2, H);
}

/** 자판 건반 */
export function keys(g, W, H, map, inst, { song, names, live = {} }) {
  g.fillStyle = SHADE, g.fillRect(0, 0, W, H), g.textAlign = 'center', g.textBaseline = 'middle';
  const piano = map.some((k) => k.black);
  for (const k of map) {
    const on = live[k.p]?.held, x = k.x + 1.5, w = k.w - 3, y = k.y + (piano ? -8 : 3), h = k.h - (piano ? -4 : 6) + (on ? 0 : -2);
    g.fillStyle = on ? INSTS[inst].color : k.black ? (k.off ? '#5d5548' : INK) : k.off ? '#d3c8b0' : k.home ? '#e9d3bd' : LIGHT, box(g, x, y, w, h, 2), g.fill(); if (!k.black) g.strokeStyle = INK, g.lineWidth = 1, g.stroke();
    if (!on) g.fillStyle = k.black ? '#000' : ink(0.25), g.fillRect(x + 4, y + h - 5, w - 8, 3);
    const dark = k.black || on, mid = k.x + k.w / 2, small = Math.min(1, w / 44);
    g.fillStyle = dark ? (k.off && !on ? '#cdbfa8' : CREAM) : k.off ? DIM : INK, g.font = `${Math.max(13, 23 * small)}px ${SERIF}`, g.fillText(nameOf(k.p, song, names), mid, k.y + k.h - (k.black ? 66 : 64) * (H < 200 ? 0.86 : 1));
    g.fillStyle = dark ? '#e0d6c2' : DIM, g.font = `${Math.max(13, 16 * small)}px ${FONT}`, g.fillText(k.cap, mid, k.y + k.h - 28);
  }
}
