import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const clone = process.argv[2];
const hook = `${clone}/.claude/hooks/guard.mjs`;
const readme = readFileSync(`${clone}/.claude/hooks/README.md`, 'utf8');
const groups = {
  'N1 shell string that begins with a redirection (README: let through)': [
    "bash -c '>/dev/null; env'",
    "bash -c '> out.txt; env | grep X'",
    "bash -c '>log; set'",
    "bash -lc '>log; printenv'",
    'sh -c "<in.txt cat; printenv"',
    "bash -c '<<<x cat; export -n'",
  ],
  'N2 redirection with & before the command (README: let through)': ['2>&1 env', '>&2 printenv'],
  'N2 named descriptor (README: let through)': ['env {fd}>file'],
  'N2 yarn (README: let through)': ['yarn run env', 'npm run env'],
  'N2 compgen replacement under sh -c (README: let through)': [
    "sh -c 'unset $(compgen -e | grep PATTERN); node x.mjs'",
    "sh -c 'for n in $(compgen -e | grep ^FOO); do unset $n; done; node x.mjs'",
  ],
  'N2 quoted < or > (left out: refused)': ["set '>'", "printenv '>'", "env '2>&1'"],
  'N2 & redirection between env and its command (left out: refused)': [
    'env 2>&1 npm test',
    'env -u NAME 2>&1 node x.mjs',
  ],
  'controls: refused': ['env', "bash -c 'env'", "bash -c ': > log; env'", 'env 2>&1', 'env > file'],
  'controls: let through': ['env -u NAME node x.mjs', 'npm test 2>&1'],
};
for (const [name, forms] of Object.entries(groups)) {
  console.log(`\n${name}`);
  for (const command of forms) {
    const r = spawnSync('node', [hook], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: clone, hook_event_name: 'PreToolUse' }),
      encoding: 'utf8',
      timeout: 20000,
    });
    const out = `${r.stdout}${r.stderr}`;
    const verdict = r.status === 0 && !/deny|block/i.test(out) ? 'let through' : 'REFUSED';
    console.log(`  ${verdict.padEnd(11)} exit ${r.status}  ${command}${verdict === 'REFUSED' ? `  | ${out.replace(/\s+/g, ' ').slice(0, 90)}` : ''}`);
  }
}
const at = readme.split('\n').findIndex((l) => l.includes('compgen'));
console.log('\nREADME lines naming compgen:');
readme.split('\n').forEach((l, i) => l.includes('compgen') && console.log(`${i + 1}: ${l}`));
