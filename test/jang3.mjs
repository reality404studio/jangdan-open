// 장단 판 3: "기본"은 기본 꼴을 그대로 되풀이한다. 근거: 국립국악원 『교과서 표준악보집』(2022) 408~411쪽, 국악사전, 한국민족문화대백과(동살풀이)
const { construct } = await import('@jangdan/arranger'), { drums, pungmul } = await import('@jangdan/arranger'), { JANGDAN, stepsOf } = await import('@jangdan/score');
let bad = 0; const ok = (s, v) => { console.log(v ? '✓' : '✗ 실패', s); if (!v) bad++; };
// 자리는 0부터(소박). 덩·쿵이 아닌 채 소리는 모두 덕으로 본다
const side = (p) => (p === '덩' || p === '쿵' ? p : '덕'), shape = (l, at) => l.map((x) => `${x.s - at}${side(x.p)}`).join(' ');
const BOOK = {
  gutgeori: ['0덩 2덕 3쿵 4덕 6쿵 8덕 9쿵 10덕'], jajin: ['0덩 3덩 6덩 8덕 9쿵 10덕'], semachi: ['0덩 3덩 5덕 6쿵 7덕'], jungjung: ['0덩 2덕 3쿵 4덕 5덕 6쿵 7쿵 8덕 9쿵 11쿵'],
  jungmori: ['0덩 2쿵 4덕 6쿵 8덕 10덕 12쿵 14쿵 16덕 18쿵 22쿵'], jinyang: ['0덩 12덕 15덕', '0쿵 12덕 13덕 15덕 17덕', '0쿵 12덕', '0쿵 12쿵 13쿵 15쿵 17쿵'], eotmori: ['0덩 2덕 3쿵 5쿵 7덕 8쿵'],
  hwimori: ['0덩 2덕 3덕 4쿵 5덕 6쿵'], dongsal: ['0덩 1덕 2덕 3덕 4쿵 5덕 6쿵 7쿵'], taryeong: ['0덩 3덕 5덕 6쿵 8덕 11덕'], dodeuri: ['0덩 6덕 9쿵 12덕'], eotjung: ['0덩 2쿵 4덕 6쿵 8덕 10쿵'],
};
const wrong = []; for (const [jd, book] of Object.entries(BOOK)) for (let seed = 1; seed <= 20; seed++) for (const bars of [4, 8, 16]) { const n = stepsOf(jd); for (let b = 0; b < bars; b++) { // 자진모리는 선택한 대로 앞 네 장단 ①, 뒤 네 장단 ②
  const want = jd === 'jajin' && b % 8 >= 4 ? '0덩 2덕 3쿵 4덕 6덩 8덕 9쿵 10덕' : book[b % book.length]; if (shape(drums(jd, b, bars, { form: 'gibon', seed, jang: 3 }), b * n) !== want) wrong.push(jd); } }
ok('12장단 "기본"이 악보와 같다' + (wrong.length ? ': ' + [...new Set(wrong)] : ''), !wrong.length && Object.keys(BOOK).length === Object.keys(JANGDAN).length);
const vel = (jd, s, bar = 0) => drums(jd, bar, 8, { jang: 3 }).find((x) => x.s === bar * stepsOf(jd) + s).v;
ok('센 타: 엇모리 여덟째, 타령 아홉째, 진양조 셋째 장단', vel('eotmori', 7) > Math.max(vel('eotmori', 2), vel('eotmori', 3), vel('eotmori', 5), vel('eotmori', 8)) && vel('taryeong', 8) > vel('taryeong', 3) && vel('jinyang', 12, 2) === 1);
for (const jd of ['eotmori', 'hwimori', 'taryeong']) { const n = stepsOf(jd), core = BOOK[jd][0].split(' '), miss = []; for (let b = 0; b < 7; b++) { /* 마지막 장단은 성글게 닫는다 */ const got = shape(drums(jd, b, 8, { form: 'jan', seed: 2, jang: 3 }), b * n).split(' '); if (b % 4 !== 2 && !core.every((x) => got.includes(x))) miss.push(b); } ok(`${JANGDAN[jd].name} 잔가락은 기본 꼴 위에 얹힌다`, !miss.length); }
const R = { gutgeori: [80, 90], jajin: [90, 144], semachi: [80, 90], jungjung: [50, 90], jungmori: [70, 100], eotmori: [72, 80] };
ok('빠르기가 사전 범위 안(엇모리는 ♪=180~200)', Object.entries(R).every(([k, [a, z]]) => JANGDAN[k].bpm >= a && JANGDAN[k].bpm <= z));
const q = construct({ jd: 'eotmori', insts: ['janggu', 'pungmul'], bars: 8, seed: 3 });
ok('새 곡은 판 4(기본 꼴은 판 3 과 같다), 꽹과리·북도 지어진다', q.build.jang === 4 && q.bpm === 76 && q.tracks.every((t) => t.notes.length) && pungmul('eotmori', 1, 8, { jang: 3, heat: 1 }).filter((x) => x.p === '꽹과리').map((x) => x.s - 10).join() === '0,2,3,5,7,8');
const old = { ...q, bpm: 96, build: { ...q.build, jang: 2 } }, re = construct({ ...old.build, bpm: 96 }, old);
ok('전에 지은 곡은 판과 빠르기를 지킨다', re.build.jang === 2 && re.bpm === 96 && shape(re.tracks[0].notes.filter((x) => x.s < 10), 0) === '0덩 2쿵 3덕 5쿵 7쿵 8덕');
console.log(bad ? '오류: ' + bad : '오류: 없음'); process.exit(bad ? 1 : 0);
