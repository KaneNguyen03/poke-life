import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARK = 'save-log-read-mark';
const [report, root] = process.argv.slice(2);
try {
  const findings = JSON.parse(readFileSync(report, 'utf8'));
  if (!Array.isArray(findings)) throw new Error('not a list');
  const read = new Set();
  const found = [];
  for (const f of findings) {
    const copy = /^(\d+)\/[^/]+$/.exec(f?.File ?? '');
    if (!copy || !Number.isInteger(f.StartLine) || typeof f.RuleID !== 'string') {
      throw new Error('an entry without its file, line or rule');
    }
    if (f.RuleID === MARK) read.add(`${f.File}:${f.StartLine}`);
    else
      found.push(
        `finding ${Number(copy[1])} ${f.RuleID.replace(/[^a-z0-9-]/gi, '')} ${f.StartLine}`,
      );
  }
  const lastLine = (copy) => readFileSync(join(root, copy), 'latin1').split('\n').length - 1;
  const unread = readdirSync(root)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((n) => {
      const copy = `${n}/${readdirSync(join(root, String(n)))[0]}`;
      return !read.has(`${copy}:${lastLine(copy)}`);
    })
    .map((n) => `unread ${n}`);
  process.stdout.write([...found, ...unread].map((line) => `${line}\n`).join(''));
} catch {
  process.exitCode = 2;
}
