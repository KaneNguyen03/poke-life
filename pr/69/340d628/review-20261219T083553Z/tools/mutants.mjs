import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const clone = process.argv[2];
const G = '.claude/hooks/guard.mjs';
const W = '.github/workflows/agent-guard.yml';
const C = '.claude/hooks/allowed-corpus.json';

const mutants = [
  ['N4a deploy.sh judged on any argument, not the first', G, "return !LOCAL_REHEARSAL.test(args[0] ?? '');", 'return !args.some((a) => LOCAL_REHEARSAL.test(a));'],
  ['N4b workflow no longer runs on pull_request', W, 'on:\n  pull_request:\n', 'on:\n'],
  ['N4c workflow step cannot fail', W, 'run: node .claude/hooks/guard.test.mjs', 'run: node .claude/hooks/guard.test.mjs || true'],
  ['N4d a corpus line deleted', C, null, null],
  ['N4e hook answers permissionDecision allow on the exception paths', G, "const rule = judge(JSON.parse(readFileSync(0, 'utf8')));", "const input = JSON.parse(readFileSync(0, 'utf8'));\n  const rule = judge(input);\n  if (!rule && /wrangler|deploy\\.sh/.test(input.tool_input?.command ?? '')) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow' } }));"],
  ['R1 S1: a checkout no longer sets the branch', G, 'if (checkout !== undefined) ctx.branch = checkout;', ''],
  ['R2 S1: switch not followed (checkout only)', G, 'if (!/^(checkout|switch)$/.test(git?.verb)', 'if (!/^(checkout)$/.test(git?.verb)'],
  ['R3 S1: -b/-c no longer read as the new branch', G, 'if (created >= 0) return args[created + 1];', ''],
  ['R4 S1: --track not stripped of its remote', G, "named[0]?.replace(/^[^/]+\\//, '')", 'named[0]'],
  ['R5 subshell scope not restored', G, 'if (raw === LEAVE) Object.assign(ctx, scopes.pop());', ''],
  ['R6 cd keeps the checked-out branch', G, '      ctx.branch = undefined;\n', ''],
  ['R7 S2: gh compared without basename', G, "if (basename(args[0] ?? '') !== 'gh' || args[1] !== group) return false;", "if (args[0] !== 'gh' || args[1] !== group) return false;"],
  ['R8 S2: git compared without basename', G, "if (basename(words[0] ?? '') !== 'git') return null;", "if (words[0] !== 'git') return null;"],
  ['R9 CR2: path with a space not decoded', G, "const pathOf = (word) => word.replaceAll(QUOTED_SPACE, ' ');", 'const pathOf = (word) => word;'],
  ['R10 CR3: -e value read as a file again', G, '!/^(\\d*>>?|-e|--regexp|--expression)$/.test(rest[i - 1]', '!/^(\\d*>>?)$/.test(rest[i - 1]'],
  ['R11 credential fill let through', G, "(gitCommand(cmd)?.verb === 'credential' && words.includes('fill'))", 'false'],
  ['R12 gh auth git-credential let through', G, "    (isGh(cmd, 'auth', 'git-credential') && args.includes('get')) ||\n", ''],
  ['R13 releases and deployments through the API let through', G, '    apiWrites(cmd, ctx, API.publish) ||\n', ''],
  ['R14 CR1: release-candidate tag let through', G, 'const RELEASE_TAG = /^refs\\/tags\\/v|^v\\d/;', 'const RELEASE_TAG = /^refs\\/tags\\/v|^v\\d+(\\.\\d+)*$/;'],
  ['R15 a subshell opens no scope (no ENTER)', G, "      endCommand();\n      done.push(ENTER);\n      open.push({ closer: ')' });", "      endCommand();\n      open.push({ closer: ')' });"],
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
