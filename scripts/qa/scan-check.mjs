import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARK = 'save-log-read-mark';
const [report, root] = process.argv.slice(2);
try {
  const findings = JSON.parse(readFileSync(report, 'utf8'));
  const read = new Set(
    findings.filter((f) => f.RuleID === MARK).map((f) => `${f.File}:${f.StartLine}`),
  );
  const lastLine = (copy) => readFileSync(join(root, copy), 'latin1').split('\n').length - 1;
  const lines = readdirSync(root)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((n) => {
      const copy = `${n}/${readdirSync(join(root, String(n)))[0]}`;
      return !read.has(`${copy}:${lastLine(copy)}`);
    })
    .map((n) => `unread ${n}`);
  const secrets = new Set(
    findings.filter((f) => f.RuleID !== MARK).map((f) => Number(String(f.File).split('/')[0])),
  );
  lines.unshift(...[...secrets].sort((a, b) => a - b).map((n) => `secret ${n}`));
  process.stdout.write(lines.map((line) => `${line}\n`).join(''));
} catch {
  process.exitCode = 2;
}
