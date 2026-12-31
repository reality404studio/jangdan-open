// 골라 짓기 방. 장단, 토리, 악기를 카드로 고르면 규칙 안에서 곡이 되고, 음마다 시김새와 정도를 손으로 만진다.
import { ornaments12, bend, BLOW, RING, bodyOf, lifeOf } from '@jangdan/instruments';
import { $, el, options, toast, fit } from './dom.js';
import { JANGDAN, INSTS, ORN, solfa, stepsOf, stepSec, TORI, ladder, degree, faults } from '@jangdan/score';
import { BEATS, FORMS, hits, AIR, BANDS, MOODS, RICH, START, construct, dress, carry, giveWay } from '@jangdan/arranger';
import { arrange, beats, HEAD, ROW } from './draw.js';
import { openPages } from './pages.js';
import { INK, ink, janggu, RED } from './ink.js';
import * as roll from './roll.js';

const TABS = { jd: '장단', tori: '토리', inst: '악기', mel: '가락', orn: '시김새', feel: '손맛' };
const josa = (w, a, b) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b;
/** 장단 카드의 그림. 동그라미가 궁편, 막대가 채편, 클수록 세다 */
function beatMark(c, jd, form, jang, at = -1) {
  const w = c.clientWidth || 200, h = 44, g = fit(c, w, h), n = stepsOf(jd), cw = (w - 4) / n; g.clearRect(0, 0, w, h); for (const s of beats(jd)) g.fillStyle = ink(0.4), g.fillRect(2 + s * cw, 3, 1, h - 6); g.fillStyle = ink(0.4), g.fillRect(0, h - 2, w, 1);
  for (const q of hits(jd, form, jang)) janggu(g, 2 + (q.s + 0.5) * cw, h / 2 - 1, Math.max(7, Math.min(13, cw * 0.85)), q, { color: Math.floor(at) === Math.floor(q.s) ? RED : INK });
}

export function openMaker({ S, done, open, keep, player, bank, playing, go, nameNew, need, bake, undo, memo, headRow }) {
  let tab = TABS[memo.get('m-tab')] ? memo.get('m-tab') : 'jd', draft = null, who = '', note = null, pic = null, alone = 0;
  const song = () => S.song?.rule ? S.song : (draft ??= construct({ ...START, air: 1, dan: 1, seed: 7 }, { name: nameNew('신경 굿거리') }));
  const track = () => { const s = song(); return s.tracks.find((t) => t.id === who) ?? s.tracks.find((t) => t.inst === s.build.front) ?? s.tracks.find((t) => INSTS[t.inst].fam !== 'hit') ?? s.tracks[0]; };
  /** 보기로 떠 있던 곡을 진짜 곡으로. 그 전에 열려 있던 곡은 곡 목록에 그대로 있다 */
  function adopt() { if (S.song?.rule) return; const s = song(); draft = null, open(s), keep(); }
  const change = () => { done({ maker: true, heads: true }), show(); };
  /** 장단 카드에 그릴 장구 판. 지금 장단은 이 곡의 판, 다른 장단은 고르면 쓰게 될 새 판 */
  const verOf = (jd) => jd === song().jd ? song().build.jang ?? 1 : 4;
  /** 고른 것이 바뀌면 다시 짓는다. 손으로 고친 악기(hand)는 두고, 그 가락에 나머지를 맞춘다 */
  function build(set, { play = true, all = false } = {}) {
    adopt(); const s = S.song, was = { ...s.build, jd: s.jd, tori: s.mode, bars: s.bars, insts: [...new Set(s.tracks.filter((t) => !t.phrase).map((t) => t.inst))] }, next = { ...was, bpm: s.bpm, key: s.key, ...set }, base = 48 + s.key; if (set.seed || (set.bars && was.dan)) next.dan = 1; if (set.jd && set.jd !== was.jd && !set.bpm) next.bpm = JANGDAN[set.jd].bpm; if (all) for (const t of s.tracks) delete t.hand;
    const a = stepsOf(was.jd), b = stepsOf(next.jd), kept = {}; for (const t of s.tracks) if (t.hand && !t.phrase && next.insts.includes(t.inst)) { let l = t.notes; if (a !== b || was.bars !== next.bars) l = l.map((n) => ({ ...n, s: Math.floor(n.s / a) * b + n.s % a, off: n.s % a >= b || Math.floor(n.s / a) >= next.bars })).filter((n) => !n.off).map(({ off, ...n }) => ({ ...n, l: Math.min(n.l, b) })); if (next.tori !== was.tori && INSTS[t.inst].fam !== 'hit') l = dress(carry(l, was.tori, next.tori, base), { tori: next.tori, base, inst: t.inst, rich: next.rich, seed: next.seed, sec: 0.3, air: next.air, n: b }); kept[t.inst] = l; }
    const line = Object.entries(kept).find(([i]) => INSTS[i].fam !== 'hit' && !['geomungo', 'ajaeng'].includes(i)); const made = construct({ ...next, line: line?.[1], front: line?.[0] ?? next.front }, s); for (const t of made.tracks) if (kept[t.inst]) t.notes = kept[t.inst], t.hand = true; else delete t.hand; made.tracks.push(...s.tracks.filter((t) => t.phrase));
    delete made.build.line; if (!line) made.build.front = next.front; if (!s.named) made.name = nameNew(`${TORI[made.mode].name.replace('토리', '')} ${JANGDAN[made.jd].name}`, s.id); for (const k of ['named', 'room', 'wet', 'hum']) if (s[k] !== undefined) made[k] = s[k];
    const on = player.on; player.stop(), S.song = made, note = null; if (!made.tracks.some((t) => t.id === who)) who = ''; change(); if (Object.keys(kept).length && !all) toast('손으로 고친 악기는 그대로 두고 나머지를 맞췄어요'); if (play || on) start(0);
  }
  /** 틀기. only 를 주면 그 악기만 */
  async function start(from = 0, only) { clearTimeout(alone); if (!player.wake()) return; const s = song(), turn = start.turn = (start.turn ?? 0) + 1; await need(s); if (turn !== start.turn) return; player.play(only ? { ...s, tracks: s.tracks.map((t) => ({ ...t, solo: t.id === only, mute: false })) } : s, from), playing(), buttons(), spin(); if (only) alone = setTimeout(() => { player.stop(), playing(), buttons(); }, stepsOf(s.jd) * stepSec(s) * 4000 + 250); }
  function stop() { start.turn = (start.turn ?? 0) + 1, clearTimeout(alone), player.stop(), playing(), buttons(), paint(); }
  const spin = () => { if (S.room !== 'make') return; paint(true); if (player.on) requestAnimationFrame(spin); else buttons(); };
  const buttons = () => { $('m-play').textContent = player.on ? '멈춤' : '재생'; $('m-undo').disabled = !S.past.length; };

  // ---------------------------------------------------------------- 고르기
  /** 탭. 보이는 판만 바꾸고 곡과 재생은 건드리지 않는다 */
  function turn(k, focus) { tab = k, memo.put('m-tab', k), $('make').dataset.tab = k; for (const [id] of Object.entries(TABS)) { const b = $('mt-' + id), on = id === k; b.setAttribute('aria-selected', String(on)), b.tabIndex = on ? 0 : -1, $('step-' + id).hidden = !on; } if (focus) $('mt-' + k).focus(); marks(), paint(); if (pic && !player.on && note) roll.follow($('m-roll'), pic.m, note.s); }
  $('m-tabs').replaceChildren(...Object.entries(TABS).map(([k, name]) => el('button', { id: 'mt-' + k, role: 'tab', textContent: name, onclick: () => turn(k), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = Object.keys(TABS); turn(l[(l.indexOf(tab) + d + l.length) % l.length], true); } }))); for (const k of Object.keys(TABS)) $('mt-' + k).setAttribute('role', 'tab'), $('mt-' + k).setAttribute('aria-controls', 'step-' + k);
  const marks = () => { if (tab === 'jd') for (const c of $('m-jd').children) beatMark(c.querySelector('canvas'), c.dataset.k, 'gibon', verOf(c.dataset.k)); };
  const card = (on, title, small, click, ...kids) => { const b = el('button', { className: 'pick', ariaPressed: String(on), onclick: click }, el('b', { textContent: title }), el('small', { textContent: small }), ...kids); return b; };
  function show() {
    const s = song(), b = s.build; buttons(), $('m-name').value = s.name;
    $('m-jd').replaceChildren(...Object.keys(BEATS).map((k) => { const c = el('canvas'), one = card(s.jd === k, JANGDAN[k].name, `${BEATS[k].feel}`, () => build({ jd: k }), c); one.dataset.k = k; return one; })), requestAnimationFrame(marks);
    $('m-form').replaceChildren(...Object.entries(FORMS).map(([k, [name, say]]) => el('button', { textContent: name, title: say, ariaPressed: String((b.form ?? 'gibon') === k), onclick: () => build({ form: k }, { play: player.on }) })));
    $('m-bpm').value = s.bpm, $('m-bpm-out').textContent = s.bpm;
    $('m-tori').replaceChildren(...Object.entries(TORI).map(([k, t]) => card(s.mode === k, t.name, `${t.where}, ${t.feel}`, () => build({ tori: k }), el('small', { className: 'who', textContent: t.tag }), el('span', { className: 'notes' }, ...t.set.map((d) => el('i', { textContent: solfa(60 + d, 60), className: d === t.home ? 'home' : t.say[d] === 'gulg' ? 'shake' : t.say[d] === 'kkeok' || t.say[d] === 'toe' ? 'fall' : t.pass?.[d] ? 'thin' : '' }))))));
    $('m-band').replaceChildren(...Object.entries(BANDS).map(([k, x]) => card(b.insts.length === x.insts.length && x.insts.every((i) => b.insts.includes(i)), x.name, x.say, () => { who = '', build({ insts: x.insts, front: undefined }); })));
    $('m-insts').replaceChildren(...Object.entries(INSTS).map(([k, i]) => { const on = b.insts.includes(k), real = bank.has(k), c = el('button', { ariaPressed: String(on), onclick: () => { const l = on ? b.insts.filter((x) => x !== k) : Object.keys(INSTS).filter((x) => x === k || b.insts.includes(x)); if (!l.length) return toast('악기는 하나 이상 있어야 해요'); build({ insts: l }, { play: player.on }); } }, i.name, el('small', { textContent: real ? '녹음' : bank.coming.has(k) ? '불러오는 중' : '임시', className: real ? 'real' : '' })); c.style.setProperty('--c', i.color); return c; }));
    $('m-air').replaceChildren(...[1, 0].map((k) => el('button', { textContent: AIR[k][0], title: AIR[k][1], ariaPressed: String((b.air ? 1 : 0) === k), onclick: () => build({ air: k }) }))), $('m-air-say').textContent = AIR[b.air ? 1 : 0][1];
    $('m-mood').replaceChildren(...Object.entries(MOODS).map(([k, [name, say]]) => el('button', { textContent: name, title: say, ariaPressed: String(b.mood === k), onclick: () => build({ mood: k }) }))), $('m-mood-say').textContent = MOODS[b.mood][1];
    $('m-bars').replaceChildren(...[8, 16, 24, 32].map((n) => el('button', { textContent: `${n}장단`, ariaPressed: String(s.bars === n), onclick: () => build({ bars: n }, { play: player.on }) })));
    const heads = s.tracks.filter((t) => INSTS[t.inst].fam !== 'hit'); options($('m-front'), [['', '번갈아 가며'], ...heads.filter((t) => t.inst !== 'ajaeng').map((t) => [t.inst, INSTS[t.inst].name])], b.front ?? '');
    $('m-rich').replaceChildren(...Object.entries(RICH).map(([k, name]) => el('button', { textContent: name, ariaPressed: String(b.rich === Number(k)), onclick: () => { adopt(); const q = S.song; q.build.rich = Number(k); for (const t of q.tracks) if (INSTS[t.inst].fam !== 'hit') dress(t.notes, { tori: q.mode, base: 48 + q.key, inst: t.inst, rich: Number(k), seed: q.build.seed, sec: stepSec(q), air: q.build.air, n: stepsOf(q.jd) }); change(); if (!player.on) start(0); } })));
    hand(), turn(tab);
  }
  // ---------------------------------------------------------------- 가락 그림과 손맛
  const slide = (label, value, { min = 0, max = 2, step = 0.05, say } = {}, set) => { const out = el('output', { textContent: say(value) }), i = el('input', { type: 'range', min, max, step, value, oninput: (e) => { out.textContent = say(Number(e.target.value)); }, onchange: (e) => { adopt(), set(Number(e.target.value)), done({ maker: true }), taste(), paint(); } }); return el('label', { className: 'knob' }, el('span', { textContent: label }), i, out); };
  const pct = (v) => v < 0.04 ? '없음' : `${Math.round(v * 100)}%`;
  /** 만진 것을 바로 들려준다: 고른 음, 없으면 그 시김새가 든 첫 장단 */
  let tasting; function taste() { if (player.on || !note) return; clearTimeout(tasting), tasting = setTimeout(async () => { const s = song(), t = track(), k = stepsOf(s.jd); await need(s); if (!player.on) player.play({ ...s, tracks: [{ ...t, solo: false, mute: false }] }, Math.max(0, note.s - 1)), clearTimeout(alone), alone = setTimeout(stop, (Math.min(k, note.l + 2.5)) * stepSec(s) * 1000 + 250), playing(), buttons(), spin(); }, 120); }
  /** 치는 악기의 손잡이를 놓으면 두 번 쳐서 들려준다 */
  function thump() { if (player.on) return; const s = song(), t = track(), k = INSTS[t.inst].strokes;
    if (t.inst === 'janggu' && bodyOf(s, t) > 0) { player.taste({ inst: 'janggu', beats: [[0, '덩', 1], [0.42, '더', 0.4], [0.84, '덕', 0.62], [1.26, '쿵', 0.88], [1.68, '더', 0.36], [2.1, '덩', 0.95]].map(([t, p, v], i) => ({ t, p, v, vel: v, turn: i, shift: 0, dur: 0.42, ...(i === 5 && { shut: 0.09 }) })), dur: 2.6, tail: 1.6, first: true, room: 1.26, body: bodyOf(s, t), spread: t.str ?? 1, bal: t.bal ?? 0, knit: t.knit ?? 1, cut: t.cut ?? 1, kind: t.kind ?? 'pung', ring: 0.4, tone: t.tone ?? 0.5 }, t.id); return; } // 세게, 여리게가 섞인 한 토막
    for (const [i, p] of (t.inst === 'janggu' ? ['쿵', '덕'] : [k[0], k[2]]).entries()) setTimeout(() => player.taste({ inst: t.inst, p, vel: 0.8, dur: 1, body: bodyOf(s, t) }, t.id), i * 900); }
  /** 가야금이나 거문고의 결을 바꾸면 그 악기의 가락만 새로 짓는다. 다른 악기와 가락의 뼈대는 그대로다 */
  function regrain(set) {
    adopt(); const s = S.song, t = track(); s.build = { ...s.build, ...set }; const led = s.tracks.find((x) => x.hand && x !== t && !x.phrase && INSTS[x.inst].fam !== 'hit' && !['geomungo', 'ajaeng'].includes(x.inst));
    const made = construct({ ...s.build, bpm: s.bpm, ...(led && { line: led.notes, front: led.inst }) }, { ...s, tracks: [] }).tracks.find((x) => x.inst === t.inst); if (made) t.notes = made.notes, delete t.hand; note = null, change(); hand(); if (!player.on) start(0);
  }
  function hand() {
    const s = song(), t = track(), inst = INSTS[t.inst], hit = inst.fam === 'hit'; who = t.id; if (note && !t.notes.includes(note)) note = null;
    $('m-who').replaceChildren(...s.tracks.map((x) => { const b = el('button', { textContent: INSTS[x.inst].name, ariaPressed: String(x.id === t.id), onclick: () => { who = x.id, note = null, hand(); } }); b.style.setProperty('--c', INSTS[x.inst].color); return b; }));
    const set = (o) => (v) => { const q = track(); q.sik = { ...q.sik, [o]: v }; }, count = (o) => t.notes.filter((n) => n.o === o).length, knobs = [], feel = [];
    if (t.inst === 'janggu' && bodyOf(s, t) > 0) feel.push(el('div', { className: 'trio', role: 'group', ariaLabel: '장구 종류' }, ...[['pung', '풍물 장구', '채가 앞서고 짧게 끊겨요'], ['jeong', '정악 장구', '궁편이 크고 낮게 울려요']].map(([k, name, say]) => el('button', { textContent: name, title: say, ariaPressed: String((t.kind ?? 'pung') === k), onclick: () => { adopt(), track().kind = k, done({ maker: true }), thump(), hand(); } }))));
    if (hit) feel.push(slide('여운', bodyOf(s, t), { max: 3, say: pct }, (v) => { track().body = v, thump(); }), slide('강약 차이', t.str ?? 1, { max: 2, say: pct }, (v) => { track().str = v, t.inst === 'janggu' && thump(); }), ...(t.inst === 'janggu' && bodyOf(s, t) > 0 ? [slide('맺고 끊기', t.cut ?? 1, { max: 1.5, say: pct }, (v) => { track().cut = v, thump(); }), slide('겹울림', t.knit ?? 1, { max: 2.5, say: pct }, (v) => { track().knit = v, thump(); })] : []), slide('궁편과 채편', t.bal ?? 0, { min: -1, max: 1, say: (v) => v < -0.04 ? `궁편 ${Math.round(-v * 100)}` : v > 0.04 ? `채편 ${Math.round(v * 100)}` : '고르게' }, (v) => { track().bal = v; }));
    else {
      for (const [k, o] of Object.entries(ORN)) if (k && !o.old && (!o.fam || o.fam === inst.fam) && !(k === 'kku' && inst.fam === 'pluck')) { const n = count(k); knobs.push(slide(`${o.name}${n ? ` ${n}곳` : ''}`, t.sik?.[k] ?? 1, { say: pct }, set(k))); }
      if (t.inst === 'gayageum' && !t.phrase && bank.gaya12) {
        feel.push(el('div', { className: 'trio', role: 'group', ariaLabel: '가야금 소리' },
          ...[[true, '산조 12현'], [false, '기존 소리']].map(([on, name]) => el('button', {
            textContent: name, ariaPressed: String(!!t.sanjo12 === on),
            onclick: () => {
              adopt();
              const g = track();
              g.sanjo12 = on;
              if (on && ['jeongak','s25'].includes(g.tune)) g.tune = 'sanjo';
              done({ maker: true, heads: true }); hand(); taste();
            }
          }))));
      }
      if (t.inst === 'daegeum') feel.push(slide('변화구', lifeOf(s, t), { max: 2, say: pct }, (v) => { track().life = v; }));
      if (t.inst === 'haegeum' && !s.build?.air) { const own = (s.build?.hae ?? 'plain') === 'sanjo'; feel.push(el('div', { className: 'trio', role: 'group', ariaLabel: '해금 결' }, ...[['sanjo', '산조 결', '긴 음을 끌고 숨을 비워요'], ['plain', '담백한 결', '가락을 그대로 이어요']].map(([k, name, say]) => el('button', { textContent: name, title: say, ariaPressed: String(own === (k === 'sanjo')), onclick: () => regrain({ hae: k }) }))), slide('애끓는 맛', lifeOf(s, t), { max: 2, say: pct }, (v) => { track().life = v; }), slide('끝 여운', t.linger ?? 1, { max: 2, say: pct }, (v) => { track().linger = v; })); }
      if (t.inst === 'haegeum' && s.build?.air) feel.push(slide('애끓는 맛', lifeOf(s, t), { max: 2, say: pct }, (v) => { track().life = v; }), slide('끝 여운', t.linger ?? 1, { max: 2, say: pct }, (v) => { track().linger = v; }));
      if (inst.fam !== 'pluck') feel.push(slide('저절로 떨림', t.shake ?? BLOW[inst.fam].shake, { say: pct }, (v) => { track().shake = v; }), slide(inst.fam === 'wind' ? '숨소리' : '활 마찰', t.wind ?? 0, { max: 2.5, say: pct }, (v) => { track().wind = v; })); else { if (t.inst === 'gayageum' && !s.build?.air) feel.push(el('div', { className: 'trio', role: 'group', ariaLabel: '가야금 결' }, ...[['sanjo', '산조 결', '굵은 음 사이를 잔 음이 이어요'], ['plain', '담백한 결', '큰 박의 음만 짚어요']].map(([k, name, say]) => el('button', { textContent: name, title: say, ariaPressed: String((s.build?.gaya ?? 'plain') === k), onclick: () => regrain({ gaya: k }) }))), ...((s.build?.gaya ?? 'plain') === 'sanjo' ? [slide('잔 음', s.build.fine ?? 1, { max: 2, say: pct }, (v) => regrain({ fine: v }))] : [])); if (t.inst === 'geomungo' && !s.build?.air) { const own = (s.build?.geo ?? 'plain') === 'sanjo', hits = t.notes.filter((n) => n.k > 0).length; feel.push(el('div', { className: 'trio', role: 'group', ariaLabel: '거문고 결' }, ...[['sanjo', '산조 결', '술대가 큰 박을 딱딱 짚어요'], ['plain', '담백한 결', '낮은 줄로 받치기만 해요']].map(([k, name, say]) => el('button', { textContent: name, title: say, ariaPressed: String(own === (k === 'sanjo')), onclick: () => regrain({ geo: k }) }))), ...(own ? [slide('잔 음', s.build.geoFine ?? 1, { max: 2, say: pct }, (v) => regrain({ geoFine: v }))] : []), ...(hits ? [slide(`딱 소리 ${hits}곳`, t.tak ?? 1, { max: 2.5, say: pct }, (v) => { track().tak = v; if (!player.on) player.taste({ inst: 'geomungo', p: t.notes.find((n) => n.k > 0).p, dur: 0.7, vel: 0.95, tak: v, ring: 0.6 }, t.id); }), el('p', { className: 'hint', textContent: "음 위의 작은 세모가 술대가 '딱' 치는 자리예요." })] : [])); }
        feel.push(slide('여운', t.ring ?? RING.pluck, { min: 0.1, max: 1.6, say: (v) => `${v.toFixed(1)}초` }, (v) => { track().ring = v; })); }
    }
    feel.push(slide('크기', t.vol, { max: 1.4, step: 0.01, say: pct }, (v) => { track().vol = v, player.tune(song()); }), slide('손맛(고르지 않음)', s.hum ?? 0.5, { max: 1, say: pct }, (v) => { S.song.hum = v; }));
    $('m-knobs').replaceChildren(...knobs), $('m-feel').replaceChildren(...feel), heads(), $('m-again').textContent = `${inst.name}만 다시 짓기`, $('m-again').hidden = false, $('m-hand').textContent = t.hand ? `${inst.name}${josa(inst.name, '은', '는')} 손으로 고친 가락이라, 다른 것을 바꿔도 그대로 있어요.` : ''; picked(), paint();
  }
  /** 고른 음의 시김새 판 */
  function picked() {
    const t = track(), s = song(), hit = INSTS[t.inst].fam === 'hit', box = $('m-note'); if (!note) { box.replaceChildren(el('p', { className: 'hint', textContent: hit ? '위의 피아노 롤에서 타점을 누르면 구음과 세기를 바꿀 수 있어요.' : '위의 피아노 롤에서 음을 누르면 그 음의 시김새와 정도를 바꿀 수 있어요.' })); return; }
    const touch = (f) => { adopt(); f(), track().hand = true, done({ maker: true }), hand(), taste(); };
    if (hit) return box.replaceChildren(el('div', { className: 'chips' }, ...INSTS[t.inst].strokes.map((p) => el('button', { textContent: p, ariaPressed: String(note.p === p), onclick: () => touch(() => { note.p = p; }) }))), slide('세기', note.v ?? 0.8, { min: 0.1, max: 1, step: 0.01, say: pct }, (v) => { note.v = v, track().hand = true; }), el('div', { className: 'chips' }, el('button', { textContent: '이 타 빼기', onclick: () => touch(() => { t.notes = t.notes.filter((n) => n !== note), note = null; }) })));
    const base = 48 + s.key, rungs = ladder(s.mode, base, INSTS[t.inst].lo, INSTS[t.inst].hi), at = rungs.reduce((a, p, i) => Math.abs(p - note.p) < Math.abs(rungs[a] - note.p) ? i : a, 0), move = (d) => touch(() => { const p = d > 0 ? rungs.find((x) => x > note.p) : rungs.findLast((x) => x < note.p); if (p === undefined) return; const old = note.p; note.p = p; if (faults(s.mode, base, t.notes).some((f) => f.why.startsWith('솔라솔미') && Math.abs(f.n.s - note.s) < 8)) { const q = d > 0 ? rungs.find((x) => x > p) : rungs.findLast((x) => x < p); note.p = q ?? old, toast('솔라솔미 꼴이 되는 자리라 한 칸 더 옮겼어요'); } });
    box.replaceChildren(el('div', { className: 'chips' }, el('b', { textContent: solfa(note.p, s.key) }), el('button', { textContent: '높게', onclick: () => move(1), disabled: at >= rungs.length - 1 }), el('button', { textContent: '낮게', onclick: () => move(-1), disabled: at <= 0 }), el('button', { textContent: '이 음 빼기', onclick: () => touch(() => { const i = t.notes.indexOf(note); if (i > 0 && t.notes[i - 1].s + t.notes[i - 1].l >= note.s - 0.01) t.notes[i - 1].l += note.l; t.notes = t.notes.filter((n) => n !== note), note = null; }) })),
      el('div', { className: 'chips' }, ...Object.entries(ornaments12(ORN, s, t, bank.gaya12)).filter(([k, o]) => !o.old && (!o.fam || o.fam === INSTS[t.inst].fam) && !(k === 'kku' && INSTS[t.inst].fam === 'pluck')).map(([k, o]) => el('button', { textContent: o.name, title: o.say ?? '', ariaPressed: String((note.o ?? '') === k), onclick: () => touch(() => { if (k) note.o = k, note.d ??= 1; else delete note.o, delete note.d; note.hand = true, delete note.b; }) }))),
      ...(t.inst === 'geomungo' && t.notes.some((n) => n.k !== undefined) ? [el('div', { className: 'chips' }, el('button', { textContent: "술대로 '딱'", title: '술대가 줄을 지나 판까지 쳐요', ariaPressed: String(note.k > 0), onclick: () => touch(() => { note.k = note.k > 0 ? 0 : 1; }) }))] : []),
      ...(note.o && note.o !== 'pair' ? [slide('정도', note.d ?? 1, { min: 0.1, max: 2, say: pct }, (v) => { note.d = v, note.hand = true, track().hand = true; })] : []), slide('세기', note.v ?? 0.8, { min: 0.1, max: 1, step: 0.01, say: pct }, (v) => { note.v = v, track().hand = true; }));
  }
  /** 모든 악기 보기. 악기마다 한 줄, 장단마다 한 칸 */
  function overview() {
    const s = song(), box = $('m-lanes'), view = box.clientWidth; if (!view) return; const W = Math.max(view, s.bars * 44), H = HEAD + s.tracks.length * ROW, c = $('m-all'), at = player.on ? player.at() : -1; c.style.width = `${W}px`, arrange(fit(c, W, H), W, H, s, { sel: { track: track().id, bar: S.sel.bar }, at });
    if (at >= 0 && W > view) { const x = at / (s.bars * stepsOf(s.jd)) * W; if (x < box.scrollLeft || x > box.scrollLeft + view * 0.85) box.scrollLeft = Math.max(0, x - 20); }
  }
  function heads() { const s = song(); $('m-heads').replaceChildren(...s.tracks.map((t) => headRow(t, { on: t.id === track().id, pick: () => { who = t.id, note = null, hand(); }, before: adopt, fix: () => { done({ maker: true }), hand(); } }))); }
  /** 이 악기의 이 장단을 크게 본다 */
  function enter(bar) { pages.set('one'); if (pic && !player.on) $('m-roll').scrollLeft = Math.max(0, bar * pic.m.bw - 40); }
  const pages = openPages({ box: $('m-pages'), bar: $('m-view'), first: 'one', memo, paint: () => { say(), paint(player.on); } }), say = () => { $('m-say').textContent = pages.on === 'all' ? '칸을 누르면 고르고, 한 번 더 누르면 그 악기만 크게 봐요. 옆으로 밀어도 넘어가요.' : '음을 누르면 고칠 수 있어요. 밝은 줄이 이 토리의 음이고, 붉은 줄은 맺는 음이에요.'; };
  $('m-all').onclick = (e) => { const s = song(), r = $('m-all').getBoundingClientRect(), bar = Math.max(0, Math.min(s.bars - 1, Math.floor((e.clientX - r.left) / r.width * s.bars))), t = s.tracks[Math.floor((e.clientY - r.top - HEAD) / ROW)]; if (!t) return; const again = t === track() && bar === S.sel.bar; S.sel.bar = bar; if (again) return enter(bar); who = t.id, note = null, hand(); };
  function paint(live) {
    if (pages.shows('all')) overview();
    const s = song(), t = track(), box = $('m-roll'), view = box.clientWidth; if (!view) return; const hit = INSTS[t.inst].fam === 'hit', drum = s.tracks.find((x) => x.inst === 'janggu'), m = roll.layout({ jd: s.jd, bars: s.bars, inst: t.inst, notes: t.notes.filter((n) => hit || typeof n.p === 'number'), drum: hit ? [] : drum?.notes, view }), at = player.on ? player.at() : -1, part = live && pic?.m.W === m.W && pic.m.H === m.H; // 흐르는 동안은 보이는 데만 다시 그린다
    pic = { m, drum }, $('look').style.width = `${m.W}px`; const g = fit($('look'), m.W, m.H), o = { key: s.key, tori: s.mode, dan: s.build?.dan }; if (live && at >= 0) roll.follow(box, m, at);
    roll.draw(g, m, { ...o, at, sel: note, sec: stepSec(s), sik: t.sik, ...(part && { from: Math.max(0, box.scrollLeft - 20), till: Math.min(m.W, box.scrollLeft + view + 20) }) }); if (!part) roll.names($('look-names'), m, o);
    if (live && tab === 'jd') for (const c of $('m-jd').children) if (c.dataset.k === s.jd) beatMark(c.querySelector('canvas'), s.jd, 'gibon', verOf(s.jd), at >= 0 ? at % m.n : -1);
  }
  $('look').onclick = (e) => {
    if (!pic) return; const { m, drum } = pic, r = $('look').getBoundingClientRect(), x = (e.clientX - r.left) * m.W / r.width, y = e.clientY - r.top, u = roll.under(m, x, y); S.sel.bar = u.bar; if (u.drum && drum) { who = drum.id, note = null, hand(); return; }
    let best = null, top = 26; for (const q of m.notes) { const d = Math.hypot(roll.xOf(m, Math.max(0, q.s - u.s, u.s - q.s - (m.hit ? 1 : q.l))), Math.abs(m.yOf(q.p) - y) * 0.7); if (d < top) top = d, best = q; }
    note = best; if (note && ['jd', 'tori', 'inst'].includes(tab)) turn('orn'); hand(), taste();
  };

  // ---------------------------------------------------------------- 단추
  $('m-play').onclick = () => { if (player.on) return stop(); adopt(), start(note ? Math.floor(note.s / stepsOf(song().jd)) * stepsOf(song().jd) : 0); };
  $('m-dice').onclick = () => build({ seed: Math.floor(Math.random() * 1e9) });
  $('m-again').onclick = () => { adopt(); const t = track(), s = S.song, i = t.inst, made = construct({ ...s.build, bpm: s.bpm, seed: Math.floor(Math.random() * 1e9), ...(INSTS[i].fam !== 'hit' && s.tracks.some((x) => x !== t && x.hand) ? {} : {}) }, s).tracks.find((x) => x.inst === i); t.notes = s.build.air && INSTS[i].fam !== 'hit' ? giveWay(made.notes, s.tracks.filter((x) => x !== t && INSTS[x.inst].fam !== 'hit').flatMap((x) => x.notes), stepSec(s)) : made.notes, t.hand = true, note = null, change(); start(0); };
  $('m-undo').onclick = () => { note = null, undo(); };
  $('m-drum').onclick = () => { adopt(); const s = song(), t = s.tracks.find((x) => x.inst === 'janggu'); if (!t) return toast('지금 악기에 장구가 없어요'); start(0, t.id); };
  $('m-bpm').oninput = (e) => { $('m-bpm-out').textContent = e.target.value; }, $('m-bpm').onchange = (e) => { adopt(), S.song.bpm = Number(e.target.value), change(); };
  $('m-front').onchange = (e) => build({ front: e.target.value || undefined }, { play: player.on });
  $('m-name').onchange = (e) => { adopt(), S.song.name = e.target.value.trim() || S.song.name, S.song.named = true, change(); };
  $('m-new').onclick = () => { player.stop(), playing(); draft = construct({ ...song().build, air: song().build.air ?? 1, dan: 1, seed: Math.floor(Math.random() * 1e9) }, { name: '' }), draft.name = nameNew(`${TORI[draft.mode].name.replace('토리', '')} ${JANGDAN[draft.jd].name}`), who = '', note = null; const s = draft; draft = null, open(s), keep(), show(), toast('새 곡을 지었어요. 앞의 곡은 곡 목록에 있어요'); };
  $('m-edit').onclick = () => { adopt(), S.sel.track = track().id, go('song', 'grid'); }, $('m-bake').onclick = () => { adopt(), stop(), bake(); };
  /** 토리, 그 토리에 어울리는 장단, 악기, 가락을 모두 주사위로 정해 새 곡을 짓는다. 규칙은 그대로 지킨다 */
  function surprise() { const pick = (l) => l[Math.floor(Math.random() * l.length)], tori = pick(Object.keys(TORI)), jd = pick(TORI[tori].best), band = pick(Object.keys(BANDS)); player.stop(), playing(), who = '', note = null, draft = null; const s = construct({ ...START, air: 1, dan: 1, tori, jd, band, insts: BANDS[band].insts, seed: Math.floor(Math.random() * 1e9) }, { name: nameNew(`${TORI[tori].name.replace('토리', '')} ${JANGDAN[jd].name}`) }); open(s), keep(), show(), start(0); }
  $('m-any').onclick = surprise;
  return { show() { pages.sync(), say(), show(); }, paint, stop, surprise, reset() { note = null; } };
}
