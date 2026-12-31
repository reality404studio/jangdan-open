import { copyFileSync, existsSync, lstatSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { bank, base, ensemble, readBank, readSample } from './samples.mjs';

const sources = {
  studio: 'app bring cache dom draw flock home ink keys maker oven pages roll save shelf',
  score: 'index format random song theory tori',
  arranger: 'index beat borrow build danrak geomungo haegeum sanjo tune yeobaek',
  instruments: 'index analyze bank breath codec course drum dsp engine gaya12 gourd player skin sob suldae synth zip',
};
const files = new Map();
function add(from, to) {
  if (!lstatSync(from).isFile()) throw new Error('Expected regular file ' + from);
  files.set(to, from);
}
for (const [name, modules] of Object.entries(sources)) {
  const pkg = name !== 'studio';
  const prefix = pkg ? 'packages/' + name + '/' : '';
  for (const mod of modules.split(' ')) add((pkg ? prefix : 'apps/studio/') + mod + '.js', prefix + mod + '.js');
}
for (const file of ['style.css', 'index.html']) add('apps/studio/' + file, file);
add('samples/sources.csv', 'sources.csv');
add('LICENSE', 'LICENSE');
add('SAMPLES.md', 'SAMPLES.md');
const hasExtra = existsSync('.cache/ensemble');
const zones = hasExtra ? [...base, ...ensemble] : base;
const voice = readBank();
const kitDir = z => z.file.endsWith('.flac') ? '.cache/ensemble' : 'samples/kit';
for (const z of zones) readSample(kitDir(z), z);
const escapeHTML = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const rows = zones.map(z => '<tr><td>' + [z.inst, z.src, z.file].map(escapeHTML).join('</td><td>') + '</td></tr>').join('\n');
const credits = `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>음원 출처 · 장단</title>
<style>body{max-width:54rem;margin:3rem auto;padding:0 1rem;color:#272620;background:#fbf7ed;font:16px/1.75 system-ui}
a{color:#8a321f}table{width:100%;font-size:0.89rem;border-collapse:collapse;overflow-wrap:anywhere}
th,td{text-align:left;padding:.5rem;border-bottom:1px solid #d7d0bf}</style>
<a href="./">← 국악기 작업실</a><h1>음원 출처</h1>
<p>국립국악원, 국악기 디지털 음원 · <a href="https://www.gugak.go.kr/digitaleum/front/monotone/list.do">단음</a>
· <a href="https://www.gugak.go.kr/digitaleum/front/extend/list.do">확장</a>
· <a href="https://www.kogl.or.kr/info/licenseType1.do">공공누리 제1유형(출처표시)</a></p>
<p>산조가야금 원녹음 20개에서 단음 240개를 발췌해 잡음과 레벨을 다듬었습니다. <a href="./sources.csv">줄·주법별 출처표</a></p>
<p>아래는 이 판에 포함된 일반 음원입니다. 연주 구간을 나누고 재생용으로 변환했습니다.
사용자가 따로 가져온 녹음은 목록에 포함되지 않습니다.</p>
<table><thead><tr><th>악기</th><th>원본</th><th>재생 파일</th></tr></thead><tbody>${rows}</tbody></table>
<p><a href="./SAMPLES.md">음원 이용 안내</a> · <a href="./LICENSE">코드 라이선스</a></p></html>`;

rmSync('dist', { force: true, recursive: true });
mkdirSync('dist/kit', { recursive: true });
for (const [to, from] of files) {
  const dir = to.slice(0, to.lastIndexOf('/') + 1);
  if (dir) mkdirSync('dist/' + dir, { recursive: true });
  copyFileSync(from, 'dist/' + to);
}
writeFileSync('dist/' + bank.file, voice);
for (const zone of zones) copyFileSync(kitDir(zone) + '/' + zone.file, 'dist/kit/' + zone.file);
writeFileSync('dist/kit/kit.json', JSON.stringify({ v: 1, zones }));
writeFileSync('dist/credits.html', credits);
console.log('Built dist/ with 240 sanjo gayageum takes and ' + zones.length + ' kit files.');
