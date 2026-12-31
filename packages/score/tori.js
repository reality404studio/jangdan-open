// 토리. 고장마다 다른 민요의 말씨다. 음의 이름뿐 아니라 어느 음을 떨고, 꺾고, 흘리고, 어디서 맺는지까지 적는다.
// 근거: 한국민족문화대백과사전 토리, 육자배기토리, 메나리토리. 국악사전 경토리, 수심가토리, 난봉가토리, 시김새.
// set 은 '도'에서 잰 반음, home 은 맺는 음. up 은 가락이 딛는 음(올라갈 때도 내려갈 때도), pass 는 내려올 때만 스치는 음: { 음: [앞 음, 뒤 음] }
// floor 는 맺는 음에서 가장 낮게 내려가는 칸. 틀(A, B..)은 장단마다 [들어가는 음, 나오는 음]
// say 는 음마다의 말씨: gulg 굵게 떤다, yalp 얇게 떤다, toe 흘려 내린다, kkeok 꺾어 내린다, flat 곧게 낸다
export const TORI = {
  t_sin: { floor: -2, name: '신경토리', tag: '아리랑, 풍년가', where: '서울과 경기', feel: '맑고 다정해요', set: [7, 9, 0, 2, 4], up: [7, 9, 0, 2, 4], home: 0, say: { 0: 'flat', 7: 'yalp', 4: 'yalp' }, best: ['semachi', 'gutgeori', 'jungjung'],
    A: [[0, 1], [2, 0], [2, 1], [-1, 0]], A2: [[0, 2], [3, 1], [2, 1], [-1, 0]], B: [[3, 4], [3, 2], [2, 1], [-1, 0]], C: [[5, 4], [4, 2], [3, 1], [1, 0]] },
  t_jin: { floor: 0, name: '진경토리', tag: '창부타령, 태평가', where: '서울과 경기', feel: '환하고 흥겨워요', set: [7, 9, 0, 2, 4], up: [7, 9, 0, 2, 4], home: 7, say: { 7: 'flat', 0: 'yalp', 4: 'yalp' }, best: ['gutgeori', 'jajin', 'taryeong'],
    A: [[4, 5], [5, 3], [4, 2], [1, 0]], A2: [[4, 6], [5, 4], [3, 2], [1, 0]], B: [[7, 6], [6, 5], [4, 2], [1, 0]], C: [[5, 7], [6, 4], [3, 2], [2, 0]] },
  t_ban: { floor: -1, name: '반경토리', tag: '한강수타령, 베틀가', where: '서울과 경기', feel: '차분하고 단정해요', set: [9, 0, 2, 4, 7], up: [9, 0, 2, 4, 7], home: 9, say: { 9: 'flat', 4: 'yalp', 0: 'yalp' }, best: ['gutgeori', 'dodeuri', 'semachi'],
    A: [[3, 2], [3, 1], [2, 3], [1, 0]], A2: [[3, 4], [3, 2], [1, 2], [1, 0]], B: [[5, 4], [5, 3], [3, 2], [1, 0]], C: [[5, 6], [5, 3], [2, 1], [1, 0]] },
  t_yuk: { floor: -1, name: '육자배기토리', tag: '진도아리랑, 농부가', where: '전라도', feel: '짙고 구성져요', set: [4, 9, 11, 0, 2], up: [4, 9, 0, 2], home: 9, pass: { 11: [0, 9] }, say: { 4: 'gulg', 9: 'flat', 11: 'kkeok' }, rare: [2], best: ['jungmori', 'jungjung', 'jinyang', 'semachi'],
    A: [[-1, 0], [1, 0], [1, 0], [1, -1]], A2: [[-1, 1], [1, 0], [1, 0], [1, 0]], B: [[3, 1], [3, 1], [1, 0], [1, -1]], C: [[4, 3], [4, 1], [3, 0], [1, 0]] },
  t_men: { floor: -1, name: '메나리토리', tag: '강원도아리랑, 한오백년', where: '강원도와 경상도', feel: '아련하고 쓸쓸해요', set: [4, 7, 9, 0, 2], up: [4, 9, 0, 2], home: 9, pass: { 7: [9, 4] }, say: { 2: 'toe', 9: 'flat', 4: 'yalp' }, best: ['eotmori', 'jungmori', 'semachi', 'jungjung'],
    A: [[-1, 1], [2, 0], [1, 0], [0, -1]], A2: [[1, 2], [2, 0], [1, 0], [0, -1]], B: [[3, 2], [3, 1], [2, 0], [0, -1]], C: [[3, 4], [3, 1], [2, 1], [1, 0]] },
  t_susim: { floor: -1, name: '수심가토리', tag: '수심가, 엮음수심가', where: '평안도', feel: '깊고 애달파요', set: [2, 4, 7, 9, 0], up: [2, 4, 9, 0], home: 2, say: { 9: 'gulg', 0: 'toe', 2: 'flat' }, rare: [1], best: ['jungmori', 'gutgeori', 'dodeuri'],
    A: [[0, 2], [3, 2], [2, 1], [-1, 0]], A2: [[2, 3], [3, 2], [2, 0], [-1, 0]], B: [[2, 4], [3, 2], [3, 2], [1, 0]], C: [[4, 3], [3, 2], [2, 0], [-1, 0]] },
  t_nan: { floor: 0, name: '난봉가토리', tag: '산염불, 몽금포타령', where: '황해도', feel: '밝은데 어딘가 시려요', set: [9, 0, 2, 4, 7], up: [9, 0, 4, 7], home: 9, say: { 4: 'gulg', 0: 'toe', 9: 'flat' }, best: ['gutgeori', 'jungmori', 'jajin'],
    A: [[2, 3], [2, 1], [2, 1], [1, 0]], A2: [[2, 4], [3, 2], [2, 1], [1, 0]], B: [[4, 5], [4, 2], [3, 1], [1, 0]], C: [[4, 3], [4, 2], [2, 1], [1, 0]] },
};
const mod = (x) => ((x % 12) + 12) % 12;
/** 낮은 음부터 높은 음까지 토리가 딛는 음. base 는 '도'의 높이 */
export const ladder = (id, base, lo, hi, all = false) => { const { up, set } = TORI[id], use = all ? set : up, out = []; for (let p = lo; p <= hi; p++) if (use.includes(mod(p - base))) out.push(p); return out; };
export const degree = (p, base) => mod(p - base);

/** 가락에서 토리를 벗어난 자리를 찾는다 → [{ n, why }]. 음을 지을 때도, 지은 뒤 살필 때도 같은 잣대를 쓴다 */
export function faults(id, base, notes, { style = true } = {}) {
  const t = TORI[id], out = [], l = [...notes].filter((n) => typeof n.p === 'number').sort((a, b) => a.s - b.s);
  for (const [i, n] of l.entries()) {
    const d = degree(n.p, base), was = l[i - 1], next = l[i + 1]; if (!t.set.includes(d)) { out.push({ n, why: '이 토리에 없는 음' }); continue; }
    const pass = t.pass?.[d]; if (pass) { if (!was || degree(was.p, base) !== pass[0] || was.p < n.p) out.push({ n, why: '내려올 때만 스치는 음' }); else if (!next || next.p > n.p) out.push({ n, why: '스친 뒤에는 내려가야 하는 음' }); }
    const a = l[i - 3], b = l[i - 2]; if (style && a && was.p - b.p === -2 && b.p - a.p === 2 && n.p - was.p === -3) out.push({ n, why: '솔라솔미 꼴' }); // 프로젝트의 작곡 취향에 따른 검사
  }
  return out;
}
/** 어떤 음이든 토리 안의 가장 가까운 음으로 */
export const into = (id, base, p) => { for (let k = 0; k < 7; k++) for (const q of [p - k, p + k]) if (TORI[id].set.includes(mod(q - base))) return q; return p; };
