// 남기기. 이 브라우저의 기존 v1 저장 키와 문서 꼴을 유지한다.
const TAB = Math.random().toString(36).slice(2, 9);
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const memo = { get: (k) => get('gugak:' + k), put: (k, v) => put('gugak:' + k, v) };

/** 이름 붙은 문서 묶음 하나(songs). */
export class Shelf {
  constructor(kind, say) { this.kind = kind, this.say = say, this.docs = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), p = `gugak:${kind}:`; if (k.startsWith(p)) { const d = get(k); if (d?.body) this.docs[k.slice(p.length)] = d; } } } catch { /* 막힌 브라우저 */ } }
  list() { return Object.entries(this.docs).filter(([, d]) => !d.gone).map(([id, d]) => ({ id, name: d.body.name, at: d.at })).sort((a, b) => a.at - b.at); }
  body(id) { const d = this.docs[id]; return d && !d.gone ? structuredClone(d.body) : null; }
  set(id, body) { this.docs[id] = { body: structuredClone(body), at: Date.now(), by: TAB, dirty: true }; this.kept = put(`gugak:${this.kind}:${id}`, this.docs[id]); this.say(this.kept ? '이 기기에 저장됨' : '저장하지 못했어요. 파일로 구워 두세요'); }
  drop(id) { this.docs[id] = { body: { name: '' }, at: Date.now(), by: TAB, gone: true, dirty: true }; try { localStorage.removeItem(`gugak:${this.kind}:${id}`); } catch { /* 없던 일 */ }  }
}
