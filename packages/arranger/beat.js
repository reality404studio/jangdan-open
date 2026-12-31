// 장단 본. "기본"은 기본 꼴을 그대로 되풀이한다. 잔가락·성글게를 고르면 네 장단이 한 묶음으로 숨 쉰다: 내고, 달고, 맺고, 푼다.
// 한 타는 [소박 자리, 구음, 세기]. gibon 기본꼴, jan 잔가락, seong 성근 꼴, maek 맺는 장단(정해진 자리의 덕을 가장 세게 친다)
// 근거: 한국민족문화대백과사전 장단, 굿거리장단, 세마치장단. 국악사전 장구. 새 판(3)의 기본 꼴 근거는 아래 REF 에 적었다.
import { JANGDAN, stepsOf, dice, hash } from '@jangdan/score';
export const BEATS = {
  gutgeori: { feel: '흥청흥청 걷는 춤', gibon: '0덩95 2기덕55 3쿵70 4더러러러50 6쿵80 8기덕55 9쿵66 10더러러러45', jan: '0덩95 2기덕55 3쿵70 4덕45 5덕40 6쿵82 7덕48 8기덕60 9쿵68 10덕45 11덕38', seong: '0덩88 3쿵60 6쿵72 8덕52 9쿵55', maek: '0덩90 2기덕52 3쿵66 4더러러러48 6덕100 8덕50 9쿵62 11덕42' },
  jajin: { feel: '통통 튀는 잰걸음', gibon: '0덩92 3쿵62 6쿵76 8덕66 9쿵60', jan: '0덩94 2덕48 3쿵64 4덕50 6쿵78 8덕68 9쿵62 10덕50', seong: '0덩86 6쿵70 8덕56', maek: '0덩92 2덕50 3쿵62 4덕52 6쿵70 8덕100 9쿵60 11덕46' },
  semachi: { feel: '빙글 도는 세 박', gibon: '0덩92 3덩72 5덕60 6쿵68 7덕52', jan: '0덩94 2덕46 3덩74 5덕62 6쿵70 7덕54 8덕40', seong: '0덩86 3쿵58 5덕50 6쿵54', maek: '0덩90 3쿵64 5덕56 6덕100 7덕48' },
  jungjung: { feel: '덩실덩실 어깨춤', gibon: '0덩92 2덕54 3쿵66 4덕50 5덕46 6쿵72 7쿵60 8덕70 9쿵64 11쿵52', jan: '0덩94 2기덕56 3쿵66 4덕52 5덕48 6쿵74 7쿵62 8덕74 9쿵66 10덕44 11쿵54', seong: '0덩86 2덕48 3쿵58 6쿵66 8덕56', maek: '0덩90 2덕52 3쿵62 4덕52 5덕50 6쿵68 7쿵60 8덕100 9쿵58' },
  jungmori: { feel: '이야기하듯 느긋하게', gibon: '0덩90 2쿵52 4덕60 6쿵54 8덕56 10덕50 12쿵66 14쿵52 16덕62 18쿵58 22쿵48', jan: '0덩90 2쿵52 4덕60 5덕40 6쿵56 8덕58 9덕42 10덕52 12쿵68 14쿵54 15덕40 16덕64 18쿵60 20쿵46 22쿵50 23덕36', seong: '0덩84 4덕50 6쿵50 12쿵58 18쿵50', maek: '0덩90 2쿵52 4덕60 6쿵56 8덕58 10덕54 12쿵68 14쿵58 16덕100 18쿵56' },
  jinyang: { feel: '가장 느리고 깊은 숨', gibon: '0덩82 12덕44 15덕40', jan: '0쿵72 9쿵40 12덕48 15더러러러42', seong: '0쿵68 12덕40', maek: '0덩84 6쿵46 12덕100 15덕48' },
  hwimori: { feel: '몰아치는 빠른 네 박', gibon: '0덩94 2덩66 4쿵72 5덕62 6쿵60', jan: '0덩94 1덕44 2덕58 3덕46 4쿵74 5덕66 6쿵62 7덕46', seong: '0덩86 4쿵64 5덕52', maek: '0덩92 2덕56 4쿵66 5덕100 6쿵56' },
  dongsal: { feel: '엇박이 도는 굿판', gibon: '0덩92 1덕54 2덕66 3덕52 4쿵74 5덕60 6쿵66 7쿵54', jan: '0덩94 1덕56 2덕68 2.5덕38 3덕54 4쿵76 5덕62 5.5덕36 6쿵68 7쿵58', seong: '0덩86 2덕56 4쿵64 6쿵56', maek: '0덩92 1덕54 2덕64 3덕54 4쿵70 5덕100 7쿵52' },
  eotmori: { feel: '절뚝이는 열 박', gibon: '0덩92 2쿵54 3덕68 5쿵70 7쿵52 8덕66', jan: '0덩94 2쿵56 3덕70 4덕44 5쿵72 6덕42 7쿵56 8덕70 9덕44', seong: '0덩86 3덕56 5쿵60 8덕54', maek: '0덩92 2쿵54 3덕62 5쿵66 7덕100 8덕50' },
  taryeong: { feel: '의젓하게 끄덕이는', gibon: '0덩90 3기덕62 5덕48 6덩74 8기덕60 11덕50', jan: '0덩92 3기덕62 5덕50 6덩76 8기덕62 9쿵52 10덕42 11덕52', seong: '0덩84 3덕52 6쿵62 8덕50', maek: '0덩90 3기덕60 5덕50 6덕96 8기덕58 11덕46' },
  dodeuri: { feel: '돌고 도는 여섯 박', gibon: '0덩88 6기덕60 9쿵66 12더러러러52', jan: '0덩90 5덕40 6기덕62 9쿵68 12더러러러54 15쿵50 17덕40', seong: '0덩82 6덕50 9쿵56', maek: '0덩88 6기덕58 9쿵64 12덕94 15쿵48' },
  eotjung: { feel: '마무리로 넘어가는 여섯 박', gibon: '0덩90 2쿵54 4덕64 6쿵66 8덕60 10쿵54', jan: '0덩92 2쿵56 3덕42 4덕66 6쿵68 8덕62 9덕44 10쿵56', seong: '0덩84 4덕54 6쿵58', maek: '0덩90 2쿵54 4덕60 6쿵62 8덕98 10쿵50' },
};
/** 표준 꼴(국악사전 자진모리장단 ①, ②). 기본 장단과 구별하여 고를 수 있다.
 *  앞 네 장단은 ①, 뒤 네 장단은 ②, 넷째마다 여덟째 소박을 세게 쳐 맺는다. 비우는 장단은 두지 않는다. 세기는 악보에 없어 우리가 정했다.
 *  장구 본의 판(jang) 2 부터 쓴다. 그 전에 지은 곡은 BEATS 의 옛 꼴로 다시 짓는다 */
const STD = { jajin: ['0덩94 3덩80 6덩80 8덕66 9쿵68 10덕58', '0덩94 2덕56 3쿵68 4덕56 6덩82 8덕66 9쿵68 10덕58'] };
const CLOSE = 8;
/** 판 3 부터 꼴을 자료에 맞춘 장단. 여기 없는 장단과 꼴은 BEATS 를 그대로 쓴다. 세기는 악보에 없어 우리가 정했다.
 *  엇모리·휘모리: 국립국악원 『교과서 표준악보집』(2022) 410~411쪽. 타령: 국악사전 느린타령.
 *  엇모리의 세기는 국악원 장구 시범(산조 엇모리 첫 장단)의 타별 크기에 맞춰 실제 소리를 재서 골랐다.
 *  진양조: 같은 책 408쪽의 네 장단 한 묶음(배열은 장단 순서, 기본 꼴만) */
const REF = {
  eotmori: { gibon: '0덩92 2덕58 3쿵64 5쿵64 7덕92 8쿵60', jan: '0덩94 2덕60 3쿵64 4덕44 5쿵64 6덕42 7덕92 8쿵60 9덕44', seong: '0덩86 3쿵60 5쿵60 7덕84', maek: '0덩92 2덕54 3쿵62 5쿵64 7덕100 8쿵50' },
  hwimori: { gibon: '0덩94 2덕62 3덕56 4쿵72 5덕58 6쿵62', jan: '0덩94 1덕44 2덕60 3덕54 4쿵74 5덕60 6쿵64 7덕46', seong: '0덩86 4쿵64 6쿵52', maek: '0덩92 2덕56 3덕50 4쿵66 5덕100 6쿵56' },
  taryeong: { gibon: '0덩90 3기덕60 5덕50 6쿵72 8기덕68 11덕48', jan: '0덩92 3기덕62 5덕50 6쿵74 8기덕68 9쿵52 10덕42 11덕52', seong: '0덩84 3덕52 6쿵62 8덕50', maek: '0덩90 3기덕60 5덕50 6쿵60 8덕96 11덕46' },
  jinyang: { gibon: ['0덩82 12덕46 15덕40', '0쿵72 12덕46 13덕38 15덕44 17덕36', '0쿵72 12덕100', '0쿵72 12쿵56 13쿵46 15쿵54 17쿵44'] },
};
/** 판 4 의 맺는 장단. 센 타는 표준악보의 (>) 자리에만 준다: 굿거리는 아홉째 소박. 표시가 없는 장단(FLAT)은 맺음 강세를 지어내지 않고 고른 꼴을 잇는다(장단 헌법 제4조) */
const CLOSE4 = { gutgeori: '0덩90 2기덕52 3쿵66 4더러러러48 6쿵62 8덕100 9쿵60 10더러러러42' }, FLAT = ['semachi', 'hwimori', 'dongsal', 'dodeuri'];
const ref = (jd, form, jang, bar) => { if (jang >= 4 && form === 'maek' && CLOSE4[jd]) return CLOSE4[jd]; const x = jang >= 3 ? REF[jd]?.[form] : undefined; return Array.isArray(x) ? x[bar % x.length] : x; };
const std = (jd, form, jang) => jang >= 2 && form !== 'seong' ? STD[jd]?.[form === 'gibon' ? 0 : 1] : undefined;
const SLOW = ['jinyang', 'jungmori']; // 느린 장단은 몰아치지 않고 잔가락으로 친다
export const hits = (jd, form = 'gibon', jang = 1, bar = 0) => form === 'mul' && !SLOW.includes(jd) ? mul(jd, () => 0.5, false).sort((a, b) => a.s - b.s) : (std(jd, form, jang) ?? ref(jd, form, jang, bar) ?? BEATS[jd]?.[form === 'mul' ? 'jan' : form] ?? '').split(' ').filter(Boolean).map((w) => { const [, s, p, v] = /^([\d.]+)(\D+)(\d+)$/.exec(w); return { s: Number(s), p, v: std(jd, form, jang) && form === 'maek' && Number(s) === CLOSE ? 1 : Number(v) / 100 }; });
export const FORMS = { gibon: ['기본', '정해진 꼴 그대로'], jan: ['잔가락', '사이를 촘촘히 채워요'], seong: ['성글게', '비워서 숨을 줘요'], mul: ['몰아치기', '풍물처럼 쉴 새 없이 채를 이어요'] };
/** 몰아치는 꼴: 묶음마다 큰 타 하나에 채 둘을 잇고, 사이사이 궁편을 구궁 하고 겹쳐 친다. maek 이면 끝 묶음에서 딱 멈춘다 */
function mul(jd, r, maek) {
  const out = []; let s = 0; const gs = JANGDAN[jd].groups; for (const [i, g] of gs.entries()) { const stop = maek && i === gs.length - 1, dbl = r() < (i ? 0.55 : 0.25); out.push({ s, p: i % 2 && r() < 0.6 ? '쿵' : '덩', v: stop ? 1 : i ? 0.86 : 0.97 }); if (!stop) { if (dbl) out.push({ s: s + 0.4, p: '쿵', v: 0.66 }); for (let k = 1; k < g; k++) out.push({ s: s + k, p: '덕', v: k === g - 1 ? 0.8 : 0.66 }); } s += g; }
  return out;
}

/** bar 째 장단의 장구 가락. form: 고른 꼴. 판 3 의 "기본"은 그대로 되풀이한다.
 *  그 밖(옛 판, 잔가락, 성글게)은 단락의 끝에서 둘째 장단에서 맺고, 끝 장단은 비워 다음을 받는다. role 은 단락 안의 자리(danrak.js) */
export function drums(jd, bar, bars, { form = 'gibon', seed = 1, jang = 1, role = bar % 4 } = {}) {
  const n = stepsOf(jd), r = dice(hash(jd + bar) + seed), at = role, last = bar === bars - 1;
  if (STD[jd] && jang >= 2 && (form === 'gibon' || form === 'jan')) return standard(jd, bar, form, r);
  if (jang >= 3 && form === 'gibon') return hits(jd, form, jang, bar).map((h) => ({ s: bar * n + h.s, p: h.p, l: 1, v: h.v }));
  const use = last ? 'seong' : at === 2 && bars > 3 && !(jang >= 4 && FLAT.includes(jd)) ? 'maek' : at === 3 && form !== 'jan' ? 'seong' : at === 1 && form === 'gibon' && r() < 0.35 ? 'jan' : form;
  const out = (form === 'mul' && !SLOW.includes(jd) ? mul(jd, r, at === 3 || last) : hits(jd, use, jang >= 3 && !STD[jd] ? jang : 1, bar)).map((h) => ({ s: bar * n + h.s, p: h.p, l: 1, v: Math.round(Math.max(0.12, Math.min(1, h.v * (0.95 + r() * 0.1))) * 100) / 100 }));
  // 푸는 장단의 끝을 가벼운 채로 이어 다음 장단을 부른다
  if (at === 3 && !last && !['seong', 'mul'].includes(form) && r() < 0.7) { const g = JANGDAN[jd].groups.at(-1); for (let k = g > 2 ? 2 : 1; k > 0; k--) if (!out.some((h) => h.s === bar * n + n - k)) out.push({ s: bar * n + n - k, p: '덕', l: 1, v: 0.52 - k * 0.09 }); }
  // 센 타의 떨림이 남아 있을 때 채 끝으로 살짝 건드린다. 두 떨림이 만나 배음이 생긴다
  if (use === 'jan') for (const h of [...out]) if (['덩', '쿵'].includes(h.p) && h.v > 0.68 && h.s + 1 < bar * n + n && !out.some((x) => x.s > h.s && x.s <= h.s + 1) && r() < 0.4) out.push({ s: h.s + 1, p: '더', l: 1, v: Math.round((0.2 + r() * 0.1) * 100) / 100 });
  return out.sort((a, b) => a.s - b.s);
}
/** 표준 꼴 한 장단. 귀로 고른 소리 그대로라 세기를 흩지 않는다(손의 고르지 않음은 엔진이 얹는다) */
function standard(jd, bar, form, r) {
  const n = stepsOf(jd), end = (bar + 1) * n, out = hits(jd, form === 'jan' || bar % 8 >= 4 ? 'jan' : 'gibon', 2).map((h) => ({ s: bar * n + h.s, p: h.p, l: 1, v: bar % 4 === 3 && h.s === CLOSE ? 1 : h.v }));
  if (form === 'jan') for (const h of [...out]) if (['덩', '쿵'].includes(h.p) && h.v > 0.68 && h.s + 1 < end && !out.some((x) => x.s > h.s && x.s <= h.s + 1) && r() < 0.4) out.push({ s: h.s + 1, p: '더', l: 1, v: Math.round((0.2 + r() * 0.1) * 100) / 100 });
  return out.sort((a, b) => a.s - b.s);
}
/** 북과 쇠. 징은 묶음의 첫머리에서 한 번, 북은 큰 박을 짚고, 꽹과리는 판이 달아오를 때만 */
export function pungmul(jd, bar, bars, { heat = 0, jang = 1 } = {}) {
  const n = stepsOf(jd), out = [], put = (s, p, v) => out.push({ s: bar * n + s, p, l: p === '징' ? n : 1, v }); if (bar % 4 === 0) put(0, '징', 0.62);
  const heads = []; let s = 0; for (const g of JANGDAN[jd].groups) heads.push(s), s += g; const half = heads[Math.floor(heads.length / 2)]; put(0, '북', 0.7); if (bar % 4 !== 3) put(half, '북', 0.52);
  if (heat) for (const h of STD[jd] && jang >= 2 ? hits(jd, bar % 4 === 3 ? 'maek' : heat > 1 || bar % 8 >= 4 ? 'jan' : 'gibon', 2) : jang >= 3 ? hits(jd, 'gibon', 3, bar) : hits(jd, bar % 4 === 2 ? 'maek' : heat > 1 ? 'jan' : 'gibon')) put(h.s, '꽹과리', h.v * (h.p === '쿵' || h.p === '덩' ? 0.75 : 0.5));
  return out;
}
