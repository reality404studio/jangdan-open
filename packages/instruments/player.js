// 듣기. engine 이 계산한 소리를 제때 걸어 두고, 손으로 뜯는 줄은 그 자리에서 휘게 한다.
import { score, sound, RING, bodyOf } from './engine.js';
import { uses12, string12, live12 } from './gaya12.js';
import { room, RATE } from './dsp.js';
import { INSTS, stepSec, stepsOf } from '@jangdan/score';
const LATE = 0.30, AHEAD = 6; // 숨과 장구 도막은 짓는 데 품이 들어 더 일찍 지어 둔다

export class Player {
  constructor(bank) { this.bank = bank, this.made = new Map(), this.size = 0, this.nodes = {}, this.live = new Set(), this.raw = new WeakMap(); }
  /** 누르는 손짓 안에서 부른다. 그 전에는 브라우저가 소리를 막는다 */
  wake() {
    if (!this.ctx) {
      const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return false;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 아이패드의 무음 단추와 상관없이 들리게 */ }
      let c; try { c = new C({ latencyHint: 'interactive', sampleRate: RATE }); } catch { c = new C(); } this.ctx = c;
      this.out = c.createGain(), this.guard = c.createDynamicsCompressor(), this.guard.threshold.value = -5, this.guard.knee.value = 4, this.guard.ratio.value = 12, this.guard.attack.value = 0.002, this.guard.release.value = 0.12;
      this.verb = c.createConvolver(), this.verb.normalize = false, this.verb.connect(this.out), this.out.connect(this.guard).connect(c.destination), this.place(this.where ?? 'daecheong');
      if (this.song) this.tune(this.song);
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
    return true;
  }
  place(id) { this.where = id; if (!this.ctx) return; const cr = this.ctx.sampleRate, k = RATE / cr, ir = room(id).map((d) => k === 1 ? d : Float32Array.from({ length: Math.floor((d.length - 1) / k) }, (_, i) => { const p = i * k, j = Math.floor(p); return (d[j] + (d[j + 1] - d[j]) * (p - j)) * k; })), b = this.ctx.createBuffer(2, ir[0].length, cr); ir.forEach((d, i) => b.copyToChannel(d, i)); // 울림의 표본율은 기기와 같아야 한다
     this.verb.buffer = b; }
  /** 악기 줄 하나의 통로 */
  lane(id) { return this.nodes[id] ??= (() => { const c = this.ctx, inn = c.createGain(), pan = c.createStereoPanner?.() ?? c.createGain(), send = c.createGain(); inn.connect(pan), pan.connect(this.out), pan.connect(send), send.connect(this.verb); return { inn, pan, send }; })(); }
  tune(song) {
    if (!this.ctx) return;
    const solo = song.tracks.some((t) => t.solo), t = this.ctx.currentTime;
    for (const k of song.tracks) { const n = this.lane(k.id); n.inn.gain.setTargetAtTime((solo ? k.solo : !k.mute) ? k.vol : 0, t, 0.02), n.pan.pan?.setTargetAtTime(k.pan, t, 0.02), n.send.gain.setTargetAtTime(k.send * song.wet * 2, t, 0.02); }
    if (this.where !== song.room) this.place(song.room);
  }
  make(ev) {
    const key = JSON.stringify([ev.inst, ev.p, ev.dur, ev.vel, ev.orn, ev.deep, ev.b, ev.ring, ev.tone, ev.turn % 8, ev.phrase, ev.shift, ev.line, ev.gap, ev.line && ev.seed, ev.shake, ev.wind, ev.life, ev.linger, ev.body, ev.beats, ev.grid, ev.first, ev.room, ev.spread, ev.bal, ev.knit, ev.cut, ev.kind, ev.tak, ev.sanjo12, ev.idx, ev.rep, ev.choke, this.bank.stamp]); let one = this.made.get(key);
    if (one) { this.made.delete(key), this.made.set(key, one); return one; }
    const s = sound(this.bank, ev.inst, ev, ev.turn); if (!s) return null;
    const b = this.ctx.createBuffer(s.ch.length, s.ch[0].length, RATE); s.ch.forEach((d, i) => b.copyToChannel(d, i));
    one = { b, pre: s.pre }, this.made.set(key, one), this.size += b.length * b.numberOfChannels;
    for (const [k, v] of this.made) { if (this.size < 24e6) break; this.made.delete(k), this.size -= v.b.length * v.b.numberOfChannels; } // 100MB 쯤에서 오래된 것부터 비운다
    return one;
  }
  /** at 에 울린다. 벌써 지난 자리면 그만큼 건너뛴 데서 부드럽게 시작한다 */
  sing(one, at, to) { const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), want = at - one.pre, t = Math.max(this.ctx.currentTime, want), late = t - want; src.buffer = one.b, src.connect(g).connect(to); if (late > 0.03) g.gain.setValueAtTime(0, t), g.gain.linearRampToValueAtTime(1, t + 0.03), src.start(t, late); else src.start(t); this.live.add(src), src.g = g, src.at = t, src.onended = () => this.live.delete(src); return src; }

  // ---------------------------------------------------------------- 곡 틀기
  load(song) { this.song = song, this.list = score(song), this.lap = song.bars * stepsOf(song.jd) * stepSec(song), this.tune(song); }
  /** lead 초만큼 기다렸다 시작한다. 그동안 clicks 의 때마다 채 소리로 박을 세어 준다 */
  play(song, from = 0, lead = 0, clicks = []) {
    if (!this.wake()) return; const job = this.bank.need?.(song);
    if (job) { this.stop(); const turn = this.turn; this.load(song), this.on = true, this.start = from * stepSec(song), this.zero = Infinity; job.then(() => { if (this.on && this.turn === turn) this.play(this.song, from, lead, clicks); }); return; } // 소리를 다 꺼낸 뒤에 시작한다
    this.stop(), this.load(song), this.on = true;
    const start = from * stepSec(song), soon = this.list.filter((e) => e.t + (e.line || e.beats ? e.dur : 0) > start - 1e-6 && e.t < start + 0.8); for (const e of soon) this.make(e);
    this.zero = this.ctx.currentTime + 0.12 + lead - start, this.start = start, clicks.forEach((t, i) => { const one = this.make({ inst: 'janggu', p: '덕', dur: 0.1, vel: i ? 0.45 : 0.75, ring: 0.1, tone: 0.5, turn: 0 }); if (one) this.sing(one, this.zero + start - lead + t, this.out); }), this.done = start - 1e-6, this.midway(start), this.timer = setInterval(() => this.tick(), 40), this.tick();
  }
  /** 곡이 바뀌었다. 이미 걸어 둔 0.3초 뒤부터 새 곡을 따른다 */
  swap(song) {
    if (this.on && this.zero === Infinity) { this.load(song); return; } if (!this.on) { this.song = song; this.tune(song); return; }
    const was = this.lap, step = this.at(), sec = stepSec(this.song), now = this.ctx.currentTime; this.load(song);
    if (was !== this.lap || sec !== stepSec(song)) { this.hush(), this.zero = now + 0.05 - step * stepSec(song), this.done = step * stepSec(song), this.midway(this.done); }
  }
  /** 숨 한가운데서 틀면 그 숨의 남은 데부터 이어 낸다 */
  midway(start) { for (const e of this.list) if ((e.line || e.beats) && e.t < start - 1e-6 && e.t + e.dur > start + 0.08) { const one = this.make(e); if (one) { const skip = one.pre + start - e.t, src = this.ctx.createBufferSource(), g = this.ctx.createGain(), t = Math.max(this.ctx.currentTime, this.zero + start); src.buffer = one.b, src.connect(g).connect(this.lane(e.track).inn), g.gain.setValueAtTime(0, t), g.gain.linearRampToValueAtTime(1, t + 0.04), src.start(t, skip), src.g = g, src.at = t, this.live.add(src), src.onended = () => this.live.delete(src); } } }
  tick() {
    const now = this.ctx.currentTime - this.zero, to = now + LATE; let warm = 1;
    if (!this.list.length) return;
    for (let turn = Math.floor(Math.max(0, this.done) / this.lap); turn * this.lap < to + AHEAD; turn++) for (const e of this.list) {
      const t = e.t + turn * this.lap; if (t <= this.done || t > to + (e.line || e.beats ? AHEAD : 2)) continue;
      if (t <= to) { if (t > now - 0.08) { const one = this.make(e); if (one) this.sing(one, this.zero + t, this.lane(e.track).inn); } } else if (warm > 0) { const n = this.made.size; this.make(e); if (this.made.size > n) warm--; }
    }
    this.done = Math.max(this.done, to);
  }
  /** 손이 친 때(소박). 소리가 귀에 닿는 데 걸리는 만큼 앞당기고, 시작 바로 앞에 친 것은 첫 박으로 본다 */
  hand() { if (!this.on) return -1; const sec = stepSec(this.song), t = this.ctx.currentTime - this.zero - (this.ctx.outputLatency || this.ctx.baseLatency || 0); if (t < this.start) return this.start - t < sec * 1.2 ? this.start / sec : -1; return (t % this.lap) / sec; }
  /** 지금 자리(소박) */
  at() { if (!this.on) return -1; const t = Math.max(this.start, this.ctx.currentTime - this.zero); return (t % this.lap) / stepSec(this.song); }
  hush() { const t = this.ctx?.currentTime ?? 0; for (const s of this.live) { try { s.g.gain.setTargetAtTime(0, t, 0.03), s.stop(Math.max(t, s.at) + 0.25); } catch { /* 벌써 멎었다 */ } } this.live.clear(); this.strings?.clear(); }
  stop() { clearInterval(this.timer), this.on = false, this.turn = (this.turn ?? 0) + 1; if (this.ctx) this.hush(); }

  // ---------------------------------------------------------------- 손으로
  /** 음 하나 들어 보기 */
  taste(ev, track) { if (!this.wake()) return; const one = this.make({ dur: 0.5, vel: 0.8, turn: 0, tone: 0.5, ring: 0.5, ...ev }); if (one) return this.sing(one, this.ctx.currentTime + 0.005, track ? this.lane(track).inn : this.out); }
  /** 줄을 뜯는다. bend(센트)로 눌러 떨고 off 로 놓는다 */
  pluck(track, p, vel) {
    if (!this.wake()) return null;
    const { ctx } = this, fam = INSTS[track.inst].fam, to = this.lane(track.id).inn, t = ctx.currentTime;
    if (track.inst === 'janggu' && !track.phrase && this.song && bodyOf(this.song, track) > 0) { this.taste({ inst: 'janggu', beats: [{ t: 0, p, v: vel, vel, turn: Math.floor(Math.random() * 4), shift: 0, dur: 1 }], dur: 0.7, tail: 0.5, first: true, room: 1, body: bodyOf(this.song, track), spread: track.str ?? 1, bal: track.bal ?? 0, knit: track.knit ?? 1, cut: track.cut ?? 1, kind: track.kind ?? 'pung', ring: 0.4, tone: track.tone ?? 0.5 }, track.id); return null; }
    if (fam === 'hit' || track.phrase) { this.taste({ inst: track.inst, p, vel, dur: 1.2, turn: Math.floor(Math.random() * 8), tone: track.tone, ring: track.ring, phrase: track.phrase, shift: track.shift, ...(this.song && bodyOf(this.song, track) > 0 && { body: bodyOf(this.song, track) }) }, track.id); return null; }
    if (uses12(this.song, track) && this.bank.gaya12) {
      const idx = string12({ p }), key = track.id + '/' + idx;
      this.strings ??= new Map();
      const prev = this.strings.get(key);
      const rep = prev && t - prev.at < .64 ? prev.rep + 1 : 0;
      const h = live12(ctx, this.bank.gaya12, { sanjo12: true, p, idx, vel, rep, tone: track.tone, ring: track.ring }, to);
      prev?.cut();
      h.rep = rep;
      this.strings.set(key, h);
      const src = h.src;
      src.g = h.g; src.at = t;
      this.live.add(src);
      src.onended = () => {
        this.live.delete(src);
        if (this.strings.get(key) === h) this.strings.delete(key);
      };
      return h;
    }
    const zone = this.bank.find(track.inst, p, vel, 0); if (!zone) return null;
    let b = this.raw.get(zone); if (!b) { b = ctx.createBuffer(zone.ch.length, zone.ch[0].length, zone.rate); zone.ch.forEach((d, i) => b.copyToChannel(d, i)); this.raw.set(zone, b); }
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain(), base = 2 ** ((p - zone.m) / 12), long = fam !== 'pluck', k = zone.gain * vel ** 1.4 * 1.6;
    src.buffer = b, src.playbackRate.value = base, low.type = 'lowpass', low.frequency.value = Math.min(20000, 1500 + 23100 * (0.35 + 0.65 * vel) * (track.tone ?? 0.5)), g.gain.setValueAtTime(0, t), g.gain.linearRampToValueAtTime(k, t + 0.003);
    if (long) { const f = 440 * 2 ** ((zone.m - 69) / 12), sec = b.duration; src.loop = true, src.loopStart = sec * 0.35, src.loopEnd = src.loopStart + Math.max(1, Math.round(sec * 0.42 * f)) / f; }
    src.connect(low).connect(g).connect(to), src.start(t), src.g = g, src.at = t, this.live.add(src), src.onended = () => this.live.delete(src);
    const off = (tc) => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n), g.gain.setTargetAtTime(0, n, tc); try { src.stop(n + tc * 7); } catch { /* 끝났다 */ } };
    return { bend: (c) => src.playbackRate.setTargetAtTime(base * 2 ** (c / 1200), ctx.currentTime, 0.012), off: () => off(long ? 0.05 : (track.ring ?? RING.pluck) * 1.6), cut: () => off(0.02) };
  }
  /** 구운 소리 틀기 */
  sample(ch) { if (!this.wake()) return null; const b = this.ctx.createBuffer(ch.length, ch[0].length, RATE); ch.forEach((d, i) => b.copyToChannel(d, i)); this.shot?.stop?.(); const s = this.ctx.createBufferSource(); s.buffer = b, s.connect(this.guard), s.start(), this.shot = s; return { t: this.ctx.currentTime, sec: b.duration }; }
}
