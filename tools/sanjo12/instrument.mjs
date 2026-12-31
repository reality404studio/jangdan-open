import { RATE, room, dice } from '../../packages/instruments/dsp.js';
import { wav } from '../../packages/instruments/zip.js';
import { OPEN12, ART12, open12, live12, string12 } from '../../packages/instruments/gaya12.js';
import { phrases } from './demo.mjs';
import { dry12, stereo12, credit12 } from './tape.mjs';

const $ = id => document.getElementById(id);
const setMsg = s => $('msg').textContent = s;
const amt = id => Number($(id).value)/100;
const pause = () => new Promise(ok => setTimeout(ok,0));
const syllables = '청흥둥당동징땅지찡칭쫑쨍';
const notes12 = 'G2 C3 D3 G3 A3 C4 D4 E4 G4 A4 C5 D5'.split(' ');
const letters = [..."ASDFGHJKL;']"];
const codes = [...letters.slice(0,9).map(c=>'Key'+c),'Semicolon','Quote','BracketRight'];
const arts = Object.keys(ART12);
const explanations = [
  '손끝으로 뜯은 뒤 줄이 잦아들 때까지 들어보세요.',
  '줄을 살짝 눌렀다 풀어요. 힘에 따라 떨림도 달라져요.',
  '약·중 두 녹음을 씁니다. 세게 뜯으면 중간 녹음의 크기를 올려요.',
  '튕긴 직후 줄을 한 번 빠르게 눌렀다 놓아요.',
  '울리는 줄을 천천히 밀어 음을 올려요.',
  '눌러 둔 줄을 뜯고, 힘을 풀며 가볍게 떨어요.',
  '두 번 이어서 튕긴 녹음이에요. 한 번 눌러 보세요.'
];
const keys = [], lights = [];
let art = 'plain', ctx, bus, send, takes, playback, recording, exporting = false;
const held = new Map(), last = new Map();
const library = phrases.map(({name,notes})=>({
  name, events:notes.map(([t,n,vel,dur,a='plain'])=>({t,p:OPEN12[n-1],idx:n-1,vel,dur,art:a,deep:1,ring:.6}))
}));
const activeClip = () => library[+$('clip').value];
const lengthOf = events => Math.max(0,...events.map(e=>e.t+e.dur))+.8;
const fmt = t => Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const nextFrame = cb => requestAnimationFrame(cb);

function canvasFor(id) {
  const canvas = $(id), k = Math.min(2, window.devicePixelRatio||1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = Math.round(w*k); canvas.height = Math.round(h*k);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(k,0,0,k,0,0);
  return { g, w, h };
}
function wood() {
  const a = canvasFor('grain');
  if (!a) return;
  const {g,w,h} = a, r = dice(712);
  const fill = g.createLinearGradient(0,0,w,0);
  for (const [x,c] of [[0,'#321d12'],[.118,'#4c2917'],[.128,'#311a10'],[.138,'#8b4b27'],[.29,'#b4723c'],[.49,'#c8874a'],[.71,'#b77339'],[.871,'#99512b'],[.88,'#351b10'],[1,'#3e2114']]) fill.addColorStop(x,c);
  g.fillStyle=fill;g.fillRect(0,0,w,h);
  for(let i=0;i<h*3;i++) {
    const y = r()*h, slope = (r()-.5)*1.8;
    g.strokeStyle = r()>.48?'rgba(54,20,9,'+r()*.18+')':'rgba(255,223,162,'+r()*.15+')';
    g.lineWidth=.3+r()*.94;
    g.beginPath();
    for(let x=0;x<=w+7;x+=7) {
      const f = y + Math.sin(x*.011+y*.02)*1.2 + Math.sin(x*.006+y*.076)*2.2 + slope*x/w + r()*.22;
      if(x===0)g.moveTo(x,f);else g.lineTo(x,f);
    }
    g.stroke();
  }
  const shine=g.createLinearGradient(0,0,0,h);
  for(const [y,c] of [[0,'#211004aa'],[.045,'#190b0422'],[.29,'#ffe6b621'],[.64,'#fff4ba09'],[.96,'#13060033'],[1,'#160903ab']])shine.addColorStop(y,c);
  g.fillStyle=shine;g.fillRect(0,0,w,h);
  for(const x of [.129,.879]) {
    g.fillStyle='#1f100a';g.fillRect(x*w-3,0,6,h);
    g.fillStyle='#ebb974';g.fillRect(x*w-1,0,1.4,h);
    g.fillStyle='#714427';g.fillRect(x*w+1,0,1,h);
  }
}
function diagram() {
  const a = canvasFor('wave'); if (!a || !activeClip()) return;
  const {g,w,h}=a, list=recording?.events??activeClip().events;
  const d = recording ? Math.max(4, lengthOf(list)) : (playback?.duration ?? lengthOf(list));
  for(let i=1;i<d;i++) {
    g.fillStyle='#e2d9ac12';g.fillRect(w*i/d,0,1,h);
  }
  for (const ev of list) {
    const x=ev.t*w/d,y=(1-ev.idx/11)*(h-10)+5;
    g.fillStyle='rgba(249,203,132,'+(.35+.62*ev.vel)+')';
    g.fillRect(x,y-1.5, Math.max(2,ev.dur*w/d-1),2.5);
    g.fillStyle='#f6e2bd';g.fillRect(x,y-2.35,2,4.7);
  }
  if(!playback && !recording) $('clock').textContent=fmt(0)+' / '+fmt(d);
}
function makeKeys() {
  for(let i=11;i>=0;i--) {
    const b = document.createElement('button'); b.className='key'; b.dataset.idx=i;
    b.disabled=true;
    b.setAttribute('aria-label',(i+1)+'번 줄 '+syllables[i]+' '+notes12[i]+' 자판 '+letters[i]);
    b.style.setProperty('--th',(1.3+(11-i)*.115)+'px');
    b.style.setProperty('--bridge',(19+50*(1-2**(-(OPEN12[i]-43)/15)))+'%');
    b.innerHTML='<span><small>'+String(i+1).padStart(2,'0')+'</small>'+syllables[i]+'</span>'+
    '<svg class="bridge" viewBox="0 0 36 24" aria-hidden="true"><path fill="#422417" stroke="#2a180b" d="M1 22Q8 18 13 3L22 3Q28 18 35 22H26Q18 11 10 22Z"/><path fill="#875534" d="M3 20L14 5L22 5L31 18Q19 9 3 20"/><path fill="#ffe4af" d="M12 5Q12 2 15 2H21Q24 2 24 5L22 7H14Z"/></svg>'+
    '<i></i><b>'+notes12[i]+'<kbd>'+letters[i]+'</kbd></b>';
    b.addEventListener('click',e=>{if(e.detail===0){hit('assist'+i, OPEN12[i]);setTimeout(()=>letGo('assist'+i),550);}});
    keys[i]=b; $('keys').append(b);
  }
  arts.forEach((name,k)=>{
    const b = document.createElement('button');
    b.innerHTML='<em>'+(k+1)+'</em>'+ART12[name];
    b.onclick = ()=>selectArt(k);
    $('techs').append(b);
  });
  selectArt(0);
}
function selectArt(k) {
  art=arts[k];
  Array.from($('techs').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k)));
  $('depth').disabled=['plain','pair'].includes(art);
  $('artInfo').textContent=explanations[k];
}
function pulse(note) {
  const i=note.idx;
  const b=keys[i];
  clearTimeout(lights[i]);
  b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring');
  lights[i]=setTimeout(()=>b.classList.remove('ring'),Math.min(1200,Math.max(210,1000*(note.dur??.55))));
  const layer = note.vel < (note.art === 'deep' ? .45 : .385) ? '약' : note.vel < .755 || note.art === 'deep' ? '중' : '강';
  $('readout').textContent=(i+1)+'번 줄  ·  '+syllables[i]+' '+notes12[i]+'  /  '+ART12[note.art]+'  ·  '+layer;
}
function options12(k) {
  $('clip').replaceChildren(...library.map((s,i)=>new Option(s.name,String(i))));
  $('clip').value=String(k); diagram();
}
function wake() {
  if (!takes) return false;
  try {
    if (!ctx) {
      const C=window.AudioContext||window.webkitAudioContext;
      try {ctx=new C({sampleRate:RATE,latencyHint:'interactive'});} catch {ctx=new C();}
      bus=ctx.createGain();bus.gain.value=.81;
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-3;limiter.knee.value=4;limiter.ratio.value=14;limiter.attack.value=.002;limiter.release.value=.12;
      bus.connect(limiter).connect(ctx.destination);
      send=ctx.createGain();send.gain.value=amt('room');
      const reverb=ctx.createConvolver(), ir=room('bang'), sr=ctx.sampleRate;
      const buf=ctx.createBuffer(2,Math.round(ir[0].length*sr/RATE),sr);
      ir.forEach((c,i)=>buf.copyToChannel(sr===RATE?c:Float32Array.from({length:buf.length},(_,j)=>c[Math.min(c.length-1,Math.floor(j*RATE/sr))]*RATE/sr),i));
      reverb.normalize=false; reverb.buffer=buf;
      bus.connect(send).connect(reverb).connect(limiter);
    }
    if(ctx.state!=='running') ctx.resume().catch(()=>setMsg('브라우저에서 오디오 재생을 허용해 주세요.'));
    return true;
  } catch {setMsg('소리를 열지 못했어요. 내려받은 파일을 Safari나 Chrome에서 열어 주세요.');return false;}
}
function hit(id,p,velocity=amt('force')) {
  if(!wake())return;
  if(playback) stopPlayback();
  if(held.has(id))letGo(id);
  const idx=string12({p}), prev=last.get(idx);
  const t=ctx.currentTime;
  const v={p,idx,vel:velocity,art,deep:amt('depth'),native:$('tuning').value==='native',
    ring:amt('release'),rep:prev && t-prev.start<.64?prev.note.rep+1:0};
  if(prev) {prev.voice.cut();prev.cut=true;}
  const voice=live12(ctx,takes,v,bus);
  const start=ctx.currentTime;
  const key={voice,note:v,start};
  held.set(id,key);last.set(idx,key);
  if(recording) {
    recording.zero ??= start;
    v.t=start-recording.zero;v.dur=.3;recording.events.push(v);diagram();
  }
  pulse(v);
}
function press(id,cents) {
  const h=held.get(id);if(!h||h.cut)return;
  const c=Math.min(300,Math.max(-200,cents));
  h.voice.bend(c);
  const t=ctx.currentTime-h.start;
  if(h.note.t!==undefined) {
    const b=h.note.b??=[[0,0]];
    if(b.length>1 && t-b.at(-1)[0]<.008) b.pop();
    b.push([t,c]);
  }
}
function letGo(id) {
  const h=held.get(id); if(!h)return;
  held.delete(id);
  h.note.dur=Math.max(.04,ctx.currentTime-h.start);
  if(!h.cut)h.voice.off();
}
function releaseAll(stop) {
  for(const id of [...held.keys()]) letGo(id);
  if(stop) {
    for(const h of last.values())h.voice.cut();
    last.clear();
  }
}
const pads=new Map(), board=$('keys');
function rowAt(ev) {
  const box=board.getBoundingClientRect();
  return Math.min(11, Math.max(0, 11-Math.floor((ev.clientY-box.top-14)*12/(box.height-28))));
}
board.onpointerdown=e=>{
  if(!takes||e.button>0)return;
  e.preventDefault();board.setPointerCapture(e.pointerId);
  const i=rowAt(e);pads.set(e.pointerId,{i,x:e.clientX});
  hit(e.pointerId,OPEN12[i],amt('force')*(e.shiftKey ? .46 : 1));
};
board.onpointermove=e=>{
  const pad=pads.get(e.pointerId);if(!pad)return;
  const i=rowAt(e);
  if(i!==pad.i){
    letGo(e.pointerId);
    hit(e.pointerId,OPEN12[i],amt('force')*(e.shiftKey ? .46 : 1));
    pad.i=i;pad.x=e.clientX;
  } else {
    const d=Math.max(0,pad.x-e.clientX-3);
    if(d>0||pad.pressed)press(e.pointerId,Math.round(d*3));
    pad.pressed=d>0;
  }
};
board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{pads.delete(e.pointerId);letGo(e.pointerId);};
window.addEventListener('keydown',e=>{
  if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey||!takes)return;
  if(e.code==='Escape') {if(recording)endTake();stopPlayback();releaseAll(true);return;}
  if(e.target.tagName==='SELECT' && ['Space','Enter','ArrowDown','ArrowUp'].includes(e.code))return;
  const i=codes.indexOf(e.code), k=Number(e.code.replace(/^Digit/,''));
  if(i<0&&!(k>=1&&k<=7)&&e.code!=='Space')return;
  if(e.code==='Space' && e.target.matches('button:focus-visible'))return;
  e.preventDefault();if(e.repeat)return;
  if(i>=0)hit(e.code,OPEN12[i],amt('force')*(e.shiftKey ? .46 : 1));
  else if(k>=1&&k<=7) selectArt(k-1);
  else $('play').click();
});
window.addEventListener('keyup',e=>letGo(e.code));
window.addEventListener('blur',()=>{pads.clear();releaseAll(false);});
function refresh() {
  $('rec').textContent=recording?'■ 마침':'● 녹음';
  $('rec').setAttribute('aria-pressed',String(!!recording));
  $('play').textContent=playback?'■ 멈춤':'▶ 듣기';
  $('play').disabled=!takes||!!recording;
  $('rec').disabled=!takes||exporting;
  $('save').disabled=!takes||!!recording||exporting;
  $('clip').disabled=!!recording||exporting;
}
function stopPlayback() {
  if(playback) {
    const {src,g}=playback;
    g.gain.setTargetAtTime(0,ctx.currentTime,.009);
    try{src.stop(ctx.currentTime+.07);}catch{}
  }
  playback=null;
  $('cursor').style.left='0%';
  refresh();diagram();
}
function update() {
  if(!recording&&!playback)return;
  let t,d;
  if(recording) {
    t=recording.zero==null?0:ctx.currentTime-recording.zero;
    if(t>=90){endTake();return;}
    d=Math.max(4,lengthOf(recording.events),t);
  } else {
    t=Math.max(0,ctx.currentTime-playback.start);
    d=playback.duration;
    while(playback.events[playback.pos]?.t<=t) pulse(playback.events[playback.pos++]);
  }
  $('clock').textContent=fmt(t)+' / '+fmt(recording?90:d);
  $('cursor').style.left=Math.min(100,t/d*100)+'%';
  nextFrame(update);
}
function endTake() {
  if(!recording)return;
  releaseAll(false);
  const take=recording;recording=null;
  if(take.events.length) {
    library.push({name:'내 연주 '+(library.length-phrases.length+1),events:take.events});
    options12(library.length-1);
    setMsg('연주를 담았어요. 창을 닫기 전에 WAV로 저장하세요.');
  } else setMsg('뜯은 줄이 없어 새 녹음을 만들지 않았어요.');
  $('cursor').style.left='0%';refresh();diagram();
}
$('rec').onclick=()=>{
  if(recording)return endTake();
  if(!wake())return;
  stopPlayback();releaseAll(true);recording={events:[]};
  setMsg('첫 음부터 90초까지 담아요. 끝나면 마침을 눌러 주세요.');
  refresh();diagram();update();
};
function currentEvents() {
  return activeClip().events.map(e=>({...e, native:e.native??($('tuning').value==='native')}));
}
$('play').onclick=()=>{
  if(playback)return stopPlayback();
  if(!wake())return;
  setMsg('');releaseAll(true);
  const events=currentEvents();
  const mono=dry12(takes,events);
  const src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=ctx.createBuffer(1,mono.length,RATE);src.buffer.copyToChannel(mono,0);
  src.connect(g).connect(bus);
  playback={src,g,events,pos:0,start:ctx.currentTime+.025,duration:mono.length/RATE};
  diagram();
  src.onended=()=>{if(playback?.src===src)stopPlayback();};
  src.start(playback.start);refresh();update();
};
$('clip').onchange=()=>{stopPlayback();setMsg('');};
$('save').onclick=async()=>{
  if(!takes||exporting||recording)return;
  exporting=true;refresh();setMsg('24비트 WAV를 만들고 있어요…');
  const current=activeClip(),events=currentEvents(),wet=amt('room');
  try{
    await pause();
    const channels=await stereo12(dry12(takes,events),wet,pause);
    const file=new Blob([credit12(wav(channels,RATE,{bits:24}),current.name)],{type:'audio/wav'});
    const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='열두줄-'+current.name+'.wav';
    setMsg('다운로드가 시작되지 않으면 이 링크를 누르세요. ');
    a.textContent=a.download;$('msg').append(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);if(a.isConnected)setMsg('WAV를 다시 만들려면 저장을 눌러 주세요.');},120000);
  }catch(e){setMsg('파일을 만들지 못했어요. '+e.message);}
  finally{exporting=false;refresh();}
};
let midi;
function inputMidi({data:[status,key,val],target}) {
  const kind=status&240, channel=status&15, prefix='m'+target.id+'-'+channel+'-', id=prefix+key;
  if(kind===144&&val) {
    if(key>=24&&key<=30)selectArt(key-24);
    if(key>=43&&key<=74)hit(id,key,val/127);
  }else if(kind===128||kind===144)letGo(id);
  else if(kind===224){
    const amount=((val<<7)+key-8192)/8192;
    for(const tag of held.keys()) if(String(tag).startsWith(prefix))press(tag,amount*(amount<0?200:300));
  }else if(kind===176&&[120,123].includes(key)) releaseAll(true);
}
$('midi').onclick=async()=>{
  if(!wake())return;
  if(!navigator.requestMIDIAccess)return setMsg('이 브라우저에서는 MIDI 입력이 지원되지 않아요. 자판이나 화면으로 연주하세요.');
  try{
    if(midi){
      for(const input of midi.inputs.values())input.onmidimessage=null;
      midi.onstatechange=null;midi=null;releaseAll(false);
      $('midi').classList.remove('connected');setMsg('MIDI 연결을 껐어요.');return;
    }
    midi=await navigator.requestMIDIAccess({sysex:false});
    const link=()=>{
      for(const input of midi.inputs.values())input.onmidimessage=inputMidi;
      $('midi').classList.toggle('connected',!!midi.inputs.size);
      setMsg(midi.inputs.size?'MIDI 입력 '+midi.inputs.size+'개를 연결했어요.':'연결된 입력이 없어요. MIDI 건반을 연결하면 자동으로 받아요.');
    };
    midi.onstatechange=link;link();
  }catch{setMsg('MIDI에 접근할 수 없어요. 브라우저의 기기 권한을 확인하세요.');}
};
for(const el of document.querySelectorAll('input[type=range]')) {
  el.oninput=()=>{
    el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
    el.nextElementSibling.textContent=el.value+'%';
    if(el.id==='room'&&send)send.gain.setTargetAtTime(amt('room'),ctx.currentTime,.015);
  };el.oninput();
}
window.addEventListener('resize',()=>{wood();diagram();});
async function boot() {
  makeKeys();options12(0);wood();refresh();
  try{
    const node=$('data12'), data=atob(node.textContent.trim());
    node.remove();
    const bytes=new Uint8Array(data.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=data.charCodeAt(i);
    takes=await open12(bytes);
    keys.forEach(k=>k.disabled=false);
    $('readout').textContent='12현  ·  7가지 주법  ·  240개 녹음';
    refresh();
    // 첫 음을 바로 누를 수 있다. 남는 시간에 자주 쓰는 뜯기와 농현만 미리 준비한다.
    const queue=[...takes.values()].filter(z=>['plain','deep','light'].includes(z.art)).sort((a,b)=>Math.abs(a.layer-1)-Math.abs(b.layer-1));
    function warm(){
      if(!queue.length)return;
      if(!held.size && !recording && !playback)void queue.shift().pcm;
      setTimeout(warm,held.size||recording||playback?250:28);
    }
    setTimeout(warm,80);
  }catch(e){$('readout').textContent='녹음을 열 수 없어요.';setMsg(e.message);}
}
boot();
