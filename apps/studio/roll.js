// 피아노 롤. 여느 미디 작업 화면처럼 왼쪽에서 오른쪽으로 흐르고, 위가 높은 음이다. 왼쪽에 음이름, 위에 장단 눈금, 아래에 장구 줄이 있다.
// 토리에 있는 음의 줄은 밝고 없는 음의 줄은 어둡다. 그리기만 하고 상태는 바꾸지 않는다.
import { INSTS, JANGDAN, MODES, stepsOf, solfa } from '@jangdan/score';
import { places } from '@jangdan/arranger';
import { bend } from '@jangdan/instruments';
import { fit } from './dom.js';
import { INK, PAPER, LIGHT, SHADE, DIM, RED, DISPLAY, TEXT, ink, red, janggu } from './ink.js';
export const TOP = 26, NAMES = 46, FULL = 350; // FULL 은 모든 방의 결과 칸이 함께 쓰는 높이
const DRUM = 46, heads = (jd) => { const out = []; let s = 0; for (const k of JANGDAN[jd].groups) out.push(s), s += k; return out; }, mod = (v) => ((v % 12) + 12) % 12;

/** 자리 잡기. inst 의 notes 를 롤에, drum 을 아래 줄에 놓는다. view 보이는 폭, tall 그림 전체의 높이(악기를 바꿔도 그대로다), show 한 화면에 보일 장단 수 */
export function layout({ jd, bars, inst, notes, drum = [], view, tall = FULL, show = view > 700 ? 4 : 2 }) {
  const n = stepsOf(jd), bw = Math.min(7900 / bars, Math.max(130, view / Math.min(show, bars))), hit = INSTS[inst].fam === 'hit', rows = hit ? INSTS[inst].strokes : null, all = notes.flatMap((q) => q.was === undefined ? [q.p] : [q.p, q.was]).filter((p) => typeof p === 'number');
  let lo = all.length ? Math.min(...all) - 2 : 55, hi = all.length ? Math.max(...all) + 2 : 72; while (hi - lo < 13) hi++, hi - lo < 13 && lo--;
  let foot = !hit && drum.length ? DRUM : 0, count = hit ? rows.length : hi - lo + 1; const room = tall - TOP - 2 - foot, rh = hit ? Math.floor(room / count) : Math.max(8, Math.min(17, Math.floor(room / count))); if (!hit) for (let up = true; (count + 1) * rh <= room; count++, up = !up) up ? hi++ : lo--; // 남는 자리는 음 줄을 더 그려 채운다
  let body = count * rh; const left = Math.max(0, room - body); foot ? foot += left : body += left; const yOf = (p) => TOP + (hit ? rows.indexOf(p) + 0.5 : hi - p + 0.5) * rh;
  return { jd, bars, n, bw, W: Math.round(bw * bars), H: TOP + body + foot + 2, rh, lo, hi, hit, rows, foot, body, yOf, inst, notes, drum };
}
export const xOf = (m, s) => s / m.n * m.bw;
/** 화면의 자리 → 소박, 장단, 장구 줄인지 */
export const under = (m, x, y) => ({ s: x / m.bw * m.n, bar: Math.max(0, Math.min(m.bars - 1, Math.floor(x / m.bw))), drum: !!m.foot && y > TOP + m.body });

/** at 지금 소박(-1 이면 멈춤), sel 고른 음, from·till 다시 그릴 가로 범위, key 도의 높이, sec 한 소박의 초, tori 토리나 선법, sik 시김새 크기, dan 단락 길이들(danrak.js) */
export function draw(g, m, { at = -1, sel = null, from = 0, till = m.W, key = 0, sec = 0.3, tori, sik, dan, phase = true } = {}) {
  const { n, bw, bars, W, H, rh, lo, hi, hit, body, yOf } = m, base = 48 + key, bs = heads(m.jd), color = INSTS[m.inst].color, fam = INSTS[m.inst].fam, set = MODES[tori]?.set, home = MODES[tori]?.home, end = TOP + body, near = (a, b) => b >= from && a <= till, ph = places(bars, dan);
  g.save(), g.beginPath(), g.rect(from, 0, till - from, H), g.clip(), g.fillStyle = PAPER, g.fillRect(from, 0, till - from, H), g.textBaseline = 'middle', g.textAlign = 'left';
  if (hit) for (const [i] of m.rows.entries()) g.fillStyle = i % 2 ? '#eee7d7' : LIGHT, g.fillRect(from, TOP + i * rh, till - from, rh);
  else for (let p = lo; p <= hi; p++) { const d = mod(p - base); g.fillStyle = d === home ? '#efdccb' : !set || set.includes(d) ? LIGHT : '#e0d8c5', g.fillRect(from, yOf(p) - rh / 2, till - from, rh), g.fillStyle = ink(0.09), g.fillRect(from, yOf(p) + rh / 2 - 0.5, till - from, 1); }
  if (m.foot) g.fillStyle = LIGHT, g.fillRect(from, end, till - from, m.foot);
  for (let b = 0; b < bars; b++) { const X = b * bw; if (!near(X, X + bw)) continue;
    for (let s = 1; s < n; s++) { const beat = bs.includes(s); g.fillStyle = ink(beat ? 0.34 : 0.11), g.fillRect(Math.round(X + xOf(m, s)), beat ? TOP - 6 : TOP, 1, H); }
    g.fillStyle = INK, g.fillRect(Math.round(X), ph[b].at ? TOP - 12 : 0, ph[b].at ? 1 : 2, H);
    const here = at >= b * n && at < (b + 1) * n; g.fillStyle = here ? RED : INK, g.font = `16px ${DISPLAY}`, g.fillText(String(b + 1), X + 8, 12); if (phase && bw > 90) g.fillStyle = here ? RED : DIM, g.font = `13px ${TEXT}`, g.fillText(['내고', '달고', '맺고', '풀고'][ph[b].role], X + (b > 8 ? 32 : 24), 13); }
  g.fillStyle = INK, g.fillRect(from, TOP - 1, till - from, 1.5); if (m.foot) g.fillRect(from, end, till - from, 1.5); g.fillRect(from, H - 1.5, till - from, 1.5);
  const cell = bw / n, mark = (q, y, r) => { const on = at >= q.s && at < q.s + 0.7; if (q === sel) g.fillStyle = red(0.2), g.fillRect(xOf(m, q.s), y - rh / 2, cell, rh); janggu(g, xOf(m, q.s + 0.5), y, r, q, { color: on ? RED : INK }); };
  if (hit) for (const q of m.notes) { if (!near(xOf(m, q.s), xOf(m, q.s + 1))) continue; const y = yOf(q.p); if (m.inst === 'janggu') mark(q, y, Math.min(13, rh * 0.4, cell * 0.6)); else { const v = q.v ?? 0.8; g.globalAlpha = 0.45 + 0.55 * v, g.fillStyle = at >= q.s && at < q.s + 0.7 ? RED : color, g.fillRect(xOf(m, q.s) + 1, y - rh * 0.34, Math.max(6, cell - 2), rh * 0.68), g.globalAlpha = 1; if (q === sel) g.strokeStyle = RED, g.lineWidth = 2.5, g.strokeRect(xOf(m, q.s) + 1, y - rh * 0.34, Math.max(6, cell - 2), rh * 0.68); } }
  else for (const q of [...m.notes].sort((a, b) => a.s - b.s)) {
    const x = xOf(m, q.s) + 1, w = Math.max(5, xOf(m, q.l) - 2), y = yOf(q.p), on = at >= q.s && at < q.s + q.l, h = rh - 2; if (!near(x, x + w)) continue; const tone = on ? RED : color;
    if (q.was !== undefined) g.strokeStyle = ink(0.5), g.lineWidth = 1, g.setLineDash([3, 3]), g.strokeRect(x + 0.5, yOf(q.was) - h / 2 + 0.5, w - 1, h - 1), g.setLineDash([]);
    g.fillStyle = tone, g.globalAlpha = q.add ? 0.28 : (q.o ? 0.5 : 0.62) + 0.33 * (q.v ?? 0.8), g.fillRect(x, y - h / 2, w, h), g.globalAlpha = q.add ? 0.6 : 1, g.fillRect(x, y - h / 2, 3.5, h), g.globalAlpha = 1;
    const d = q.l * sec, k = (q.d ?? 1) * (sik?.[q.o] ?? 1); if (q.o && k > 0.03 && w > 12) { const steps = Math.min(140, Math.max(8, Math.round(d * 40))); g.strokeStyle = INK, g.lineWidth = 1.7, g.lineJoin = 'round', g.beginPath(); for (let i = 0; i <= steps; i++) { const u = i / steps * Math.max(0.01, d - 0.03); g.lineTo(x + 4 + (w - 5) * i / steps, y - bend(q.o, u, d, k, fam) / 100 * rh); } g.stroke(); } // 떨고 꺾는 모양
    else if (w > 26 && rh > 11) g.fillStyle = LIGHT, g.font = `${Math.min(14, rh - 2)}px ${DISPLAY}`, g.fillText(solfa(q.p, key), x + 8, y + 0.5);
    if (q === sel) g.strokeStyle = RED, g.lineWidth = 2.5, g.strokeRect(x, y - h / 2, w, h); if (q.k > 0) g.fillStyle = on ? RED : INK, g.beginPath(), g.moveTo(x - 1, y - h / 2 - 8), g.lineTo(x + 8, y - h / 2 - 8), g.lineTo(x + 3.5, y - h / 2 - 2), g.fill(); // 술대가 딱
  }
  if (m.foot) for (const q of m.drum) if (near(xOf(m, q.s), xOf(m, q.s + 1))) mark(q, end + m.foot / 2, Math.min(15, cell * 0.7));
  if (at >= 0) { const X = xOf(m, at); g.fillStyle = RED, g.fillRect(X, 0, 2, H), g.beginPath(), g.moveTo(X - 5, 0), g.lineTo(X + 7, 0), g.lineTo(X + 1, 8), g.fill(); }
  g.restore();
}
/** 왼쪽에 붙박인 음이름 */
export function names(c, m, { key = 0, tori } = {}) {
  const g = fit(c, NAMES, m.H), base = 48 + key, set = MODES[tori]?.set, home = MODES[tori]?.home; c.style.width = `${NAMES}px`, g.fillStyle = PAPER, g.fillRect(0, 0, NAMES, m.H), g.textBaseline = 'middle', g.textAlign = 'right';
  if (m.hit) for (const p of m.rows) g.fillStyle = INK, g.font = `15px ${DISPLAY}`, g.fillText(p === '더러러러' ? '더러' : p, NAMES - 9, m.yOf(p));
  else { let last = -99; for (let p = m.hi; p >= m.lo; p--) { const d = mod(p - base), y = m.yOf(p), mine = !set || set.includes(d); g.fillStyle = d === home ? '#efdccb' : mine ? LIGHT : SHADE, g.fillRect(0, y - m.rh / 2, NAMES, m.rh), g.fillStyle = ink(0.2), g.fillRect(0, y + m.rh / 2 - 0.5, NAMES, 1); const name = solfa(p, key); if (mine && name && (m.rh > 13 || (p < m.hi && p > m.lo)) && (y - last >= 12 || d === home)) last = y, g.fillStyle = d === home ? RED : INK, g.font = `${Math.min(15, Math.max(12, m.rh))}px ${DISPLAY}`, g.fillText(name, NAMES - 9, y + 0.5); } }
  if (m.foot) g.fillStyle = LIGHT, g.fillRect(0, TOP + m.body, NAMES, m.foot), g.fillStyle = INK, g.font = `15px ${DISPLAY}`, g.fillText('장구', NAMES - 9, TOP + m.body + m.foot / 2);
  g.fillStyle = INK; for (const y of [TOP - 1, ...(m.foot ? [TOP + m.body] : []), m.H - 1.5]) g.fillRect(0, y, NAMES, 1.5); g.fillRect(NAMES - 1.5, TOP - 1, 1.5, m.H);
}
/** 지금 울리는 데가 보이게 넘긴다 */
export function follow(box, m, at) { const x = xOf(m, at), v = box.clientWidth; if (x < box.scrollLeft || x > box.scrollLeft + v * 0.85) box.scrollLeft = Math.max(0, Math.floor(at / m.n) * m.bw); }
