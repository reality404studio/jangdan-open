// 열두 줄. 국립국악원 산조가야금 단음 전용. 다른 악기/악구가 이 표에 들어올 경로는 없다.
import { RATE, biquad, filter } from './dsp.js';
import { unpackNote } from './codec.js';

export const OPEN12 = [43, 48, 50, 55, 57, 60, 62, 64, 67, 69, 72, 74];
export const ART12 = { plain: '뜯기', light: '얕은 농현', deep: '깊은 농현', roll: '굴림', rise: '추성', break: '꺾기와 농현', pair: '연튕김' };
export const uses12 = (song, track) => !!((song?.rule === 1 || song?.performanceVersion === 1) && track?.inst === 'gayageum' && track.sanjo12 && !track.phrase);
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = u => { const x = clip(u, 0, 1); return x*x*(3-2*x); };
const id12 = (art, idx, layer) => art + '-' + String(idx+1).padStart(2, '0') + '-' + layer;

export async function open12(bytes, progress) {
  const len = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + len)));
  if (meta.rate !== RATE || meta.version !== 1 || meta.rows.length !== 240) throw Error('산조 12현 자료 형식');
  const takes = new Map();
  let offset = len + 4;
  for (const z of meta.rows) {
    if (OPEN12[z.idx] !== z.midi || !Object.hasOwn(ART12, z.art) || z.id !== id12(z.art, z.idx, z.layer) ||
        ![0,1,2].includes(z.layer) || (z.art === 'deep' && z.layer === 2) ||
        takes.has(z.id) || !Number.isInteger(z.n) || z.n < 9600 || z.n > RATE*5 ||
        !Number.isInteger(z.size) || z.size <= 0 || z.size + offset > bytes.length) throw Error('잘못된 단음 ' + z.id);
    const block = bytes.subarray(offset, offset + z.size);
    let decoded;
    takes.set(z.id, { ...z, get pcm() { return decoded ??= unpackNote(block, z.n); } });
    offset += z.size;
    if (progress && takes.size % 6 === 0) await progress(takes.size / 240);
  }
  if (offset !== bytes.length) throw Error('깨진 산조 12현 자료');
  return takes;
}

// 두 음 사이를 누를 때 아래 줄을 먼저 고른다. 먼 음역과 퇴성은 이동량이 작은 줄로 옮긴다.
// 음역 밖에서도 곡에 적힌 높이를 지키되 똑같은 튜닝의 오픈 스트링인 척하지 않는다.
export function string12(v) {
  if (Number.isInteger(v.idx) && OPEN12[v.idx] != null) return v.idx;
  const p = v.p - (v.orn === 'toe' ? Math.min(3, 2*(v.deep ?? 1)) : 0);
  const lower = OPEN12.findLastIndex(m => m <= p + .001);
  if (lower < 0) return 0;
  return lower < 11 && p - OPEN12[lower] > 2.1 ? lower + 1 : lower;
}

// 한 트랙 안에서만 현 상태를 이어받는다. 마지막 타도 반복 경계 너머 첫 타를 본다.
export function finger12(events, lap = 0) {
  const last = new Map(), first = new Map();
  for (const v of events) {
    const idx = v.idx = string12(v), prev = last.get(idx);
    v.rep = 0;
    delete v.choke;
    if (prev) {
      const gap = prev.choke = Math.max(0, v.t - prev.t);
      if (gap < .64) v.rep = prev.rep + 1;
    } else first.set(idx, v);
    last.set(idx, v);
  }
  if (lap) for (const [i, v] of last) v.choke = Math.max(0, lap + first.get(i).t - v.t);
  return events;
}

const map12 = { yalp: 'light', nong: 'light', gulg: 'deep', jeon: 'roll', chu: 'rise', kkeok: 'break', pair: 'pair' };
export function choose12(takes, v) {
  const idx = string12(v), vel = clip(v.vel ?? .72, 0, 1), dur = v.dur ?? 1;
  const art = v.art ?? map12[v.orn] ?? 'plain';
  const aim = (v.deep ?? 1) < .04 && !['plain','pair'].includes(art) ? 'plain' : art;
  const layer = aim === 'deep' ? (vel < .45 ? 0 : 1) : vel < .385 ? 0 : vel < .755 ? 1 : 2;
  // 짧은 꺾기와 추성은 녹음 속 손이 아직 움직이기도 전에 끝난다.
  // 그때에만 같은 줄의 뜯기에 실측한 손의 경로를 옮긴다.
  const transplant = !v.art && ((aim === 'break' && dur < .56) || (aim === 'rise' && dur < .58));
  const alt = aim === 'plain' && !v.orn && v.rep % 2 === 1 && !v.raw;
  const take = takes.get(id12(alt ? 'pair' : transplant ? 'plain' : aim, idx, layer));
  const gesture = transplant ? takes.get(id12(aim, idx, layer)) : take;
  if (!take || !gesture) throw Error('산조가야금 단음이 없어요');
  return { idx, take, gesture, alt, transplant, vel, dur, aim };
}

function contour(points, t) {
  const f = clip(t*100, 0, points.length-1), i = Math.floor(f);
  return points[i] + ((points[i+1] ?? points[i]) - points[i])*(f-i);
}
function drawn(points, t) {
  for (let i = 1; i < points.length; i++) if (t < points[i][0]) {
    const [a, x] = points[i-1], [b, y] = points[i];
    return x + (y-x)*clip((t-a)/Math.max(.0001, b-a), 0, 1);
  }
  return points.at(-1)[1];
}
const cubic = (x, j, f) => {
  const a = x[j-1] ?? 0, b = x[j] ?? 0, c = x[j+1] ?? 0, d = x[j+2] ?? 0;
  return b + .5*f*(c-a + f*(2*a - 5*b + 4*c-d + f*(3*(b-c)+d-a)));
};
export const release12 = ring => .026 + .65 * Math.max(0, ring ?? .55);
export function pluck12(takes, v) {
  const { idx, take: z, gesture, vel, dur, alt, transplant, aim } = choose12(takes, v);
  const raw = !!v.raw, x = z.pcm;
  const skip = alt ? z.second + z.lead - 168 : 0;
  const deep = clip(v.deep ?? 1, 0, 2);
  const shift = (v.p - z.midi)*100 - (v.native ? 0 : z.cents);
  const ratio = 2 ** (shift/1200);
  const rate = Math.max(.05, ratio);
  const lead = (alt ? 168 : z.lead) / (RATE * rate);
  const damp = release12(v.ring);
  const next = v.choke ?? Infinity;
  const seconds = Math.min((x.length-skip)/RATE/rate * (v.orn === 'toe' || v.b?.length ? 1.35 : 1.1),
                           dur + 6*damp + lead, next + lead + .045);
  const y = new Float32Array(Math.max(1, Math.ceil(RATE * seconds)));
  const stroke = gesture.curve;
  const curve = (t, sourceTime) => {
    let cents = v.b?.length ? drawn(v.b, t) : 0;
    if (transplant) {
      const q = t/Math.max(.1, dur);
      // 꺾는 순간은 녹음마다 달라, 풀리기 시작한 곳을 기준으로 읽는다.
      if (aim === 'break') cents += deep * contour(stroke, .26 + .29*smooth((q-.07)/.52));
      else cents += deep * contour(stroke, .59*smooth((q-.16)/.76));
    } else if (v.orn === 'toe') cents -= deep*200*smooth((t/dur-.35)/.56);
    else if (v.orn === 'kku') cents += deep*200*(1-smooth((t-.046)/.06));
    else if (stroke.length && deep !== 1) cents += (deep-1)*contour(stroke, sourceTime);
    return clip(cents, -600, 640);
  };
  // 기본 깊이에서는 농현 녹음 위에 떨림을 더하지 않는다. 음고를 바꿀 때도 원음의 시간축을 따라간다.
  const moving = !raw && (transplant || v.orn === 'toe' || v.orn === 'kku' || (stroke.length && deep !== 1) || v.b?.length);
  let pos = skip, speed = rate, ds = 0, stop = y.length;
  // 작업실의 다른 트랙은 원음의 앞 0.4초를 기준으로 맞춘다. 전용 악기는 0.18초를
  // 써서 짧은 첫소리의 에너지가 다르다. 같은 가락을 섞어 잰 차이를 작업실에서만 보상.
  const gain = z.gain * vel**1.23 * .91 / 32768 * (v.sanjo12 ? 2.82 : 1);
  for (let i = 0; i < y.length; i++) {
    if (pos >= x.length-1) { stop = i; break; }
    const t = i/RATE - lead;
    if (moving && !(i % 32)) {
      const value = sec => rate * 2**(curve(Math.max(0, t+sec), (pos-z.lead)/RATE + sec*speed)/1200);
      speed = value(0);
      ds = (value(32/RATE) - speed)/32;
    }
    const j = Math.floor(pos);
    // 같은 줄을 다시 뜯기 직전 손이 닿는 순간에만 빠르게 막고 다른 줄은 저절로 잦아들게 둔다.
    let g = gain;
    if (alt && i < 150) g *= smooth(i/150);
    if (t > dur) g *= Math.exp(-(t-dur)/damp);
    if (t > next-.012) g *= Math.exp(-(t-next+.012)/.008);
    y[i] = cubic(x, j, pos-j) * g;
    pos += speed;
    speed += ds;
  }
  const tail = Math.min(480, stop);
  for (let j = 0; j < tail; j++) y[stop-1-j] *= smooth(j/tail);
  const out = y.subarray(0, Math.max(1, stop));
  if (!raw) {
    const bright = ((v.tone ?? .5)-.5)*15 + (vel - [.26,.58,.89][z.layer])*3.2;
    if (Math.abs(bright) > .05) filter(out, biquad('shelf', 2800, .71, RATE, bright));
    if (Math.abs(shift) > 85) filter(out, biquad('shelf', 1600, .71, RATE, clip(-shift*.0065, -3, 3)));
  }
  return { ch: [out], pre: lead, fake: false, idx, sample: z.id, alt, transplant };
}

// 손 연주도 같은 테이크 선택과 어택을 쓴다. 손을 뗀 뒤 여운은 계속 바꿀 수 있다.
export function live12(ctx, takes, v, to, at = ctx.currentTime) {
  const note = pluck12(takes, { ...v, dur: 6 });
  const src = ctx.createBufferSource(), g = ctx.createGain();
  const buffer = ctx.createBuffer(1, note.ch[0].length, RATE);
  buffer.copyToChannel(note.ch[0], 0);
  src.buffer = buffer;
  src.connect(g).connect(to);
  src.start(at);
  let muted = false;
  const stop = (time, tc) => {
    if (muted) return;
    if (tc <= .008) muted = true;
    g.gain.cancelScheduledValues(time);
    g.gain.setTargetAtTime(0, time, tc);
    try { src.stop(time + tc*7); } catch { /* 이미 끝난 줄 */ }
  };
  return { src, g, at, sample: note.sample, alt: note.alt,
    bend: (c, time = ctx.currentTime) => src.playbackRate.setTargetAtTime(2**(clip(c,-400,500)/1200),time,.009),
    off: (time = ctx.currentTime) => stop(time, release12(v.ring)),
    cut: (time = ctx.currentTime) => stop(time, .008) };
}


// 작업실 편집기에서도 이 악기에서 실제로 고를 수 있는 이름을 보여 준다.
export function ornaments12(all, song, track, takes) {
  if (!takes || !uses12(song,track)) return all;
  const choices = {...all};
  for (const [k, a] of Object.entries(map12)) {
    if (k !== 'nong') choices[k] = {...all[k], name: ART12[a]};
  }
  choices.pair = { name: ART12.pair, mark: 'Ⅱ', say: '한 번에 두 번 튕긴 녹음이에요', fam:'pluck' };
  return choices;
}
