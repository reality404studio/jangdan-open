import { spawnSync } from 'node:child_process';

const suites = ['contracts', 'bo', 'boair', 'air', 'bt', 'jang', 'jang3', 'dan', 'gaya', 'dae', 'geo', 'hae', 'drum', 'gaya12'];
const runs = suites.map(name => [name, 1180]);
if (!process.argv.includes('--core')) {
  for (const width of [1180, 390]) for (const name of ['br', 'g']) runs.push([name, width]);
}
const failed = [];
for (const [name, width] of runs) {
  const label = name + ' (' + width + ')';
  console.log('\n--- ' + label);
  const result = spawnSync(process.execPath, ['test/' + name + '.mjs'], {
    env: { ...process.env, KIT: '1', W: String(width) }, encoding: 'utf8', timeout: 300_000,
  });
  process.stdout.write(result.stdout ?? '');
  process.stderr.write(result.stderr ?? '');
  if (result.error) console.error(result.error);
  if (result.status !== 0 || /✗|^E \[/m.test(result.stdout)) failed.push(label);
}
if (failed.length) {
  console.error('Failed', failed);
  process.exitCode = 1;
} else console.log('Passed ' + runs.length + ' suites.');
