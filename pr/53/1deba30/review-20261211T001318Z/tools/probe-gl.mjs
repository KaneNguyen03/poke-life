import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
const [priv, cfg] = process.argv.slice(2);
const addr = [50 * 2, 60 + 10, 7 * 3, 2 * 5].join('.');
const scan = (content, name = 'file.txt') => {
  const d = join(priv, 'p'); rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true });
  writeFileSync(join(d, name), content);
  const r = spawnSync('gitleaks', ['dir', d, '--no-banner', '--redact', '--verbose', '--log-level', 'error', '--ignore-gitleaks-allow', '-c', cfg], { encoding: 'utf8' });
  rmSync(d, { recursive: true, force: true });
  return r.status;
};
const out = [];
out.push(`control: address alone in a short file -> exit ${scan(`x ${addr} y\n`)}`);
for (const off of [60, 128, 257]) {
  const magic = { 60: 'BOOKMOBI', 128: 'DICM', 257: 'ustar' }[off];
  const head = 'FAIL stub (got 1, want 0)\n     | ';
  let body = head + 'a'.repeat(Math.max(0, off - head.length));
  body = body.slice(0, off) + magic + ' then ' + addr + ' here\n';
  out.push(`magic ${magic} at byte ${off}, address after it -> exit ${scan(body)}; same text with 1 line before it -> exit ${scan('ok   x\n' + body)}`);
}
const miss = [];
for (let pos = 99_950; pos <= 100_050; pos += 5) {
  const line = 'q'.repeat(pos) + ' ' + addr + ' ' + 'q'.repeat(30_000) + '\n';
  const r = scan(line);
  if (r === 0) miss.push(pos);
}
out.push(`long line: address starting at offsets 99950..100050 step 5: missed at ${miss.length ? miss.join(',') : 'none'}`);
const miss2 = [];
for (let pos = 124_950; pos <= 125_050; pos += 5) {
  const line = 'q'.repeat(pos) + ' ' + addr + ' ' + 'q'.repeat(30_000) + '\n';
  if (scan(line) === 0) miss2.push(pos);
}
out.push(`long line: address starting at offsets 124950..125050 step 5: missed at ${miss2.length ? miss2.join(',') : 'none'}`);
console.log(out.join('\n'));
