import { readFileSync } from 'node:fs';
const [, , caseFile, outFile] = process.argv;
const c = JSON.parse(readFileSync(caseFile, 'utf8'));
const out = readFileSync(outFile, 'utf8');
const caught = new RegExp(c.check.catches, 'im').test(out);
let title, named, count;
const m = /--test-name-pattern="([^"]*)"/.exec(c.check.command);
if (m) {
  title = m[1];
  const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  named = (out.split('\n').find((l) => new RegExp(`^\\s*[✔✖] ${esc} \\(`).test(l)) ?? '(no line names the test)').trim().replace(/\(\d+(\.\d+)?ms\)/, '(<ms>)');
  const t = /^ℹ tests (\d+)/m.exec(out), p = /^ℹ pass (\d+)/m.exec(out), f = /^ℹ fail (\d+)/m.exec(out);
  const others = out.split('\n').filter((l) => /^\s*[✔✖] /.test(l) && !l.includes(title) && !/infra\/test\/\w+\.test\.mjs \(/.test(l) && !/failing tests:/.test(l)).length;
  count = `tests=${t?.[1]} pass=${p?.[1]} fail=${f?.[1]} other_test_lines=${others}`;
} else {
  title = /-t "([^"]*)"/.exec(c.check.command)[1];
  named = (out.split('\n').find((l) => /FAIL .*ops\.test\.ts >/.test(l) && l.includes(title)) ?? '').trim();
  const tl = (out.split('\n').find((l) => /^\s*Tests\s+\d/.test(l)) ?? '(no Tests line)').trim();
  const dev = (out.split('\n').find((l) => /^ℹ fail \d+/.test(l)) ?? '').trim();
  named = named || (/\b1 passed\b/.test(tl) ? `(vitest: ${tl})` : `(vitest: ${tl})`);
  count = `${tl.replace(/\s+/g, ' ')} | dev-env ${dev}`;
}
process.stdout.write(`${caught ? 'catches=yes' : 'catches=no'}\t${named}\t${count}\n`);
