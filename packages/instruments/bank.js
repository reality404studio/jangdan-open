// 소리 곳간. 받은 녹음이 있으면 그것을, 없으면 임시 소리를 내준다. 녹음은 이 기기의 브라우저(IndexedDB)에 남는다.
import { temp } from './synth.js';
import { level, digest, mono, pitchOf, HEAR } from './analyze.js';
import { INSTS } from '@jangdan/score';
import { hash } from './dsp.js';
import { uses12 } from './gaya12.js';
import { score } from './engine.js';

/** 한 줄 뜯은 소리나 한 번 친 소리의 재료: { id, inst, kind:'note'|'hit'|'phrase', m 음높이, p 구음이나 악구 이름, ch, rate, gain, top, from } */
export class Bank {
  constructor() { this.zones = [], this.temps = new Map(), this.stamp = 0, this.coming = new Set(), this.awake = new Map(), this.waking = new Map(), this.held = new Set(), this.ready = Promise.resolve(); } // coming: 녹음을 아직 불러오는 중인 악기
  of(inst, kind) { return this.zones.filter((z) => z.inst === inst && (!kind || z.kind === kind) && !z.off); }
  has(inst) { return this.zones.some((z) => z.inst === inst && !z.off && z.kind !== 'phrase'); }
  changed() { this.stamp++, this.onchange?.(); }

  /** 이 음을 낼 재료. 가까운 음, 비슷한 세기를 고르고 같은 것이 여럿이면 번갈아 쓴다 */
  find(inst, p, vel = 0.8, turn = 0) { return this.up(this.pick(inst, p, vel, turn), inst, p); }
  /** 이름만 있는 재료는 깨어 있는 것으로 바꾼다. 아직 자고 있으면 깨우면서 그동안 임시 소리를 내준다 */
  up(z, inst, p) { if (!z) return z; if (z.both) return { both: z.both.map((x) => this.up(x, inst, x.p)) }; if (z.roll) return { ...z, roll: this.up(z.roll, inst, z.roll.p) }; if (!z.far) return z; const on = this.awake.get(z.id); if (on) return this.awake.delete(z.id), this.awake.set(z.id, on), on; if (this.asked) return this.asked.add(z.id), z; this.short = true, this.wake(z.id); return this.temp(inst, p); }
  /** 곡 하나, 또는 [악기, 음] 여럿을 내는 데 드는 녹음을 미리 깨운다. 다 있으면 null, 아니면 기다릴 것을 준다 */
  need(what, say = this.say) {
    if (!Array.isArray(what) && this.loading12 && what.tracks.some(t => uses12(what, t)))
      return this.loading12.then(() => this.need(what, say));
    this.asked = new Set(); try { if (Array.isArray(what)) for (const [i, p, v] of what) this.find(i, p, v ?? 0.8); else for (const e of score(what)) { if (e.sanjo12 && this.gaya12) continue; if (e.beats) for (const b of e.beats) this.find(e.inst, b.p, b.vel, b.turn); else if (e.line) { const m = e.line.reduce((a, n) => a + n.v * n.d, 0) / e.line.reduce((a, n) => a + n.d, 0); for (const n of e.line) this.find(e.inst, n.p, m, 0); } else if (e.phrase) { const z = this.zones.find((o) => o.id === e.phrase); if (z?.far && !this.awake.has(z.id)) this.asked.add(z.id); } else this.find(e.inst, e.p, e.vel, e.turn); } } finally { var ids = [...this.asked]; this.asked = null; }
    if (!Array.isArray(what)) this.held = new Set([...ids, ...this.awake.keys()].slice(0, 400)); if (!ids.length) return null; let n = 0; const all = ids.length; say?.(`악기 소리를 꺼내는 중 0 / ${all}`);
    return (async () => { this.quiet = (this.quiet ?? 0) + 1; await Promise.all([1, 2, 3, 4].map(async () => { for (let id; (id = ids.shift());) { await this.wake(id), say?.(++n < all ? `악기 소리를 꺼내는 중 ${n} / ${all}` : ''); } })); this.quiet--; if (this.short) this.short = false, this.changed(); })();
  }
  pick(inst, p, vel, turn) {
    const all = this.of(inst);
    if (typeof p === 'string') {
      const sure = all.filter((z) => z.p === p && !z.unsure), same = sure.length ? sure : all.filter((z) => z.p === p);
      if (same.length) { // 약, 중, 강으로 나뉜 녹음은 세기로 고르고, 같은 세기가 여럿이면 번갈아 쓴다
        const layers = [...new Set(same.map((z) => z.layer).filter(Boolean))].sort(), want = layers[Math.min(layers.length - 1, Math.floor(vel * layers.length * 0.999))], pool = layers.length ? same.filter((z) => z.layer === want) : same;
        return pool[turn % pool.length];
      }
      if (inst === 'janggu' && all.some((z) => z.kind === 'hit')) { const alike = { 기덕: '덕', 더러러러: '덕', 더: '덕' }[p]; if (p === '더' && all.some((z) => z.p === '덕')) return this.pick(inst, '덕', vel * 0.6, turn); if (p === '덩' && all.some((z) => z.p === '쿵') && all.some((z) => z.p === '덕')) return { both: [this.pick(inst, '쿵', vel, turn), this.pick(inst, '덕', vel, turn)] }; if (alike && all.some((z) => z.p === alike)) return { roll: this.pick(inst, alike, vel, turn), as: p }; }
    } else {
      const every = all.filter((z) => z.kind === 'note'), held = ['bow', 'wind'].includes(INSTS[inst]?.fam) ? every.filter((z) => span(z) > 0.8) : every, notes = held.length ? held : every; // 끌어 내는 악기는 토막 난 소리를 쓰지 않는다
      if (notes.length) {
        const home = held.length ? this.home(inst, notes) : null, own = home ? notes.filter((z) => troupe(z) === home) : [], close = own.reduce((a, z) => Math.min(a, Math.abs(z.m - p)), Infinity); if (close <= (inst === 'geomungo' ? 1.6 : 3.2)) return this.soft(own, p, vel, close); // 부는 악기와 켜는 악기는 한 사람이 끝까지 부는 것처럼
        const far = (l) => l.reduce((a, z) => Math.min(a, Math.abs(z.m - p)), Infinity), sets = [0, 1, 2, 3, 4].map((f) => notes.filter((z) => family(z) === f)), plain = notes.filter((z) => family(z) < 4), set = sets.find((l) => far(l) <= (inst === 'geomungo' ? 1.6 : 1.2)) ?? (inst === 'geomungo' && sets.find((l) => far(l) <= 3.2) || undefined) ?? (plain.length ? plain : notes), best = far(set); return this.soft(set, p, vel, best); // 거문고는 가는 줄(유현)과 굵은 줄(대현)이 다른 묶음이라, 가까운 줄을 먼저 쓴다. // 음마다 다른 묶음이 섞이면 음색이 튄다
      }
    }
    return this.temp(inst, p);
  }
  /** 가장 가까운 음들 가운데 세기에 맞는 것 */
  soft(set, p, vel, best) {
    const all = set.filter((z) => Math.abs(z.m - p) < best + 0.5).sort((a, b) => a.top - b.top);
    const near = all.some((z) => z.gain <= 12) ? all.filter((z) => z.gain <= 12) : all; // 너무 여리게 녹음된 것은 키우면 바탕 소음이 올라온다
    return near[Math.min(near.length - 1, Math.floor(vel * near.length * 0.999))]; // 여린 녹음부터 센 녹음까지
  }
  /** 그 악기의 음역을 가장 고르게 채우는 묶음. 넉넉히 채우는 것이 없으면 null */
  home(inst, notes) {
    const key = notes.length + ':' + notes.reduce((a, z) => a + z.m, 0).toFixed(1); this.homes ??= new Map(); const had = this.homes.get(inst); if (had?.key === key) return had.id;
    const { lo, hi } = INSTS[inst], groups = new Map(); for (const z of notes) if (family(z) < 4) groups.set(troupe(z), [...(groups.get(troupe(z)) ?? []), z]);
    let id = null, top = 7; for (const [name, l] of groups) { let n = 0; for (let p = lo; p <= hi; p++) if (l.some((z) => Math.abs(z.m - p) <= 1.2)) n++; if (/깊은|deep/.test(name)) n -= 8; else if (/요성|vib/.test(name)) n -= 1.5; if (n > top) top = n, id = name; }
    this.homes.set(inst, { key, id }); return id;
  }
  temp(inst, p) {
    const key = inst + p;
    if (!this.temps.has(key)) { const t = temp(inst, p); this.temps.set(key, t && { ...t, id: 't:' + key, inst, p, m: t.midi, kind: typeof p === 'string' ? 'hit' : 'note', gain: level(t.ch, t.rate), fake: true }); }
    return this.temps.get(key);
  }

  // ---------------------------------------------------------------- 넣고 빼고 남기기
  /** 파일 하나를 살펴 넣는다. 넣은 재료를 돌려준다 */
  async take(path, ch, rate, forced, from = 'file', told) {
    const got = digest(path, ch, rate, forced, told), id = hash(path + ch[0].length + (forced ?? '')).toString(36);
    if (!got.zones.length) return got;
    if (!got.inst) return { ...got, ask: true };
    for (const [i, z] of got.zones.entries()) await this.put({ ...z, id: `${id}-${i}`, from, path });
    return got;
  }
  /** 페이지에 실린 녹음 여럿을 한꺼번에. 기기의 창고(gugak-studio)에는 적지 않는다 */
  join(list) { for (const z of list) if (!this.zones.some((o) => o.id === z.id)) this.zones.push({ ...z, kit: true }); this.changed(); }
  /** 이 브라우저에 적혀 있는, 사용자가 넣은 녹음의 수. 창고를 못 열면 null */
  async kept() { const k = await this.tx('readonly', (s) => s.getAllKeys()); return Array.isArray(k) ? k.filter((x) => !x.endsWith(PCM)).length : null; }
  /** 넣거나 고친 재료. 브라우저 창고에 적고, 맡기는 곳(depot)에도 알린다 */
  async put({ kit, pcm, k, n, far, ...zone }) {
    if (far) { const was = this.zones.find((z) => z.id === zone.id); if (!was) return; const { ch, ...meta } = zone, now = this.stub({ ...meta, k, n }); this.replace(now), await this.tx('readwrite', (s) => s.put({ ...meta, k, n, far })); return this.changed(), this.onput?.(zone.id); }
    this.replace(zone); const kept = await this.save(zone), now = this.zones.find((z) => z.id === zone.id); if (now === zone) { const wave = this.pcm(zone); this.replace(kept && isLong(zone, wave.pcm[0].length) ? this.stub({ ...bare(zone), k: wave.k, n: wave.pcm[0].length }) : light(zone, wave)); } this.changed(), this.onput?.(zone.id);
  }
  /** 예전 방법으로 음높이를 잰 켜는 악기의 재료를 다시 잰다. 소리는 그대로 두고 음높이만 고친다 */
  async retune(say) {
    const old = this.zones.filter((z) => !z.kit && z.kind === 'note' && INSTS[z.inst]?.fam === 'bow' && z.pv !== HEAR); let n = 0, moved = 0;
    for (const z of old) { say?.(++n, old.length); const wave = await this.wave(z); if (!wave) continue; const m = pitchOf(mono(wave.map((p) => Float32Array.from(p, (v) => v / z.k))), z.rate, z.inst); if (m !== null && Math.abs(m - z.m) > 0.6) moved++; await this.put({ ...z, m: m ?? z.m, pv: HEAR }); await new Promise((r) => setTimeout(r)); }
    return moved;
  }
  replace(zone) { const i = this.zones.findIndex((z) => z.id === zone.id); if (i < 0) this.zones.push(zone); else this.zones[i] = zone; }
  /** 맡겨 둔 곳에서 꺼내 온 재료. pcm 이 없으면(긴 녹음) 이름만 두고 쓸 때 받는다 */
  async adopt({ k, ...meta }, pcm, n) { if (!pcm) { this.replace(this.stub({ ...meta, k, n })); return this.tx('readwrite', (s) => s.put({ ...meta, k, n, far: true })); } this.replace(light(meta, { pcm, k })); await this.save({ ...meta, pcm, k }); }
  /** 몇 분짜리 녹음은 이름만 들고 있다가, 처음 쓸 때 꺼내 온다. 그동안은 소리가 없다 */
  stub(meta) { const bank = this; return Object.defineProperty({ ...meta, far: true }, 'ch', { enumerable: false, configurable: true, get() { const z = bank.awake.get(this.id); if (z) return z.ch; bank.wake(this.id); return [new Float32Array(480)]; } }); }
  /** 이름만 있는 녹음을 깨운다. 끝나면 소리가 든 재료를 준다 */
  async wake(id) {
    const z = this.zones.find((o) => o.id === id); if (!z?.far) return z; if (this.awake.has(id)) return this.awake.get(id); if (this.waking.has(id)) return this.waking.get(id);
    const job = (async () => { try { const pcm = await this.wave(z); if (!pcm) return null; const { far, n, ...meta } = z, one = light(meta, { pcm, k: z.k }); this.awake.set(id, one), this.trim(id); if (z.kind === 'phrase' || (this.short && !this.quiet)) this.short = false, this.changed(); return one; } catch { return null; } finally { this.waking.delete(id); } })(); this.waking.set(id, job); return job;
  }
  /** 깨운 것이 너무 많으면 오래 안 쓴 것부터 재운다. 지금 곡에 드는 것(held)은 둔다. 전화기는 더 적게 든다 */
  trim(keep) { const top = globalThis.matchMedia?.('(pointer: coarse)').matches ? 9e7 : 2.4e8; let sum = 0; for (const z of this.awake.values()) sum += z.pcm.length * z.pcm[0].length * 2; for (const [id, z] of this.awake) { if (sum <= top) break; if (id === keep || this.held.has(id)) continue; this.awake.delete(id), sum -= z.pcm.length * z.pcm[0].length * 2; } }
  /** 재료의 16비트 소리. 들고 있으면 그것, 아니면 브라우저 창고, 그다음 맡긴 곳 */
  async wave(z) { if (!z.far) return this.pcm(z).pcm; const got = await this.tx('readonly', (s) => s.get(z.id + PCM)); if (got?.pcm) return got.pcm; const pcm = await this.remote?.(z.id); if (pcm) await this.tx('readwrite', (s) => s.put({ id: z.id + PCM, pcm })); return pcm ?? null; }
  /** 소리는 어디에도 없고 이름만 남은 재료를 치운다 */
  async forget(id) { this.zones = this.zones.filter((z) => z.id !== id); await this.tx('readwrite', (s) => s.delete(id)); this.changed(); }
  async drop(id) { this.zones = this.zones.filter((z) => z.id !== id); await this.tx('readwrite', (s) => { s.delete(id + PCM); return s.delete(id); }); this.awake.delete(id), this.changed(), this.ondrop?.(id); }
  /** 재료의 소리를 16비트로. k 로 나누면 원래 크기 */
  pcm(z) { if (z.pcm) return { pcm: z.pcm, k: z.k }; const k = 32767 / Math.max(1e-6, z.top ?? 1); return { k, pcm: z.ch.map((c) => { const o = new Int16Array(c.length); for (let i = 0; i < c.length; i++) o[i] = Math.max(-32767, Math.min(32767, Math.round(c[i] * k))); return o; }) }; }

  open() { return this.dbp ??= soon(new Promise((ok) => { try { const r = indexedDB.open('gugak-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('zones', { keyPath: 'id' }); r.onsuccess = () => ok(r.result), r.onerror = () => ok(null), r.onblocked = () => ok(null); } catch { ok(null); } }), 6000); }
  async tx(mode, work) { const d = await this.open(); if (!d) return this.lost = true, undefined; return soon(new Promise((ok) => { const bad = () => { if (mode === 'readwrite') this.lost = true; ok(undefined); }; try { const t = d.transaction('zones', mode), r = work(t.objectStore('zones')); t.oncomplete = () => ok(r?.result), t.onerror = t.onabort = bad; } catch { bad(); } }), 60000); }
  save(z) { const { pcm, k } = this.pcm(z), meta = bare(z); return this.tx('readwrite', (s) => { s.put({ id: z.id + PCM, pcm }); return s.put({ ...meta, k, n: pcm[0].length, far: true }); }); }
  /** 하나씩 꺼낸다. 한꺼번에 꺼내면 녹음이 많을 때 브라우저가 통째로 거절한다. say(꺼낸 수, 모두) */
  async load(say) {
    const keys = (await this.tx('readonly', (s) => s.getAllKeys()) ?? []).filter((k) => !k.endsWith(PCM)), line = [...keys]; let n = 0; this.missed = 0;
    await Promise.all([1, 2, 3].map(async () => { for (let key; (key = line.shift()) !== undefined;) {
      const z = await this.tx('readonly', (s) => s.get(key)); say?.(++n, keys.length); if (!z) { this.missed++; continue; } if (!INSTS[z.inst] || this.zones.some((o) => o.id === z.id && !o.kit)) continue;
      const { ch, k, far, ...meta } = z; if (far) this.replace(this.stub({ ...meta, k }));
      else if (ch && isLong(z, ch[0].length)) { const ok = await this.save({ ...meta, pcm: ch, k }); this.replace(ok ? this.stub({ ...meta, k, n: ch[0].length }) : light(meta, { pcm: ch, k })); } // 예전에 통째로 적은 긴 녹음은 갈라 적는다
      else if (ch) this.replace(light(meta, { pcm: ch, k }));
    } }));
    if (keys.length) navigator.storage?.persist?.().catch(() => {});
    this.changed();
  }
}
const PCM = ':pcm', isLong = () => true; // 모든 녹음은 이름과 소리를 갈라 적고, 소리는 쓸 때만 꺼낸다. 악기가 늘어도 켜는 시간과 드는 자리가 늘지 않는다
/** 소리를 뺀 이름표. ch 를 건드리지 않아 잠든 녹음을 깨우지 않는다 */
export const bare = (z) => { const out = {}; for (const key of Object.keys(z)) if (!['ch', 'pcm', 'k', 'n', 'far', 'kit'].includes(key)) out[key] = z[key]; return out; };
/** 같은 음이 여러 묶음에 있을 때 먼저 쓸 묶음: 한 음씩 고르게 녹음한 확장, 그다음 산조, 정악, 떨며 낸 소리. 트릴 같은 주법과 시김새는 그것밖에 없을 때만 쓴다 */
const family = (z) => { const s = `${z.path ?? z.src ?? ''} ${z.name ?? ''}`; return /_FXS_|_MST_|trill|flutter|gliss|stacc|시김새|글리산도|스타카토/i.test(s) ? 4 : /요성|vib|음계\+농현/i.test(s) ? 3 : /SingleNote|확장/.test(z.path ?? z.src ?? '') ? 0 : /정악|jungak/.test(z.path ?? '') ? 2 : 1; };
/** 재료가 나온 묶음. 같은 악기를 같은 주법으로 녹음한 것끼리(약, 중, 강은 한 묶음) */
const troupe = (z) => (z.path ?? '').split('/').slice(0, -1).join('/') + '|' + (z.name ?? '').replace(/ [약중강]$/, '');
/** 재료의 길이(초). 소리를 깨우지 않는다 */
const span = (z) => ((z.pcm?.[0].length ?? z.n ?? z.ch?.[0]?.length) || 0) / (z.rate || 48000);
const soon = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(undefined), ms))]);
/** 16비트로 들고 있다가 쓸 때만 푼 재료. 푼 것은 요즘 쓴 것 위주로 160MB 까지만 남긴다 */
const open = new Map(); let size = 0;
function light({ ch, ...meta }, { pcm, k }) {
  const heft = pcm.length * pcm[0].length;
  return Object.defineProperty({ ...meta, pcm, k }, 'ch', { enumerable: true, configurable: true, get() {
    let c = open.get(pcm); if (c) return open.delete(pcm), open.set(pcm, c), c;
    c = pcm.map((p) => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i++) o[i] = p[i] / k; return o; }), open.set(pcm, c), size += heft;
    for (const [q] of open) { if (size <= 4e7 || q === pcm) break; open.delete(q), size -= q.length * q[0].length; } return c;
  } });
}
