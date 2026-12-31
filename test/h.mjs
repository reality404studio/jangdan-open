import { readBank } from '../scripts/samples.mjs';
import { JSDOM } from 'jsdom'; import 'fake-indexeddb/auto'; import { createRequire } from 'module'; import { readFileSync } from 'fs';
const require = createRequire(import.meta.url); const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const S = (import.meta.dirname + '/../apps/studio/'); export const W = Number(process.env.W ?? 1180);
const dom = new JSDOM(readFileSync(S + 'index.html', 'utf8').replace(/<script.*?<\/script>/g, '').replace(/<link[^>]*googleapis[^>]*>/g,''), { url: 'https://x.test/', pretendToBeVisual: true }); export const w = dom.window;
for (const k of ['document', 'localStorage', 'addEventListener', 'Event', 'KeyboardEvent', 'MouseEvent', 'HTMLElement']) globalThis[k] = typeof w[k] === 'function' && k === 'addEventListener' ? w[k].bind(w) : w[k];
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
globalThis.matchMedia = () => ({ matches: false }); globalThis.devicePixelRatio = 1;
let raf = []; globalThis.requestAnimationFrame = (f) => { raf.push(f); return raf.length; }; export const frame = () => { const l = raf; raf = []; l.forEach((f) => f(performance.now())); };
const P = w.HTMLElement.prototype, C = w.HTMLCanvasElement.prototype, heads = W > 820 ? 268 : 132;
const width = (e) => { if (['arrange'].includes(e.id)) return parseFloat(e.style.width) || W - heads; if (e.id === 'roll') return W - heads; if (e.id === 'wave') return W > 820 ? W - 250 : W; return W; };
const height = (e) => e.id === 'board' ? 340 : e.id === 'keys' ? 220 : parseFloat(e.style.height) || 100;
Object.defineProperty(P, 'clientWidth', { get() { return this.closest('[hidden]') ? 0 : width(this); } }); Object.defineProperty(P, 'clientHeight', { get() { return height(this); } });
P.getBoundingClientRect = function () { return { left: 0, top: 0, width: width(this), height: height(this) }; }; P.setPointerCapture = () => {};
w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; };
C.getContext = function () { const c = this.real ??= createCanvas(this.width, this.height); if (c.width !== this.width) c.width = this.width; if (c.height !== this.height) c.height = this.height; return c.getContext('2d'); };
export const log = { starts: 0, stops: 0 }; let clock = 0; export const tickClock = (s) => { clock += s; };
const param = () => { const p = { value: 1, sets: [] }; for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues', 'exponentialRampToValueAtTime']) p[k] = (v, t) => { if (k !== 'cancelScheduledValues' && !(Number.isFinite(v))) throw new Error('나쁜 값 ' + k + v); p.sets.push([v, t]); return p; }; return p; };
const node = (more = {}) => ({ connect(n) { if (!n) throw new Error('어디로?'); return n; }, disconnect() {}, ...more });
globalThis.AudioContext = class { state = 'running'; sampleRate = 48000; destination = node(); get currentTime() { return clock; } resume() {} createGain() { return node({ gain: param() }); } createStereoPanner() { return node({ pan: param() }); } createConvolver() { return node(); } createBiquadFilter() { return node({ frequency: param(), Q: param() }); } createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
  createBuffer(c, n, r) { if (!(n > 0)) throw new Error('빈 버퍼'); const d = Array.from({ length: c }, () => new Float32Array(n)); return { length: n, numberOfChannels: c, duration: n / r, sampleRate: r, copyToChannel: (x, i) => d[i].set(x), getChannelData: (i) => d[i] }; }
  createBufferSource() { return node({ playbackRate: param(), start(t = clock) { if (!Number.isFinite(t)) throw new Error('나쁜 때'); log.starts++, (log.at ??= []).push(t); }, stop() { log.stops++; } }); } };
export const wavRead = (ab) => { const v = new DataView(ab); let q = 12, f = 20, d = 44, size = 0; while (q + 8 <= ab.byteLength) { const id = String.fromCharCode(...new Uint8Array(ab, q, 4)), n = v.getUint32(q + 4, true); if (id === 'fmt ') f = q + 8; if (id === 'data') { d = q + 8, size = n; break; } q += 8 + n + (n & 1); } const c = v.getUint16(f + 2, true), rate = v.getUint32(f + 4, true), b = v.getUint16(f + 14, true) / 8, n = Math.floor(Math.min(size, ab.byteLength - d) / c / b), ch = Array.from({ length: c }, () => new Float32Array(n)); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) ch[k][i] = v.getInt16(d + (i * c + k) * b, true) / 32768; return { numberOfChannels: c, sampleRate: rate, getChannelData: (i) => ch[i] }; };
globalThis.OfflineAudioContext = class { async decodeAudioData(ab) { return wavRead(ab); } };
globalThis.fetch = async (u) => { if (!process.env.KIT) return { ok: false, status: 404 }; const b = u === 'sanjo12.g12' ? readBank() : readFileSync(import.meta.dirname + '/../samples/' + u); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
export const $ = (id) => document.getElementById(id); export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const ptr = (id, type, x, y, pid = 1) => { const e = new w.MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }); e.pointerId = pid; $(id).dispatchEvent(e); };
export const set = (id, v, ev = 'change') => { $(id).value = v; $(id).dispatchEvent(new w.Event('input', { bubbles: true })); $(id).dispatchEvent(new w.Event(ev, { bubbles: true })); };
const errs = []; w.addEventListener('error', (e) => errs.push(e.message)); process.on('unhandledRejection', (e) => errs.push(e.stack)); process.on('uncaughtException', (e) => errs.push(e.stack)); export { errs };
export function shot() { frame(); }
process.on('exit', () => { if (errs.length) console.log('E', errs.slice(0, 2)); });
if (!process.env.MAKE) localStorage.setItem('gugak:room', '"song"'); await import(S + 'app.js'); await wait(300); frame();
