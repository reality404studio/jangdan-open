// 자진모리 표준 꼴(국악사전 ①, ②). 전에 지은 곡은 옛 꼴을 지킨다
const { construct } = await import('@jangdan/arranger'), { drums, hits } = await import('@jangdan/arranger'), { JANGDAN } = await import('@jangdan/score');
let bad = 0; const ok = (s, v) => { console.log(v ? '✓' : '✗ 실패', s); if (!v) bad++; };
const at = (l, b) => l.filter((x) => x.s >= b * 12 && x.s < (b + 1) * 12).map((x) => `${x.s - b * 12}${x.p}`).join(' ');
const one = '0덩 3덩 6덩 8덕 9쿵 10덕', two = '0덩 2덕 3쿵 4덕 6덩 8덕 9쿵 10덕';
const s = construct({ jd: 'jajin', insts: ['janggu'], bars: 16, seed: 1 }), l = s.tracks[0].notes;
ok('앞 네 장단은 ①, 뒤 네 장단은 ②', [0, 1, 2, 3, 8].every((b) => at(l, b) === one) && [4, 5, 6, 7, 12].every((b) => at(l, b) === two));
ok('넷째마다 여덟째 소박으로 맺는다', Array.from({ length: 16 }, (_, b) => l.find((x) => x.s === b * 12 + 8).v).every((v, b) => (v === 1) === (b % 4 === 3)));
let empty = 0; for (let seed = 1; seed <= 100; seed++) for (const bars of [8, 16, 24, 32]) for (const form of ['gibon', 'jan']) for (let b = 0; b < bars; b++) { const d = drums('jajin', b, bars, { form, seed, jang: 2 }); for (let q = 0; q < 4; q++) empty += !d.some((x) => Math.floor((x.s - b * 12) / 3) === q); }
ok('큰 박이 비는 장단이 없다: ' + empty, empty === 0);
ok('빠르기 105', s.bpm === 105 && JANGDAN.jajin.bpm === 105 && s.build.jang === 4);
ok('장단 카드의 그림도 새 꼴', hits('jajin', 'gibon', 2).map((x) => x.s + x.p).join(' ') === one);
const old = { ...s, build: { ...s.build, jang: undefined }, bpm: 96 }, re = construct({ ...old.build, bpm: old.bpm, seed: 2 }, old);
ok('전에 지은 곡은 다시 지어도 옛 꼴', re.build.jang === 1 && at(re.tracks[0].notes, 0) === '0덩 3쿵 6쿵 8덕 9쿵' && re.bpm === 96);
const moved = construct({ ...old.build, jd: 'jajin', bpm: undefined }, { ...old, jd: 'gutgeori' });
ok('장단을 자진모리로 바꾸면 새 꼴', moved.build.jang === 4 && at(moved.tracks[0].notes, 0) === one);
const kept = construct({ ...s.build, bpm: s.bpm }, { ...s, build: { ...s.build, jang: 2 } });
ok('판 2 로 지은 곡은 판 2 그대로', kept.build.jang === 2);
console.log(bad ? '오류: ' + bad : '오류: 없음'); process.exit(bad ? 1 : 0);
