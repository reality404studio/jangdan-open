// 첫 장. 처음 온 사람에게 무엇을 하는 곳인지 보여 준다. 위에는 기러기가 내려앉아 줄을 받치는 가야금, 아래에는 작은 별이 국악이 되는 과정(여기서 정말로 편곡한 것이다).
import { $, el, fit, toast } from './dom.js';
import { TUNES, JANGDAN, stepsOf, stepSec, TORI } from '@jangdan/score';
import { STAR, readSol, arrange, plain, beatAt, toStep } from '@jangdan/arranger';
import { INK, RED, LIGHT, DISPLAY, ink, goose, anjok, ruled } from './ink.js';
import { flock } from './flock.js';
import * as roll from './roll.js';

/** 편곡 하나를 피아노 롤에 놓을 음으로. 원곡에 없던 음은 add, 토리에 없어 옮긴 음은 was 에 원래 높이 */
export function sheetOf(a, tune) {
  const end = a.once * stepsOf(a.jd), t = a.song.tracks.find((x) => x.inst === a.lead[0]), near = (n) => (x) => Math.abs(x - n.s) < 0.02, shifted = tune.notes.flatMap((o, j) => a.ps[j] !== o.p ? [{ s: toStep(o.t, a.jd), by: o.p - a.ps[j] }] : []), before = (n) => n.s < end;
  return { inst: t.inst, sik: t.sik, notes: t.notes.filter(before).map((n) => { const x = a.line.find((q) => near(n)(q.s)), o = shifted.find((q) => near(n)(q.s)); return { ...n, add: !x || !!x.add, ...(o && { was: n.p + o.by }) }; }), drum: (a.song.tracks.find((x) => x.inst === 'janggu')?.notes ?? []).filter(before) };
}
/** 편곡 하나를 상자(음이름 캔버스와 넘기는 판)에 그린다 */
export function paintSheet(box, a, sheet, at, tall) {
  const [names, pan] = box.children, view = pan.clientWidth, c = pan.firstElementChild; if (!view) return; const m = roll.layout({ jd: a.jd, bars: a.once, ...sheet, view, tall }), o = { key: a.song.key, tori: a.tori }; c.style.width = `${m.W}px`; const s = at >= 0 ? at % (a.once * m.n) : -1; roll.draw(fit(c, m.W, m.H), m, { ...o, at: s, sec: stepSec(a.song), sik: sheet.sik, phase: false }), roll.names(names, m, o); if (s >= 0) roll.follow(pan, m, s);
}

const VOICE = [...'청흥둥당동징땅지찡칭쫑쨍'], N = 12, COME = 1.5, GONE = 1.7, BACK = 1.5;
const ease = (u) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
export function openHome({ player, here, go, surprise, still }) {
  const c = $('h-geese'), birds = Array.from({ length: N }, () => ({ up: -99, hum: -99 })); let born = 0, raf = 0, now = '', demo = null, last = -1;
  const sec = () => performance.now() / 1000;
  // ---------------------------------------------------------------- 기러기와 줄
  const place = (i, w, h) => { const pad = Math.min(46, w * 0.07); return [pad + i * (w - pad * 2) / (N - 1), (h - 32) * (0.82 - 0.44 * i / (N - 1))]; };
  /** 기러기 한 마리의 지금: 앉아 있으면 sit 1, 날고 있으면 자리와 날갯짓 */
  function where(i, t, w, h) {
    const [x, y] = place(i, w, h), size = Math.min(74, w * 0.105, h * 0.19); if (still) return { x, y, sit: 1, size };
    const land = (u, from) => { const k = ease(u); return { x: from[0] + (x - from[0]) * k, y: from[1] + (y - from[1]) * k - Math.sin(Math.PI * k) * h * 0.05, sit: Math.max(0, (u - 0.86) / 0.14), size, flap: Math.cos(t * 11 + i) * (1 - k * 0.3), tilt: 0.1 + 0.12 * k }; };
    const e = t - born - i * 0.09; if (e < COME) return land(Math.max(0, e / COME), [x - w * 0.62, y - h * 0.5]);
    const u = t - birds[i].up; if (u < GONE) { const k = u / GONE; return { x: x + w * 0.75 * k ** 1.5, y: y - h * 0.95 * k ** 1.15, sit: 0, size: size * (1 - 0.35 * k), flap: Math.cos(u * 15), tilt: -0.42 + 0.12 * k }; } if (u < GONE + BACK) return land((u - GONE) / BACK, [x - w * 0.7, y - h * 0.6]);
    return { x, y, sit: 1, size };
  }
  function sky(t) {
    const w = c.clientWidth, h = c.clientHeight || 361; if (!w) return; const k = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) c.width = Math.round(w * k), c.height = Math.round(h * k); g.setTransform(k, 0, 0, k, 0, 0), g.clearRect(0, 0, w, h); const end = h - 32; g.textAlign = 'center', g.textBaseline = 'middle';
    const all = birds.map((_, i) => where(i, t, w, h));
    for (let i = 0; i < 7; i++) { const z = Math.min(46, w * 0.066), u = still ? 0.3 : ((t - born) / 46 + 0.27) % 1, x = u * (w + z * 11) - z * 2 - i * z * 1.22, y = h * (0.13 - 0.05 * u) + i * z * 0.36; goose(g, x, y, z, { flap: still ? [0.9, -0.4, 0.6][i % 3] : Math.cos((t - born) * 5.2 - i * 0.8), tilt: -0.06, color: ink(0.72) }); } // 먼 하늘을 건너는 떼. 줄 위의 안족과 같은 비스듬한 줄이다
    for (let i = 0; i < N; i++) { const [x, y] = place(i, w, h), a = t - birds[i].hum, wave = still || a > 2.6 ? 0 : Math.exp(-a * 1.7) * 7 * Math.sin(a * 60), hot = a < 0.5; g.strokeStyle = hot ? RED : INK, g.lineWidth = 2.5 - i * 0.13, g.beginPath(), g.moveTo(x, 0), g.quadraticCurveTo(x + wave * 2, y / 2, x, y), g.lineTo(x, end), g.stroke(); g.fillStyle = hot ? RED : INK, g.font = `17px ${DISPLAY}`, g.fillText(VOICE[i], x, h - 13); }
    ruled(g, 0, end, w, end, 3);
    for (const [i, b] of all.entries()) { if (b.sit > 0) g.globalAlpha = b.sit, anjok(g, b.x, b.y, b.size * 0.46, { color: INK, line: LIGHT }); if (b.sit < 1) g.globalAlpha = 1 - b.sit, goose(g, b.x, b.y, b.size * 1.15, { flap: b.flap, tilt: b.tilt, color: t - birds[i].hum < 0.5 ? RED : INK }); g.globalAlpha = 1; }
  }
  function pluck(i, v = 0.8) { const t = sec(); if (t - birds[i].hum < 0.09) return; birds[i].hum = t; if (t - birds[i].up > GONE + BACK) birds[i].up = t; player.taste({ inst: 'gayageum', p: 48 + TUNES.sanjo.at[i], dur: 1.3, vel: v }); wake(); }
  const string = (e) => { const r = c.getBoundingClientRect(), w = r.width, a = place(0, w, 1)[0], gap = (w - a * 2) / (N - 1); return Math.max(0, Math.min(N - 1, Math.round((e.clientX - r.left - a) / gap))); };
  c.onpointerdown = (e) => { last = string(e), pluck(last); try { c.setPointerCapture(e.pointerId); } catch { /* 괜찮다 */ } }, c.onpointermove = (e) => { if (last < 0) return; const i = string(e); if (i !== last) last = i, pluck(i, 0.65); }, c.onpointerup = c.onpointercancel = () => { last = -1; };

  // ---------------------------------------------------------------- 작은 별이 국악이 되기까지
  function build() {
    if (demo) return; const tune = readSol(STAR, 4), a = arrange(tune, { level: 1, seed: 1, name: '작은 별', air: 1 })[0]; demo = { tune, a, first: plain(tune), sheet: sheetOf(a, tune) };
    const cell = (name, value, say) => el('div', {}, el('h4', { textContent: name }), el('b', { textContent: value }), el('p', { textContent: say })), groups = JANGDAN[a.jd].groups;
    $('h-rules').replaceChildren(cell('장단', JANGDAN[a.jd].name, `한 장단이 ${groups.length}박이고, 한 박은 ${groups[0] === 3 ? '셋' : '둘'}으로 나뉘어요. 장구가 짚어 줘요.`), cell('토리', TORI[a.tori].name, `${TORI[a.tori].where} 민요의 말씨예요. ${TORI[a.tori].feel}. 이 토리에 없는 음은 가까운 음으로 옮겨요.`), cell('시김새와 여백', `${a.all}음 가운데 ${a.kept}음만`, '되풀이되는 음은 다시 내지 않고, 긴 음을 떨고 흘리며 여운으로 남겨요.'));
  }
  function play(k) {
    const s = k === '원곡' ? demo.first : demo.a.song, was = now && player.on ? (now === '원곡' ? player.at() / 2 : beatAt(player.at(), demo.a.jd)) : 0; if (!player.wake()) return toast('이 창에서는 소리를 낼 수 없어요');
    const beat = Math.floor(was) % Math.ceil(demo.tune.beats); now = k, player.play(s, k === '원곡' ? beat * 2 : toStep(beat, demo.a.jd)), buttons(), wake();
  }
  function stop() { now = '', player.stop(), buttons(), tick.drawn = false, wake(); }
  const buttons = () => { $('h-first').textContent = now === '원곡' ? '멈춤' : '원곡 듣기', $('h-made').textContent = now === '편곡' ? '멈춤' : '국악으로 듣기', $('h-play').textContent = now ? '멈춤' : '재생'; };
  $('h-first').onclick = () => now === '원곡' ? stop() : play('원곡'), $('h-made').onclick = () => now === '편곡' ? stop() : play('편곡'), $('h-play').onclick = () => now ? stop() : play('편곡'), $('h-bring').onclick = $('h-bring2').onclick = () => go('bring'), $('h-any').onclick = $('h-any2').onclick = () => surprise();
  function sheet() {
    if (!demo) return; const at = player.on && now ? player.at() : -1; flock($('h-tune'), 128, demo.tune, now === '원곡' && at >= 0 ? (at / 2) % Math.ceil(demo.tune.beats) : -1);
    paintSheet($('h-roll'), demo.a, demo.sheet, now === '편곡' ? at : -1, 310);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick() { raf = 0; if (!here()) return; const t = sec(), was = now; if (now && !player.on) now = '', buttons(); const seen = c.getBoundingClientRect().bottom > 0; if (seen) sky(t); if (now || was || !tick.drawn) sheet(), tick.drawn = true; if (now || (!still && seen)) wake(); }
  addEventListener('scroll', () => { if (here()) wake(); }, { passive: true });
  return { show() { now = '', build(), buttons(); if (!born) born = sec(); tick.drawn = false, wake(); }, paint() { tick.drawn = false, wake(); } };
}
