// 해금의 애끓는 결. 참고용 해금 산조 78초의 높이와 세기를 0.005초마다 따라가 잰 값으로 짓는다.
//  · 긴 음은 제 높이보다 40센트 낮은 데서 들어와 0.2~0.4초에 걸쳐 스며 오르고, 떨지 않고 곧게 간다. 대신 세기가 크게 자란다(여리게 시작해 10~20데시벨 피어올랐다가 잦아든다).
//  · 떨 때는 60센트로 시작해 음마다 300~600센트까지 점점 넓어진다. 1초에 5번이고, 천천히 오르고 툭 떨어진다(오름 0.12초, 내림 0.07초).
//  · 올라가기 직전의 '깔딱': 끝 0.15초에 30~80센트 들리면서 소리가 14데시벨 꺼졌다가, 다음 음이 낮은 데서 다시 피어오른다.
//  · 내려가기 직전의 '깔딱': 소리가 꺼지지 않고 오히려 세지며 0.05초 만에 두 칸 위(180~720센트)로 뒤집혔다가 0.1초 뒤에 내려앉는다. 내려앉은 음은 조금 밑돌다 올라온다.
//  · 숨의 끝은 반음쯤 툭 내려앉거나 스르르 흘러내린다. 숨과 숨 사이는 0.3~0.6초 빈다.
const ease = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); }, bump = (x) => x <= 0 || x >= 1 ? 0 : 0.5 - 0.5 * Math.cos(2 * Math.PI * x), pick = (r, l) => { let t = l.reduce((a, [, w]) => a + w, 0) * r(); for (const [x, w] of l) if ((t -= w) <= 0) return x; return l.at(-1)[0]; };
const LOCK = new Set(['jeon', 'chu', 'toe', 'kkeok', 'kku', 'mil']);

/** 한 활에 담긴 음마다의 길 → [{ kind, open, out, cross, after, c(u) 센트, g(u) 데시벨, b(u) 활이 줄을 무는 거친 정도 }]. life 는 애끓는 맛의 양(1 이 보통)
 *  해금은 지판이 없다. 왼손이 허공에서 두 줄을 쥐고 당기면 팽팽해져 음이 오르고, 풀면 내린다(역안법). 그래서 음은 계단이 아니라 당기는 힘을 따라 미끄러지고, 떨림도 손목이 아니라 줄을 당겼다 푸는 일이라 폭과 빠르기가 번번이 다르다 */
export function sob(L, r, life, shake = 1) {
  const much = Math.min(2, life), k1 = Math.sqrt(much); let last = '';
  const cross = L.map((x, i) => { const next = L[i + 1], q = r(); if (!next || x.b || x.d < 0.3) return ''; if (x.o === 'chu') return next.p > x.p + 0.5 ? 'haul' : 'hook'; if (x.o === 'kkal') return next.p > x.p - 0.5 && (q < 0.84 || next.p < x.p + 0.5) ? 'catch' : 'flip'; if (LOCK.has(x.o)) return ''; if (next.p > x.p + 0.5) return q < 0.46 * k1 ? 'haul' : x.d > 0.6 && q < 0.76 * k1 ? 'catch' : ''; if (next.p < x.p - 0.5) return x.d > 0.7 && q < 0.13 * k1 ? 'flip' : ''; return x.d > 0.7 && q < 0.45 * k1 ? 'catch' : ''; });
  // 새 활로 켜는 음. 산조 녹음에서는 긴 음 사이의 절반쯤이 활을 바꾸며 0.04초 꺼졌다가 긁히며 들어왔다. 나머지는 한 활에 미끄러진다
  const anew = L.map((x, i) => i > 0 && x.d > 0.2 && ((!!x.bow && cross[i - 1] !== 'haul') || ['catch', 'flip', 'hook'].includes(cross[i - 1]) || (cross[i - 1] !== 'haul' && L[i - 1].d > 0.4 && r() < 0.42)));
  return L.map((x, i) => {
    const d = x.d, next = L[i + 1], was = L[i - 1], came = cross[i - 1] ?? '', go = cross[i], held = LOCK.has(x.o) || !!x.b, hi = ((x.hi ?? x.p + 2) - x.p) * 100, lo = Math.max(-300, ((x.lo ?? x.p - 2) - x.p) * 100);
    // 들어오는 길: 덜 당긴 데서 시작해 제 음까지 스며 오른다
    const sag = held || came === 'haul' || d < 0.22 || (came !== 'catch' && r() < 0.35) ? 0 : (i === 0 || came === 'catch' ? 58 : was.p > x.p ? 45 : 30) * (0.8 + r() * 0.5) * k1, climb = Math.min(d * 0.6, 0.28 + r() * 0.22);
    // 가운데: 점점 넓어지는 떨림, 마구 흔드는 떨림, 천천히 당겼다 푸는 떨림, 아니면 곧게
    const marked = x.o === 'gulg' || x.o === 'nong' || x.o === 'yalp' || (!x.o && x.way === 'gulg' && d > 0.55), thin = x.o === 'yalp', late = !marked && !held && d > 1.3 && r() < 0.42, trem = (marked && d > 0.34) || late, pool = late ? ['late', 'late', 'pull'] : d > 1.1 ? ['swelling', 'swelling', 'wild', 'pull'] : ['swelling', 'wild'], fresh = pool.filter((k) => k !== last || k === 'swelling'), style = trem ? fresh[Math.floor(r() * fresh.length)] : '', kind = trem ? style : d > 0.8 ? 'still' : 'short'; if (style) last = style;
    const from = late ? d * (0.42 + r() * 0.14) : d > 1.3 && r() < 0.4 ? d * 0.22 : Math.min(0.12, d * 0.2), stop = !late && d > 2 && r() < 0.45 ? d * 0.78 : d, wide = (late ? 130 : thin ? 100 + 65 * Math.min(1.6, d) : Math.min(440, 190 + 105 * d)) * (style === 'wild' ? 1.18 : 1) * (0.88 + r() * 0.28) * (x.deep ?? 1) * shake * (0.4 + 0.6 * much), first = Math.min(wide, style === 'wild' ? 130 : 60), span = Math.max(0.3, Math.min(1.7, (stop - from) * (style === 'wild' ? 0.45 : 0.8))), quick = x.quick ?? 1, lift = 0.7 + r() * 0.6, beats = [];
    // 떨림 한 번 한 번을 따로 정한다: [시작, 길이, 폭의 배수]
    if (trem) { let t = from, n = 0; while (t < stop + 0.05 && n < 60) { const q = (t - from) / Math.max(0.3, stop - from), slow = style === 'pull' && n < 2 + (d > 2 ? 1 : 0), rate = (slow ? 2.1 + r() * 0.7 : style === 'wild' ? 4.4 + 1.7 * q + r() * 0.7 : 4.7 + r() * 0.6) * quick, len = 1 / rate; beats.push([t, len, slow ? 0.75 + r() * 0.4 : (style === 'wild' ? 0.72 + r() * 0.5 : 0.88 + r() * 0.22)]), t += len, n++; } }
    let j = 0; const wave = (u) => { if (!trem || u <= from || u > stop + 0.1 || !beats.length) return [0, 0]; if (j && beats[j][0] > u) j = 0; while (j + 1 < beats.length && beats[j + 1][0] <= u) j++; const [t0, len, m] = beats[j], after = beats[j + 1]?.[2] ?? m, f = Math.min(1, (u - t0) / len), y = f < 0.62 ? -Math.cos(Math.PI * f / 0.62) : Math.cos(Math.PI * (f - 0.62) / 0.38), a = (first + (wide - first) * Math.min(1, (u - from) / span) ** 1.15) * (m + (after - m) * f) * (1 - 0.3 * ease((u - stop + 0.45) / 0.4)) * ease((u - from) / 0.1) * (1 - ease((u - stop + 0.09) / 0.12)); return [a / 2 * (y + 0.06), a / Math.max(1, wide) * y]; };
    // 나가는 길. 깔딱은 줄을 서서히 당기며 활에서 힘을 빼는 일이다: 소리가 잦아들며 팽팽해졌다가, 실낱만 남았을 때 넘어간다
    const flip = Math.min(420, Math.max(170, hi)) * (0.9 + r() * 0.12), len = Math.min(d * 0.42, 0.17 + r() * 0.07), tense = Math.min(0.62, d * 0.46), rise = 34 + r() * 42, roll = r(), toe = x.o === 'toe', out = go ? '' : toe ? 'bend' : held || d < 0.7 ? '' : !next ? (roll < 0.30 * k1 ? 'bend' : roll < 0.52 * k1 ? 'drop' : '') : next.p < x.p && roll < 0.22 * k1 ? 'bend' : '', bent = toe ? 85 + r() * 55 : 50 + r() * 45, slid = 0.26 + r() * 0.14;
    // 세기: 실낱에서 시작해 크게 부풀고 잦아든다
    const big = d > 0.8, dice1 = r(), arch = !big ? '' : came === 'haul' ? (dice1 < 0.6 ? 'bite' : 'push') : came === 'catch' ? 'bloom' : go === 'catch' ? (dice1 < 0.6 ? 'bloom' : 'bite') : dice1 < 0.28 ? 'push' : dice1 < 0.54 ? 'bloom' : dice1 < 0.78 ? 'grip' : 'bite', gripAt = d * (0.36 + r() * 0.26); // 부풀었다 잦아들기, 끝에서 밀어 올려 끊기, 여리게 가다 갑자기 힘주기, 꽉 물고 들어와 곧게 가기
    const soft = (big ? { bloom: came === 'catch' ? 17 : i === 0 ? 13 : 9, push: 9, bite: 3, grip: 5 }[arch] + Math.min(3, d) : i === 0 ? 5 : came === 'catch' ? 12 : came === 'haul' ? 1 : 2.5) * k1, peak = big ? { bloom: came === 'catch' ? Math.min(0.5, (0.26 + r() * 0.14) / d) : 0.40 + r() * 0.24, push: 0.86 + r() * 0.08, bite: 0.3, grip: 0.25 }[arch] : 0.5, end = big ? (arch === 'push' ? 0.5 : next ? (go ? 1 : 4) : (arch === 'bite' ? 3.5 : 6) + r() * 3) * k1 : next ? 0 : 3, thread = !next && !out && r() < 0.4;
    // 추성. 왼손이 줄을 훑어 당기며 올라가고, 활도 함께 힘을 준다. 산조 가락 녹음에서 0.12초 동안 네 반음 넘게 오르며 8dB 세졌다. 처음엔 버티다가 갈수록 빨리 감겨 올라가고, 다음 음에는 조금 넘치게 닿았다가 앉는다
    const haul = go === 'haul' || go === 'hook', far = go === 'haul' ? (next.p - x.p) * 100 : Math.min(500, Math.max(200, hi)), wind1 = Math.min(d * 0.55, 0.12 + 0.013 * far / 100 + r() * 0.03), climbTo = go === 'haul' ? 0.8 : 1, pour = 6 + r() * 3, over1 = 30 + r() * 35, early = go === 'hook' ? 0.075 : 0;
    return {
      kind, arch, open: 'creep', fresh: anew[i], out, cross: go, after: { thread, cut: !!out, len: 0.6 + r() * 0.5 },
      c(u) {
        const v = Math.max(0, u); let c = -sag * (1 - ease(v / climb)) ** 1.2 + wave(v)[0];
        if (haul) c += climbTo * far * Math.max(0, Math.min(1, (v + early - d + wind1) / wind1)) ** 2.1; if (came === 'haul') c += over1 * Math.exp(-v / 0.07) * ease(v / 0.02);
        if (go === 'catch') c += rise * k1 * ease((v - d + tense) / tense) ** 1.7; else if (go === 'flip') c += 20 * ease((v - d + len + 0.2) / 0.2) + (flip - 20) * Math.sin(Math.PI / 2 * ease((v - d + len) / 0.095)); else if (next && next.p > x.p && big && !held) c += 30 * k1 * ease((v - d + 0.3) / 0.3) ** 1.5;
        // 퇴성. 국악원의 퇴성 녹음은 끝까지 곧게 버티다가 마지막 0.2초에 힘을 한 번 더 주며 반음쯤 꺾고 곧바로 활을 뗐다. 산조 가락에서는 0.05초 만에 아래 음으로 툭 떨어졌다. 길게 미끄러지면 기계가 꺼지는 소리가 된다
        if (out === 'bend') c -= bent * ease((v - d + 0.2) / 0.17); else if (out === 'drop') c += Math.max(lo, -300) * ease((v - d + slid) / 0.055) - 45 * Math.max(0, Math.min(1, (v - d + slid - 0.05) / (slid - 0.05))); return c;
      },
      g(u) {
        const v = Math.max(0, u); let g = (big ? 0 : -2.5) + soft * (arch === 'push' ? 0.5 : 0.34) - soft * (1 - (arch === 'push' ? (v / (d * peak) >= 1 ? 1 : Math.max(0, v / (d * peak)) ** 1.8 * 0.85 + 0.15 * ease(v / (d * peak))) : ease(v / Math.max(0.12, big ? d * peak : came === 'catch' ? Math.min(0.24, d * 0.6) : 0.14)))) ** 1.15 - end * ease((v / d - 0.74) / 0.26); g += 2 * lift * wave(v)[1]; if (arch === 'grip') { const w = v - gripAt; g += w < 0 ? -5 * k1 * ease(v / 0.12) : 7 * k1 * ease(w / 0.045) * Math.exp(-w / 0.5) - 5 * k1 * (1 - ease(w / 0.045)); } if (out === 'bend') g += 3.2 * bump((v - d + 0.24) / 0.26); else if (out === 'drop') g -= 5 * ease((v - d + slid - 0.06) / slid);
        if (haul) g += (pour + end * 0.7) * k1 * ease((v + early - d + wind1 * 1.15) / (wind1 * 0.95)) - 2.5 * k1 * bump((v - d + wind1 + 0.16) / 0.2); if (came === 'haul') g += (2.5 + 6.5 * Math.exp(-v / 0.38)) * k1;
        if (go === 'catch') g -= (4 * ease((v - d + tense) / (tense - 0.03)) + 8 * ease((v - d + 0.11) / 0.1)) * k1; else if (go === 'flip') g += 2.5 * k1 * bump((v - d + len) / len); return g;
      },
      b(u) { return (go === 'flip' ? 0.5 * bump((u - d + len) / len) : 0) + (haul ? 1.6 * ease((u - d + wind1) / wind1) : 0) + (came === 'haul' ? 1.6 * Math.exp(-Math.max(0, u) / 0.05) : 0) + (i === 0 ? 0.6 * Math.exp(-Math.max(0, u) / 0.06) : 0) + (arch === 'grip' ? 2 * bump((u - gripAt + 0.03) / 0.11) : 0); },
    };
  });
}
/** 이웃한 두 음 사이를 넘어가는 데 드는 시간(초). 당길 때는 멀수록 오래 걸리고, 풀 때는 빠르다 */
export const slide = (from, to, cross) => { if (cross === 'haul') return 0.05; const d = Math.min(9, Math.abs(to - from)); return to > from ? 0.065 + 0.010 * d : 0.05 + 0.006 * d; };
