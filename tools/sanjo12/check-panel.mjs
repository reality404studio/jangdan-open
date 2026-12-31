// node tools/sanjo12/check-panel.mjs <Sanjo12.html>
// 생성한 단일 파일을 오프라인에서 점검한다. AudioContext는 오디오 버퍼와 예약 내역을 기록하는 대역이다.
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createCanvas } from '@napi-rs/canvas';
import assert from 'node:assert/strict';

const html=readFileSync(process.argv[2],'utf8');
const [start,rest]=html.split('<script type="application/octet-stream" id="data12">');
const [data, js]=rest.split('</script>\n<script>');
const code=js.slice(0,js.indexOf('</script>'));
assert.ok(code.includes('boot();') && data.length>2e7);
for(const w of [390,1180]){
  const dom = new JSDOM(start+'<script id="data12" type="application/octet-stream"></script>',{runScripts:'outside-only',pretendToBeVisual:true});
  const W=dom.window, D=W.document, $=id=>D.getElementById(id);
  const logs=[],errors=[];
  $('data12').textContent=data;
  W.atob=s=>Buffer.from(s,'base64').toString('latin1');
  W.TextEncoder=TextEncoder; W.TextDecoder=TextDecoder; W.Blob=Blob;
  W.addEventListener('error',e=>errors.push(e.message));
  const C=W.HTMLCanvasElement.prototype;
  Object.defineProperty(C,'clientWidth',{get(){return this.id==='grain'?(w>800?770:362):280;}});
  Object.defineProperty(C,'clientHeight',{get(){return this.id==='grain'?480:44;}});
  C.getContext=function(){this.real=createCanvas(this.width,this.height);return this.real.getContext('2d');};
  const param=()=>({value:0,setTargetAtTime(v,t,k){assert.ok(Number.isFinite(v+t+k));},cancelScheduledValues(){}});
  const obj=(extra={})=>({connect(n){return n;},...extra});
  let clock=1, saved;
  W.AudioContext=class{
    state='running';destination=obj();sampleRate=48000; get currentTime(){return clock;}
    createGain(){return obj({gain:param()});}
    createDynamicsCompressor(){return obj({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});}
    createConvolver(){return obj();}
    createBuffer(ch,n,sr){return {length:n,numberOfChannels:ch,duration:n/sr,samples:[],copyToChannel(a,i){assert.equal(a.length,n);this.samples[i]=a;}};}
    createBufferSource(){return obj({playbackRate:param(),start(t){logs.push(this.buffer);},stop(){}});}
  };
  W.URL.createObjectURL=file=>{saved=file;return 'blob:test';};
  W.HTMLAnchorElement.prototype.click=()=>{};
  W.requestAnimationFrame=()=>0;
  const timer=W.setTimeout.bind(W);
  W.setTimeout=(cb,t=0)=>t>=120000||cb.name==='warm'?0:timer(cb,t);
  const sleep=t=>new Promise(resolve=>setTimeout(resolve,t));
  W.eval(code);
  await sleep(5);
  assert.ok(!$('play').disabled,$('msg').textContent);
  assert.equal($('keys').children.length,12);
  assert.equal($('techs').children.length,7);
  assert.equal($('clip').children.length,2);
  const input=(type,code,more={})=>D.body.dispatchEvent(new W.KeyboardEvent(type,{code,bubbles:true,...more}));
  for(let j=1;j<=7;j++){
    input('keydown','Digit'+j);input('keydown','KeyH');clock+=.52;input('keyup','KeyH');
    assert.ok($('readout').textContent.startsWith('6번 줄'));
  }
  assert.equal(logs.length,7);
  for(const c of logs)assert.ok(c.samples[0].some(x=>Math.abs(x)>.01));
  $('play').click();assert.equal(logs.length,8);$('play').click();
  $('rec').click();assert.ok($('play').disabled);
  input('keydown','Digit1'); input('keydown','KeyD');clock+=.15;input('keyup','KeyD');
  clock+=.12;
  const pad=$('keys');pad.setPointerCapture=()=>{};pad.getBoundingClientRect=()=>({top:0,height:460});
  pad.onpointerdown({button:0,pointerId:1,clientX:185,clientY:228,preventDefault(){}});
  clock+=.18;pad.onpointermove({pointerId:1,clientX:102,clientY:228});
  clock+=.35;pad.onpointerup({pointerId:1});
  $('rec').click();assert.equal($('clip').options.length,3);
  $('play').click();const take=logs.at(-1);
  assert.ok(take.duration>1 && take.duration<7);
  $('play').click();$('save').click();
  for(let j=0;j<250 && !saved;j++)await sleep(20);
  assert.ok(saved, $('msg').textContent);
  const file=Buffer.from(await saved.arrayBuffer());
  assert.equal(file.readUInt32LE(24),48000);
  assert.ok(file.includes(Buffer.from('국립국악원')));
  assert.equal(file.readUInt16LE(34),24);
  assert.equal(file.readUInt16LE(22),2);
  assert.equal(file.readUInt32LE(40),6*take.length);
  const inputPort={id:'keyboard'};
  W.navigator.requestMIDIAccess=async()=>({inputs:new Map([['keyboard',inputPort]])});
  await $('midi').onclick();
  for(const data of [[144,26,88],[144,60,64],[224,0,98],[128,60,0]])inputPort.onmidimessage({data,target:inputPort});
  assert.ok($('readout').textContent.includes('깊은 농현'));
  await $('midi').onclick();
  assert.equal(inputPort.onmidimessage,null);
  assert.equal(errors.length,0,errors.join(','));
  console.log(w, logs.length,'buffers, WAV export',file.length);
  W.close();
}
