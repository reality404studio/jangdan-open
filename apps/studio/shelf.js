// 소리 곳간 방. 받은 파일을 풀어 살피고, 악기마다 무엇이 들어 있는지 보여 준다.
import { $, el, options, toast, give } from './dom.js';
import { INSTS, letter, instName } from '@jangdan/score';
import { slice, readGuide, unzip, zip, wav, peak } from '@jangdan/instruments';
import { Cache } from './cache.js';
const AUDIO = /\.(wav|mp3|m4a|aif|aiff|flac|ogg)$/i, EXTRA = Object.keys(INSTS);

export function openBank({ bank, player }) {
  let wait = [], busy = false;
  const say = (s) => { $('take-say').textContent = s; }, rest = () => new Promise((r) => setTimeout(r));
  options($('as'), [['', '파일 이름에서 알아보기'], ...Object.entries(INSTS).map(([k, i]) => [k, i.name])]);
  let dec; const decode = async (data) => { dec ??= new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(1, 1, 48000); const b = await dec.decodeAudioData(data); return { ch: Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i).slice()), rate: b.sampleRate }; };
  const plain = (u) => u.buffer.byteLength === u.byteLength ? u.buffer : u.slice().buffer;

  async function take(list) { // list: [{ name, data(): Promise<Uint8Array> }]
    if (busy) return toast('앞의 파일을 아직 살피고 있어요'); busy = true;
    let ok = 0, had = 0, bad = []; wait = []; const from = $('from').value, forced = $('as').value || undefined;
    try {
      const all = [];
      for (const f of list) { if (/\.zip$/i.test(f.name)) { try { const inner = unzip(plain(await f.data())), pack = inner.find((e) => e.name.endsWith('gugak-pack.json')); if (pack) { ok += await unpack(inner, JSON.parse(new TextDecoder().decode(await pack.data()))); continue; } const guide = {}; for (const e of inner) if (/안내.*\.txt$/.test(e.name.normalize('NFC'))) Object.assign(guide, readGuide(new TextDecoder().decode(await e.data()))); all.push(...inner.filter((e) => AUDIO.test(e.name)).map((e) => ({ ...e, told: guide[e.name.split('/').at(-1).normalize('NFC')], name: `${f.name.replace(/\.zip$/i, '')}/${e.name}` }))); } catch (e) { bad.push(f.name); } } else if (AUDIO.test(f.name)) all.push(f); else bad.push(f.name); }
      for (const [i, f] of all.entries()) {
        if (bank.zones.some((z) => z.src && z.src === f.name.split('/').at(-1))) { had++; continue; } // 작업실에 이미 실린 녹음
        say(`${i + 1} / ${all.length} 살피는 중: ${f.name.split('/').at(-1)}`), await rest();
        try { const { ch, rate } = await decode(plain(await f.data())), got = await bank.take(f.name, ch, rate, forced, from, f.told); if (got.ask) wait.push({ name: f.name, ch, rate, from, told: f.told }); else if (got.zones.length) ok++; else bad.push(f.name.split('/').at(-1)); } catch { bad.push(f.name.split('/').at(-1)); }
      }
      say([ok ? `${ok}개를 넣었어요.` : '', had ? `${had}개는 작업실에 이미 있어서 건너뛰었어요.` : '', bad.length ? `${bad.length}개는 읽지 못했어요: ${bad.slice(0, 4).join(', ')}` : '', bank.lost ? '이 창은 녹음을 기억하지 못해요. 다음에 열면 다시 넣어야 해요.' : ''].filter(Boolean).join(' ') || '넣을 소리를 찾지 못했어요. zip이나 WAV인지 보아 주세요');
    } finally { busy = false; ask(); }
  }
  /** 이름만으로 악기를 모를 때 */
  function ask() {
    if (!wait.length) return $('ask').replaceChildren();
    const box = el('select', { ariaLabel: '악기' }); options(box, Object.entries(INSTS).map(([k, i]) => [k, i.name]));
    $('ask').replaceChildren(el('p', { textContent: `${wait.length}개는 이름만으로 악기를 모르겠어요: ${wait.slice(0, 3).map((w) => w.name.split('/').at(-1)).join(', ')}` }), el('div', { className: 'bar', style: 'padding:6px 0' }, box, el('button', { textContent: '이 악기로 넣기', onclick: async () => { const l = wait; wait = [], ask(); for (const w of l) await bank.take(w.name, w.ch, w.rate, box.value, w.from, w.told), await rest(); say(`${l.length}개를 ${INSTS[box.value].name}으로 넣었어요`); } })));
  }
  async function unpack(inner, pack) { let n = 0; for (const z of pack.zones) { const f = inner.find((e) => e.name.endsWith(z.file)); if (!f || !INSTS[z.inst]) continue; const { ch, rate } = await decode(plain(await f.data())); await bank.put({ ...z, ch, rate, gain: z.gain, top: peak(ch) }), n++; if (n % 5 === 0) say(`꾸러미를 푸는 중: ${n} / ${pack.zones.length}`), await rest(); } return n; }

  /** 새로고침 뒤에도 남는지 사용자가 볼 수 있게, 창고를 정말로 세어 적는다 */
  let keptSay = ''; async function count() {
    const own = bank.zones.filter((z) => !z.kit).length, n = await bank.kept();
    keptSay = n === null
      ? '이 창에서는 녹음을 기억할 수 없어요.'
      : own ? `직접 넣은 녹음 ${own}개. 이 브라우저에 ${n}개가 저장돼 있어요.${bank.missed ? ` ${bank.missed}개는 꺼내지 못했어요.` : ''}`
      : '직접 넣은 녹음은 아직 없어요.';
    if ($('kept')) $('kept').textContent = keptSay;
  }
  function shelf() {
    count();
    const kits = EXTRA.map((k) => [k, bank.zones.filter((z) => z.inst === k)]).filter(([k, l]) => l.length || INSTS[k].temp);
    if (!kits.some(([k]) => k === pickKit)) pickKit = kits[0]?.[0];
    $('pack-box').replaceChildren(el('button', { id: 'pack', textContent: '녹음 꾸러미로 받기', disabled: !bank.zones.length || !!bank.coming.size, title: '아이패드나 다른 브라우저로 옮길 때 써요', onclick: pack }));
    $('kits').replaceChildren(...kits.map(([k, l]) => { const b = el('button', { ariaPressed: String(k === pickKit), onclick: () => { pickKit = k, shelf(), $('shelf').scrollTop = 0; } }, INSTS[k].name, el('small', { textContent: l.length || '임시', className: l.length ? 'real' : '' })); b.style.setProperty('--c', INSTS[k].color); return b; }));
    $('shelf').replaceChildren(...kits.filter(([k]) => k === pickKit).map(([k, list]) => {
      const inst = INSTS[k], notes = list.filter((z) => z.kind === 'note').sort((a, b) => a.m - b.m), box = el('div', { className: 'kit' }, el('h3', { textContent: inst.name }), el('p', { textContent: list.length ? `녹음 ${list.length}개${notes.length ? `, ${letter(Math.round(notes[0].m))}부터 ${letter(Math.round(notes.at(-1).m))}까지` : ''}` : bank.coming.has(k) ? '녹음을 불러오는 중이에요' : '임시 소리: 계산으로 지은 소리예요. 녹음을 넣으면 저절로 바뀌어요' }));
      if (list.length) box.append(el('div', { className: 'zones' }, ...[...notes, ...list.filter((z) => z.kind !== 'note')].map((z) => zoneRow(z))));
      box.style.setProperty('--c', inst.color); return box;
    })); $('k-hear').disabled = !$('shelf').querySelector('.zone button');
  }
  let pickKit = 'gayageum'; $('k-hear').onclick = () => $('shelf').querySelector('.zone button')?.click();
  function zoneRow(z) {
    const inst = INSTS[z.inst], what = z.kind === 'note' ? `${letter(Math.round(z.m))} (${(z.m - Math.round(z.m)) * 100 >= 0 ? '+' : ''}${Math.round((z.m - Math.round(z.m)) * 100)}센트)` : z.kind === 'phrase' ? `${/^장단/.test(z.p) ? z.p : '악구'} ${((z.n ?? z.ch[0].length) / z.rate).toFixed(1)}초` : null, hear = async (e) => { if (!player.wake()) return; const w = e?.target; if (z.far && w) w.textContent = '꺼내는 중'; const full = await bank.wake(z.id); if (w) w.textContent = '듣기'; if (!full) return toast('이 녹음을 꺼내지 못했어요. 새로고침하고 다시 해 보세요'); z = full; const b = player.ctx.createBuffer(z.ch.length, z.ch[0].length, z.rate); z.ch.forEach((d, i) => b.copyToChannel(d, i)); shelf.s?.stop?.(); const s = shelf.s = player.ctx.createBufferSource(), g = player.ctx.createGain(); g.gain.value = z.gain, s.buffer = b, s.connect(g).connect(player.guard), s.start(); };
    const more = el('select', { ariaLabel: '고치기' });
    options(more, [['', '고치기'], ...(z.kind === 'note' ? [['+12', '한 옥타브 위 음이에요'], ['-12', '한 옥타브 아래 음이에요'], ['+1', '반음 위 음이에요'], ['-1', '반음 아래 음이에요']] : []), ...(z.kind === 'hit' ? inst.strokes.map((s) => ['=' + s, `${s} 소리예요`]) : []), ...(z.kind === 'phrase' ? [['cut', '음마다 쪼개기']] : []), ['drop', '곳간에서 빼기']], '');
    more.onchange = async () => { const v = more.value; if (v === 'drop') return bank.drop(z.id); if (v === 'cut') { const full = await bank.wake(z.id); if (!full) return toast('이 녹음을 꺼내지 못했어요'), more.value = '', undefined; const parts = slice(full); if (parts.length < 2) return toast('나눌 곳을 찾지 못했어요'), more.value = '', undefined; for (const [i, p] of parts.entries()) await bank.put({ ...p, id: `${z.id}.${i}`, name: `${z.name} ${i + 1}` }); return toast(`${parts.length}개로 쪼갰어요. 음높이를 한 번 들어 보세요`); } if (v[0] === '=') return bank.put({ ...z, p: v.slice(1), unsure: false }); if (v) bank.put({ ...z, m: z.m + Number(v) }); };
    more.style.width = '92px';
    return el('div', { className: 'zone' }, el('span', {}, el('b', { textContent: what ?? z.p + (z.unsure ? ' (맞나요?)' : '') }), el('small', { textContent: z.name, title: z.path ?? z.name })), el('button', { textContent: '듣기', onclick: hear }), more);
  }
  async function pack(e) {
    const b = e.target; if (b.file) { const r = await give('국악기_녹음_꾸러미.zip', b.file); if (r !== true) toast(r); return; }
    b.disabled = true, b.textContent = '묶는 중'; await rest();
    const ready = bank.zones.filter((z) => z.kind !== 'phrase'), zones = ready.map(({ ch, pcm, rate, top, path, k, kit, ...z }, i) => ({ ...z, file: `${String(i + 1).padStart(3, '0')}.wav` })), files = []; for (const [i, z] of ready.entries()) { const w = z.far ? (await bank.wave(z))?.map((p) => Float32Array.from(p, (v) => v / z.k)) : z.ch; if (w) files.push({ name: `소리/${zones[i].file}`, data: wav(w, z.rate) }); if (i % 8 === 0) b.textContent = `묶는 중 ${i} / ${ready.length}`, await rest(); }
    b.file = zip([...files, { name: 'gugak-pack.json', data: new TextEncoder().encode(JSON.stringify({ v: 1, zones })) }]), b.disabled = false, b.textContent = '꾸러미 파일 받기';
  }
  const lines = {}, note = (k) => (t) => { lines[k] = t, $('load').textContent = Object.values(lines).filter(Boolean).join(' · '); }, tell = note('kit');
  bank.say = note('need');
  /** 페이지에 실린 녹음(kit/kit.json). 한 번 받은 것은 브라우저에 챙겨 두고, 내용 표시(sum)가 바뀐 것만 다시 받는다 */
  async function kit() {
    const store = new Cache(); let list, fresh = false;
    try { const r = await fetch('kit/kit.json', { cache: 'no-cache' }); if (r.ok) list = await r.json(), fresh = true; else if (r.status === 404) return tell(''); } catch { /* 끊긴 때는 지난번 목록을 쓴다 */ }
    list ??= await store.get('kit.json'); if (!list?.zones) return tell('');
    if (fresh) store.put('kit.json', list);
    const names = new Set(list.zones.map((z) => z.src)); bank.zones = bank.zones.filter((z) => !(z.unsure && z.kind === 'hit' && names.has((z.path ?? '').split('/').at(-1))));
    const all = list.zones.filter((z) => INSTS[z.inst] && !bank.zones.some((o) => o.id === z.id)), key = (z) => `${z.file}:${z.sum}`, keep = !!await store.open(), who = [...new Set(all.map((z) => instName(z.inst)))].join(', ');
    bank.coming = new Set(all.filter((z) => z.kind !== 'phrase').map((z) => z.inst)), bank.changed();
    let done = 0, got = 0, lost = 0;
    const show = () => tell(got ? `${who} 녹음을 받는 중 ${done} / ${all.length}. ${keep ? '처음 한 번만 받아요' : '이 창은 기억하지 못해서 열 때마다 받아요'}` : `${who} 녹음을 꺼내는 중 ${done} / ${all.length}`);
    async function one(z) {
      const ready = async (b) => { const { ch, rate } = await decode(b.slice(0)); return { ...z, ch, rate, top: peak(ch) }; }; // decode 는 받은 것을 가져가 버리므로 베껴 준다
      if (z.sum) { const b = await store.get(key(z)); if (b) try { return await ready(b); } catch { await store.drop(key(z)); } }
      got++, show(); const r = await fetch('kit/' + z.file, { cache: 'no-cache' }); if (!r.ok) throw new Error(z.file);
      const b = await r.arrayBuffer(), made = await ready(b); if (z.sum) await store.put(key(z), b); return made; // 제대로 풀리는 것만 챙긴다
    }
    for (const part of [all.filter((z) => z.kind !== 'phrase'), all.filter((z) => z.kind === 'phrase')]) { // 치는 소리부터, 긴 장단은 나중에
      const line = [...part], made = []; show();
      await Promise.all([1, 2, 3, 4].map(async () => { for (let z; (z = line.shift());) { try { made.push(await one(z)); } catch { lost++; } done++, show(); } }));
      if (part[0]?.kind !== 'phrase') bank.coming = new Set(); made.sort((a, b) => part.findIndex((z) => z.id === a.id) - part.findIndex((z) => z.id === b.id)), bank.join(made);
    }
    tell(lost ? `${who} 녹음 ${lost}개를 받지 못했어요. 새로고침하면 다시 받아요` : '');
    if (fresh) store.tidy(new Set(['kit.json', ...list.zones.map(key)]));
  }
  const files = (l) => take([...l].map((f) => ({ name: f.webkitRelativePath || f.name, data: async () => new Uint8Array(await f.arrayBuffer()) })));
  $('files').onchange = (e) => { files(e.target.files), e.target.value = ''; };
  const d = $('drop'); for (const ev of ['dragenter', 'dragover']) addEventListener(ev, (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(), d.classList.add('over'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) d.classList.remove('over'); });
  addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(), d.classList.remove('over'); if ($('bank').hidden) $('tab-bank').click(); files(e.dataTransfer.files); });
  return {
    show: shelf,
    /** 켤 때 한 번: 사용자가 넣은 녹음을 꺼내고, 이어서 페이지에 실린 녹음을 꺼내거나 받는다 */
    async start() {
      bank.coming = new Set(EXTRA), tell('녹음을 꺼내는 중');
      try { await bank.load((n, all) => tell(`넣어 둔 녹음을 꺼내는 중 ${n} / ${all}`)), await kit(); }
      catch (e) { console.error(e), tell('실린 녹음을 불러오지 못했어요. 새로고침하면 다시 해 볼게요'); }
      finally { if (bank.coming.size) bank.coming = new Set(), bank.changed(); }
      try { if (await bank.retune((n, all) => tell(`해금의 음높이를 다시 재는 중 ${n} / ${all}`))) tell('해금의 음높이를 바로잡았어요'); } catch (e) { console.error(e); }
    },
  };
}
