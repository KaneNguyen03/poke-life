import { spawnSync } from 'node:child_process';
const [projectDir, scratch] = process.argv.slice(2);
const feature = `${scratch}/feature`;
const main = `${scratch}/main`;
const cases = [
  ['S1', 'key-file', 'cat -e .env'],
  ['S1', 'key-file', 'less -e .env'],
  ['S1', 'key-file', 'cat -e ~/.ssh/id_ed25519'],
  ['S1', 'allowed', 'grep -e .env README.md'],
  ['CR', 'allowed', 'grep -ie .env README.md'],
  ['CR', 'key-file', 'grep -ie TOKEN .env'],
  ['S2', 'allowed', 'git switch main && git pull --ff-only && git switch - && git merge main && git push'],
  ['S2', 'allowed', 'git checkout main && git log --oneline -3; git checkout - && git push'],
  ['S2', 'push-protected', 'git checkout -- package.json && git push origin HEAD', main],
  ['S2', 'push-protected', 'git checkout missing-branch; git push origin HEAD', main],
  ['N2', 'review-verdict', 'gh pr review 69 --approve=true'],
];
let ok = 0;
for (const [id, want, command, cwd = feature] of cases) {
  const run = spawnSync('/bin/sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }),
    encoding: 'utf8',
    cwd,
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
  });
  const got = run.status === 2 ? run.stderr.match(/refused \(([^)]+)\)/)?.[1] : run.status === 0 ? 'allowed' : `exit ${run.status}`;
  if (got === want) ok += 1;
  console.log(`${got === want ? 'as wanted' : 'NOT YET  '} ${id.padEnd(3)} exit=${run.status} ${String(got).padEnd(15)} want=${want.padEnd(15)} ${command}${cwd === main ? '   (from main)' : ''}`);
}
console.log(`${ok}/${cases.length} as wanted`);
