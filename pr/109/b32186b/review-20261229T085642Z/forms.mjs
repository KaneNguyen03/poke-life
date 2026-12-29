import { spawnSync } from 'node:child_process';
const clone = process.argv[2];
const groups = {
  'README: refused by mistake': ["set '>'", "printenv '>'", "env '2>&1'", 'env 2>&1 npm test', 'env -u NAME 2>&1 node x.mjs'],
  'README: with the redirection at the end it passes': ['env npm test 2>&1', 'env -u NAME node x.mjs 2>&1'],
  'env or printenv followed only by a redirection': ['env 2>&1', 'printenv 2>&1', 'env -u NAME 2>&1', 'env >&2', 'printenv >&2', 'env > file', 'printenv > file', 'env 2>/dev/null', 'env 2>&1 | cat'],
  'a quoted < too, and other places of a quoted sign': ["set '<'", "printenv '<'", "env '<'", "set 'a>b'"],
};
for (const [name, forms] of Object.entries(groups)) {
  console.log(`\n${name}`);
  for (const command of forms) {
    const r = spawnSync('node', [`${clone}/.claude/hooks/guard.mjs`], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd: clone }), encoding: 'utf8', timeout: 20000 });
    const rule = /refused \(([a-z-]+)\)/.exec(r.stderr + r.stdout)?.[1];
    console.log(`  ${r.status === 2 && rule ? `refused (${rule})` : r.status === 0 && !rule ? 'let through' : `UNCLEAR ${r.stderr.slice(0, 80)}`}, exit ${r.status}: ${command}`);
  }
}
