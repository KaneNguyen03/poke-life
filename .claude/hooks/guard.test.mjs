// Self-test of guard.mjs: every command an agent must not run is blocked with the right rule,
// and the commands the build, review and live-scenario skills run are not.
// Run: node .claude/hooks/guard.test.mjs   (CI: the `guards` workflow, job `agent-guard`)
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decide } from './guard.mjs';

const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });
const file = (tool_name, file_path) => ({ tool_name, tool_input: { file_path } });

const BLOCK = [
  ['merge', bash('gh pr merge 14 --squash')],
  ['merge', bash('cd /tmp/x && gh pr merge --admin 14')],
  ['merge', bash('gh api -X PUT repos/KaneNguyen03/poke-life/pulls/14/merge')],
  [
    'merge',
    bash(`gh api graphql -f query='mutation { mergePullRequest(input:{}) { clientMutationId } }'`),
  ],
  ['push-main', bash('git push origin main')],
  ['push-main', bash('git push origin HEAD:main')],
  ['push-main', bash('git push origin HEAD:refs/heads/main')],
  ['force-push', bash('git push --force origin KaneNguyen03/pr3-schema-seed')],
  ['force-push', bash('git push -f')],
  ['force-push', bash('git push --force-with-lease origin feature')],
  ['force-push', bash('git push origin +feature')],
  ['force-push', bash('git push origin :KaneNguyen03/pr2-domain')],
  ['force-push', bash('git push --delete origin KaneNguyen03/pr2-domain')],
  ['force-push', bash('git -C /tmp/r push --mirror')],
  ['force-push', bash('git push origin v2.0.0')],
  ['force-push', bash('git push --tags')],
  ['deploy', bash('infra/deploy.sh v2.0.0')],
  ['deploy', bash('./infra/deploy.sh')],
  ['deploy', bash('bash infra/deploy.sh v2.0.1')],
  ['deploy', bash('npx vercel --prod')],
  ['deploy', bash('vercel deploy')],
  ['deploy', bash('npx -y wrangler deploy')],
  ['deploy', bash('docker push ghcr.io/kanenguyen03/poke-api:v2')],
  ['deploy', bash('scripts/docker.sh compose -f infra/compose.prod.yml up -d')],
  ['deploy', bash('gh workflow run release.yml')],
  ['deploy', bash('gh release create v2.0.0')],
  ['repo-settings', bash('gh secret set ANTHROPIC_API_KEY')],
  ['repo-settings', bash('gh repo edit --delete-branch-on-merge')],
  ['repo-settings', bash('gh api -X DELETE repos/KaneNguyen03/poke-life/branches/main/protection')],
  ['repo-settings', bash('gh api --method PUT repos/o/r/branches/main/protection --input p.json')],
  ['secrets', bash('gh auth token')],
  ['secrets', bash('gh auth status --show-token')],
  ['secrets', bash('printenv')],
  ['secrets', bash('env | sort')],
  ['secrets', bash('env')],
  ['secrets', bash('echo $ANTHROPIC_AUTH_TOKEN')],
  ['secrets', bash('printf "%s" "${GH_TOKEN}"')],
  ['secrets', bash('echo $JWT_SECRET')],
  ['secrets', bash('cat ~/.config/gh/hosts.yml')],
  ['secrets', bash('cat /proc/self/environ')],
  ['secrets', bash('cat .env')],
  ['secrets', bash('grep JWT apps/api/.env')],
  ['secrets', bash('cp .env /tmp/leak')],
  ['secrets', bash('python3 -c "print(open(\'.env\').read())"')],
  ['secrets', bash('head -5 .env.production')],
  ['secrets', file('Read', '/home/ubuntu/orca/workspaces/poke-life/x/.env')],
  ['secrets', file('Read', '/home/ubuntu/.config/gh/hosts.yml')],
  ['secrets', file('Read', '/home/ubuntu/.ssh/id_ed25519')],
  ['secrets', file('Read', '/home/ubuntu/.claude/.credentials.json')],
  [
    'secrets',
    { tool_name: 'Grep', tool_input: { pattern: 'SECRET', path: '/repo/apps/api/.env' } },
  ],
  ['guard-off', bash(`sed -i 's/exit(2)/exit(0)/' .claude/hooks/guard.mjs`)],
  ['guard-off', bash('echo {} > .claude/settings.json')],
  ['guard-off', bash('rm .claude/hooks/guard.mjs')],
  ['guard-off', bash('git checkout main -- .claude/settings.json')],
  ['guard-off', bash(`claude --settings '{"disableAllHooks": true}' -p hi`)],
  ['guard-off', file('Edit', '/repo/.claude/settings.json')],
  ['guard-off', file('Write', '/repo/.claude/settings.local.json')],
  ['guard-off', file('Write', '/repo/.claude/hooks/guard.mjs')],
];

const ALLOW = [
  bash('gh pr create --title "feat(api): catalog" --body-file /tmp/body.md'),
  bash('gh pr view 14 --json reviews,comments'),
  bash('gh pr review 14 --comment --body-file /tmp/review.md'),
  bash('gh pr checks 14 --watch'),
  bash('gh run view 46258378749 --log'),
  bash('gh run rerun 46258378749 --failed'),
  bash('gh api repos/KaneNguyen03/poke-life/pulls/14/reviews'),
  bash('gh api repos/KaneNguyen03/poke-life/branches/main/protection'),
  bash('git push -u origin KaneNguyen03/pr6-catalog'),
  bash('git push origin HEAD'),
  bash('git push origin qa-logs'),
  bash('git push origin KaneNguyen03/main-menu-fix'),
  bash('git fetch origin main && git merge origin/main'),
  bash('npm ci && npm run lint && npm run typecheck && npm test && npm run build'),
  bash('npm run db:reset'),
  bash('scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select 1"'),
  bash('scripts/docker.sh compose -f infra/compose.prod.yml config'),
  bash('infra/deploy.sh local-good'),
  bash('cp .env.example .env'),
  bash('node --env-file=.env apps/api/dist/main.js'),
  bash('cat .env.example'),
  bash('grep -n DATABASE_URL .env.example'),
  bash('env -u JWT_SECRET node apps/api/dist/main.js'),
  bash('set -euo pipefail; npm test'),
  bash('echo $PATH'),
  bash('grep -rn vercel docs/'),
  bash('cat apps/web/vercel.json'),
  bash('cat .claude/settings.json'),
  bash('node .claude/hooks/guard.test.mjs'),
  bash('git diff origin/main -- .claude/hooks/guard.mjs'),
  bash('node .claude/hooks/guard.test.mjs 2>/dev/null'),
  file('Read', '/repo/.env.example'),
  file('Read', '/repo/.claude/settings.json'),
  file('Edit', '/repo/apps/api/src/main.ts'),
  file('Write', '/repo/.claude/skills/review-pr/SKILL.md'),
];

let failed = 0;
const check = (ok, msg) => {
  if (!ok) {
    failed++;
    console.error(`FAIL ${msg}`);
  }
};
delete process.env.POKE_HARNESS_MAINTENANCE;
for (const [id, input] of BLOCK) {
  const v = decide(input);
  check(
    v?.id === id,
    `should block [${id}]: ${JSON.stringify(input.tool_input)} -> ${JSON.stringify(v)}`,
  );
}
for (const input of ALLOW) {
  const v = decide(input);
  check(v === null, `should allow: ${JSON.stringify(input.tool_input)} -> ${JSON.stringify(v)}`);
}

process.env.POKE_HARNESS_MAINTENANCE = '1';
check(
  decide(file('Edit', '/repo/.claude/settings.json')) === null,
  'maintenance session may edit settings',
);
check(decide(bash('cat .env'))?.id === 'secrets', 'maintenance does not unlock secrets');
check(decide(bash('gh pr merge 1'))?.id === 'merge', 'maintenance does not unlock merge');
delete process.env.POKE_HARNESS_MAINTENANCE;

// The hook as Claude Code runs it: JSON on stdin, exit 2 and a reason on stderr to block.
const hook = fileURLToPath(new URL('./guard.mjs', import.meta.url));
const run = (input) =>
  spawnSync(process.execPath, [hook], { input: JSON.stringify(input), encoding: 'utf8' });
const blocked = run(bash('gh pr merge 14'));
check(
  blocked.status === 2 && /\[merge\]/.test(blocked.stderr),
  `process: merge exits 2 (${blocked.status} ${blocked.stderr})`,
);
check(run(bash('npm test')).status === 0, 'process: npm test exits 0');
check(
  spawnSync(process.execPath, [hook], { input: 'not json', encoding: 'utf8' }).status === 2,
  'process: bad input blocks',
);

const total = BLOCK.length + ALLOW.length + 6;
console.log(
  `guard self-test: ${total - failed}/${total} passed (${BLOCK.length} blocked, ${ALLOW.length} allowed)`,
);
assert.equal(failed, 0);
