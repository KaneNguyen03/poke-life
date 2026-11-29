#!/usr/bin/env node
// junit-summary.mjs <dir>: a Markdown summary of a CI run folder (meta.json, reports/**/junit.xml,
// reports/**/coverage-summary.json), printed to stdout. No dependencies.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const dir = process.argv[2];
const walk = (d) =>
  existsSync(d)
    ? readdirSync(d).flatMap((f) =>
        statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
      )
    : [];
const files = walk(dir);
const meta = existsSync(join(dir, 'meta.json'))
  ? JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
  : {};
const lines = [
  `# CI run ${meta.run ?? ''}`,
  '',
  `- Commit: \`${meta.sha ?? ''}\` (${meta.branch ?? ''}, ${meta.event ?? ''})`,
  `- Run: ${meta.url ?? ''}`,
  `- Conclusion: ${meta.conclusion ?? ''}`,
  '',
];
if (meta.jobs?.length)
  lines.push(
    '| Job | Conclusion |',
    '| --- | --- |',
    ...meta.jobs.map((j) => `| ${j.name} | ${j.conclusion} |`),
    '',
  );
const junit = files.filter((f) => f.endsWith('.xml'));
if (junit.length) {
  lines.push(
    '| Report | Tests | Failures | Errors | Skipped |',
    '| --- | ---: | ---: | ---: | ---: |',
  );
  for (const f of junit) {
    const head = /<testsuites\b([^>]*)>/.exec(readFileSync(f, 'utf8'))?.[1] ?? '';
    const a = (k) => new RegExp(`\\b${k}="(\\d+)"`).exec(head)?.[1] ?? '0';
    lines.push(
      `| ${relative(dir, f)} | ${a('tests')} | ${a('failures')} | ${a('errors')} | ${a('skipped')} |`,
    );
  }
  lines.push('');
}
for (const f of files.filter((f) => f.endsWith('coverage-summary.json'))) {
  const t = JSON.parse(readFileSync(f, 'utf8')).total;
  lines.push(
    `Coverage (${relative(dir, f)}): lines ${t.lines.pct} %, branches ${t.branches.pct} %, functions ${t.functions.pct} %, statements ${t.statements.pct} %`,
  );
}
if (!junit.length) lines.push('No JUnit reports in this run.');
console.log(lines.join('\n'));
