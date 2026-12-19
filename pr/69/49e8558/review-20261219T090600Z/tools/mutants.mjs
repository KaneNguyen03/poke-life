import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const clone = process.argv[2];
const G = '.claude/hooks/guard.mjs';
const W = '.github/workflows/agent-guard.yml';
const C = '.claude/hooks/allowed-corpus.json';

const mutants = [
  ['M1 -e value skipped for every reader again', G, '!(patternFirst && /^(-[a-zA-Z]*e|--regexp|--expression)$/', '!(/^(-[a-zA-Z]*e|--regexp|--expression)$/'],
  ['M2 clustered -ie not read as a pattern option', G, '/^(-[a-zA-Z]*e|--regexp|--expression)$/', '/^(-e|--regexp|--expression)$/'],
  ['M3 --approve=true let through again', G, '/^(--approve|--request-changes)(=.*)?$|^-[a-z]*[ar]$/', '/^(--approve|--request-changes|-[a-z]*[ar])$/'],
  ['M4 gh compared without basename', G, "if (basename(args[0] ?? '') !== 'gh' || args[1] !== group) return false;", "if (args[0] !== 'gh' || args[1] !== group) return false;"],
  ['M5 credential fill let through', G, "(gitCommand(cmd)?.verb === 'credential' && words.includes('fill'))", 'false'],
  ['M6 API releases and deployments let through', G, '    apiWrites(cmd, ctx, API.publish) ||\n', ''],
  ['M7 deploy.sh judged on any argument', G, "return !LOCAL_REHEARSAL.test(args[0] ?? '');", 'return !args.some((a) => LOCAL_REHEARSAL.test(a));'],
  ['M8 workflow without pull_request', W, 'on:\n  pull_request:\n', 'on:\n'],
  ['M9 workflow step || true', W, 'run: node .claude/hooks/guard.test.mjs', 'run: node .claude/hooks/guard.test.mjs || true'],
  ['M10 a corpus line deleted', C, null, null],
];

const results = [];
for (const [name, file, from, to] of mutants) {
  const path = join(clone, file);
  const original = readFileSync(path, 'utf8');
  let mutated;
  if (file === C) {
    const corpus = JSON.parse(original);
    const key = Object.keys(corpus)[0];
    corpus[key] = corpus[key].slice(1);
    mutated = JSON.stringify(corpus, null, 2) + '\n';
  } else {
    if (!original.includes(from)) {
      results.push({ name, result: 'NOT APPLIED (text not found)' });
      continue;
    }
    mutated = original.replace(from, to);
  }
  writeFileSync(path, mutated);
  const run = spawnSync('node', ['.claude/hooks/guard.test.mjs'], { cwd: clone, encoding: 'utf8', timeout: 120000 });
  writeFileSync(path, original);
  const fails = (run.stdout.match(/^FAIL .*/gm) ?? []).slice(0, 2);
  results.push({ name, exit: run.status, result: run.status === 0 ? 'SURVIVED' : 'KILLED', fails });
}
execFileSync('git', ['-C', clone, 'diff', '--exit-code', '--stat']);
for (const r of results) console.log(`${r.result.padEnd(8)} exit=${r.exit} ${r.name}${r.fails?.length ? ' :: ' + r.fails.join(' | ') : ''}`);
writeFileSync(process.argv[3], JSON.stringify(results, null, 1));
