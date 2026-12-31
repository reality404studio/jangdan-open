// 가락 넣기 방. 계이름이나 MIDI 로 가락을 받아 서로 다른 편곡 셋을 짓고, 원곡과 번갈아 들어 본다. 마음에 든 것만 곡 목록에 남긴다.
import { $, el, options, toast, fit } from './dom.js';
import { JANGDAN, INSTS, stepsOf, TORI } from '@jangdan/score';
import { flock } from './flock.js';
import { sheetOf, paintSheet } from './home.js';
import { AIR, AIRY, LEVELS, STAR, readSol, readMidi, arrange, plain, toStep, beatAt } from '@jangdan/arranger';
const KEYS = [...'도레미파솔라시', "'", '_', '-', '.'], SAY = { "'": '높게', _: '낮게', '-': '잇기', '.': '쉬기' };
const and = (l) => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ((l.at(-2).charCodeAt(l.at(-2).length - 1) - 0xac00) % 28 ? '과 ' : '와 ') + l.at(-1);

export function openBring({ player, memo, nameNew, here, take }) {
  let tune = null, midi = null, made = [], first = null, now = '', cur = '원곡', pane = 'write', level = Number(memo.get('b-level') ?? 1), air = Number(memo.get('b-air') ?? 1), seed = 1, name = '작은 별';
  const voice = $('b-sound');
  let sanjo12 = memo.get('b-sanjo12') ?? true;
  voice.value = sanjo12 ? 'sanjo12' : 'bank';
  voice.onchange = () => {
    sanjo12 = voice.value === 'sanjo12';
    memo.put('b-sanjo12', sanjo12);
    for (const song of [first, ...made.map(a => a.song)]) {
      for (const t of song?.tracks ?? []) if (t.inst === 'gayageum') t.sanjo12 = sanjo12;
    }
    if (now) play(now);
  };
  const text = $('b-text'); text.value = memo.get('b-text') ?? STAR, $('b-meter').value = memo.get('b-meter') ?? '4'; if (text.value !== STAR) name = '가져온 가락';
  const say = (s, bad = false) => { $('b-say').textContent = s, $('b-say').className = bad ? 'bad' : ''; };
  /** 멜로디가 바뀌면 지은 편곡은 옛것이라 치운다 */
  function read() {
    stop(), made = [], cur = '원곡', $('b-name').value = name; if (midi) tune = midi.lines[Number($('b-line').value)]; else { tune = readSol(text.value, Number($('b-meter').value)), memo.put('b-text', text.value), memo.put('b-meter', $('b-meter').value); }
    first = tune.notes.length ? plain(tune, 100, { sanjo12 }) : null; const bad = tune.bad ?? [], none = !tune.notes.length; $('b-play').disabled = $('b-go').disabled = none || bad.length > 0;
    say(bad.length ? `이 말은 못 읽었어요: ${bad.slice(0, 4).join(' ')}` : none ? '아직 음이 없어요' : `${tune.notes.length}음, ${Math.ceil(tune.beats / tune.meter - 0.001)}마디`, bad.length > 0), paint();
  }
  function build() { const on = now;
    try { made = arrange(tune, { level, seed, name, air, sanjo12 }); }
    catch (error) { say(error.message, true); return; }
    if (cur === '원곡') cur = '0'; show(); if (on) play(cur); }
  // ---------------------------------------------------------------- 듣기
  const songOf = (k) => k === '원곡' ? first : made[Number(k)]?.song;
  /** 틀기. 다른 것을 듣던 중이면 같은 박에서 이어 바꾼다 */
  function play(k) { const s = songOf(k), was = songOf(now); let from = 0; if (player.on && was) { const beat = beatAt(player.at(), was.jd); from = k === '원곡' ? (beat % Math.ceil(tune.beats)) * 2 : toStep(beat, s.jd) % (s.bars * stepsOf(s.jd)); } if (!player.wake()) return toast('이 창에서는 소리를 낼 수 없어요'); now = k, player.play(s, from), buttons(), spin(); }
  /** 볼 것을 고른다. 듣던 중이면 같은 자리에서 이어 듣는다 */
  function look(k) { cur = k; if (now) play(k); show(); }
  function stop() { if (!now) return; now = '', player.stop(), buttons(), paint(); }
  const buttons = () => { $('b-play').textContent = now ? '멈춤' : '재생'; };
  function spin() { if (!here() || !now) return; if (!player.on) { now = '', buttons(), paint(); return; } paint(), requestAnimationFrame(spin); }

  // ---------------------------------------------------------------- 그리기. 넣은 가락은 기러기 떼, 지은 편곡은 피아노 롤
  function paint() {
    if (!here() || !tune) return; const at = now && player.on ? player.at() : -1, a = made[Number(cur)]; $('b-roll').hidden = !!a, $('b-sheet').hidden = !a;
    if (a) paintSheet($('b-sheet'), a, a.sheet ??= sheetOf(a, tune), now === cur ? at : -1); else if (tune.notes.length) flock($('b-roll'), 361, tune, now === '원곡' && at >= 0 ? at / 2 : -1); else { const c = $('b-roll'), g = fit(c, c.clientWidth || 1, 361); g.clearRect(0, 0, c.clientWidth, 361); }
  }
  function show() {
    $('b-air').replaceChildren(...[1, 0].map((k) => el('button', { textContent: AIR[k][0], title: k ? '거듭되는 음을 여운으로 남겨요' : '원곡의 음을 모두 뜯고 사이를 채워요', ariaPressed: String(air === k), onclick: () => { air = k, memo.put('b-air', k); if (made.length) build(); else show(); } })));
    const why = (k) => air ? AIRY[k] : LEVELS[k][1]; $('b-level').replaceChildren(...Object.entries(LEVELS).map(([k, [n]]) => el('button', { textContent: n, title: why(k), ariaPressed: String(level === Number(k)), onclick: () => { level = Number(k), memo.put('b-level', k); if (made.length) build(); else show(); } }))), $('b-level-say').textContent = why(level);
    const a = made[Number(cur)]; $('b-go').textContent = made.length ? '다르게 세 개 더' : '편곡 세 개 짓기', $('b-take').disabled = !a;
    $('b-who').replaceChildren(...[['원곡', '원곡'], ...['다정하게', '신나게', '구성지게'].map((n, i) => [String(i), made[i]?.mood ?? n])].map(([k, n]) => el('button', { textContent: n, ariaPressed: String(k === cur), disabled: k !== '원곡' && !made.length, onclick: () => look(k) })));
    $('b-about').textContent = a ? `${JANGDAN[a.jd].name} 장단, ${TORI[a.tori].name}. ${and([...new Set(a.lead)].map((k) => INSTS[k].name))}${a.lead.length > 1 ? '이 번갈아' : '이'} 노래해요. 왼쪽에서 원곡과 바꿔 들어 보세요.` : made.length ? '넣은 멜로디예요. 왼쪽에서 편곡을 고르면 바꿔 들을 수 있어요.' : '넣은 멜로디예요. 기러기 한 마리가 음 하나예요. 편곡을 지으면 왼쪽에서 골라 볼 수 있어요.';
    $('b-detail').textContent = a ? [...(a.air ? [`원곡 ${a.all}음 가운데 ${a.kept}음을 뜯어요. 음높이가 바뀌는 자리는 모두 지키고${a.all > a.kept ? `, 거듭되는 음은 여운으로 남겼어요.` : ' 있어요.'}`, a.bent ? `${a.bent}곳은 윗음에서 꺾어 내려요.` : '', `떠는 음은 ${a.shaken}곳이에요.`] : [`원곡 ${a.all}음의 자리를 모두 지켰어요.`]), a.moved ? `${a.moved}음은 토리에 없어 옮겼고,` : '옮긴 음은 없고,', a.added ? `${a.added}음을 더했어요.` : '더한 음은 없어요.', a.cut ? '길어서 뒤는 잘렸어요.' : ''].join(' ') : '';
    for (const k of ['write', 'way']) $('bt-' + k).setAttribute('aria-pressed', String(k === pane)), $('b-' + k).hidden = k !== pane;
    buttons(), paint();
  }

  // ---------------------------------------------------------------- 단추
  const typed = () => { midi = null, $('b-line-box').hidden = true; };
  text.oninput = () => { typed(), name = text.value === STAR ? '작은 별' : name === '작은 별' ? '가져온 가락' : name, read(), show(); }, $('b-meter').onchange = () => { if (midi) typed(); read(), show(); };
  const put = (s) => { text.value = s, text.oninput(); }; $('b-star').onclick = () => { $('b-meter').value = '4', put(STAR); };
  $('b-keys').replaceChildren(...KEYS.map((k) => el('button', { textContent: SAY[k] ?? k, onclick: () => { const v = text.value.trimEnd(); if (["'", '_'].includes(k)) { if (/[도레미파솔라시#b'_]$/.test(v)) put(v + k); return; } put(v ? `${v} ${k}` : k); if (first && SYLL.test(k) && !now) player.taste({ inst: 'gayageum', p: tune.notes.at(-1).p, dur: 0.4 }); } })), el('button', { textContent: '하나 지우기', onclick: () => put(text.value.trimEnd().replace(/\s*\S+$/, '')) }), el('button', { textContent: '모두 지우기', onclick: () => put('') }));
  $('b-file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const got = readMidi(new Uint8Array(await f.arrayBuffer())); midi = got, name = f.name.normalize('NFC').replace(/\.midi?$/i, '').slice(0, 30) || '가져온 가락'; options($('b-line'), got.lines.map((l, i) => [String(i), `${l.name} (${l.notes.length}음)`]), String(got.best)), $('b-line-box').hidden = got.lines.length < 2, read(), show(), say(`'${name}'에서 ${tune.notes.length}음을 읽었어요. 계이름 칸은 쓰지 않아요`); } catch (x) { say(/[가-힣]/.test(x.message) ? x.message : 'MIDI 파일을 읽지 못했어요', true); } };
  $('b-line').onchange = () => { read(), show(); }, $('b-play').onclick = () => now ? stop() : play(cur), $('bt-write').onclick = () => { pane = 'write', show(); }, $('bt-way').onclick = () => { pane = 'way', show(); },
  $('b-name').onchange = (e) => { name = e.target.value.trim() || name, e.target.value = name; }, $('b-take').onclick = () => { const a = made[Number(cur)]; if (!a) return; const s = structuredClone(a.song); now = '', s.name = nameNew(`${name}, ${a.mood}`), take(s), toast('곡 목록에 넣었어요. 여기서 더 다듬을 수 있어요'); },
  $('b-go').onclick = () => { if (made.length) seed++; build(); };
  read(); return { show() { now = '', show(); }, paint };
}
const SYLL = /[도레미파솔라시]/;
