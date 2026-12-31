// 파일로 굽기. 저장 창이 wav 를 받지 않아 WAV 를 zip 에 담아 건넨다.
import { $, el, give, fileName } from './dom.js';
import { uses12, render, zip, wav, RATE } from '@jangdan/instruments';
import { INSTS, instName, barSec } from '@jangdan/score';

export const FROM = {
  gugak: '국립국악원, 국악기 디지털 음원, https://www.gugak.go.kr/digitaleum, 공공누리 제1유형(출처표시). 음높이와 길이, 울림을 다듬어 썼습니다.',
  gongu: '한국저작권위원회, 공유마당 국악기 음원, gongu.copyright.or.kr, CC BY 4.0. 음높이와 길이, 울림을 다듬어 썼습니다.',
  own: '직접 녹음했거나 따로 허락받은 녹음.',
};
const text = (s) => new TextEncoder().encode('\ufeff' + s.replace(/\n/g, '\r\n'));
export function credits(bank, name, insts, twelve = false) {
  const real = i => (i === 'gayageum' && twelve) || bank.has(i);
  const used = insts.filter(real), fake = insts.filter(i => !real(i)), from = [...new Set([...(twelve ? ['gugak'] : []), ...bank.zones.filter((z) => insts.includes(z.inst)).map((z) => z.from ?? 'own')])];
  return `${name}\n국악기 작업실에서 구움, ${new Date().toLocaleDateString('ko-KR')}\n\n${used.length ? `만든 이 목록에 그대로 붙여 넣는 글\n${from.map((f) => '국악기 소리: ' + (FROM[f] ?? FROM.own)).join('\n')}\n\n녹음을 쓴 악기: ${used.map(instName).join(', ')}\n` : ''}${fake.length ? `임시 소리(녹음이 아니라 계산으로 지은 소리)를 쓴 악기: ${fake.map(instName).join(', ')}\n` : ''}`;
}
export function openOven({ bank }) {
  let job, file, needs = [], wants; const box = $('oven'), check = (id, label, on) => el('label', {}, el('input', { type: 'checkbox', id, checked: on }), label);
  const pick = (name, list) => el('div', { role: 'radiogroup' }, ...list.map(([v, t], i) => el('label', { style: 'display:flex' }, el('input', { type: 'radio', name, value: v, checked: !i, style: 'width:22px;height:22px;accent-color:#f2bf4b' }), t)));
  const got = (n) => box.querySelector(`input[name=${n}]:checked`)?.value, say = (s) => { $('oven-say').textContent = s; };
  const reset = (name) => { file = null, $('oven-name').textContent = name, $('oven-save').hidden = true, $('oven-go').hidden = false, $('oven-go').disabled = false, $('oven-bar').hidden = true, say(''); };
  const fakes = (insts) => { const f = [...new Set(insts)].filter((i) => !bank.has(i) && !bank.coming.has(i)); return f.length ? ` 아직 임시 소리인 악기: ${f.map(instName).join(', ')}.` : ''; };
  box.addEventListener('change', () => { if (file && !box.querySelector('#oven-set :focus')?.disabled) reset($('oven-name').textContent); });
  $('oven-close').onclick = () => box.close(), $('oven-go').onclick = async () => { $('oven-go').disabled = true, $('oven-bar').hidden = false, $('oven-bar').value = 0; if (bank.coming.size) say('녹음을 불러오는 중이에요. 다 되면 바로 구워요'), await Promise.race([bank.ready, new Promise((r) => setTimeout(r, 90000))]); for (const id of needs) await bank.wake(id); await wants?.(); try { file = await job((x) => { $('oven-bar').value = x; }); $('oven-go').hidden = true, $('oven-save').hidden = false, $('oven-bar').hidden = true; } catch (e) { console.error(e), say('굽다가 멈췄어요. 장단 수를 줄이고 다시 해 보세요'), $('oven-go').disabled = false; } };
  $('oven-save').onclick = async () => { const r = await give(file.name, file.data); say(r === true ? '파일을 건넸어요. 압축을 풀면 WAV가 들어 있어요' : r); };
  return {
    song(song) {
      reset(`${song.name} 굽기`);
      $('oven-set').replaceChildren(pick('how', [['loop', `끝없이 이어 도는 배경음악 (${(song.bars * barSec(song)).toFixed(1)}초)`], ['once', '여운까지 끝나는 곡']]), check('stems', '악기마다 따로 담은 파일도 함께', false), check('b24', '24비트로 (더 고치려면)', false));
      const heard = song.tracks.filter((t) => !t.mute && t.notes.length), insts = [...new Set(heard.map((t) => t.inst))]; const twelve = () => !!bank.gaya12 && heard.some(t => uses12(song, t));
      const warning = () => fakes(insts.filter(i => !(i === 'gayageum' && twelve())));
      needs = heard.filter((t) => t.phrase).map((t) => t.phrase), wants = () => bank.need(song); say(`WAV를 zip에 담아 드려요.${warning()}`);
      job = async (bar) => {
        const loop = got('how') === 'loop', stems = $('stems').checked, bits = $('b24').checked ? 24 : 16, n = 1 + (stems ? heard.length : 0), base = fileName(song.name), all = await render(song, bank, { loop, say: (x) => bar(x / n) }), files = [{ name: `${base}${loop ? '_loop' : ''}.wav`, data: wav(all.ch, RATE, { bits, loop }) }];
        if (stems) for (const [i, t] of heard.entries()) { const r = await render(song, bank, { loop, only: t.id, want: null, say: (x) => bar((1 + i + x) / n) }); for (const c of r.ch) for (let k = 0; k < c.length; k++) c[k] *= all.gain; files.push({ name: `악기별/${i + 1}_${INSTS[t.inst].name}.wav`, data: wav(r.ch, RATE, { bits, loop }) }); }
        files.push({ name: '만든_이.txt', data: text(credits(bank, song.name, insts, twelve())) }, { name: '곡.json', data: new TextEncoder().encode(JSON.stringify(song)) });
        say(`다 구웠어요. ${all.sec.toFixed(1)}초, 크기 ${all.lufs.toFixed(1)} LUFS, 꼭대기 ${all.peak.toFixed(1)} dB.${warning()}`);
        return { name: `${base}.zip`, data: zip(files) };
      };
      box.showModal();
    },
  };
}
