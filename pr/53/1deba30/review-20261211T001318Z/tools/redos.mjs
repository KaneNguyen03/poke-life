import { writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const [priv, clone] = process.argv.slice(2);
const P = ['fd' + '7a', '115c', 'a1e0'].join(':');
const qa = readFileSync(join(clone, 'scripts/qa/qa.test.sh'), 'utf8');
const src = /\["tailnet address", (\/\(\?<!\[0-9a-f:\]\)fd7a[^\n]*?\/gi), ""\]/.exec(qa)[1];
const mask = eval(src);
const hostile = {
  'prefix + 1 MB of colons': P + ':'.repeat(1_000_000) + 'x',
  'prefix, ::, then 200k :a groups': P + '::' + ':a'.repeat(200_000) + 'g',
  'prefix, five groups, then a 1 MB digit run': P + ':ffff'.repeat(5) + ':' + '9'.repeat(1_000_000) + 'f',
  '50k full addresses each followed by :12345 and a hex digit': (' ' + P + ':1:2:3:4:5:12345f').repeat(50_000),
  'prefix + 200k groups of ffff': P + ':ffff'.repeat(200_000) + 'g',
  'prefix + 1 MB of hex then a colon': P + ':' + 'f'.repeat(1_000_000) + ':',
  '50k prefixes back to back': (' ' + P + ':1:2:3:4:5:6:7').repeat(50_000),
  '50k prefixes then 5 hex': (' ' + P + ':1:2:3:4:5:fffff').repeat(50_000),
};
for (const [name, text] of Object.entries(hostile)) {
  let t0 = performance.now();
  const n = (text.match(mask) ?? []).length;
  const js = performance.now() - t0;
  const d = join(priv, 'redos'); rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'file.txt'), text + '\n');
  t0 = performance.now();
  const r = spawnSync('timeout', ['60', 'gitleaks', 'dir', d, '--no-banner', '--redact', '--log-level', 'error', '-c', join(clone, 'scripts/qa/gitleaks-logs.toml')], { encoding: 'utf8' });
  const go = performance.now() - t0;
  rmSync(d, { recursive: true, force: true });
  console.log(`${name} (${(text.length / 1e6).toFixed(2)} MB): mask ${js.toFixed(0)} ms, ${n} matches; gitleaks ${go.toFixed(0)} ms exit ${r.status}`);
}
