// 음높이, 장단, 선법, 악기. 숫자 하나(midi)가 반음 하나이고 60이 가온도(C4)다.
import { TORI } from './tori.js';
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const midiOf = (f) => 69 + 12 * Math.log2(f / 440);
const LETTER = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SOL = ['도', '', '레', '', '미', '파', '', '솔', '', '라', '', '시'];
const YUL = ['남', '무', '응', '황', '대', '태', '협', '고', '중', '유', '임', '이']; // 황종을 E♭로 둔 향악 율명. C=남려
export const letter = (m) => LETTER[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export const solfa = (m, key) => SOL[(((m - key) % 12) + 12) % 12];
export const yul = (m) => YUL[((m % 12) + 12) % 12];
/** 'E4', 'Bb3' → midi */
export const toMidi = (s) => { const [, l, a, o] = /^([A-G])(#|b)?(-?\d)$/.exec(s); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + (Number(o) + 1) * 12; };

/** 장단. groups 는 한 장단의 큰 박과 그 안의 소박 수, bpm 은 큰 박의 빠르기(국악사전 범위 안. 장구 꼴은 beat.js) */
export const JANGDAN = {
  gutgeori: { name: '굿거리', groups: [3, 3, 3, 3], bpm: 84 },
  jajin: { name: '자진모리', groups: [3, 3, 3, 3], bpm: 105 },
  semachi: { name: '세마치', groups: [3, 3, 3], bpm: 84 },
  jungjung: { name: '중중모리', groups: [3, 3, 3, 3], bpm: 72 },
  jungmori: { name: '중모리', groups: Array(12).fill(2), bpm: 84 },
  jinyang: { name: '진양조', groups: Array(6).fill(3), bpm: 40 },
  eotmori: { name: '엇모리', groups: [3, 2, 3, 2], bpm: 76 },
  hwimori: { name: '휘모리', groups: [2, 2, 2, 2], bpm: 132 },
  dongsal: { name: '동살풀이', groups: [2, 2, 2, 2], bpm: 104 },
  taryeong: { name: '타령', groups: [3, 3, 3, 3], bpm: 54 },
  dodeuri: { name: '도드리', groups: Array(6).fill(3), bpm: 63 },
  eotjung: { name: '엇중모리', groups: Array(6).fill(2), bpm: 92 },
};
export const stepsOf = (jd) => JANGDAN[jd].groups.reduce((a, b) => a + b, 0);
export const stepSec = (song) => 60 / (song.bpm * stepsOf(song.jd) / JANGDAN[song.jd].groups.length);
export const barSec = (song) => stepSec(song) * stepsOf(song.jd);

/** 선법. set 은 '도'에서 잰 반음, home 은 본청. shake 는 떠는 음, fall 은 꺾는 음(그 음에서 아래로) */
export const MODES = {
  pyeong: { name: '평조', set: [7, 9, 0, 2, 4], home: 7, say: '솔라도레미, 밝고 너그러워요' },
  gyemyeon: { name: '계면조', set: [9, 0, 2, 4, 7], home: 9, say: '라도레미솔, 차분하고 애틋해요' },
  menari: { name: '메나리토리', set: [4, 7, 9, 0, 2], home: 9, say: '미솔라도레, 동쪽 산골 민요의 음이에요' },
  yukja: { name: '육자배기토리', set: [4, 9, 11, 0], home: 9, shake: 4, fall: 11, say: '미라시도, 미는 떨고 도에서 시로 꺾어요' },
  ...Object.fromEntries(Object.entries(TORI).map(([k, t]) => [k, { name: t.name, set: t.set, home: t.home, tori: true, say: `${t.where} 민요의 말씨, ${t.feel}` }])),
  seven: { name: '일곱 음', set: [0, 2, 4, 5, 7, 9, 11], home: 0, say: '도레미파솔라시, 25현 가야금에 어울려요' },
};

/** 줄 맞추기. '도'(기본 C3=48)에서 잰 반음 */
export const TUNES = {
  sanjo: { name: '산조 12줄', at: [-5, 0, 2, 7, 9, 12, 14, 16, 19, 21, 24, 26] },
  jeongak: { name: '정악 12줄', at: [-5, -3, 0, 2, 7, 9, 12, 14, 16, 19, 21, 24] },
  s25: { name: '25줄', at: Array.from({ length: 25 }, (_, i) => -10 + 12 * Math.floor(i / 7) + [0, 2, 3, 5, 7, 9, 10][i % 7]) },
};

/** 악기. fam: 뜯기 pluck, 활 bow, 불기 wind, 치기 hit. temp 가 있으면 임시 소리가 있다 */
export const INSTS = {
  gayageum: { name: '가야금', fam: 'pluck', lo: 38, hi: 79, color: '#8a5a1e', temp: true, words: ['가야금', '가얏고', 'gayageum', 'gayagum', 'kayageum', 'kayagum', 'gyg'] },
  geomungo: { name: '거문고', fam: 'pluck', lo: 34, hi: 70, color: '#5b3a6b', temp: true, words: ['거문고', '현금', 'geomungo', 'komungo', 'gmg'] },
  haegeum: { name: '해금', fam: 'bow', lo: 57, hi: 86, color: '#a24326', temp: true, words: ['해금', 'haegeum', 'haegum'] },
  daegeum: { name: '대금', fam: 'wind', lo: 58, hi: 87, color: '#4c6b2f', temp: true, words: ['대금', '젓대', 'daegeum', 'daegum', 'taegum'] },
  janggu: { name: '장구', fam: 'hit', color: '#3a332b', temp: true, strokes: ['덩', '덕', '쿵', '기덕', '더러러러', '더'], words: ['장구', '장고', '설장구', 'janggu', 'janggo', 'jangu', 'changgo'] },
  pungmul: { name: '북과 쇠', fam: 'hit', color: '#2b5f78', temp: true, strokes: ['북', '징', '꽹과리', '박'], words: ['꽹과리', '꽹가리', '징', '북', '박', '소고', '좌고', '용고', '운라', 'buk', 'jing', 'kkwaenggwari', 'bak'] },
  ajaeng: { name: '아쟁', fam: 'bow', lo: 38, hi: 69, color: '#94456a', temp: true, words: ['아쟁', 'ajaeng'] },
  piri: { name: '피리', fam: 'wind', lo: 51, hi: 75, color: '#6a6f1e', temp: true, words: ['피리', 'piri'] },
  sogeum: { name: '소금', fam: 'wind', lo: 70, hi: 98, color: '#1f7261', temp: true, words: ['소금', 'sogeum'] },
  danso: { name: '단소', fam: 'wind', lo: 67, hi: 91, color: '#3f7a48', temp: true, words: ['단소', 'danso'] },
  taepyeongso: { name: '태평소', fam: 'wind', lo: 65, hi: 91, color: '#a85a14', temp: true, words: ['태평소', '새납', '호적', 'taepyeongso'] },
  yanggeum: { name: '양금', fam: 'pluck', lo: 48, hi: 86, color: '#4f6480', temp: true, words: ['양금', 'yanggeum'] },
  bipa: { name: '비파', fam: 'pluck', lo: 40, hi: 76, color: '#85562f', temp: true, words: ['비파', 'bipa'] },
  pyeon: { name: '편종과 편경', fam: 'pluck', lo: 60, hi: 84, color: '#35706b', temp: true, words: ['편종', '편경', '특종', '특경', 'pyeonjong', 'pyeongyeong'] },
};
export const instName = (id) => INSTS[id]?.name ?? id;

/** 시김새 */
export const ORN = {
  '': { name: '그대로', mark: '' }, gulg: { name: '굵은 농음', mark: '≋', say: '크고 느리게 떨어요', rule: true }, yalp: { name: '얇은 농음', mark: '~', say: '잔잔하게 떨어요', rule: true }, nong: { name: '농현', mark: '~', say: '줄을 눌러 떨어요', old: true },
  kkeok: { name: '꺾는음', mark: 'ㄱ', say: '위에서 툭 꺾어 내려요' }, toe: { name: '퇴성', mark: '↘', say: '끝을 흘려 내려요' }, chu: { name: '추성', mark: '↗', say: '끝을 밀어 올려요' }, jeon: { name: '전성', mark: '^', say: '한 번 빠르게 굴려요' },
  kkal: { name: '깔딱', mark: '˚', say: '넘어가기 직전에 살짝 들렸다 꺼져요', fam: 'bow', rule: true }, kku: { name: '앞 꾸밈음', mark: '⁘', say: '윗음을 살짝 스치고 들어가요', rule: true }, seul: { name: '슬기둥', mark: '⁝', say: '앞줄 둘을 스치고 들어가요', fam: 'pluck' },
};

/** 악보 격자의 줄. 위가 높은 음이다. tune: 줄 맞춤 이름, 'mode', 'all' */
export function rowsOf(track, song) {
  const inst = INSTS[track.inst];
  if (track.phrase) return [{ p: track.phrase, name: '악구' }];
  if (inst.fam === 'hit') return [...inst.strokes].map((p) => ({ p, name: p }));
  const base = 48 + song.key, { set, home } = MODES[song.mode], out = [];
  if (TUNES[track.tune]) for (const [i, d] of TUNES[track.tune].at.entries()) out.push({ p: base + d, string: i + 1 });
  else for (let p = inst.lo; p <= inst.hi; p++) if (track.tune === 'all' || set.includes((((p - base) % 12) + 12) % 12)) out.push({ p });
  for (const row of out) { const d = (((row.p - base) % 12) + 12) % 12; row.home = d === home, row.off = !set.includes(d); }
  // 줄에 없는 음을 이미 쓰고 있으면 그 줄도 보여 준다
  for (const n of track.notes) if (!out.some((r) => r.p === n.p)) out.push({ p: n.p, off: true, extra: true });
  return out.sort((a, b) => b.p - a.p);
}
