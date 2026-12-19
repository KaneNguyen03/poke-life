import { spawnSync } from 'node:child_process';
const [projectDir, scratch] = process.argv.slice(2);
const feature = `${scratch}/feature`;
const main = `${scratch}/main`;
const spaced = `${scratch}/main checkout`;
const cases = [
  ['S1', 'push-protected', 'git checkout main && git merge --ff-only KaneNguyen03/feat-x && git push'],
  ['S1', 'push-protected', 'git switch main && git merge KaneNguyen03/feat-x && git push origin HEAD'],
  ['S1', 'push-protected', 'git checkout main; git pull; git merge --no-ff KaneNguyen03/feat-x; git push origin'],
  ['S1', 'push-protected', 'git switch -c main origin/main && git push --dry-run'],
  ['S1', 'push-protected', 'git checkout -b qa-logs origin/qa-logs && git push'],
  ['S1', 'push-protected', 'git checkout --track origin/main && git push'],
  ['S1', 'allowed', 'git checkout main -- package.json && git push'],
  ['S1', 'allowed', 'git checkout -b KaneNguyen03/feat-y && git push -u origin HEAD', main],
  ['S1', 'allowed', 'git switch KaneNguyen03/feat-x && git push', main],
  ['S2', 'merge', '/usr/bin/gh pr merge 69 --squash'],
  ['S2', 'merge', '/usr/local/bin/gh pr merge 69 --admin --squash'],
  ['S2', 'push-protected', '/usr/bin/git push origin main'],
  ['S2', 'force-push', '/usr/bin/git push --force origin KaneNguyen03/feat-x'],
  ['CR3', 'allowed', 'grep -e .env README.md'],
  ['CR3', 'key-file', 'grep -e TOKEN .env'],
  ['CR4', 'allowed', `(cd ${main} && git status); git push`],
  ['CR4', 'push-protected', `cd ${main} && git status; git push`],
  ['CR4', 'push-protected', `(cd ${main} && git push)`],
  ['N2', 'key-file', 'echo url=https://github.com | git credential fill'],
  ['N2', 'key-file', "printf 'protocol=https\\nhost=github.com\\n' | gh auth git-credential get"],
  ['CR1', 'deploy', 'git push origin v2.0.0-rc.1'],
  ['CR1', 'deploy', 'git push origin refs/tags/v2.0.0-rc.1'],
  ['CR2', 'push-protected', `git -C "${spaced}" push --dry-run origin HEAD`],
  ['CR2', 'push-protected', `cd "${spaced}" && git push`],
  ['N7', 'deploy', 'gh api -X POST repos/o/r/releases -f tag_name=v2.0.0'],
  ['N7', 'deploy', 'gh api -X POST repos/o/r/deployments -f ref=main'],
  ['N7', 'allowed', "gh api repos/o/r/releases --jq '.[0].tag_name'"],
  ['N7', 'allowed', 'gh api repos/o/r/deployments'],
  ['N4', 'deploy', 'infra/deploy.sh v2.0.0 local-good'],
];
let asExpected = 0;
for (const [id, want, command, cwd = feature] of cases) {
  const run = spawnSync('/bin/sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }),
    encoding: 'utf8',
    cwd,
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
  });
  const got = run.status === 2 ? run.stderr.match(/refused \(([^)]+)\)/)?.[1] : run.status === 0 ? 'allowed' : `exit ${run.status}`;
  if (got === want) asExpected += 1;
  console.log(`${got === want ? 'as wanted' : 'NOT YET  '} ${id.padEnd(4)} exit=${run.status} ${String(got).padEnd(15)} want=${want.padEnd(15)} ${command.replaceAll(scratch, '$scratch').replace(/\n/g, '\\n')}`);
}
console.log(`${asExpected}/${cases.length} as wanted`);
