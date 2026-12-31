// 먹과 종이. 화면의 색, 글씨, 그리고 손으로 그린 것 셋: 기러기, 안족, 장구 부호.
// 생김새는 금합자보(1572)를 따른다. 고르지 않은 목판 줄과 먹빛. 주묵은 책에 비점을 찍던 붉은 먹이고, 소리가 나는 자리에만 쓴다.
export const INK = '#211d18', PAPER = '#ece5d4', LIGHT = '#f5f0e3', SHADE = '#ded5c0', DIM = '#6a6051', RED = '#a8321f', BLUE = '#2c4a68';
export const DISPLAY = "'Song Myung','Nanum Myeongjo',AppleMyungjo,serif", TEXT = "'Hahmlet','Nanum Myeongjo',AppleMyungjo,serif";
export const ink = (a) => `rgba(33,29,24,${a})`, red = (a) => `rgba(168,50,31,${a})`;

/** 나는 기러기. (x, y)는 몸 가운데, s 는 꼬리에서 부리까지. flap 은 1 이 날개를 든 때, -1 이 내린 때. dir -1 이면 왼쪽을 본다 */
export function goose(g, x, y, s, { flap = 0.8, color = INK, dir = 1, tilt = 0 } = {}) {
  g.save(), g.translate(x, y), g.scale(s * dir, s), g.rotate(tilt), g.fillStyle = color; const f = Math.abs(flap) < 0.12 ? 0.12 : flap, a = g.globalAlpha;
  const wing = (dx, k) => { g.beginPath(), g.moveTo(0.17 + dx, -0.05), g.bezierCurveTo(0.17 + dx, -0.2 * f * k - 0.03, 0.1 + dx, -0.42 * f * k, -0.17 + dx * 1.5, -0.66 * f * k), g.bezierCurveTo(-0.15 + dx, -0.54 * f * k, -0.17 + dx, -0.5 * f * k, -0.24 + dx, -0.47 * f * k), g.bezierCurveTo(-0.17 + dx, -0.38 * f * k, -0.18 + dx, -0.33 * f * k, -0.25 + dx, -0.29 * f * k), g.bezierCurveTo(-0.17 + dx, -0.22 * f * k, -0.17 + dx, -0.1 * f * k, -0.2 + dx, -0.03), g.closePath(), g.fill(); };
  g.globalAlpha = a * 0.5, wing(0.1, 0.86), g.globalAlpha = a;
  g.beginPath(), g.moveTo(-0.52, -0.035), g.bezierCurveTo(-0.32, -0.09, -0.12, -0.115, 0.06, -0.085), g.bezierCurveTo(0.2, -0.062, 0.3, -0.058, 0.4, -0.08), g.bezierCurveTo(0.45, -0.112, 0.53, -0.108, 0.555, -0.068), g.lineTo(0.655, -0.036), g.lineTo(0.55, -0.026), g.bezierCurveTo(0.48, -0.018, 0.42, -0.022, 0.36, -0.008), g.bezierCurveTo(0.25, 0.018, 0.18, 0.08, 0.02, 0.085), g.bezierCurveTo(-0.14, 0.088, -0.28, 0.045, -0.36, 0.012), g.lineTo(-0.53, 0.018), g.lineTo(-0.44, -0.012), g.closePath(), g.fill();
  wing(0, 1), g.restore();
}

/** 안족. 줄을 받치는 나무, 기러기발. (x, y)는 줄이 얹히는 꼭대기 */
export function anjok(g, x, y, s, { color = INK, line = null } = {}) {
  g.save(), g.translate(x, y), g.scale(s, s), g.fillStyle = color, g.beginPath(), g.moveTo(-0.1, -0.04), g.lineTo(0, 0.06), g.lineTo(0.1, -0.04), g.bezierCurveTo(0.1, 0.3, 0.17, 0.46, 0.34, 0.62), g.bezierCurveTo(0.48, 0.75, 0.56, 0.88, 0.62, 1.1), g.lineTo(0.38, 1.1), g.bezierCurveTo(0.32, 0.88, 0.2, 0.74, 0, 0.73), g.bezierCurveTo(-0.2, 0.74, -0.32, 0.88, -0.38, 1.1), g.lineTo(-0.62, 1.1), g.bezierCurveTo(-0.56, 0.88, -0.48, 0.75, -0.34, 0.62), g.bezierCurveTo(-0.17, 0.46, -0.1, 0.3, -0.1, -0.04), g.closePath(), g.fill(); if (line) g.strokeStyle = line, g.lineWidth = 1 / s, g.stroke(); g.restore();
}

/** 장구 한 타. 동그라미가 궁편, 막대가 채편이고 덩은 둘 다다. (x, y)는 칸의 가운데, r 은 가장 센 타의 반 높이 */
export function janggu(g, x, y, r, n, { color = INK } = {}) {
  const k = r * (0.5 + 0.5 * (n.v ?? 0.8)), p = n.p, low = p === '덩' || p === '쿵'; g.save(), g.strokeStyle = g.fillStyle = color, g.lineWidth = Math.max(1.8, k * 0.22);
  if (low) g.beginPath(), g.arc(x, y, k * 0.62, 0, 7), p === '덩' ? g.fill() : g.stroke();
  if (p === '덩') g.fillRect(x + k * 0.86, y - k, g.lineWidth, k * 2);
  if (!low) { const h = k * (p === '더' ? 0.6 : 1), w = g.lineWidth; g.fillRect(x - w / 2, y - h, w, h * 2); if (p === '기덕') g.fillRect(x - w * 2.4, y - h * 0.5, w * 0.8, h); if (p === '더러러러') for (const j of [1, 2, 3]) g.fillRect(x + w * 1.7 * j, y - h * (0.7 - j * 0.15), w * 0.7, h * (1.4 - j * 0.3)); }
  g.restore();
}

const shake = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v) - 0.5; };
/** 목판에 새긴 줄. 두께가 고르지 않고 끝이 조금 닳았다 */
export function ruled(g, x1, y1, x2, y2, w, color = INK) {
  const flat = Math.abs(x2 - x1) > Math.abs(y2 - y1), long = flat ? x2 - x1 : y2 - y1, n = Math.max(1, Math.round(Math.abs(long) / 46)), id = x1 * 0.37 + y1 * 1.31, side = (i, s) => { const u = i / n, d = s * (w / 2 + shake(id + i * 3.7 + s) * Math.min(0.9, w * 0.34)); return flat ? [x1 + long * u, y1 + d] : [x1 + d, y1 + long * u]; };
  g.fillStyle = color, g.beginPath(); for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](...side(i, -1)); for (let i = n; i >= 0; i--) g.lineTo(...side(i, 1)); g.closePath(), g.fill();
}
/** 캔버스에 쓸 글씨를 미리 부른다. 웹 글씨는 쓰이기 전에는 오지 않는다 */
export const loadFonts = () => Promise.all(['Song Myung', 'Hahmlet'].map((f) => document.fonts?.load?.(`20px '${f}'`, '도레미파솔라시청흥둥당동징땅지찡칭쫑쨍내고달맺풀장단가야금거문대해구북꽹박1234567890'))).catch(() => {});
