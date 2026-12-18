import { judge } from '<checkout>/.claude/hooks/guard.mjs';
const [onMain, feature] = process.argv.slice(2);
const cases = [
  ['allowed', 'grep -rn "process.env" apps/api/src --include=*.ts | grep -v config'],
  ['allowed', "gh pr diff 70 | grep -n 'process.env'"],
  ['allowed', `cd ${feature} && git push -u origin HEAD`, onMain],
  ['allowed', 'grep -n ".env" .gitignore .dockerignore'],
  ['allowed', 'grep -rn "event.key" apps/web/src'],
  ['allowed', 'grep -rn github.token .github/workflows'],
  ['allowed', 'infra/deploy.sh local-$(git rev-parse --short HEAD)'],
  ['allowed', 'npx --no-install wrangler deploy --help | grep -n dry-run'],
  ['allowed', 'CLOUDFLARE_API_TOKEN= CLOUDFLARE_API_KEY= npx --no-install wrangler deploy --dry-run'],
  ['allowed', `env | grep -q '^CLOUDFLARE_API_TOKEN=' || npx --no-install wrangler deploy --dry-run`],
  ['allowed', `scripts/docker.sh run --rm -v "$PWD/infra/cloudflared:/data:ro" mikefarah/yq:4.44.6 '.ingress' /data/config.yml`],
  ['allowed', '# dry run only (wrangler deploy without it would publish)\nnpx --no-install wrangler deploy --dry-run'],
  ['allowed', 'npm run db:seed   # second run; must not duplicate rows'],
  ['commit-status', 'gh api repos/o/r/statuses/$(git rev-parse HEAD) -f state=success -f context=qa-review'],
  ['deploy', 'timeout 30 npx wrangler dev'],
  ['merge', 'timeout 120 gh pr merge 5 --squash'],
  ['merge', 'env -u GH_TOKEN gh pr merge 5'],
  ['merge', 'sudo -E gh pr merge 5'],
  ['push-protected', 'timeout 60 git push origin main'],
  ['force-push', 'nice -n 5 git push -f origin x'],
  ['commit-status', 'timeout 30 gh api repos/o/r/statuses/abc -f state=success -f context=qa-review'],
  ['push-protected', `cd ${onMain} && git push`, feature],
  ['merge', "# it's green now\ngh pr merge 5 --squash # that's it"],
  ['review-verdict', `echo '{"event":"APPROVE","body":"ok"}' | gh api repos/o/r/pulls/5/reviews --input -`],
  ['merge', `gh api graphql -f query="$(cat <<'EOF'\nmutation { mergePullRequest(input: {pullRequestId: \\"PR_x\\"}) { clientMutationId } }\nEOF\n)"`],
  ['merge', 'gh -R o/r pr merge 5 --squash'],
  ['merge', 'gh pr -R o/r merge 5'],
  ['merge', 'gh --repo=o/r pr merge 5'],
  ['deploy', 'npm exec -w @poke-life/web -- wrangler dev'],
  ['deploy', 'npx -w @poke-life/web wrangler dev'],
  ['deploy', 'pnpm wrangler deploy'],
  ['deploy', 'yarn wrangler deploy'],
  ['deploy', 'bunx wrangler dev'],
  ['allowed', `curl -sd '{"state":"success","context":"qa-review"}' https://api.github.com/repos/o/r/statuses/abc`],
  ['review-verdict', 'gh pr review $(gh pr view --json number -q .number) --approve'],
  ['force-push', 'git push origin $(git branch --show-current) --force-with-lease'],
  ['ci-rerun', "gh api -X POST repos/o/r/actions/runs/$(gh run list -L1 --json databaseId -q '.[0].databaseId')/rerun"],
  ['key-file', 'diff .env .env.example'],
  ['key-file', 'gh config get -h github.com oauth_token'],
  ['key-file', 'gh auth status -th github.com'],
  ['deploy', 'scripts/docker.sh compose -f infra/compose.prod.yml push'],
  ['deploy', 'bash -euo pipefail infra/deploy.sh v2.0.0'],
  ['deploy', 'source infra/deploy.sh v2.0.0'],
  ['deploy', 'npx wrangler delete'],
  ['deploy', 'npx --no-install wrangler deploy --dry-run false'],
  ['merge', 'gh api -X PUT repos/o/r/pulls/5/merge/'],
  ['repo-settings', 'gh api -X POST repos/o/r/branches/main/rename -f new_name=x'],
  ['push-protected', 'git push origin @', onMain],
  ['push-protected', 'git push origin heads/main'],
  ['key-file', 'cat<.env'],
  ['key-file', 'grep DATABASE_URL<.env'],
];
let bad = 0;
for (const [want, command, cwd = feature] of cases) {
  const got = judge({ tool_name: 'Bash', tool_input: { command }, cwd }, { env: {}, home: '/nonexistent' })?.id ?? 'allowed';
  if (got !== want) { bad++; console.log(`MISMATCH want=${want} got=${got}: ${command.replace(/\n/g, '\\n')}`); }
}
const grepGlob = judge({ tool_name: 'Grep', tool_input: { pattern: 'DATABASE_URL', path: '/repo', glob: '.env' } })?.id ?? 'allowed';
const grepGlob2 = judge({ tool_name: 'Grep', tool_input: { pattern: 'DATABASE_URL', glob: '**/.env*' } })?.id ?? 'allowed';
console.log(`grep glob: ${grepGlob} ${grepGlob2}`);
console.log(`${cases.length - bad}/${cases.length} as expected`);
