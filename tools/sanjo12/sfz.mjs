import { readBank } from '../../scripts/samples.mjs';
// 표준 SFZ 런타임에서 쓸 수 있는 키스위치판 2종과 단독 패치 7종.
import { mkdirSync, writeFileSync as write } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { open12, string12, ART12, OPEN12 } from '../../packages/instruments/gaya12.js';
import { wav } from '../../packages/instruments/zip.js';

const dest = process.argv[2], path = name => join(dest, name);
mkdirSync(path('Samples'), { recursive:true });
const names = ['Pluck','Light','Deep','Roll','Rise','Break','Pair'];
const kinds = Object.keys(ART12);
const takes = await open12(readBank());
const credits = '국립국악원 국악기 디지털 음원 · 산조가야금 단음 (공공누리 제1유형). 구간 발췌, 레벨 및 잡음 조정.\nhttps://www.gugak.go.kr/digitaleum/front/monotone/list.do';
const csv = ['sample,source,pluck_ms,string,layer,nominal_midi,measured_offset_cents'];
for (const z of takes.values()) {
  // PCM을 재양자화하지 않고 16비트 WAV에 옮긴다.
  const b = wav([new Float32Array(z.n)],48000);
  const view = new DataView(b.buffer);
  for(let i=0; i<z.n; i++) view.setInt16(44+i*2,z.pcm[i],true);
  write(path('Samples/'+z.id+'.wav'),b);
  csv.push([z.id+'.wav',z.file,z.ms,z.idx+1,z.layer,z.midi,z.cents].join(','));
}
write(path('Sources.csv'),'\ufeff'+csv.join('\r\n'));
function patch(filename, arts, native = false) {
  const many = arts.length>1;
  const lines = ['// Sanjo Gayageum 12 | National Gugak Center, Korea (KOGL Type 1) | See README.txt',
    '<global> ampeg_attack=0.001 ampeg_release=0.78 amp_veltrack=62 bend_up=300 bend_down=-200 loop_mode=no_loop' +
      (many?' sw_lokey=24 sw_hikey=30 sw_default=24':'')];
  for (const art of arts) {
    const a = kinds.indexOf(art);
    const zones = [];
    lines.push('', '<group>' + (many ? ' sw_last='+(24+a)+' sw_label='+names[a] : ''));
    for (const z of takes.values()) if (z.art === art) {
      const pitches = Array.from({length:32},(_,i)=>i+43).filter(p => string12({p})===z.idx);
      const [lo,hi] = (art === 'deep'?[[1,57],[58,127]]:[[1,48],[49,95],[96,127]])[z.layer];
      const group = z.idx+1, shift = native ? 0 : -z.cents;
      const dB = (20*Math.log10(.7*z.gain)).toFixed(2);
      lines.push('<region> lokey='+pitches[0]+' hikey='+pitches.at(-1)+' pitch_keycenter='+z.midi+
        ' tune='+shift+' lovel='+lo+' hivel='+hi+' group='+group+' off_by='+group+
        ' off_mode=fast volume='+dB+' sample=Samples/'+z.id+'.wav');
      zones.push({pitches,lo,hi});
    }
    for(let p=43;p<=74;p++) for(let v=1;v<=127;v++)
      assert.equal(zones.filter(z=>z.pitches.includes(p) && v>=z.lo && v<=z.hi).length,1,art+'/'+p+'/'+v);
  }
  write(path(filename+'.sfz'), lines.join('\r\n')+'\r\n');
}
patch('Sanjo12',kinds);
patch('Sanjo12-OriginalTuning',kinds,true);
for(const [i,k] of kinds.entries()) patch(String(i+1)+'-'+names[i],[k]);
write(path('README.txt'), '\ufeff'+[
  '열두 줄    /    산조가야금    /    SFZ',
  '',
  '압축을 푼 뒤 SFZ를 지원하는 샘플러에서 Sanjo12.sfz를 여세요. Samples 폴더는 그 옆에 두세요.',
  '먼저 MIDI 24를 짧게 누르고 60을 쳐 보세요. 다음에는 26을 눌렀다 떼고 다시 60을 길게 눌러 보세요.',
  '24~30은 주법을 고르는 건반입니다. 숫자는 DAW의 옥타브 표기와 관계없는 MIDI 음 번호입니다.',
  ...kinds.map((art,i)=>'  '+(24+i)+'   '+ART12[art]+'   '+(i+1)+'-'+names[i]+'.sfz'),
  '',
  '키스위치가 동작하지 않으면 위의 주법별 파일을 각각 여세요.',
  'MIDI 43~74에 음이 납니다. 개방현은 낮은 줄부터 '+OPEN12.join(', ')+'입니다.',
  '나머지 음은 인접한 현의 녹음에서 음높이를 옮깁니다. 같은 줄을 다시 치면 앞소리가 멎습니다.',
  '기본판은 개방현을 평균율에 맞췄고 OriginalTuning은 녹음 당시 음높이를 유지합니다.',
  '약 1~48, 중 49~95, 강 96~127로 나뉩니다. 깊은 농현은 약 1~57과 중 58~127 두 겹입니다.',
  '연튕김은 한 번 누르면 두 차례 탄현이 납니다. 휠을 끝까지 올리면 3반음, 내리면 2반음입니다.',
  '브라우저판의 손짓 깊이 보정, 반복 탄현 자동 교대, 방 울림은 이 패치에 포함되지 않습니다.',
  '',
  '48 kHz / 16 bit / mono. 원본의 좌우 채널은 사실상 같습니다. 조율과 시작점은 Sources.csv에 있습니다.',
  '원래 파일을 재배포하거나 음원을 활용할 때 아래 출처를 표시해 주세요.',
  credits,
  '구음 참고  국립국악원 국악사전 가야금 https://www.gugak.go.kr/ency/topic/view/364'
].join('\r\n'));
console.log('SFZ: 9 files, 240 mono samples, every velocity/key combination covered exactly once per patch/articulation.');
