// 기러기 떼. 넣은 멜로디의 음 하나가 기러기 한 마리다. 가로는 원곡의 박, 높이는 음높이. 꼬리에 끄는 가는 줄이 음의 길이다.
import { fit } from './dom.js';
import { solfa } from '@jangdan/score';
import { INK, DIM, RED, DISPLAY, ink, goose } from './ink.js';
/** at 지금 듣는 박(-1 이면 멈춤). 멈춰 있으면 날개도 멈춘다 */
export function flock(c, H, tune, at = -1) {
  const w = c.clientWidth; if (!w) return; const g = fit(c, w, H); g.clearRect(0, 0, w, H); if (!tune?.notes.length) return;
  const all = Math.max(1, tune.beats), ps = tune.notes.map((n) => n.p), lo = Math.min(...ps), hi = Math.max(...ps, lo + 5), left = 20, span = w - 36, one = span / all, size = Math.max(12, Math.min(36, one * 1.02)), names = one >= 15, y = (p) => size * 0.75 + 4 + (hi - p) / (hi - lo) * (H - size * 1.5 - (names ? 26 : 10)), x = (t) => left + t / all * span;
  for (let b = 0; b <= all + 0.01; b += tune.meter) g.fillStyle = ink(0.2), g.fillRect(Math.round(x(b)) - size * 0.55, H - 7, 1, 7);
  g.fillStyle = ink(0.3), g.fillRect(left - size * 0.55, H - 1, span, 1); g.textAlign = 'center', g.textBaseline = 'middle';
  for (const [i, n] of tune.notes.entries()) {
    const on = at >= n.t && at < n.t + n.l, X = x(n.t), Y = y(n.p), len = (n.l - Math.min(n.l, 1)) * one; g.globalAlpha = on ? 1 : 0.88;
    if (len > 3) g.strokeStyle = on ? RED : ink(0.4), g.lineWidth = 1.2, g.beginPath(), g.moveTo(X + size * 0.75, Y - 1), g.quadraticCurveTo(X + size * 0.75 + len * 0.5, Y + 3, X + len + size * 0.35, Y - 2), g.stroke();
    goose(g, X, Y + (on ? Math.sin(at * 6.3) * 1.5 : 0), size * (on ? 1.2 : 1), { flap: on ? Math.cos((at - n.t) * 9) : [0.95, 0.5, -0.55, 0.75, -0.35][i * 7 % 5], color: on ? RED : INK, tilt: Math.max(-0.22, Math.min(0.22, ((ps[i] ?? 0) - (ps[i + 1] ?? ps[i])) * 0.035)) });
    if (names) g.globalAlpha = 1, g.fillStyle = on ? RED : DIM, g.font = `${Math.min(14, one * 0.75)}px ${DISPLAY}`, g.fillText(solfa(n.p, 0) || '·', X, H - 15);
  }
  g.globalAlpha = 1;
}
