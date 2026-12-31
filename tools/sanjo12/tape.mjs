import { RATE, room, convolve, peak } from '../../packages/instruments/dsp.js';
import { finger12, pluck12 } from '../../packages/instruments/gaya12.js';

// 연주 기록은 독립적인 시간(초), 세기, 조율, 농현 깊이와 직접 누른 궤적을 포함한다.
export function dry12(takes, events) {
  const list = finger12(events.map(e=>({...e})).sort((a,b)=>a.t-b.t));
  const n = Math.ceil(RATE*(Math.max(0,...list.map(v=>v.t))+5.5));
  const mono = new Float32Array(n);
  let end = 0;
  for (const v of list) {
    const y = pluck12(takes, v).ch[0];
    const at = Math.round(RATE*v.t);
    for(let i=0; i<y.length && at+i<n; i++) mono[at+i] += y[i];
    end = Math.max(end, at+y.length);
  }
  return mono.subarray(0,Math.min(n,end+RATE*.75));
}

export async function stereo12(dry, amount, pause) {
  const channels = [];
  for(const ir of room('bang')) {
    const y = amount ? await convolve(dry, ir, pause) : new Float32Array(dry.length);
    for(let i=0;i<y.length;i++) y[i]=dry[i]+amount*y[i];
    channels.push(y);
  }
  const gain = Math.min(1.2, .88/Math.max(.001,peak(channels)));
  for(const y of channels) for(let i=0;i<y.length;i++) y[i]*=gain;
  return channels;
}


// DAW에서 파일만 따로 옮겨도 원녹음의 출처가 남는다. 기존 PCM과 길이는 바꾸지 않는다.
export function credit12(pcm, title, marks = []) {
  const enc = new TextEncoder();
  const u32 = v => { const b=new Uint8Array(4); new DataView(b.buffer).setUint32(0,v,true); return b; };
  function cat(...parts) {
    const all = new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));
    let at=0;
    for (const part of parts) {all.set(part,at); at+=part.length;}
    return all;
  }
  const chunk = (type,b) => cat(enc.encode(type),u32(b.length),b,new Uint8Array(b.length&1));
  const str = s=>enc.encode(s+'\0');
  const info = chunk('LIST',cat(enc.encode('INFO'),chunk('INAM',str(title)),
    chunk('ICMT',str('음원 · 국립국악원 국악기 디지털 음원, 가야금 단음 발췌 및 가공 (공공누리 제1유형) · National Gugak Center, Korea · https://www.gugak.go.kr/digitaleum/front/monotone/list.do'))));
  const extra=[info];
  if (marks.length) {
    extra.push(chunk('cue ',cat(u32(marks.length),...marks.map(([s],i)=>
      cat(u32(i+1),u32(Math.round(s*RATE)),enc.encode('data'),u32(0),u32(0),u32(Math.round(s*RATE)))))));
    extra.push(chunk('LIST',cat(enc.encode('adtl'),...marks.map(([,label],i)=>chunk('labl',cat(u32(i+1),str(label)))))));
  }
  const data = cat(pcm,...extra);
  data.set(u32(data.length-8),4);
  return data;
}
