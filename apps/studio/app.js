// 국악기 작업실. 곡 짓기 방의 손놀림과 세 방 사이의 문.
import { open12, uses12, OPEN12, ornaments12, BLOW, bodyOf, ROOMS, Bank, Player } from '@jangdan/instruments';
import { JANGDAN, MODES, TUNES, INSTS, ORN, instName, stepsOf, stepSec, rowsOf, letter, newSong, newTrack, newId, into } from '@jangdan/score';
import { Shelf, memo } from './save.js';
import { tune, recast, carry, dress } from '@jangdan/arranger';
import * as draw from './draw.js';
import { keysOf, lay as layKeys, keyAt, canMove, startOf } from './keys.js';
import { $, el, options, toast, fit } from './dom.js';
import { openOven } from './oven.js';
import { openBank } from './shelf.js';
import { openMaker } from './maker.js';
import { openBring } from './bring.js';
import { openHome } from './home.js';
import { openPages } from './pages.js';
import * as rolls from './roll.js';
import { loadFonts } from './ink.js';

const bank = new Bank(), player = new Player(bank);
const songs = new Shelf('songs', (s) => { $('saved').textContent = s; });

const S = { song: null, sel: { track: '', bar: 0 }, note: null, brush: '', names: memo.get('names') ?? 'sol', pane: 'board', how: 'try', cur: 0, base: {}, clip: null, past: [], next: [], live: {}, room: 'song' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const track = () => S.song.tracks.find((t) => t.id === S.sel.track) ?? S.song.tracks[0];
const real = (inst) => (p) => bank.gaya12 && uses12(S.song, track()) ? OPEN12.includes(p) : bank.of(inst).some((z) => typeof p === 'string' ? z.p === p : z.kind === 'note' && Math.abs(z.m - p) < 0.5);
const rows = () => rowsOf(track(), S.song);

// ---------------------------------------------------------------- 고치기, 되돌리기, 저장
let before = '';
/** 골라 지은 곡을 손으로 고치면 그 악기에 표시해 둔다. 토리 밖의 음은 가장 가까운 토리 음으로 옮긴다 */
function byHand() { const was = Object.fromEntries((JSON.parse(before).tracks ?? []).map((t) => [t.id, JSON.stringify(t.notes)])), tori = MODES[S.song.mode].tori; for (const t of S.song.tracks) if (was[t.id] !== undefined && was[t.id] !== JSON.stringify(t.notes)) { t.hand = true; if (tori) for (const n of t.notes) if (typeof n.p === 'number') n.p = into(S.song.mode, 48 + S.song.key, n.p); } }
/** 곡을 고친 뒤 부른다 */
function done({ heads = false, maker = false } = {}) {
  if (S.song.rule && !maker) byHand(); const now = JSON.stringify(S.song);
  if (now !== before) { S.past.push(before), S.past.length > 80 && S.past.shift(), S.next = [], before = now, songs.set(S.song.id, S.song), listSongs(); }
  after(heads);
}
function after(heads) { if (S.room === 'make') { player.swap(S.song); return; } const who = track().id + track().inst; if (S.keysFor !== who) S.keysFor = who, placed = [], keyTools(), ready(); if (hear.on) clearTimeout(hear.t), hear.on = false, player.stop(), playing(); player.swap(S.song); if (heads) drawHeads(); tools(), paint(); }
function step(from, to) { if (!from.length) return; to.push(before), before = from.pop(), S.song = JSON.parse(before), S.note = null, placed = [], songs.set(S.song.id, S.song), show(); }
$('undo').onclick = () => step(S.past, S.next), $('redo').onclick = () => step(S.next, S.past);
function open(song, { keep = false } = {}) { const on = player.on; player.stop(); S.song = song, S.note = null, before = JSON.stringify(song), S.past = [], S.next = [], S.sel = { track: song.tracks[0]?.id, bar: keep ? Math.min(S.sel.bar, song.bars - 1) : 0 }, memo.put('last', song.id), show(), warm(); if (on && keep) player.play(song); }
/** 손으로 칠 악기의 소리를 미리 꺼내 둔다 */
function ready() { const t = track(), key = t.inst + bank.of(t.inst).length; if (S.room !== 'song' || ready.key === key || t.phrase) return; ready.key = key, bank.need(rows().filter((r) => typeof r.p === 'number' || INSTS[t.inst].fam === 'hit').map((r) => [t.inst, r.p, 0.8])); }
/** 쓰일 소리를 틈틈이 미리 지어 둔다 */
function warm() { clearTimeout(warm.t); const all = [...new Map(S.song.tracks.flatMap((t) => t.phrase ? [] : t.notes.map((n) => [t.inst + n.p, [t.inst, n.p]]))).values()]; const one = () => { const a = all.pop(); if (!a) { bank.need(S.song); return ready(); } bank.pick(...a, 0.8, 0), warm.t = setTimeout(one, 12); }; warm.t = setTimeout(one, 200); }
const find = id => songs.body(id);
function listSongs() {
  const mine = songs.list().map(({id, name}) => [id, name]);
  if (!mine.some(([id]) => id === S.song.id)) mine.push([S.song.id, S.song.name]);
  options($('which'), mine, S.song.id);
}
$('which').onchange = (e) => { const s = find(e.target.value); if (s) open(s); };
$('new-song').onclick = () => { open(newSong({ name: `새 곡 ${songs.list().length + 1}` })), songs.set(S.song.id, S.song), listSongs(), toast('빈 곡을 열었어요. 쓰던 곡은 곡 목록에 그대로 있어요'); };
/** 같은 이름이 있으면 번호를 붙인다 */
const nameNew = (name, but) => { const had = new Set(songs.list().filter((s) => s.id !== but).map((s) => s.name)); let n = name, i = 2; while (had.has(n)) n = `${name} ${i++}`; return n; };
$('copy-song').onclick = () => { const s = structuredClone(S.song); s.id = newId(), s.name += ' 둘째', open(s), songs.set(s.id, s), listSongs(), toast('베낀 곡을 열었어요'); };
let sure = 0;
$('drop-song').onclick = (e) => { if (Date.now() - sure > 4000) { sure = Date.now(), e.target.textContent = '한 번 더 누르면 지워요'; setTimeout(() => { e.target.textContent = '이 곡 지우기'; }, 4000); return; } sure = 0; const id = S.song.id; songs.drop(id), open(find(songs.list()[0]?.id) ?? newSong()), e.target.textContent = '이 곡 지우기'; };
songs.onchange = (id) => { if (id === S.song?.id) { const s = songs.body(id); if (s && JSON.stringify(s) !== before) open(s, { keep: true }), toast('다른 곳에서 고친 곡을 받아 왔어요'); } if (S.song) listSongs(); };

// ---------------------------------------------------------------- 곡 설정
options($('jd'), Object.entries(JANGDAN).map(([k, j]) => [k, j.name])), options($('room'), Object.entries(ROOMS).map(([k, r]) => [k, r.name])), options($('key'), Array.from({ length: 12 }, (_, i) => [i - 5, letter(60 + i - 5).slice(0, -1)])), options($('bars'), [1, 2, 4, 6, 8, 12, 16, 20, 24, 32].map((n) => [n, `${n}장단`]));
function show() {
  const s = S.song; options($('mode'), Object.entries(MODES).filter(([, m]) => !s.rule || m.tori).map(([k, m]) => [k, m.name])); $('name').value = s.name, $('jd').value = s.jd, $('bpm').value = s.bpm, $('bpm-out').textContent = s.bpm, $('mode').value = s.mode, $('key').value = s.key, $('room').value = s.room, $('wet').value = s.wet, $('hum').value = s.hum, $('mode-say').textContent = `${MODES[s.mode].name}: ${MODES[s.mode].say}.`;
  if (![...$('bars').options].some((o) => Number(o.value) === s.bars)) $('bars').append(el('option', { value: s.bars, textContent: `${s.bars}장단` })); $('bars').value = s.bars;
  if (!s.tracks.some((t) => t.id === S.sel.track)) S.sel.track = s.tracks[0]?.id;
  listSongs(), after(true); if (S.room === 'make') maker.show();
}
$('more-song').onclick = (e) => { const b = $('settings'); b.hidden = !b.hidden, e.target.setAttribute('aria-pressed', String(!b.hidden)); };
$('name').onchange = (e) => { S.song.name = e.target.value.trim() || '이름 없는 곡', done(); };
$('jd').onchange = (e) => {
  const old = S.song.jd, a = stepsOf(old), b = stepsOf(e.target.value); S.song.jd = e.target.value, S.song.bpm = JANGDAN[S.song.jd].bpm;
  for (const t of S.song.tracks) { if (t.inst === 'janggu') t.notes = [...new Set(t.notes.map((n) => Math.floor(n.s / a)))].flatMap((bar) => tune(t, S.song, bar, bar + 7)); else if (a !== b) t.notes = t.notes.map((n) => { const bar = Math.floor(n.s / a), at = n.s % a; return { ...n, s: bar * b + at, out: at >= b }; }).filter((n) => !n.out).map(({ out, ...n }) => ({ ...n, l: Math.max(0.5, Math.min(n.l, b)) })); }
  if (S.song.rule) S.song.build.jd = S.song.jd, S.song.build.jang = 4; done(), show();
};
$('bpm').oninput = (e) => { $('bpm-out').textContent = e.target.value; }, $('bpm').onchange = (e) => { S.song.bpm = Number(e.target.value), done(); };
$('bars').onchange = (e) => { S.song.bars = Number(e.target.value), S.song.rule && (S.song.build.bars = S.song.bars), S.sel.bar = Math.min(S.sel.bar, S.song.bars - 1), done(); };
$('mode').onchange = (e) => { const s = S.song, was = s.mode; s.mode = e.target.value; if (s.rule) { s.build.tori = s.mode; for (const t of s.tracks) if (INSTS[t.inst].fam !== 'hit' && !t.phrase) t.notes = dress(carry(t.notes, was, s.mode, 48 + s.key), { tori: s.mode, base: 48 + s.key, inst: t.inst, rich: s.build.rich, seed: s.build.seed, sec: stepSec(s), air: s.build.air, n: stepsOf(s.jd) }); } done(), show(); };
$('key').onchange = (e) => { const d = Number(e.target.value) - S.song.key; S.song.key += d; for (const t of S.song.tracks) for (const n of t.notes) if (typeof n.p === 'number') n.p += d; done(), show(); };
$('room').onchange = (e) => { S.song.room = e.target.value, done(); }, $('wet').onchange = (e) => { S.song.wet = Number(e.target.value), done(); }, $('hum').onchange = (e) => { S.song.hum = Number(e.target.value), done(); };

// ---------------------------------------------------------------- 악기 줄
/** 악기 한 줄의 머리: 이름, 크기, 끄기, 홀로 듣기. 두 방의 모든 악기 보기가 함께 쓴다 */
function headRow(t, { on, pick, before, fix }) {
    const inst = INSTS[t.inst], n = bank.of(t.inst).filter((z) => z.kind !== 'phrase').length, say = uses12(S.song, t) && bank.gaya12 ? '산조 12현 · 240음' : t.phrase ? '악구 녹음' : n ? `녹음 ${n}개` : bank.coming.has(t.inst) ? '불러오는 중' : inst.temp ? '임시 소리' : '녹음을 넣어야 소리 나요';
    const head = el('div', { className: 'head' + (on ? ' on' : '') }, el('i'), el('span', {}, el('b', { textContent: inst.name }), el('small', { textContent: say, className: n || t.phrase ? 'real' : '' })),
      el('input', { type: 'range', min: 0, max: 1.4, step: 0.01, value: t.vol, ariaLabel: `${inst.name} 크기`, oninput: (e) => { before?.(), t.vol = Number(e.target.value), player.tune(S.song); }, onchange: () => fix(false) }),
      el('span', {}, el('button', { textContent: '끔', title: '이 악기 끄기', ariaPressed: String(!!t.mute), onclick: (e) => { e.stopPropagation(), before?.(), t.mute = !t.mute, fix(true); } }), el('button', { className: 'solo', textContent: '홀로', title: '이 악기만 듣기', ariaPressed: String(!!t.solo), onclick: (e) => { e.stopPropagation(), before?.(), t.solo = !t.solo, fix(true); } })));
    head.style.setProperty('--c', inst.color), head.onclick = pick;
    return head;
}
function drawHeads() {
  $('heads').replaceChildren(...S.song.tracks.map((t) => headRow(t, { on: t.id === S.sel.track, pick: () => { S.sel.track = t.id, S.note = null, after(true); }, fix: (heads) => done({ heads }) })));
  $('s-who').replaceChildren(...S.song.tracks.map((t) => { const b = el('button', { textContent: INSTS[t.inst].name, ariaPressed: String(t.id === S.sel.track), onclick: () => { S.sel.track = t.id, S.note = null, after(true); } }); b.style.setProperty('--c', INSTS[t.inst].color); return b; }));
  const now = track(), fam = INSTS[now.inst].fam, long = !now.phrase && (fam === 'bow' || fam === 'wind'); $('shake-box').hidden = !long, $('wind-box').hidden = !long, $('body-box').hidden = fam !== 'hit' || !!now.phrase, $('body').value = bodyOf(S.song, now), $('wind-box').firstChild.textContent = fam === 'bow' ? '활 마찰' : '바람 소리', $('shake').value = now.shake ?? BLOW[fam]?.shake ?? 1, $('wind').value = now.wind ?? BLOW[fam]?.wind ?? 1; // 부는 악기와 켜는 악기만
  options($('add'), [['', '고르기'], ...Object.entries(INSTS).filter(([k, i]) => i.temp || bank.has(k)).map(([k, i]) => [k, i.name]), ...bank.zones.filter((z) => z.kind === 'phrase').map((z) => ['악구:' + z.id, `${instName(z.inst)} 악구: ${z.name}`]), ['-', '고른 악기 빼기']], '');
}
for (const key of ['shake', 'wind', 'body']) $(key).onchange = (e) => { track()[key] = Number(e.target.value), done(); };
$('add').onchange = (e) => {
  const v = e.target.value; if (!v) return;
  if (v === '-') { if (S.song.tracks.length > 1) S.song.tracks = S.song.tracks.filter((t) => t !== track()), S.sel.track = S.song.tracks[0].id; else toast('악기는 하나 이상 있어야 해요'); }
  else if (v.startsWith('악구:')) { const z = bank.zones.find((o) => o.id === v.slice(3)), t = newTrack(z.inst, { phrase: z.id, notes: [{ s: S.sel.bar * stepsOf(S.song.jd), p: z.id, l: Math.max(1, Math.round((z.n ?? z.ch[0].length) / z.rate / stepSec(S.song))), v: 0.8 }] }); S.song.tracks.push(t), S.sel.track = t.id; }
  else { const t = newTrack(v); S.song.tracks.push(t), S.sel.track = t.id; }
  done({ heads: true });
};

// ---------------------------------------------------------------- 고른 칸
const inBar = (n, b = S.sel.bar) => { const k = stepsOf(S.song.jd); return n.s >= b * k && n.s < (b + 1) * k; };
function tools() {
  const t = track(), inst = INSTS[t.inst], pitched = inst.fam !== 'hit' && !t.phrase;
  $('cell-say').textContent = `고른 칸: ${inst.name} ${S.sel.bar + 1}장단. ${pages.on === 'all' ? '한 번 더 누르면 그 악기만 크게 봐요. 옆으로 밀어도 넘어가요.' : '음을 누르면 아래에서 고칠 수 있어요.'}`, $('undo').disabled = !S.past.length, $('redo').disabled = !S.next.length, $('c-paste').disabled = !S.clip, $('c-next').disabled = S.sel.bar + 1 >= S.song.bars, $('c-tune').hidden = !!t.phrase;
  $('c-tune').textContent = t.inst === 'janggu' ? '장단 채우기' : '한 장단 지어 보기', $('tune-box').hidden = !pitched;
  $('twelve-box').hidden = !(pitched && t.inst === 'gayageum' && S.song.rule === 1 && bank.gaya12);
  $('twelve').value = t.sanjo12 ? '1' : '0';
  if (pitched) options($('tune'), [...(t.inst === 'gayageum' ? Object.entries(TUNES).map(([k, v]) => [k, v.name]) : []), ['mode', S.song.rule ? '토리의 음만' : '선법의 음만'], ...(S.song.rule ? [] : [['all', '반음까지 모두']])], t.tune);
  $('board-say').textContent = inst.fam === 'pluck' ? '안족 위쪽을 뜯거나 옆으로 훑어 보세요. 뜯은 채 위아래로 흔들거나 안족 아래쪽을 누르면 농현이 돼요. 자판은 A부터 줄이 이어지고, 시프트를 함께 누르면 떨어요.' : inst.fam === 'hit' ? '가죽을 두드려 보세요. 자판은 A부터 차례로 이어져요.' : '누르는 동안 소리가 이어지고, 위아래로 흔들면 떨려요.';
  $('g-where').textContent = `${first() + 1}장단부터`, $('g-prev').disabled = !S.sel.bar, $('g-next').disabled = S.sel.bar + 1 >= S.song.bars, $('g-drop').disabled = !S.note;
  instPick();
  $('deep').disabled = S.note?.o === 'pair';
  if (S.note) $('vel').value = S.note.v ?? 0.8, $('deep').value = S.note.d ?? 1;
  $('orns').replaceChildren(...(pitched ? Object.entries(ornaments12(ORN, S.song, t, bank.gaya12)).filter(([, o]) => (!o.fam || o.fam === inst.fam) && !(S.song.rule && o.old)).map(([k, o]) => el('button', { textContent: (o.mark ? o.mark + ' ' : '') + o.name, title: o.say ?? '', ariaPressed: String((S.note ? S.note.o ?? '' : S.brush) === k), onclick: () => { S.brush = k; if (S.note) { S.note.o = k, delete S.note.b, tasteNote(S.note), done(); } tools(); } })) : []));
}
$('c-copy').onclick = () => { const k = stepsOf(S.song.jd); S.clip = { inst: track().inst, notes: track().notes.filter((n) => inBar(n)).map((n) => ({ ...n, s: n.s - S.sel.bar * k })) }, tools(), toast('이 칸을 베껴 두었어요'); };
function lay(notes, bar) { const k = stepsOf(S.song.jd), t = track(); t.notes = t.notes.filter((n) => !inBar(n, bar)).concat(notes.map((n) => ({ ...n, s: n.s + bar * k }))); }
$('c-paste').onclick = () => { if (!S.clip) return; if ((INSTS[S.clip.inst].fam === 'hit') !== (INSTS[track().inst].fam === 'hit')) return toast('치는 악기와 음이 있는 악기는 서로 붙일 수 없어요'); if (INSTS[track().inst].fam === 'hit' && S.clip.inst !== track().inst) return toast('구음이 다른 악기예요'); lay(S.clip.notes, S.sel.bar), done(); };
$('c-next').onclick = () => { const k = stepsOf(S.song.jd), b = S.sel.bar; if (b + 1 >= S.song.bars) return; lay(track().notes.filter((n) => inBar(n)).map((n) => ({ ...n, s: n.s - b * k })), b + 1), S.sel.bar++, done(); };
$('c-clear').onclick = () => { track().notes = track().notes.filter((n) => !inBar(n)), S.note = null, done(); };
$('c-tune').onclick = () => { const t = track(), made = tune(t, S.song, S.sel.bar, Math.floor(Math.random() * 1e9)); t.notes = t.notes.filter((n) => !inBar(n)).concat(made), S.note = null, done(); if (!player.on) hear(S.sel.bar); };
/** 고른 칸만 들려준다 */
function hear(bar) { const k = stepsOf(S.song.jd), t = track(); player.play({ ...S.song, bars: S.song.bars, tracks: [{ ...t, solo: false, mute: false }] }, bar * k), clearTimeout(hear.t), hear.on = true, hear.t = setTimeout(() => { if (hear.on) player.stop(), hear.on = false, playing(); }, k * stepSec(S.song) * 1000 + 300), playing(); }

// ---------------------------------------------------------------- 틀기와 연주 담기
function playing() { $('play').textContent = player.on ? '멈춤' : '재생'; if (!player.on && S.how === 'live') S.how = 'try', keyTools(); paint(); }
function toggle() { clearTimeout(hear.t); if (player.on) { player.stop(), S.rec = null, $('rec').setAttribute('aria-pressed', 'false'); } else player.play(S.song, S.sel.bar * stepsOf(S.song.jd)); hear.on = false, playing(); }
$('play').onclick = toggle;
/** 연주를 담기 시작한다. 장구가 한 장단(길면 네 박) 세어 준 뒤 들어간다 */
function record(on = !S.rec) {
  if (!on) { S.rec = null, $('rec').setAttribute('aria-pressed', 'false'); return; }
  S.rec = [], S.note = null, $('rec').setAttribute('aria-pressed', 'true'); if (S.pane === 'grid') pane('keys');
  const sec = stepSec(S.song), heads = [...draw.beats(S.song.jd), stepsOf(S.song.jd)].slice(0, 5), lead = heads.at(-1) * sec; hear.on = false, clearTimeout(hear.t), player.play(S.song, S.sel.bar * stepsOf(S.song.jd), lead, heads.slice(0, -1).map((h) => h * sec)), playing(), toast(`장구가 세어 주면 들어가세요. ${INSTS[track().inst].name}에 담겨요`);
}
$('rec').onclick = () => { if (S.pane === 'keys') return how(S.rec ? 'try' : 'live'); if (S.rec) { record(false), player.stop(), playing(); return; } record(true); };
function keep(p, v, from, sec, b) {
  const fitTo = Number($('k-fit').value), unit = S.pane === 'keys' ? fitTo || 0.05 : $('half').checked ? 0.5 : 0.25, st = stepSec(S.song), end = S.song.bars * stepsOf(S.song.jd), s = Math.round(Math.round(from / unit) * unit * 100) / 100 % end, n = { s, p, l: Math.max(unit, Math.round(Math.round(sec / st / unit) * unit * 100) / 100), v };
  if (b?.length > 2) { const top = Math.max(...b.map((x) => Math.abs(x[1]))); if (top > 25) n.b = thin(b); }
  if (S.pane === 'keys' && $('k-over').checked) track().notes = track().notes.filter((x) => S.rec?.includes(x) || x.s < s - 0.01 || x.s >= s + n.l - 0.01);
  track().notes = track().notes.filter((x) => !(x.s === s && x.p === p)).concat(n), S.rec?.push(n), done();
}
const thin = (b) => { const out = [b[0]]; for (const x of b) if (x[0] - out.at(-1)[0] >= 0.03) out.push(x); return out.slice(0, 160).map(([t, c]) => [Math.round(t * 1000) / 1000, Math.round(c)]); };

// ---------------------------------------------------------------- 연주 판
const pads = new Map(), keys = new Map();
function strike(p, v, shake) {
  const t = track(), old = S.live[p]; old?.h?.cut?.();
  const from = player.hand(), h = player.pluck(t, p, v), now = performance.now() / 1000, one = S.live[p] = { t: now, v, h, held: true, bend: 0, b: [[0, 0]], from, track: t.id };
  if (shake && h) one.shake = true;
  paint(); return one;
}
function let_go(p, one) { if (!one?.held) return; one.held = false, one.shake = false, one.h?.off(), one.h && one.bend && (one.bend = 0); const sec = performance.now() / 1000 - one.t; if (S.rec && one.from >= 0 && player.on) keep(p, one.v, one.from, Math.max(sec, INSTS[track().inst].fam === 'pluck' ? 0.3 : 0.08), one.b); paint(); }
function pull(one, c) { if (!one?.h) return; one.bend = c, one.h.bend(c), one.b.push([performance.now() / 1000 - one.t, c]), paint(); }
const spot = (e, c) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; };
function under(x, y, W, H) { const t = track(), map = draw.boardMap(W, H, rows(), t.inst); if (INSTS[t.inst].fam === 'hit') return map.find((m) => Math.hypot(x - m.x, y - m.y) < m.r + 12); return map[Math.max(0, Math.min(map.length - 1, Math.floor(x / W * map.length)))]; }
const bd = $('board');
bd.onpointerdown = (e) => {
  e.preventDefault(); try { bd.setPointerCapture(e.pointerId); } catch { /* 괜찮다 */ }
  const [x, y, W, H] = spot(e, bd), m = under(x, y, W, H); if (!m) return;
  if (m.bridge && y > m.bridge + 14 && INSTS[track().inst].fam === 'pluck') { const one = S.live[m.row.p]; pads.set(e.pointerId, { press: m.row.p, y, one }); if (one) pull(one, 30); return; } // 안족 아래: 왼손
  const v = INSTS[track().inst].fam === 'pluck' ? 0.55 + 0.4 * Math.min(1, y / m.bridge) : 0.85; pads.set(e.pointerId, { p: m.row.p, y, one: strike(m.row.p, v) });
};
bd.onpointermove = (e) => {
  const pad = pads.get(e.pointerId); if (!pad) return; const [x, y, W, H] = spot(e, bd);
  if (pad.press !== undefined) return pull(S.live[pad.press], Math.min(300, 30 + Math.abs(y - pad.y) * 4));
  const m = under(x, y, W, H);
  if (m && m.row.p !== pad.p && INSTS[track().inst].fam !== 'hit') { let_go(pad.p, pad.one), pad.p = m.row.p, pad.y = y, pad.one = strike(m.row.p, 0.7); return; }
  if (Math.abs(y - pad.y) > 4) pull(pad.one, (INSTS[track().inst].fam === 'pluck' ? Math.min(300, (Math.abs(y - pad.y) - 4) * 3) : Math.max(-200, Math.min(200, (pad.y - y) * 2.5))));
};
bd.onpointerup = bd.onpointercancel = (e) => { const pad = pads.get(e.pointerId); if (!pad) return; pads.delete(e.pointerId); if (pad.press !== undefined) pull(S.live[pad.press], 0); else let_go(pad.p, pad.one); };
const KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Enter'], KEYS2 = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'];
addEventListener('keydown', (e) => {
  if (S.room !== 'song' || e.target.closest?.('input:not([type=range]):not([type=checkbox]),select,dialog[open]')) return;
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') { e.preventDefault(), (e.shiftKey ? $('redo') : $('undo')).click(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(), toggle(); return; }
  if ((e.code === 'Delete' || e.code === 'Backspace') && S.note && !(S.pane === 'keys' && S.how === 'step')) { e.preventDefault(), $('g-drop').click(); return; }
  if (S.pane === 'keys') return keyDown(e);
  if (e.repeat || (e.code === 'Enter' && e.target.closest?.('button'))) return;
  let i = KEYS.indexOf(e.code); if (i < 0) { i = KEYS2.indexOf(e.code); if (i >= 0) i += 12; } if (i < 0) return;
  const list = rows(), hit = INSTS[track().inst].fam === 'hit', row = hit ? list[i] : [...list].reverse()[i]; if (!row) return;
  e.preventDefault(), keys.set(e.code, { p: row.p, one: strike(row.p, 0.8, e.shiftKey) });
});
addEventListener('keyup', (e) => { if (typing.has(e.code)) return keyUp(e.code); const k = keys.get(e.code); if (k) keys.delete(e.code), let_go(k.p, k.one); });
addEventListener('blur', () => { for (const c of [...typing.keys()]) keyUp(c); for (const [c, k] of keys) keys.delete(c), let_go(k.p, k.one); });

// ---------------------------------------------------------------- 자판 건반
const kb = $('keys'), typing = new Map(), chord = new Set(); let placed = [];
const base = () => S.base[track().inst] ??= startOf(track().inst), keyList = () => keysOf(track(), S.song, S.song.rule ? 'mode' : $('k-lay').value, base());
$('k-lay').value = memo.get('k-lay') ?? 'piano', $('k-len').value = memo.get('k-len') ?? '1';
/** 연습만 try, 한 음씩 step, 치는 대로 live */
function how(k) { if (S.rec && k !== 'live') record(false), player.stop(), playing(); S.how = k; if (k === 'step') S.cur = S.sel.bar * stepsOf(S.song.jd), S.note = null, placed = [], player.on && (player.stop(), playing()); if (k === 'live') record(true); keyTools(), tools(), paint(); }
function keyTools() {
  const t = track(), hit = INSTS[t.inst].fam === 'hit'; for (const k of ['try', 'step', 'live']) $('k-' + k).setAttribute('aria-pressed', String(S.how === k));
  $('k-lay').closest('label').hidden = hit || !!S.song.rule, $('k-down').hidden = $('k-up').hidden = hit, $('k-down').disabled = hit || !canMove(t.inst, base(), -12), $('k-up').disabled = hit || !canMove(t.inst, base(), 12), $('k-len-box').hidden = S.how !== 'step', $('k-fit-box').hidden = S.how !== 'live', $('k-over').closest('label').hidden = S.how === 'try';
  $('keys-say').textContent = { try: '자판을 건반처럼 치세요. 소리만 나고 곡에는 놓이지 않아요. 시프트를 함께 누르면 농현이 돼요.', step: '칠 때마다 붉은 자리에 음이 놓이고 다음 칸으로 가요. 숫자 1부터 6은 음 길이, → 는 쉬기, ← 는 뒤로, 백스페이스는 방금 놓은 음 지우기예요. 여러 개를 같이 누르면 화음이 돼요.', live: '장구가 박을 세어 준 뒤 치는 대로 곡에 담겨요. 스페이스를 누르면 끝나요.' }[S.how];
}
/** 건반 판에서 악기를 고르는 두 상자. 이 곡에 있는 악기로 건너가거나, 새로 더하거나, 놓인 가락을 다른 악기로 옮긴다 */
const usable = (inst) => INSTS[inst].temp || bank.has(inst);
function instPick() {
  const t = track(), seen = {}, mine = S.song.tracks.filter((o) => !o.phrase).map((o) => { const n = seen[o.inst] = (seen[o.inst] ?? 0) + 1; return ['t:' + o.id, instName(o.inst) + (n > 1 ? ` ${n}` : '')]; }), more = Object.keys(INSTS).filter((k) => usable(k) && !seen[k]).map((k) => ['n:' + k, INSTS[k].name]), again = Object.keys(seen).filter((k) => INSTS[k].fam !== 'hit').map((k) => ['n:' + k, `${INSTS[k].name} 하나 더`]);
  const pitched = INSTS[t.inst].fam !== 'hit' && !t.phrase, to = pitched ? Object.keys(INSTS).filter((k) => k !== t.inst && INSTS[k].fam !== 'hit' && usable(k)) : [], sign = JSON.stringify([mine, more, again, to]);
  if (instPick.sign !== sign) { instPick.sign = sign; $('k-inst').replaceChildren(...[['이 곡의 악기', mine], ['새로 더하기', [...more, ...again]]].map(([label, list]) => { const g = el('optgroup', { label }); options(g, list); return g; })), options($('k-move'), [['', '어느 악기로?'], ...to.map((k) => [k, INSTS[k].name])]); }
  $('k-inst').value = 't:' + t.id, $('k-move').value = '', $('k-move-box').hidden = !pitched, $('k-move').disabled = !t.notes.length;
}
/** 악기를 바꾸기 전에: 누르고 있던 건반을 놓고, 담는 중이면 끝낸다 */
function handsOff() { for (const c of [...typing.keys()]) keyUp(c); if (S.how === 'live' || S.rec) how('try'); placed = [], S.note = null; }
$('k-inst').onchange = (e) => {
  const v = e.target.value; e.target.blur(); handsOff();
  if (v.startsWith('t:')) { S.sel.track = v.slice(2); return after(true); }
  const inst = v.slice(2), t = track(), swap = !t.notes.length && !t.phrase && (INSTS[t.inst].fam === 'hit') === (INSTS[inst].fam === 'hit') && t.inst !== inst; // 아직 빈 악기면 줄을 늘리지 않고 그 자리에서 바꾼다
  if (swap) S.song.tracks[S.song.tracks.indexOf(t)] = newTrack(inst, { id: t.id }); else { const n = newTrack(inst); S.song.tracks.push(n), S.sel.track = n.id; }
  done({ heads: true }), toast(`이제 ${toName(inst)} 칠 수 있어요`);
};
const ro = (c) => { const j = (c.charCodeAt(0) - 0xac00) % 28; return j && j !== 8 ? '으로' : '로'; }, toName = (inst) => INSTS[inst].name + ro(INSTS[inst].name.at(-1));
$('k-move').onchange = (e) => {
  const inst = e.target.value; e.target.blur(); if (!inst) return; handsOff();
  const t = track(), { line, rest, up, fold } = recast(t.notes, inst), was = newTrack(t.inst), now = newTrack(inst); if (!line.length) return tools(), toast('이 악기가 낼 수 있는 음이 없어요');
  const made = { ...t, ...now, id: rest.length ? now.id : t.id, vol: Math.min(1.4, Math.round(now.vol * t.vol / was.vol * 100) / 100), pan: t.pan, notes: line }, at = S.song.tracks.indexOf(t);
  if (rest.length) t.notes = rest, S.song.tracks.splice(at + 1, 0, made), S.sel.track = made.id; else S.song.tracks[at] = made;
  done({ heads: true }), toast([`가락을 ${toName(inst)} 옮겼어요.`, up ? `음역에 맞게 ${Math.abs(up / 12) === 1 ? '한' : Math.abs(up / 12) === 2 ? '두' : '세'} 옥타브 ${up > 0 ? '올렸어요' : '내렸어요'}.` : '', fold ? `넘치는 음 ${fold}개는 옥타브를 바꿨어요.` : '', rest.length ? `함께 울리는 낮은 음 ${rest.length}개는 ${INSTS[t.inst].name}에 남겼어요.` : ''].filter(Boolean).join(' '));
};
for (const k of ['try', 'step', 'live']) $('k-' + k).onclick = (e) => { how(k), e.currentTarget.blur(); };
function shift(by) { if (canMove(track().inst, base(), by)) S.base[track().inst] = base() + by, keyTools(), paint(); }
$('k-down').onclick = (e) => { shift(-12), e.currentTarget.blur(); }, $('k-up').onclick = (e) => { shift(12), e.currentTarget.blur(); };
$('k-lay').onchange = (e) => { memo.put('k-lay', e.target.value), e.target.blur(), paint(); }, $('k-len').onchange = (e) => { memo.put('k-len', e.target.value), e.target.blur(), paint(); }, $('k-fit').onchange = (e) => e.target.blur(), $('k-over').onchange = (e) => e.target.blur();
const seek = (s) => { S.cur = Math.max(0, Math.min(S.song.bars * stepsOf(S.song.jd), s)), S.sel.bar = Math.min(S.song.bars - 1, Math.floor(S.cur / stepsOf(S.song.jd))); };
function hitKey(id, p, shake) {
  const one = strike(p, 0.8, shake); typing.set(id, { p, one });
  if (S.how !== 'step') return;
  const end = S.song.bars * stepsOf(S.song.jd), t = track(), l = Number($('k-len').value); if (S.cur >= end) return toast('곡의 끝이에요. 곡 설정에서 장단 수를 늘려 주세요');
  if (!chord.size) { S.now = { s: S.cur, notes: [], gone: [] }; if ($('k-over').checked) S.now.gone = t.notes.filter((n) => n.s >= S.cur && n.s < S.cur + l), t.notes = t.notes.filter((n) => !S.now.gone.includes(n)); }
  chord.add(id); const n = { s: S.now.s, p, l: Math.min(l, end - S.now.s), v: Number($('vel').value), ...(INSTS[t.inst].fam !== 'hit' && !t.phrase && (shake ? { o: 'nong' } : S.brush && { o: S.brush })) };
  S.now.gone.push(...t.notes.filter((x) => x.s === n.s && x.p === p && !S.now.notes.includes(x))), t.notes = t.notes.filter((x) => !(x.s === n.s && x.p === p)).concat(n), S.now.notes.push(n), paint();
}
function keyUp(id) { const k = typing.get(id); if (!k) return; typing.delete(id), let_go(k.p, k.one); if (!chord.delete(id) || chord.size) return; placed.push(S.now), seek(S.now.s + Number($('k-len').value)), done(); }
function rub() { const last = placed.pop(); if (!last) return seek(S.cur - Number($('k-len').value)), tools(), paint(); const t = track(), same = (a, b) => a.s === b.s && a.p === b.p; t.notes = t.notes.filter((n) => !last.notes.some((x) => same(x, n))).concat(last.gone), seek(last.s), done(); }
function keyDown(e) {
  if (e.target.closest?.('button') && ['Enter', 'Space'].includes(e.code)) return;
  const step = S.how === 'step', len = Number($('k-len').value), go = (f) => { e.preventDefault(), f(), tools(), paint(); };
  if (step && /^Arrow(Left|Right)$/.test(e.code)) return go(() => { placed = [], seek(S.cur + (e.code === 'ArrowRight' ? len : -len)); });
  if (step && e.code === 'Backspace') return go(rub);
  if (step && /^Digit[1-6]$/.test(e.code)) return go(() => { const n = e.code.at(-1); if (![...$('k-len').options].some((o) => o.value === n)) $('k-len').append(el('option', { value: n, textContent: `${n}칸` })); $('k-len').value = n, memo.put('k-len', n); });
  if (e.repeat) return;
  if (e.code === 'KeyZ' || e.code === 'KeyX') return go(() => shift(e.code === 'KeyZ' ? -12 : 12));
  const k = keyList().find((o) => o.code === e.code); if (!k || typing.has(e.code)) return; e.preventDefault(), hitKey(e.code, k.p, e.shiftKey);
}
const keyUnder = (e) => { const [x, y, W, H] = spot(e, kb); return keyAt(layKeys(keyList(), W, H), x, y); };
kb.onpointerdown = (e) => { e.preventDefault(); try { kb.setPointerCapture(e.pointerId); } catch { /* 괜찮다 */ } const k = keyUnder(e); if (k) hitKey('p' + e.pointerId, k.p, false); };
kb.onpointermove = (e) => { const id = 'p' + e.pointerId, was = typing.get(id); if (!was || S.how === 'step') return; const k = keyUnder(e); if (k && k.p !== was.p) typing.delete(id), let_go(was.p, was.one), hitKey(id, k.p, false); };
kb.onpointerup = kb.onpointercancel = (e) => keyUp('p' + e.pointerId);

// ---------------------------------------------------------------- 악보 격자
const gd = $('grid'); let drag = null;
const span = () => Math.min(S.song.bars, gd.clientWidth > 760 && stepsOf(S.song.jd) <= 12 ? 2 : 1), first = () => Math.max(0, Math.min(S.sel.bar, S.song.bars - span()));
function tasteNote(n) { const t = track(); if (!player.on) player.tune(S.song), player.taste({ inst: t.inst, sanjo12: uses12(S.song, t), p: n.p, dur: Math.min(1.6, Math.max(0.35, n.l * stepSec(S.song))), vel: n.v, orn: n.o === 'seul' ? '' : n.o, deep: n.d, b: n.b, ...(n.k !== undefined && { tak: n.k * (t.tak ?? 1) }), tone: t.tone, ring: t.ring, phrase: t.phrase }, t.id); }
function cellAt(e) { const [x, y, W] = spot(e, gd), list = rows(), n = stepsOf(S.song.jd), cw = (W - draw.SIDE) / (n * span()), rh = draw.gridSize(list), unit = $('half').checked ? 0.5 : 1; return { raw: (x - draw.SIDE) / cw + first() * n, s: Math.floor(((x - draw.SIDE) / cw + first() * n) / unit) * unit, row: list[Math.floor((y - 22) / rh)], cw, unit, x, side: x < draw.SIDE }; }
gd.onpointerdown = (e) => {
  e.preventDefault(); try { gd.setPointerCapture(e.pointerId); } catch { /* 괜찮다 */ }
  const c = cellAt(e), t = track(); if (!c.row) return;
  if (c.side) { player.tune(S.song), tasteNote({ p: c.row.p, l: 2, v: 0.8 }); return; }
  const hit = t.notes.filter((n) => n.p === c.row.p && c.raw >= n.s && c.raw < n.s + Math.max(n.l, 9 / c.cw)).at(-1);
  if (hit) { const edge = (hit.s + hit.l - c.raw) * c.cw < 11 && hit.l * c.cw > 14; drag = { n: hit, edge, from: c.raw, s: hit.s, l: hit.l, moved: false }, S.note = hit, tasteNote(hit), tools(), paint(); return; }
  if (S.note && !e.shiftKey && drag === null && S.note.fresh) delete S.note.fresh;
  const next = t.notes.filter((n) => n.p === c.row.p && n.s > c.s).sort((a, b) => a.s - b.s)[0], pitched = INSTS[t.inst].fam !== 'hit' && !t.phrase, n = { s: Math.max(0, c.s), p: c.row.p, l: Math.min(c.unit, next ? next.s - c.s : 99), v: Number($('vel').value), ...(pitched && S.brush && { o: S.brush }), ...(pitched && Number($('deep').value) !== 1 && { d: Number($('deep').value) }) };
  t.notes.push(n), S.note = n, drag = { n, edge: true, fresh: true, from: c.raw, s: n.s, l: n.l }, tasteNote(n), tools(), paint();
};
gd.onpointermove = (e) => {
  if (!drag) return; const c = cellAt(e), { n } = drag, end = S.song.bars * stepsOf(S.song.jd);
  if (drag.edge) { const l = Math.max(c.unit, Math.min(end - n.s, Math.ceil((c.raw - n.s) / c.unit) * c.unit)); if (l !== n.l && (Math.abs(c.raw - drag.from) > 0.3 || !drag.fresh)) n.l = l, drag.moved = true, paint(); return; }
  const s = Math.max(0, Math.min(end - c.unit, drag.s + Math.round((c.raw - drag.from) / c.unit) * c.unit)), p = c.row?.p ?? n.p; if (s !== n.s || p !== n.p) { const other = p !== n.p; n.s = s, n.p = p, drag.moved = true; if (other) tasteNote(n); paint(); }
};
gd.onpointerup = gd.onpointercancel = () => { if (!drag) return; drag = null, done(); };
gd.ondblclick = () => { if (S.note) $('g-drop').click(); };
$('g-drop').onclick = () => { if (!S.note) return; const t = track(); t.notes = t.notes.filter((n) => n !== S.note), S.note = null, done(); };
$('vel').onchange = (e) => { if (S.note) S.note.v = Number(e.target.value), tasteNote(S.note), done(); }, $('deep').onchange = (e) => { if (S.note) S.note.d = Number(e.target.value), tasteNote(S.note), done(); };
$('g-prev').onclick = () => { S.sel.bar = Math.max(0, S.sel.bar - 1), S.cur = S.sel.bar * stepsOf(S.song.jd), placed = [], tools(), paint(); }, $('g-next').onclick = () => { S.sel.bar = Math.min(S.song.bars - 1, S.sel.bar + 1), S.cur = S.sel.bar * stepsOf(S.song.jd), placed = [], tools(), paint(); };
$('twelve').onchange = () => {
  track().sanjo12 = $('twelve').value === '1';
  if (track().sanjo12 && ['jeongak','s25'].includes(track().tune)) track().tune = 'sanjo';
  done({ heads: true });
};
$('tune').onchange = (e) => {
  const t = track();
  t.tune = e.target.value;
  if (t.inst === 'gayageum' && S.song.rule === 1 && bank.gaya12 && TUNES[t.tune]) t.sanjo12 = t.tune === 'sanjo';
  done({ heads: true });
}, $('names').value = S.names, $('names').onchange = (e) => { S.names = e.target.value, memo.put('names', S.names), paint(); };
function pane(k) { if (S.pane === 'keys' && k !== 'keys' && S.how !== 'try') how('try'); S.pane = k, $('board-pane').hidden = k !== 'board', $('keys-pane').hidden = k !== 'keys', $('grid-pane').hidden = k === 'board'; for (const n of ['board', 'keys', 'grid']) $('pane-' + n).setAttribute('aria-pressed', String(k === n)); memo.put('pane', k), keyTools(), paint(); }
for (const n of ['board', 'keys', 'grid']) $('pane-' + n).onclick = (e) => { pane(n), e.currentTarget.blur(); };

const ar = $('arrange'); let press;
ar.onpointerdown = (e) => { press = [e.clientX, e.clientY]; };
ar.onclick = (e) => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 12) return; const [x, y, W] = spot(e, ar), bar = Math.max(0, Math.min(S.song.bars - 1, Math.floor(x / W * S.song.bars))), i = Math.floor((y - draw.HEAD) / draw.ROW); if (S.song.tracks[i]?.id === S.sel.track && bar === S.sel.bar) return enter(); S.sel.bar = bar, S.note = null, S.cur = bar * stepsOf(S.song.jd), placed = []; if (i >= 0 && S.song.tracks[i]) S.sel.track = S.song.tracks[i].id; else if (player.on && !hear.on) player.play(S.song, bar * stepsOf(S.song.jd)); after(true); };
/** 고른 칸을 악기별 보기에서 크게 본다 */
function enter() { pages.set('one'); if (S.pane === 'board') pane('grid'); if (oneMap && !player.on) $('s-roll').scrollLeft = Math.max(0, S.sel.bar * oneMap.bw - 40); }
const pages = openPages({ box: $('s-pages'), bar: $('s-view'), first: 'all', memo, paint: () => { tools(), paint(); } }); let oneMap = null;
/** 악기별 보기. 음을 누르면 아래 악보 찍기에서 바로 고친다 */
function drawOne(at) {
  const s = S.song, t = track(), box = $('s-roll'), view = box.clientWidth; if (!view) return; const hit = INSTS[t.inst].fam === 'hit', was = oneMap, m = oneMap = rolls.layout({ jd: s.jd, bars: s.bars, inst: t.inst, notes: t.notes.filter((n) => !t.phrase && (hit || typeof n.p === 'number')), drum: hit ? [] : s.tracks.find((x) => x.inst === 'janggu' && !x.phrase)?.notes, view }), c = $('s-one'), o = { key: s.key, tori: s.mode, dan: s.build?.dan }, part = at >= 0 && was?.W === m.W && was.H === m.H && was.inst === m.inst; // 흐르는 동안은 보이는 데만 다시 그린다

  c.style.width = `${m.W}px`; if (at >= 0) rolls.follow(box, m, at); rolls.draw(fit(c, m.W, m.H), m, { ...o, at, sel: S.note, sec: stepSec(s), sik: t.sik, ...(part && { from: Math.max(0, box.scrollLeft - 20), till: Math.min(m.W, box.scrollLeft + view + 20) }) }); if (!part) rolls.names($('s-names'), m, o);
}
$('s-one').onclick = (e) => {
  const m = oneMap; if (!m) return; const [x, y] = spot(e, $('s-one')), u = rolls.under(m, x, y), drum = S.song.tracks.find((o) => o.inst === 'janggu' && !o.phrase); S.sel.bar = u.bar, S.cur = u.bar * m.n, placed = [], S.note = null; if (u.drum && drum) { S.sel.track = drum.id; return after(true); }
  let top = 26; for (const q of m.notes) { const d = Math.hypot(rolls.xOf(m, Math.max(0, q.s - u.s, u.s - q.s - (m.hit ? 1 : q.l))), Math.abs(m.yOf(q.p) - y) * 0.7); if (d < top) top = d, S.note = q; }
  if (S.note) { if (S.pane !== 'grid') pane('grid'); tasteNote(S.note); } tools(), paint();
};

// ---------------------------------------------------------------- 그리기
let want = false;
function paint() { if (!want) want = true, requestAnimationFrame(frame); }
function frame() {
  want = false; if (S.room !== 'song' || !S.song) return;
  const now = performance.now() / 1000, at = player.at(), t = track(), list = rows(), wide = $('roll').clientWidth, W = Math.max(wide, S.song.bars * 44), H = draw.HEAD + S.song.tracks.length * draw.ROW;
  if (pages.shows('all')) ar.style.width = `${W}px`, draw.arrange(fit(ar, W, H), W, H, S.song, { sel: S.sel, at }); if (pages.shows('one')) drawOne(at);
  if (S.rec && player.on) { const b = Math.floor(at / stepsOf(S.song.jd)); if (b < first() || b >= first() + span()) S.sel.bar = b, tools(); }
  if (S.pane === 'keys') { const w = kb.clientWidth, h = kb.clientHeight; if (w) { shakeAll(now); const k = Math.min(2, devicePixelRatio || 1), g = kb.getContext('2d'); if (kb.width !== Math.round(w * k) || kb.height !== Math.round(h * k)) kb.width = Math.round(w * k), kb.height = Math.round(h * k); g.setTransform(k, 0, 0, k, 0, 0), draw.keys(g, w, h, layKeys(keyList(), w, h), t.inst, { song: S.song, names: S.names, live: S.live }); } }
  if (S.pane !== 'board') { const w = $('grid-pane').clientWidth, h = list.length * draw.gridSize(list) + 22; if (w) draw.grid(fit(gd, w, h), w, S.song, t, { bar: first(), span: span(), rows: list, sel: S.note, at, names: S.names, real: real(t.inst), cur: S.pane === 'keys' && S.how === 'step' ? { s: S.cur, l: Number($('k-len').value) } : null }); }
  else { const w = bd.clientWidth, h = bd.clientHeight; if (w) { shakeAll(now); const k = Math.min(2, devicePixelRatio || 1), g = bd.getContext('2d'); if (bd.width !== Math.round(w * k) || bd.height !== Math.round(h * k)) bd.width = Math.round(w * k), bd.height = Math.round(h * k); g.setTransform(k, 0, 0, k, 0, 0); if (player.on) glow(at, now); draw.board(g, w, h, draw.boardMap(w, h, list, t.inst), t.inst, { song: S.song, names: S.names, live: S.live, now, real: real(t.inst), still }); } }
  if (player.on || Object.values(S.live).some((o) => o.held || now - o.t < 2.7)) paint();
}
const shakeAll = (now) => { for (const o of Object.values(S.live)) if (o.shake && o.held) pull(o, 55 * (1 - Math.cos(2 * Math.PI * 5.2 * Math.max(0, now - o.t - 0.12)))); };
/** 곡이 흐르는 동안 울리는 줄을 떨게 한다 */
function glow(at, now) { const t = track(), was = S.glow ?? at; S.glow = at; if (at < was || at - was > 2) return; for (const n of t.notes) if (n.s > was && n.s <= at && !S.live[n.p]?.held) S.live[n.p] = { t: now, v: n.v }; }
addEventListener('resize', () => { paint(), S.room === 'make' && maker.paint(), S.room === 'bring' && bringRoom.paint(), S.room === 'home' && homeRoom.paint(); });

// ---------------------------------------------------------------- 방
const env = { bank, player }, oven = openOven(env), bankRoom = openBank(env), maker = openMaker({ S, done, open, keep: () => { songs.set(S.song.id, S.song), listSongs(); }, player, bank, playing, nameNew, need: (s) => bank.need(s), undo: () => step(S.past, S.next), memo, headRow, bake: () => $('bake').click(), go: (r, p) => { go(r), p && pane(p); } }), bringRoom = openBring({ player, memo, nameNew, here: () => S.room === 'bring', take: (s) => { open(s), songs.set(s.id, s), listSongs(), go('make'); } }), homeRoom = openHome({ player, still, here: () => S.room === 'home', go: (r) => go(r), surprise: () => { go('make'), maker.surprise(); } });
function go(room) { S.room = room, memo.put('room', room), $('page').dataset.room = room, globalThis.scrollTo?.(0, 0); for (const k of ['home', 'make', 'bring', 'song', 'bank']) $(k).hidden = k !== room, $('tab-' + k).setAttribute('aria-pressed', String(k === room)); player.stop(), playing(); if (room === 'home') homeRoom.show(); if (room === 'make') maker.reset(), maker.show(); if (room === 'bring') bringRoom.show(); if (room === 'bank') bankRoom.show(); if (room === 'song') pages.sync(), after(true); }
for (const k of ['home', 'make', 'bring', 'song', 'bank']) $('tab-' + k).onclick = () => go(k);
$('bake').onclick = () => { player.stop(), playing(), oven.song(S.song); };
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { if (player.ctx && player.ctx.state !== 'running') player.wake(); }, true); // 아이패드는 손을 뗄 때 소리가 켜진다
bank.onchange = () => { if (S.song) { if (S.room === 'song') after(true); if (S.room === 'make') maker.show(); if (S.room === 'bank') bankRoom.show(); } };

open(find(memo.get('last')) ?? newSong()), pane(['grid', 'keys'].includes(memo.get('pane')) ? memo.get('pane') : 'board');
go(['make', 'song', 'bank', 'bring'].includes(memo.get('room')) ? memo.get('room') : 'home'); loadFonts().then(() => { paint(), S.room === 'make' && maker.show(), S.room === 'bring' && bringRoom.paint(), S.room === 'home' && homeRoom.paint(); });
// 새 악기 전용 자료는 곳간의 사용자 녹음과 따로 둔다. 전부 검증한 뒤에만 연결한다.
bank.loading12 = (async () => {
  try {
    const data = await fetch('sanjo12.g12');
    if (!data.ok) throw Error('sanjo12.g12 ' + data.status);
    bank.gaya12 = await open12(new Uint8Array(await data.arrayBuffer()));
  } catch {
    toast('산조 12현 자료를 열지 못했어요. 기존 가야금 소리로 재생해요.');
  } finally {
    bank.loading12 = null;
    bank.changed();
  }
})();
bank.ready = Promise.all([bankRoom.start(), bank.loading12]);
$('saved').textContent ||= '이 기기에 저장돼요';
