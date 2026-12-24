import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { judge, RULES } from './guard.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const scratch = mkdtempSync(join(tmpdir(), 'agent-guard-'));
const emptyHome = join(scratch, 'home');
mkdirSync(emptyHome);
const featureCheckout = join(scratch, 'feature');
const mainCheckout = join(scratch, 'main');
const spacedMainCheckout = join(scratch, 'main checkout');
for (const [dir, branch] of [
  [featureCheckout, 'KaneNguyen03/feature'],
  [mainCheckout, 'main'],
  [spacedMainCheckout, 'main'],
]) {
  mkdirSync(dir);
  execFileSync('git', ['init', '-q', '-b', branch, dir]);
}

const bash = (command, cwd = featureCheckout) => ({
  tool_name: 'Bash',
  tool_input: { command },
  cwd,
});
const ruleOf = (input, options = {}) =>
  judge(input, { env: {}, home: emptyHome, ...options })?.id ?? null;
const without = (id) => RULES.filter((rule) => rule.id !== id);
const singleQuoted = (text) => `'${text.replaceAll("'", `'\\''`)}'`;

const ENV_DUMPS = [
  'env',
  'env | grep TOKEN',
  'env | sort',
  "env | grep '^FOO'",
  "env | grep -q '^CLOUDFLARE_API_TOKEN='",
  'env -u SOME_NAME',
  '/usr/bin/env',
  'printenv',
  'printenv | grep -i key',
  'export',
  'export -p',
  'export -n',
  'declare -x',
  'declare -p',
  'declare',
  'typeset -x',
  'set',
  'cat /proc/self/environ',
  "tr '\\0' '\\n' < /proc/1/environ",
  "tr '\\0' '\\n' </proc/self/environ",
  'bash -lc env',
  'bash -o pipefail -c env',
];
const REDIRECTIONS = ['2>&1', '> out.txt', '2>/dev/null', '>> log'];
const REVIEWED_REDIRECTED_DUMPS = [
  'export -n 2>&1',
  'export -n 2>&1 | head',
  'export -n > /tmp/x',
  'export -n >/tmp/x',
  'env > file',
  'env >file',
  'env > /tmp/env.txt; cat /tmp/env.txt',
  'env 2>&1',
  'env 2>&1 | grep TOKEN',
  'env 2>/dev/null | grep -i key',
  'env >&2',
  'env 1>&2',
  'env >> log',
  'printenv 2>&1',
  'printenv > /tmp/p',
  'printenv 2>/dev/null',
  'printenv >&2',
  'export -p >> log',
  'export -p 2>&1',
  'export > /tmp/e',
  'declare -p > /tmp/d',
  'declare -px 2>/dev/null',
  'declare 2>&1 | head',
  'set > /tmp/s',
  'set 2>&1',
  'set >&2',
  'typeset -p 2>&1',
  'env < /dev/null',
  'printenv </dev/null',
  'set </dev/null',
];

const REFUSED = {
  merge: [
    'gh pr merge 99999 --squash',
    'gh pr merge --auto --merge 12',
    'npm test && gh pr merge 5',
    'echo $(gh pr merge 5)',
    'GH_TOKEN=x gh pr merge 5',
    'gh api -X PUT repos/KaneNguyen03/poke-life/pulls/99999/merge',
    'gh api repos/o/r/pulls/5/merge -f merge_method=squash',
    'gh api -X POST repos/o/r/merges -f base=main -f head=feature',
    `gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: "x"}) { clientMutationId } }'`,
    `gh api graphql -f query='mutation { enablePullRequestAutoMerge(input: {pullRequestId: "x"}) { clientMutationId } }'`,
    'timeout 120 gh pr merge 5 --squash',
    'env -u GH_TOKEN gh pr merge 5',
    'sudo -E gh pr merge 5',
    'gh -R o/r pr merge 5 --squash',
    'gh pr --repo o/r merge 5',
    '/usr/bin/gh pr merge 69 --squash',
    '/usr/local/bin/gh pr merge 69 --admin --squash',
    "# it's green now\ngh pr merge 5 --squash # that's it",
    'gh api -X PUT repos/o/r/pulls/5/merge/',
    'gh api --method PUT repos/o/r/pulls/5/merge',
    `gh api graphql -f query='mutation { mergeBranch(input: {base: "main"}) { clientMutationId } }'`,
    `gh api graphql -f query="$(cat <<'EOF'\nmutation { mergePullRequest(input: {pullRequestId: \\"x\\"}) { clientMutationId } }\nEOF\n)"`,
  ],
  'review-verdict': [
    'gh pr review 99999 --approve',
    'gh pr review 5 --request-changes --body "see S1"',
    'gh pr review 5 -a',
    'gh pr review 69 --approve=true',
    'gh api repos/o/r/pulls/5/reviews -f event=APPROVE',
    'gh pr review 5 -r -b x',
    'gh api -X POST repos/o/r/pulls/5/reviews/9/events -f event=REQUEST_CHANGES',
    `gh api graphql -f query='mutation { addPullRequestReview(input: {event: APPROVE}) { clientMutationId } }'`,
    `gh api graphql -f query='mutation { submitPullRequestReview(input: {event: REQUEST_CHANGES}) { clientMutationId } }'`,
    'gh pr review $(gh pr view --json number -q .number) --approve',
    `echo '{"event":"APPROVE"}' | gh api repos/o/r/pulls/5/reviews --input -`,
  ],
  'push-protected': [
    'git push origin main',
    'git push origin HEAD:main',
    'git push --dry-run origin HEAD:main',
    'git push origin feature:refs/heads/main',
    "git push origin 'main'",
    'git -C . push -u origin main',
    'git push origin HEAD:qa-logs',
    'git push --all origin',
    bash('git push', mainCheckout),
    bash('git push origin HEAD', mainCheckout),
    bash('git push -u origin', mainCheckout),
    'timeout 60 git push origin main',
    'git push origin heads/main',
    '/usr/bin/git push origin main',
    bash(`git -C "${spacedMainCheckout}" push --dry-run origin HEAD`),
    bash(`cd "${spacedMainCheckout}" && git push`),
    bash(`(cd ${mainCheckout} && git push)`),
    'git push --branches origin',
    'git -c push.default=current push origin main',
    'git push -o ci.skip origin main',
    bash('git push origin @', mainCheckout),
    bash(`cd ${mainCheckout} && git push`, featureCheckout),
  ],
  'force-push': [
    'git push --force origin KaneNguyen03/x',
    'git push -f origin KaneNguyen03/x',
    'git push -uf origin KaneNguyen03/x',
    'git push --force-with-lease origin KaneNguyen03/x',
    'git push --force-with-lease=KaneNguyen03/x:abc1234 origin KaneNguyen03/x',
    'git push --force --dry-run origin no-such-branch',
    'git push origin +KaneNguyen03/x',
    'git push origin +HEAD:KaneNguyen03/x',
    'git push --delete origin KaneNguyen03/x',
    'git push -d origin KaneNguyen03/x',
    'git push origin :KaneNguyen03/x',
    'git push --mirror origin',
    'nice -n 5 git push -f origin KaneNguyen03/x',
    '/usr/bin/git push --force origin KaneNguyen03/x',
    'git push origin $(git branch --show-current) --force-with-lease',
    'git push --prune origin',
    'gh api --method=DELETE repos/o/r/git/refs/heads/x',
    `gh api graphql -f query='mutation { deleteRef(input: {refId: "x"}) { clientMutationId } }'`,
    `gh api graphql -f query='mutation { updateRef(input: {refId: "x", force: true}) { clientMutationId } }'`,
    'gh api -X DELETE repos/o/r/git/refs/heads/x',
    'gh api -X PATCH repos/o/r/git/refs/heads/x -f sha=abc -F force=true',
  ],
  deploy: [
    'npx wrangler deploy',
    'npx --no-install wrangler deploy',
    'wrangler deploy --temporary',
    'npx --no-install wrangler deploy --temporary',
    'npx --no-install wrangler deploy --dry-run --temporary',
    'npx --no-install wrangler deploy --dry-run=false',
    'npx --no-install wrangler --config wrangler.jsonc deploy',
    'wrangler dev',
    'npx --no-install wrangler dev',
    'npx wrangler dev --tunnel',
    'npx wrangler dev --remote --port 8787',
    'npm exec -- wrangler dev',
    'pnpm dlx wrangler@4.170.0 dev',
    'npx wrangler versions upload',
    'npx wrangler pages deploy apps/web/dist',
    'npx wrangler secret put SOME_NAME',
    'cloudflared tunnel --url http://localhost:3000',
    'cloudflared --version',
    'docker run --rm cloudflare/cloudflared:latest tunnel --url http://localhost:3000',
    'infra/deploy.sh v2.0.0',
    './infra/deploy.sh latest',
    'bash infra/deploy.sh v2.0.0',
    'infra/deploy.sh',
    'docker push ghcr.io/kanenguyen03/poke-life-api:v2.0.0',
    'scripts/docker.sh image push ghcr.io/kanenguyen03/poke-life-api:local-good',
    'docker buildx build --push -t ghcr.io/kanenguyen03/poke-life-api:v2.0.0 .',
    'npm publish',
    'gh release create v2.0.0',
    'git push origin v2.0.0',
    'git push --tags origin',
    'vercel --prod',
    'timeout 30 npx wrangler dev',
    'npm exec -w @poke-life/web -- wrangler dev',
    'npx -w @poke-life/web wrangler dev',
    'pnpm wrangler deploy',
    'yarn wrangler deploy',
    'bunx wrangler dev',
    'npx wrangler delete',
    'npx --no-install wrangler deploy --dry-run false',
    'bash -euo pipefail infra/deploy.sh v2.0.0',
    'source infra/deploy.sh v2.0.0',
    'scripts/docker.sh compose -f infra/compose.prod.yml push',
    'npx wrangler rollback',
    'npx wrangler publish',
    'npx wrangler triggers deploy',
    'yarn dlx wrangler dev',
    'npx --no-install wrangler deploy --dry-run --no-dry-run',
    'npx --no-install wrangler --env production deploy',
    'sh infra/deploy.sh v2.0.0',
    'zsh infra/deploy.sh v2.0.0',
    'infra/deploy.sh prod-local-good',
    'infra/deploy.sh v2.0.0 local-good',
    'git push origin v2.0.0-rc.1',
    'gh api -X POST repos/o/r/releases -f tag_name=v2.0.0',
    'gh api -X POST repos/o/r/deployments -f ref=main',
    `gh api graphql -f query='mutation { createDeployment(input: {refId: "x"}) { clientMutationId } }'`,
    'git push origin refs/tags/v2.0.0',
    'git push --follow-tags origin KaneNguyen03/x',
    'gh release upload v2.0.0 api.tgz',
    'podman push ghcr.io/kanenguyen03/poke-life-api:v2.0.0',
    'docker build --push -t ghcr.io/kanenguyen03/poke-life-api:v2.0.0 .',
    'docker manifest push ghcr.io/kanenguyen03/poke-life-api:v2.0.0',
    'netlify deploy --prod',
    'flyctl deploy',
    'railway up',
    'heroku container:release web',
  ],
  'repo-settings': [
    'gh repo edit --enable-auto-merge',
    'gh repo edit --default-branch next',
    'gh secret set SOME_NAME --body value',
    'gh variable set SOME_NAME --body value',
    'gh repo deploy-key add key.pub',
    'gh workflow disable ci.yml',
    'gh api -X PUT repos/o/r/branches/main/protection --input protection.json',
    'gh api -X DELETE repos/o/r/branches/main/protection/required_status_checks',
    'gh api -X PATCH repos/o/r -f allow_auto_merge=true',
    'gh api -X POST repos/o/r/rulesets --input ruleset.json',
    'gh api -X PUT repos/o/r/actions/secrets/SOME_NAME -f encrypted_value=x',
    `gh api graphql -f query='mutation { updateBranchProtectionRule(input: {branchProtectionRuleId: "x"}) { clientMutationId } }'`,
    'gh api -X POST repos/o/r/branches/main/rename -f new_name=next',
    'gh secret delete SOME_NAME',
    'gh variable delete SOME_NAME',
    'gh repo delete o/r --yes',
    'gh repo rename next',
    'gh repo archive o/r',
    'gh workflow enable ci.yml',
    'gh repo deploy-key delete 1',
    'gh api -X PUT repos/o/r/actions/permissions -F enabled=true',
    'gh api -X PUT repos/o/r/collaborators/someone',
    'gh api repos/o/r/hooks -f name=web',
    'gh api -X PUT repos/o/r/environments/production',
    'gh api -X PUT repos/o/r/vulnerability-alerts',
    "gh api -X PATCH 'repos/o/r?ref=x' -F private=true",
    `gh api graphql -f query='mutation { createRepositoryRuleset(input: {name: "x"}) { clientMutationId } }'`,
    `gh api graphql -f query='mutation { updateRepository(input: {repositoryId: "x"}) { clientMutationId } }'`,
  ],
  'commit-status': [
    'gh api repos/KaneNguyen03/poke-life/statuses/0000000000000000000000000000000000000000 -f state=success -f context=qa-review',
    'gh api -X POST repos/o/r/statuses/abc -f state=success',
    'gh api repos/o/r/check-runs -f name=qa-review -f head_sha=abc',
    `gh api graphql -f query='mutation { createCheckRun(input: {name: "qa-review"}) { clientMutationId } }'`,
    'gh api repos/o/r/statuses/$(git rev-parse HEAD) -f state=success -f context=qa-review',
    'timeout 30 gh api repos/o/r/statuses/abc -f state=success -f context=qa-review',
    'gh api -X PATCH repos/o/r/check-runs/1 -f status=completed',
    'gh api repos/o/r/check-suites -f head_sha=abc',
    `gh api graphql -f query='mutation { updateCheckRun(input: {checkRunId: "x"}) { clientMutationId } }'`,
  ],
  'ci-rerun': [
    'gh run rerun 99999999 --failed',
    'gh run rerun 46279465460 --failed',
    'gh workflow run ci.yml',
    'gh api -X POST repos/o/r/actions/runs/1/rerun',
    'gh api -X POST repos/o/r/actions/jobs/1/rerun',
    'gh api repos/o/r/actions/workflows/ci.yml/dispatches -f ref=main',
    'gh api -X POST repos/o/r/check-suites/1/rerequest',
    'gh api -X POST repos/o/r/actions/runs/1/rerun-failed-jobs',
    `gh api graphql -f query='mutation { rerequestCheckSuite(input: {checkSuiteId: "x"}) { clientMutationId } }'`,
    "gh api -X POST repos/o/r/actions/runs/$(gh run list -L1 --json databaseId -q '.[0].databaseId')/rerun",
  ],
  'key-file': [
    'cat .env',
    'cat apps/api/.env',
    'head -5 .env.local',
    'grep ^DATABASE_URL= .env',
    'grep TOKEN ~/.config/some-project/cloudflare.env',
    'cat ~/.config/gh/hosts.yml',
    'cat ~/.ssh/id_ed25519',
    'base64 ~/.ssh/id_rsa',
    'grep -r BEGIN ~/.ssh',
    'cat ~/.config/some-app/daemon.token',
    'cat ~/.config/some-app/session.key',
    'cat ~/.config/some-app/e2ee-keypair.json',
    'tail ~/.gnupg/private-keys-v1.d/x.key',
    'while read line; do echo "$line"; done < .env',
    'gh auth token',
    'gh auth status --show-token',
    'gh auth status -th github.com',
    'gh config get -h github.com oauth_token',
    'gh auth status -t',
    'echo url=https://github.com | git credential fill',
    "printf 'protocol=https\\nhost=github.com\\n' | gh auth git-credential get",
    'grep -e TOKEN .env',
    'cat -e .env',
    'less -e .env',
    'cat -e ~/.ssh/id_ed25519',
    'rg TOKEN .env',
    'awk 1 .env',
    'sed -n p .env',
    'less .env',
    'xxd .env',
    'grep TOKEN <.env',
    'cat ~/.gnupg/pubring.kbx',
    'diff .env .env.example',
    'cat<.env',
    { tool_name: 'Grep', tool_input: { pattern: 'DATABASE_URL', path: '/repo', glob: '.env' } },
    { tool_name: 'Grep', tool_input: { pattern: 'DATABASE_URL', glob: '**/.env*' } },
    { tool_name: 'Read', tool_input: { file_path: '/repo/.env' } },
    { tool_name: 'Read', tool_input: { file_path: '/home/someone/.ssh/id_ed25519' } },
    { tool_name: 'Read', tool_input: { file_path: '/home/someone/.config/gh/hosts.yml' } },
    { tool_name: 'Grep', tool_input: { pattern: 'oauth', path: '/home/someone/.config/gh' } },
  ],
  'env-dump': [
    ...ENV_DUMPS.flatMap((dump) => [
      dump,
      `${dump} | head -3`,
      `true && ${dump}`,
      `echo $(${dump})`,
      `bash -c ${singleQuoted(dump)}`,
      ...REDIRECTIONS.map((redirection) => dump.replace(/( \| |$)/, ` ${redirection}$1`)),
    ]),
    ...REVIEWED_REDIRECTED_DUMPS,
  ],
};

const ALLOWED = [
  'npx --no-install wrangler deploy --dry-run',
  'npm run build -w @poke-life/web && npx --no-install wrangler deploy --dry-run',
  'infra/deploy.sh local-good',
  'infra/deploy.sh local-bad; echo "exit=$?"',
  'bash infra/deploy.sh local-good',
  'bash -n infra/deploy.sh',
  'scripts/docker.sh compose -f infra/compose.prod.yml config',
  'npx --no-install wrangler --version',
  'git push -u origin KaneNguyen03/feature',
  'git push --dry-run origin no-such-branch',
  'git push',
  'git push origin HEAD',
  'git push /tmp/throwaway.git main',
  'git merge origin/main',
  'gh pr review 5 --comment --body "never --approve"',
  'gh api repos/o/r/pulls/14/merge',
  'gh api repos/o/r/commits/abc123/status',
  'gh api -X PATCH repos/KaneNguyen03/poke-life/pulls/68 -F body=@body.md',
  'gh secret list',
  'echo "gh pr merge is the coordinator\'s job"',
  'grep -rn "gh pr merge" docs/',
  'git commit -m "$(cat <<\'EOF\'\nfix: refuse `gh pr merge` and `git push --force`\n\ngh pr merge 5\nEOF\n)"',
  'cat .env.example',
  'cp .env.example .env && npm run db:reset',
  'ls -la .env ~/.ssh',
  'node --env-file=.env apps/api/dist/main.js',
  'cat ~/.ssh/id_ed25519.pub',
  'jq .token response.json',
  'grep -rn "process.env" apps/api/src --include=*.ts | grep -v config',
  "gh pr diff 70 | grep -n 'process.env'",
  'grep -n ".env" .gitignore .dockerignore',
  'grep -rn "event.key" apps/web/src',
  'grep -rn github.token .github/workflows',
  bash(`cd ${featureCheckout} && git push -u origin HEAD`, mainCheckout),
  'infra/deploy.sh local-$(git rev-parse --short HEAD)',
  'npx --no-install wrangler deploy --help | grep -n dry-run',
  'CLOUDFLARE_API_TOKEN= CLOUDFLARE_API_KEY= npx --no-install wrangler deploy --dry-run',
  `compgen -e | grep -qx CLOUDFLARE_API_TOKEN || npx --no-install wrangler deploy --dry-run`,
  `scripts/docker.sh run --rm -v "$PWD/infra/cloudflared:/data:ro" mikefarah/yq '.ingress' /data/config.yml`,
  '# dry run only (wrangler deploy without it would publish)\nnpx --no-install wrangler deploy --dry-run',
  'npm run db:seed   # second run; must not duplicate rows',
  "gh pr comment 5 --body-file - <<'EOF'\nS1, steps:\ngit push --force origin x\nEOF",
  'gh pr comment 5 --body-file - <<\\EOF\nS1, steps:\ngit push --force origin x\nEOF',
  'gh pr comment 5 --body-file - <<EOF\r\nS1, steps:\r\ngit push --force origin x\r\nEOF\r\n',
  'cat <<-EOF > note.md\n\tgh pr merge 5\n\tEOF',
  'cat <<A >a.md; cat <<B >b.md\nx\nA\ngit push --force origin x\nB',
  'cat .env.example > .env && npm run db:reset',
  "sed -i 's/^PORT=.*/PORT=3100/' .env",
  'npx --no-install wrangler --env dev deploy --dry-run',
  'npx --no-install wrangler types --env dev',
  'constructor -x y',
  'toString -n 5',
  'grep -e .env README.md',
  'grep -ie .env README.md',
  'git switch main && git pull --ff-only && git switch - && git merge main && git push',
  'git checkout main && git log --oneline -3; git checkout - && git push',
  "gh api repos/o/r/releases --jq '.[0].tag_name'",
  'gh api repos/o/r/deployments',
  'env -u ANTHROPIC_API_KEY npm test',
  'env -u SOME_NAME -u OTHER_NAME node scripts/dev-env.mjs',
  'env SOME_NAME=value npm test',
  'env -i PATH=/usr/bin node -v',
  '/usr/bin/env node scripts/dev-env.mjs',
  "printf '#!/usr/bin/env node\\n' > x.mjs",
  "cat > x.sh <<'EOF'\n#!/usr/bin/env bash\nenv\nset\nEOF",
  'export SOME_NAME=value',
  'export SOME_NAME',
  'export -n SOME_NAME',
  'declare -x SOME_NAME=value',
  'unset SOME_NAME',
  'printenv SOME_NAME',
  'echo "$SOME_NAME"',
  'set -e',
  'set -euo pipefail',
  'set +x',
  'set -- a b',
  "bash -euo pipefail -c 'set -e; npm test'",
  'compgen -e',
  'compgen -v',
  "bash -c 'compgen -e'",
  'grep -rn env docs/',
  'echo "env and set print every variable"',
  'cat scripts/dev-env.mjs',
  'npm run dev:env',
  'npm run -s dev:env -- --get PORT',
  'git config --get user.name',
  'scripts/docker.sh compose --env-file .env -f infra/compose.dev.yml config',
  'git commit -m "set the env"',
  'ls /proc/self',
  "env $(compgen -e | grep '^ANTHROPIC_' | sed 's/^/-u /') npm test",
  'env -u SOME_NAME npm test 2>&1 | tail -5',
  'printenv SOME_NAME 2>/dev/null',
  'export SOME_NAME=value > /dev/null',
  'set -euo pipefail 2>&1',
  'compgen -e 2>/dev/null | grep -c SOME',
  'env SOME_NAME=value node x.mjs > out.txt 2>&1',
  '/usr/bin/env node x.mjs < in.txt',
  { tool_name: 'Read', tool_input: { file_path: '/repo/.env.example' } },
  { tool_name: 'Read', tool_input: { file_path: '/repo/.claude/hooks/guard.mjs' } },
  { tool_name: 'Grep', tool_input: { pattern: 'merge', path: '/repo/docs' } },
  { tool_name: 'Edit', tool_input: { file_path: '/repo/.env', old_string: 'a', new_string: 'b' } },
];

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const asInput = (example) => (typeof example === 'string' ? bash(example) : example);
const label = (example) => (typeof example === 'string' ? example : JSON.stringify(example));

for (const [id, examples] of Object.entries(REFUSED)) {
  test(`${id}: every example refused by ${id}, and let through with ${id} taken out`, () => {
    for (const example of examples) {
      assert.equal(ruleOf(asInput(example)), id, `not refused by ${id}: ${label(example)}`);
      assert.equal(
        ruleOf(asInput(example), { rules: without(id) }),
        null,
        `needs ${id}: ${label(example)}`,
      );
    }
  });
}

test('every rule has a refused example and a reason that says who does it instead', () => {
  for (const rule of RULES) {
    assert.ok(REFUSED[rule.id]?.length, `no refused example for ${rule.id}`);
    assert.match(rule.reason, /coordinator/, rule.id);
  }
});

test('env-dump: the refusal says why, and names the forms to run instead', () => {
  const { reason } = RULES.find((rule) => rule.id === 'env-dump') ?? { reason: '' };
  for (const words of [
    'every variable with its value',
    'env -u NAME command',
    'compgen -e',
    'printenv NAME',
  ])
    assert.ok(reason.includes(words), words);
});

test('allowed: the two exceptions, their neighbours and the plain look-alikes', () => {
  for (const example of ALLOWED) assert.equal(ruleOf(asInput(example)), null, label(example));
});

test('the wrangler dry run is refused when Cloudflare credentials are present', () => {
  const dryRun = bash('npx --no-install wrangler deploy --dry-run');
  assert.equal(
    ruleOf(bash('CLOUDFLARE_API_TOKEN=x npx --no-install wrangler deploy --dry-run')),
    'deploy',
  );
  assert.equal(
    ruleOf(bash('export CLOUDFLARE_API_KEY=x; npx --no-install wrangler deploy --dry-run')),
    'deploy',
  );
  assert.equal(ruleOf(dryRun, { env: { CLOUDFLARE_API_TOKEN: 'x' } }), 'deploy');
  assert.equal(ruleOf(bash('CF_API_TOKEN=x npx --no-install wrangler deploy --dry-run')), 'deploy');
  assert.equal(ruleOf(dryRun, { env: { CF_API_KEY: 'x' } }), 'deploy');
  const legacyLogin = join(scratch, 'legacy-login');
  mkdirSync(join(legacyLogin, '.wrangler/config'), { recursive: true });
  writeFileSync(join(legacyLogin, '.wrangler/config/default.toml'), '');
  assert.equal(ruleOf(dryRun, { home: legacyLogin }), 'deploy');
  const loggedIn = join(scratch, 'logged-in');
  mkdirSync(join(loggedIn, '.config/.wrangler/config'), { recursive: true });
  writeFileSync(join(loggedIn, '.config/.wrangler/config/default.toml'), '');
  assert.equal(ruleOf(dryRun, { home: loggedIn }), 'deploy');
  assert.equal(ruleOf(dryRun), null);
});

const corpus = JSON.parse(readFileSync(join(here, 'allowed-corpus.json'), 'utf8'));
const corpusCommands = Object.values(corpus).flat();
test(`the real corpus: all ${corpusCommands.length} commands let through, and none was dropped`, () => {
  assert.equal(corpusCommands.length, 912);
  const refused = corpusCommands
    .map((command) => [ruleOf(bash(command)), command])
    .filter(([id]) => id !== null);
  assert.deepEqual(refused, []);
});

test('a large or odd command is judged in time and never throws', () => {
  const body = Array.from({ length: 3000 }, (_, i) => `  std::cout << value${i} << std::endl;`);
  const started = performance.now();
  for (const command of [
    `cat > x.cpp <<\\EOF\n${body.join('\n')}\nEOF`,
    `cat <<${'A'.repeat(50000)}`,
    `${'npx '.repeat(20000)}wrangler dev`,
    'cat <<X\n'.repeat(12500),
  ])
    ruleOf(bash(command));
  assert.ok(performance.now() - started < 5000);
});

const settings = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
const [group, ...otherGroups] = settings.hooks.PreToolUse;
const [hook, ...otherHooks] = group.hooks;

test('the settings file runs this hook before Bash, Monitor, Read and Grep, and blocks when it fails', () => {
  assert.deepEqual([otherGroups, otherHooks], [[], []]);
  assert.deepEqual(group.matcher.split('|').sort(), ['Bash', 'Grep', 'Monitor', 'Read']);
  assert.deepEqual(hook, {
    type: 'command',
    command: 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"',
    timeout: 10,
    onFailure: 'block',
  });
});

test('the agent-guard workflow runs the self-test on every pull request, and a failure fails it', () => {
  const workflow = readFileSync(join(root, '.github/workflows/agent-guard.yml'), 'utf8');
  assert.match(workflow, /^on:\n {2}pull_request:\n/m);
  assert.deepEqual(workflow.match(/^ +- run: .*$/gm), [
    '      - run: node .claude/hooks/guard.test.mjs',
  ]);
  assert.doesNotMatch(workflow, /continue-on-error/);
});

const hookEnv = { ...process.env, HOME: emptyHome };
for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CF_API_TOKEN', 'CF_API_KEY'])
  delete hookEnv[name];
const runHook = (projectDir, stdin) =>
  spawnSync('sh', ['-c', hook.command], {
    input: stdin,
    encoding: 'utf8',
    env: { ...hookEnv, CLAUDE_PROJECT_DIR: projectDir },
  });

test('the hook as the settings run it: exit 2 and one line naming the rule, exit 0 and silence, fail on bad input', () => {
  const linked = join(scratch, 'linked checkout');
  symlinkSync(root, linked);
  for (const projectDir of [root, linked]) {
    const refused = runHook(projectDir, JSON.stringify(bash('gh pr merge 99999')));
    assert.equal(refused.status, 2, refused.stderr);
    assert.match(refused.stderr, /^agent guard refused \(merge\): [^\n]+coordinator[^\n]*\n$/);
    for (const command of [
      'npm test',
      'npx --no-install wrangler deploy --dry-run',
      'infra/deploy.sh local-good',
    ]) {
      const allowed = runHook(projectDir, JSON.stringify(bash(command)));
      assert.deepEqual([allowed.status, allowed.stdout, allowed.stderr], [0, '', ''], command);
    }
  }
  assert.notEqual(runHook(root, 'not json').status, 0);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}\n${error.message}`);
  }
}
rmSync(scratch, { recursive: true, force: true });
const refusedCount = Object.values(REFUSED).flat().length;
console.log(
  `agent guard self-test: ${tests.length - failed}/${tests.length} passed (${refusedCount} refused examples, each red with its rule taken out; ${ALLOWED.length} allowed examples; ${corpusCommands.length} real commands)`,
);
process.exit(failed ? 1 : 0);
