import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARK = 'save-log-read-mark';
const [report, root, count] = process.argv.slice(2);
try {
  const findings = JSON.parse(readFileSync(report, 'utf8'));
  const copies = Number(count);
  if (!Array.isArray(findings) || !Number.isInteger(copies) || copies < 2) {
    throw new Error('not a list of findings, or no count of copies');
  }
  const read = new Set();
  const found = [];
  for (const f of findings) {
    const copy = /^(\d+)\/[^/]+$/.exec(f?.File ?? '');
    if (!copy || Number(copy[1]) >= copies || !Number.isInteger(f.StartLine)) {
      throw new Error('an entry without a copy and a line');
    }
    if (typeof f.RuleID !== 'string') throw new Error('an entry without a rule');
    if (f.RuleID === MARK) read.add(`${f.File}:${f.StartLine}`);
    else
      found.push(
        `finding ${Number(copy[1])} ${f.RuleID.replace(/[^a-z0-9-]/gi, '')} ${f.StartLine}`,
      );
  }
  const filesIn = (n) => {
    try {
      return readdirSync(join(root, String(n)));
    } catch {
      return [];
    }
  };
  const lastLine = (copy) => readFileSync(join(root, copy), 'latin1').split('\n').length - 1;
  const unread = [];
  for (let n = 0; n < copies; n++) {
    const names = filesIn(n);
    const copy = `${n}/${names[0]}`;
    if (names.length !== 1 || !read.has(`${copy}:${lastLine(copy)}`)) unread.push(`unread ${n}`);
  }
  process.stdout.write([...found, ...unread].map((line) => `${line}\n`).join(''));
} catch {
  process.exitCode = 2;
}
