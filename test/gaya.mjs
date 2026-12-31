// 가야금 산조의 결: 굵은 음과 잔 음의 놓임이 잰 값 언저리에 있고, 토리 밖으로 나가지 않는다
const { construct } = await import('@jangdan/arranger'), { faults, TORI } = await import('@jangdan/score'), { JANGDAN, stepsOf } = await import('@jangdan/score');
let bad = 0; const ok = (s, v) => { console.log(v ? '✓' : '✗ 실패', s); if (!v) bad++; };
let wrong = 0, n = 0, over = 0, gap = 0, call = 0, tot = 0, big = 0, tiny = 0, low = 0, word = 0, bars = 0; const seen = new Set();
for (const tori of Object.keys(TORI)) for (const jd of Object.keys(JANGDAN)) for (let seed = 1; seed < 5; seed++) {
  const s = construct({ tori, jd, seed, insts: ['gayageum', 'daegeum', 'janggu'], bars: 8, rich: 1 }), t = s.tracks[0].notes, k = stepsOf(jd); n += t.length, wrong += faults(tori, 48, t).length, seen.add(t.map((x) => x.p + ':' + x.s).join());
  for (const [i, x] of t.entries()) { if (!(x.l > 0) || !(x.v > 0 && x.v <= 1) || !Number.isFinite(x.p) || x.s < 0 || x.s >= 8 * k || (i && x.s < t[i - 1].s)) over++; if (x.o === 'gulg') word++; } bars += 8;
  const sec = 60 / (s.bpm * k / JANGDAN[jd].groups.length); if (sec > 0.26) for (let q = 0; q < 8 * k; q++) { const on = t.filter((x) => Math.abs(x.s - q) < 0.05), mid = t.some((x) => x.s > q + 0.05 && x.s < q + 0.95); tot++; if (!on.length) { gap++; if (mid) call++; } else { const v = Math.max(...on.map((x) => x.v)); if (v > 0.65) big++; else if (v < 0.4) tiny++; if (on.some((x) => x.p < 53)) low++; } }
}
ok(`곡 ${seen.size}개가 서로 다르다, ${n}음, 토리에 걸린 음 ${wrong}개, 잘못 놓인 음 ${over}개`, wrong === 0 && over === 0 && seen.size > 300);
const f = (x) => (100 * x).toFixed(0) + '%'; ok(`비는 맥 ${f(gap / tot)}(녹음 25%)`, gap / tot > 0.18 && gap / tot < 0.36); ok(`빈 맥 뒤에서 부르는 잔 음 ${f(call / gap)}(녹음 67%)`, call / gap > 0.5 && call / gap < 0.8); ok(`굵은 맥 ${f(big / tot)}, 잔 맥 ${f(tiny / tot)}, 낮은 줄 ${f(low / tot)}`, big / tot > 0.3 && big / tot < 0.55 && tiny / tot > 0.08 && low / tot > 0.03); ok(`말의 끝에서 크게 농현 ${word}번`, word > bars * 0.15);
const o = { tori: 't_ban', jd: 'gutgeori', seed: 7, insts: ['gayageum', 'daegeum', 'janggu'], bars: 8 }, a = JSON.stringify(construct(o).tracks[0].notes), c = construct({ ...o, fine: 0 }).tracks[0].notes, d = construct({ ...o, fine: 2 }).tracks[0].notes, w = (l) => l.filter((x) => x.v < 0.4).length;
ok('씨앗이 같으면 같은 가락', a === JSON.stringify(construct(o).tracks[0].notes)); ok('씨앗이 다르면 다른 가락', a !== JSON.stringify(construct({ ...o, seed: 8 }).tracks[0].notes)); ok(`잔 음 손잡이 0/200%: ${w(c)}/${w(d)}음`, w(c) < w(d) * 0.5); ok('담백한 결은 전과 같은 법', construct({ ...o, gaya: 'plain' }).tracks[0].notes.every((x) => x.v > 0.4)); ok('다른 악기는 가야금 결에 흔들리지 않는다', JSON.stringify(construct(o).tracks[1].notes) === JSON.stringify(construct({ ...o, gaya: 'plain' }).tracks[1].notes));
console.log(bad ? '오류: ' + bad : '오류: 없음'); process.exit(bad ? 1 : 0);
