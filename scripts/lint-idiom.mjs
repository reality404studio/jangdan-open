// scripts/lint-idiom.mjs
// Phase 1: 국악 어법 위반 및 중·일풍 / 기계적 MIDI 패턴 자동 감지기
import { JANGDAN, INSTS, TORI, stepsOf, barSec, degree, faults } from '@jangdan/score';
import { readSol, arrange, STAR } from '@jangdan/arranger';

/**
 * 단일 편곡 결과(song v1 JSON)의 중·일풍 및 국악 어법 위반 항목을 진단한다.
 */
export function lintIdiom(song) {
  const tori = song.mode;
  const t = TORI[tori];
  const base = 48 + (song.key ?? 0);
  const jd = JANGDAN[song.jd];
  const n = stepsOf(song.jd);
  const sec = barSec(song) / n;
  const triple = jd.groups.every((g) => g === 3);

  const issues = [];
  const add = (code, severity, inst, s, detail) =>
    issues.push({ code, severity, inst, bar: Math.floor(s / n) + 1, s, detail });

  const melodicTracks = song.tracks.filter(
    (tr) => INSTS[tr.inst]?.fam !== 'hit' && tr.notes.length > 0
  );

  for (const tr of melodicTracks) {
    const notes = [...tr.notes]
      .filter((x) => typeof x.p === 'number')
      .sort((a, b) => a.s - b.s);
    if (!notes.length) continue;

    const fam = INSTS[tr.inst].fam;

    // 1. 기존 @jangdan/score의 faults() 통합
    if (t) {
      for (const f of faults(tori, base, notes)) {
        add('score_fault', 'error', tr.inst, f.n.s, f.why);
      }
    }

    // 2. [일본풍 차단] 시김새 없는 단2도 정지 / 꺾는 음 상행 진입·단독 정지
    for (let i = 0; i < notes.length; i++) {
      const cur = notes[i];
      const prev = notes[i - 1];
      const next = notes[i + 1];
      const d = degree(cur.p, base);
      const way = t?.say?.[d];
      const durSec = cur.l * sec;

      if (way === 'kkeok' && cur.o !== 'kkeok' && cur.o !== 'toe') {
        if (!prev || prev.p <= cur.p || durSec >= 0.45) {
          add(
            'jp_bare_kkeok',
            'error',
            tr.inst,
            cur.s,
            `꺾는 음(deg ${d})에 퇴성/꺾기 없이 진입·정지 (dur ${durSec.toFixed(2)}s)`
          );
        }
      }

      if (next && Math.abs(next.p - cur.p) === 1 && durSec >= 0.6 && !['kkeok', 'toe'].includes(cur.o)) {
        add(
          'jp_minor2_dwell',
          'warn',
          tr.inst,
          cur.s,
          `반음(단2도) 인접 음에서 시김새 없이 정지 (${cur.p}→${next.p}, ${durSec.toFixed(2)}s)`
        );
      }

      // 3. [토리 기능 위반] 본청(flat)에 요성 침범
      if (way === 'flat' && ['gulg', 'yalp', 'nong'].includes(cur.o)) {
        add('tori_flat_shake', 'warn', tr.inst, cur.s, `본청/평음(deg ${d})에 요성(${cur.o}) 적용`);
      }
    }

    // 4. [중국풍 차단] 3소박 장단인데 4/4 사각 정박(3,3,3,3) 고착 여부
    if (triple && notes.length >= 6) {
      const squareCount = notes.filter(
        (x) => Math.abs(x.s % 3) < 0.05 && Math.abs(x.l % 3) < 0.05
      ).length;
      const ratio = squareCount / notes.length;
      if (ratio >= 0.72) {
        add(
          'cn_square_grid',
          'error',
          tr.inst,
          notes[0].s,
          `3소박 장단인데 정박(3배수) 고착 ${(ratio * 100).toFixed(0)}% — 2:1 장단 호흡 부재`
        );
      }
    }

    // 5. [중국풍 차단] 균일한 짧은 음(<=1소박) 4개 이상 단방향 5음계 런
    let runLen = 1;
    let runDir = 0;
    for (let i = 1; i < notes.length; i++) {
      const prev = notes[i - 1];
      const cur = notes[i];
      const dir = Math.sign(cur.p - prev.p);
      const tight = cur.s - (prev.s + prev.l) < 0.08 && cur.l <= 1.05 && prev.l <= 1.05;
      if (tight && dir !== 0 && (runDir === 0 || dir === runDir)) {
        runLen++;
        runDir = dir;
        if (runLen === 4) {
          add('cn_pentatonic_run', 'warn', tr.inst, cur.s, `균일 짧은 음 4연속 단방향 진행(고쟁식 런)`);
        }
      } else {
        runLen = 1;
        runDir = 0;
      }
    }

    // 6. [호흡 부재] 관·찰현 악기 무쉼표 연속 연주 상한 (5.5초)
    if (fam === 'wind' || fam === 'bow') {
      let streakStart = notes[0].s;
      let streakEnd = notes[0].s + notes[0].l;
      for (let i = 1; i < notes.length; i++) {
        const cur = notes[i];
        const gapSec = (cur.s - streakEnd) * sec;
        if (gapSec >= 0.35) {
          streakStart = cur.s;
          streakEnd = cur.s + cur.l;
        } else {
          streakEnd = Math.max(streakEnd, cur.s + cur.l);
          if ((streakEnd - streakStart) * sec > 5.5) {
            add(
              'wind_no_breath',
              'warn',
              tr.inst,
              cur.s,
              `쉼표 없이 ${((streakEnd - streakStart) * sec).toFixed(1)}초 연속 지속(여백/호흡 부족)`
            );
            streakStart = cur.s;
          }
        }
      }
    }

    // 7. [종지 정합] 마지막 음이 본청(home)으로 맺는지 확인
    if (t) {
      const last = notes.at(-1);
      if (degree(last.p, base) !== t.home) {
        add(
          'tori_cadence_miss',
          'warn',
          tr.inst,
          last.s,
          `종지음(deg ${degree(last.p, base)})이 토리 본청(deg ${t.home})과 불일치`
        );
      }
    }
  }

  // 8. [헤테로포니 부족] 선율 악기 간 정박 동시 타격률
  if (melodicTracks.length >= 2) {
    const a = melodicTracks[0].notes.filter((x) => typeof x.p === 'number');
    const b = melodicTracks[1].notes.filter((x) => typeof x.p === 'number');
    const overlap = a.filter((x) => b.some((y) => Math.abs(x.s - y.s) < 0.05)).length;
    const rate = a.length ? overlap / a.length : 0;
    if (rate > 0.55) {
      add(
        'mech_unison_grid',
        'warn',
        `${melodicTracks[0].inst}+${melodicTracks[1].inst}`,
        0,
        `동시 어택률 ${(rate * 100).toFixed(0)}% (헤테로포니 시차 부족)`
      );
    }
  }

  const errors = issues.filter((x) => x.severity === 'error').length;
  const warns = issues.filter((x) => x.severity === 'warn').length;
  const score = Math.max(0, 100 - errors * 15 - warns * 5);

  return { tori, jd: song.jd, bpm: song.bpm, score, errors, warns, issues };
}

// --- 벤치마크 입력 4종 실행 ---
const BENCHMARKS = [
  { name: '작은 별 (4/4 정박 장조)', text: STAR, meter: 4 },
  {
    name: '단조 팝 윤곽 (4/4 8분음표 혼합)',
    text: '라 라 도\' 시 | 라 솔 미 - | 파 파 미 레 | 미 - - -',
    meter: 4,
  },
  {
    name: '빠른 8분음표 연속 (중국풍 유발 테스트)',
    text: '도레 미솔 라솔 미레 | 도레 미솔 라 - - - | 라솔 미레 도레 미솔 | 도 - - -',
    meter: 4,
  },
  {
    name: '아리랑 기준선 (3/4)',
    text: '솔 - 라 | 솔 - 라 | 도\' - 레\' | 미\' - 레\' | 도\' 라 솔 | 라 - -',
    meter: 3,
  },
];

for (const bm of BENCHMARKS) {
  console.log(`\n=== ${bm.name} ===`);
  const tune = readSol(bm.text, bm.meter);
  for (const air of [1, 0]) {
    const versions = arrange(tune, { air, level: 1, seed: 17 });
    for (const v of versions) {
      const rep = lintIdiom(v.song);
      console.log(
        `[air=${air}] ${v.mood}(${v.tori}/${v.jd}) → 점수 ${rep.score} (E:${rep.errors}, W:${rep.warns})`
      );
      for (const it of rep.issues.slice(0, 5)) {
        console.log(`   - [${it.severity}] ${it.code} (${it.inst}, ${it.bar}장단): ${it.detail}`);
      }
      if (rep.issues.length > 5) console.log(`   ... 외 ${rep.issues.length - 5}건`);
    }
  }
}
