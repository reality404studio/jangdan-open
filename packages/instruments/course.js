// 음 하나의 한살이. 대금은 음을 내고 가만히 두지 않는다. 터뜨려 내고, 곧게 끌다가, 꺾어 내렸다 돌아오고, 늦게 떨기 시작하고, 부풀렸다가, 흘려 맺는다.
// 참고용 대금 연주 48초를 재어 얻은 값이다: 긴 음은 아예 곧거나(5센트 안쪽, 길면 5초) 크게 떨거나(위아래 200~260센트, 1초에 4.2~4.9번) 둘 중 하나고,
// 첫머리는 5데시벨 세게 터진 뒤 가라앉고, 세 음 가운데 하나는 바로 위 음을 0.1초 스쳐 들어오고, 센 데서는 청이 울려 2kHz 위의 배음이 15데시벨 는다.
const ease = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); }, bump = (x) => x <= 0 || x >= 1 ? 0 : 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
const LOCK = new Set(['jeon', 'chu', 'toe', 'kkeok', 'kku', 'seul', 'mil']);
/** L: 한 숨의 음들. 음마다 hi, lo(토리의 바로 위아래 음), way(토리의 말씨)가 있다. life 는 변화구의 양(1 이 보통).
 *  → 음마다 { kind, c(u) 센트, g(u) 데시벨, b(u) 밝기 0~1 }. u 는 음이 시작된 뒤의 초 */
export function course(L, r, life, shake = 1) {
  let was = '', kinds = []; const much = Math.min(2, life), wide = (0.55 + 0.45 * much) * shake, chance = (p) => r() < Math.min(0.95, p * Math.sqrt(much));
  return L.map((x, i) => {
    const d = x.d, next = L[i + 1], last = !next, hi = Math.min(400, ((x.hi ?? x.p + 2) - x.p) * 100), lo = Math.max(-400, ((x.lo ?? x.p - 2) - x.p) * 100), held = LOCK.has(x.o) || !!x.b, shaking = x.o === 'gulg' || x.o === 'nong' || (!x.o && x.way === 'gulg');
    // 첫머리
    const accent = d > 0.45 && (i === 0 || d > 0.7), roll = r(), open = !accent || held ? 'plain' : roll < (i ? 0.26 : 0.36) * Math.sqrt(much) ? 'top' : roll < (i ? 0.38 : 0.62) * Math.sqrt(much) ? 'scoop' : 'plain', hold = 0.075 + r() * 0.05, climb = 0.14 + r() * 0.1, hit = d > 0.4 ? (i && !accent ? 2 : 5) * (0.8 + r() * 0.4) : 1;
    // 가운데. 바로 앞 음과 같은 꼴은 되풀이하지 않는다
    let pool = held || d < 0.42 ? ['flat'] : shaking ? (d > 1.8 ? ['wide', 'wide', 'late'] : ['wide']) : d > 2 ? ['swell', 'late', 'turn', 'turnlate', 'late'] : d > 1 ? ['turn', 'late', 'swell', 'flat', 'thin'] : ['flat', 'thin', 'flat', 'turn']; if (x.o === 'yalp') pool = d > 1 ? ['late', 'turn', 'swell', 'wide', 'thin', 'wide'] : d > 0.42 ? ['flat', 'thin', 'flat'] : ['flat']; if (life < 0.3) pool = pool.filter((k) => k !== 'turn' && k !== 'turnlate'); if (!pool.length) pool = ['flat'];
    const fresh = pool.filter((k) => k !== was), kind = (fresh.length ? fresh : pool)[Math.floor(r() * (fresh.length || pool.length))]; was = kind === 'wide' ? '' : kind; kinds.push(kind);
    const settle = open === 'top' ? hold + 0.05 : open === 'scoop' ? climb : 0.04, rate = kind === 'thin' ? 5.4 : 4.2 + r() * 0.3, A = (kind === 'thin' ? 32 : kind === 'wide' ? 118 * Math.min(1.25, x.deep ?? 1) : 84 + 36 * Math.min(1, (d - 1) / 2)) * wide, from = kind === 'wide' ? settle + 0.03 : kind === 'thin' ? 0.16 : kind === 'turnlate' ? Math.max(0.72 * d, settle) : settle + (0.38 + r() * 0.2) * d, rise = kind === 'wide' ? 0.16 : kind === 'thin' ? 0.3 : Math.max(0.4, d * 0.3), shakes = ['wide', 'thin', 'late', 'turnlate'].includes(kind);
    const t0 = settle + (0.28 + r() * 0.2) * (d - settle), dip = 0.09 + r() * 0.05, stay = Math.min(0.24, 0.07 + d * 0.06), to = chance(0.25) && hi <= 250 ? hi : lo, turns = kind === 'turn' || kind === 'turnlate';
    const rolls = r(), out = held || d < 0.5 ? '' : next ? (next.p < x.p && rolls < 0.42 * much ? 'fall' : next.p > x.p && rolls < 0.32 * much ? 'push' : '') : d > 0.6 ? (rolls < 0.42 * much ? 'drop' : rolls < 0.58 * much ? 'flick' : 'fade') : '', z = Math.min(0.26, d * 0.3), swell = kind === 'swell' ? 6 + r() * 1.5 : kind === 'late' ? 2.5 : 0;
    const beat = (u) => { const w = u - from; if (!shakes || w <= 0) return [0, 0]; const k = ease(w / rise) * (last || kind !== 'late' ? 1 : 1 - ease((u - d + 0.08) / 0.08)), ph = 2 * Math.PI * (rate * w + (kind === 'wide' ? 0.25 : 0.15) * w * w / (1 + w)); return [k, ph]; };
    return {
      kind, open, out,
      c(u) {
        if (u < 0) u = 0; let c = 0; if (open === 'top') c += hi * (1 - ease((u - hold) / 0.05)) - 22 * bump((u - hold - 0.03) / 0.14); else if (open === 'scoop') c += Math.max(-320, lo) * (1 - ease(u / climb)) ** 1.3;
        const [k, ph] = beat(u); if (k) c += A * k * (-Math.sin(ph) - 0.1 * Math.sin(2 * ph) - (kind === 'wide' ? 0.3 : 0.08));
        if (turns) c += to * ease((u - t0) / dip) * (1 - ease((u - t0 - dip - stay) / (dip * 0.8))) + (to < 0 ? 18 : -14) * bump((u - t0 - dip * 1.8 - stay) / 0.16);
        const e = (u - d + z) / z; if (e > 0) c += out === 'fall' ? Math.max(-350, (next.p - x.p) * 100) * 0.72 * ease(e) : out === 'push' ? Math.min(180, (next.p - x.p) * 60) * ease(e) : out === 'drop' ? -210 * ease(e) ** 1.4 : out === 'flick' ? 330 * ease((e - 0.62) / 0.38) : 0; return c;
      },
      g(u) {
        const v = Math.max(0, u), [k, ph] = beat(u); let g = hit * Math.exp(-((v / (open === 'plain' ? 0.17 : settle + 0.12)) ** 1.6)) - 1.2 * ease(v / 0.4) * (d > 0.6 ? 1 : 0);
        if (swell && d > 0.9) { const q = v / d; g += swell * (ease((q - 0.3) / 0.42) - 1.15 * ease((q - 0.78) / 0.22)) - (kind === 'swell' ? 1.4 : 0); }
        if (k) g += (kind === 'wide' ? 2.8 : A * 0.018) * k * Math.sin(-ph + 0.35); if (turns) g -= 2.6 * bump((v - t0) / (dip * 1.8 + stay)); if (turns) g += 2 * Math.exp(-(((v - t0 - dip * 1.8 - stay) / 0.09) ** 2));
        const e = (v - d + z) / z; if (e > 0) g -= out === 'drop' ? 8 * ease(e) : out === 'fade' ? 5 * ease(e) : out === 'flick' ? 7 * ease((e - 0.6) / 0.4) : out === 'fall' ? 1.5 * ease(e) : 0; return g;
      },
      /** 청이 우는 만큼. 터질 때와 부풀 때 밝고, 가라앉으면 어둡다 */
      b(u) { const v = Math.max(0, u), [k, ph] = beat(u), q = v / d; return Math.max(0, Math.min(1, 0.10 + (d > 0.4 ? 0.75 : 0.25) * Math.exp(-((v / (settle + 0.16)) ** 1.8)) + (kind === 'swell' ? 0.75 : swell ? 0.3 : 0) * (d > 0.9 ? ease((q - 0.35) / 0.35) * (1 - ease((q - 0.86) / 0.14)) : 0) + (kind === 'wide' ? 0.30 * k * (1 + 0.8 * Math.sin(-ph + 0.35)) : 0) + (turns ? 0.45 * Math.exp(-(((v - t0 - dip * 1.8 - stay) / 0.12) ** 2)) : 0))); },
    };
  });
}
