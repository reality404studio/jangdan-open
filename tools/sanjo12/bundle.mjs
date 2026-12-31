import { readBank } from '../../scripts/samples.mjs';
// 별도의 오프라인 연주용 파일. 작업실 자체의 여러 모듈과 저장소는 그대로 둔다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { Script } from 'node:vm';
const load = p => readFileSync(join(import.meta.dirname,p), 'utf8');
const shared = ['../../packages/score/random.js','../../packages/instruments/dsp.js','../../packages/instruments/codec.js','../../packages/instruments/gaya12.js'];
const entry = ['demo.mjs','tape.mjs','instrument.mjs'];
const flat = s => s.replace(/^export \{ dice, hash \};$/gm, '').replace(/^import .+?;\s*$/gm,'').replace(/^export /gm,'');
const code = ['"use strict";','(function(){',...shared.map(p=>flat(load(p))),
  flat(load('../../packages/instruments/zip.js').slice(load('../../packages/instruments/zip.js').indexOf('export function wav('))),
  ...entry.map(p=>flat(load(p))), '})();'].join('\n');
new Script(code);
const pack = readBank();
mkdirSync(dirname(process.argv[2]), {recursive:true});
writeFileSync(process.argv[2],load('panel.html').replace('__CODE__',()=>code).replace('__DATA__',()=>pack.toString('base64')));
