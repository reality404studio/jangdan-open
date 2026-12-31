import { readBank } from '../scripts/samples.mjs';
import assert from 'node:assert/strict';
import { Bank } from '@jangdan/instruments';
import { render, score, sound } from '@jangdan/instruments';
import { RATE, peak, rms } from '@jangdan/instruments';
import { construct } from '@jangdan/arranger';
import { arrange, readSol } from '@jangdan/arranger';
import { TUNES, JANGDAN } from '@jangdan/score';
import { TORI } from '@jangdan/score';
import { unpack } from '@jangdan/instruments';
import { OPEN12, ART12, open12, choose12, pluck12, finger12, uses12 } from '@jangdan/instruments';
import { dry12, stereo12 } from '../tools/sanjo12/tape.mjs';
import { phrases } from '../tools/sanjo12/demo.mjs';

const b = readBank();
const takes = await open12(b);
assert.deepEqual(OPEN12, TUNES.sanjo.at.map(v=>v+48));
assert.equal(takes.size, 240);
await assert.rejects(open12(b.subarray(0,b.length-200)));
let offset = 4+b.readUInt32LE(0);
const seen = new Set();
for (const z of takes.values()) {
  const [pcm] = await unpack(b.subarray(offset,offset+z.size), z.n, 1);offset+=z.size;
  assert.deepEqual(z.pcm,pcm);
  assert.match(z.file,/^sanjo_gayageum_.*\.wav$/);
  const v = {p:z.midi, art:z.art, dur:2, vel:[.26,.62,.90][z.layer], native:true};
  const a=pluck12(takes,v); seen.add(a.sample);assert.equal(a.sample,z.id);
  const y=a.ch[0];
  assert.ok(y.every(Number.isFinite) && rms(y,0,4800)>.001 && Math.abs(y.at(-1))<.001,z.id);
  if (z.art === 'deep') {
    // 기본 깊이에서 압축 해제한 PCM과 같은 시점, 같은 위상. 농현을 중복해서 걸지 않음.
    const dry=pluck12(takes,{...v,raw:true}).ch[0];
    const k=z.gain*v.vel**1.23*.91/32768;
    for(let i=0;i<24000;i+=197) assert.ok(Math.abs(dry[i]-pcm[i]*k)<1e-6);
  }
}
assert.equal(seen.size,240);
for(const p of OPEN12) {
  const v={p, dur:1.5,vel:.8};
  assert.equal(choose12(takes,{...v,orn:'gulg'}).take.layer,1);
  assert.equal(choose12(takes,{...v,orn:'gulg',deep:0}).aim,'plain');
  const force=[.27,.58,.88].map(vel=>rms(pluck12(takes,{...v,vel}).ch[0],0,8640));
  assert.ok(force[0]<force[1] && force[1]<force[2], p+' '+force);
  const moving=pluck12(takes,{...v,art:'deep',deep:.6});
  const deep=pluck12(takes,{...v,art:'deep'});
  assert.notDeepEqual(moving.ch[0],deep.ch[0]);
  const alt=pluck12(takes,{...v,rep:1});
  assert.ok(alt.alt && alt.sample.startsWith('pair-'));
  assert.equal(choose12(takes,{...v,orn:'chu',dur:.26}).transplant,true);
}
const seq=finger12([{t:0,p:60},{t:.1,p:62},{t:.17,p:60},{t:.31,p:60}],1);
assert.equal(seq[0].choke,.17);assert.equal(seq[1].choke,1);
assert.deepEqual(seq.map(n=>n.rep),[0,0,1,2]);
assert.equal(seq[3].choke,.69);
assert.ok(pluck12(takes,seq[0]).ch[0].length<RATE*.24);
const bank=new Bank();bank.gaya12=takes;
bank.find=()=>{ throw Error('전용 연주 중 다른 녹음 요청'); };
const sources=new Set();
let count=0;
for (const tori of Object.keys(TORI)) for (const jd of Object.keys(JANGDAN)) for (let seed=1;seed<=3;seed++) {
  const s=construct({insts:['gayageum'],bars:8,jd,tori,seed});
  assert.ok(uses12(s,s.tracks[0]));
  for(const e of score(s,false)){
    assert.equal(e.sanjo12,true);
    const z=choose12(takes,e).take;
    assert.ok(z.file.startsWith('sanjo_gayageum_'));
    sources.add(z.art);count++;
  }
}
console.log('단음 240개, 252곡', count, '음', [...sources]);
const s=construct({insts:['gayageum'],bars:2,tori:'t_yuk',jd:'jungjung',seed:6});
const legacy=structuredClone(s);
delete legacy.tracks[0].sanjo12;
assert.ok(!score(legacy).some(e=>e.sanjo12));
assert.ok(!score({...s,rule:0}).some(e=>e.sanjo12));
assert.equal(construct(s.build,legacy).tracks[0].sanjo12,undefined);
// 가락 넣기는 편곡 단계를 바꿔도 연주 음색을 자동 교체하지 않는다.
for (const level of [0, 1, 2]) {
  const variants = arrange(readSol('솔 도 레 미 | 솔 - 도 -'), { level, sanjo12: false });
  assert.ok(variants.some(({song})=>song.tracks.some(t=>t.inst==='gayageum')));
  for (const {song} of variants) assert.ok(!score(song).some(e=>e.sanjo12));
}
assert.ok(!uses12(s,{...s.tracks[0],phrase:'x'}));
assert.equal(bank.need(s),null);
const one=score(s)[0];
const voiced = sound(bank,'gayageum',one,0);
assert.ok(!voiced.fake);
const solo = pluck12(takes,{...one,sanjo12:false});
assert.ok(Math.abs(peak(voiced.ch)/peak(solo.ch)-2.82)<.001);
for(const loop of [true,false]){
  const out=await render(s,bank,{loop});
  assert.equal(out.fakes,0);
  assert.ok(peak(out.ch)>.05 && peak(out.ch)<1 && Number.isFinite(out.lufs));
}
const events=phrases[0].notes.map(([t,i,vel,dur,art='plain'])=>({p:OPEN12[i-1],t,vel,dur,art}));
assert.deepEqual(events.map(x=>x.art),Object.keys(ART12));
const y=dry12(takes,events);
assert.deepEqual(y,dry12(takes,events));
const stereo=await stereo12(y,.16);
assert.ok(peak(stereo)<=.881 && peak(stereo)>.15);
console.log('전용 악기·강약·줄막기·시김새·반복 경계·이전 곡·독주·WAV 음량 점검 통과');
