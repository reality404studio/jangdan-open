// 페이지에 함께 실린 녹음을 이 브라우저에 챙겨 두는 창고. 다음에 열 때는 받지 않고 여기서 꺼낸다.
// 사용자가 넣은 녹음(gugak-studio)과 다른 창고라서, 여기를 비우거나 고쳐도 그쪽은 그대로다.
const soon = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), ms))]); // 대답 없는 창고를 끝없이 기다리지 않는다

export class Cache {
  open() {
    return this.dbp ??= soon(new Promise((ok) => { try { const r = indexedDB.open('gugak-kit', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(), ok(r.result); }; r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } }), 4000);
  }
  async tx(mode, work) { const d = await this.open(); if (!d) return null; return soon(new Promise((ok) => { try { const t = d.transaction('files', mode), r = work(t.objectStore('files')); t.oncomplete = () => ok(r?.result ?? true), t.onerror = t.onabort = () => ok(null); } catch { ok(null); } }), 15000); }
  /** 없으면 null */
  async get(key) { const v = await this.tx('readonly', (s) => s.get(key)); return v === true ? null : v; }
  /** 적었으면 true. 자리가 없거나 막힌 창이면 false */
  async put(key, value) { return !!await this.tx('readwrite', (s) => s.put(value, key)); }
  drop(key) { return this.tx('readwrite', (s) => s.delete(key)); }
  /** 이제 쓰지 않는 것을 치운다 */
  async tidy(keep) { const all = await this.tx('readonly', (s) => s.getAllKeys()); if (Array.isArray(all)) for (const k of all) if (!keep.has(k)) await this.drop(k); }
}
