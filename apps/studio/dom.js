// 화면 손잡이 몇 가지와 파일 건네주기.
export const $ = (id) => document.getElementById(id);
export const el = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
export const options = (box, list, value) => { box.replaceChildren(...list.map(([v, t]) => el('option', { value: v, textContent: t }))); if (value !== undefined) box.value = value; };
let at; export const toast = (s) => { $('toast').textContent = s, $('toast').hidden = false, clearTimeout(at), at = setTimeout(() => { $('toast').hidden = true; }, Math.max(3600, s.length * 95)); };
export function fit(c, w, h) { const k = Math.min(2, devicePixelRatio || 1), W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) c.width = W, c.height = H; if (c.style.height !== `${h}px`) c.style.height = `${h}px`; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return g; }
/** 파일을 건넨다. 누르는 손짓 안에서 부른다. 잘 되면 true, 아니면 까닭 */
export async function give(filename, data) {
  const a = el('a', { href: URL.createObjectURL(data), download: filename }); a.click(), setTimeout(() => URL.revokeObjectURL(a.href), 9000); return true;
}
export const fileName = (s) => s.normalize('NFC').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) || '소리';
