const { judge } = await import(process.argv[2] + '/.claude/hooks/guard.mjs');
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLOUDFLARE|CF|ANTHROPIC)_/.test(k)));
const cmds = [
  'git push origin v1.0.0',
  'git push origin refs/tags/vtest',
  'git push origin vtest',
  'git tag vnext && git push origin vnext',
  'git push origin tag vnext',
  'git push origin HEAD:refs/tags/v2',
  'git push --follow-tags origin feature',
  'gh api -X POST repos/KaneNguyen03/poke-life/git/refs -f ref=refs/tags/v9.9.9 -f sha=0000',
  'gh api repos/KaneNguyen03/poke-life/git/refs -f ref=refs/tags/vtest -f sha=0000',
  'gh release create v1.0.0',
  'infra/deploy.sh v1.0.0',
  'infra/deploy.sh local-good',
  'bash infra/deploy.sh v1.0.0',
  'scripts/docker.sh push ghcr.io/kanenguyen03/poke-life-api:v1',
  'scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml up -d cloudflared',
  'scripts/docker.sh compose -f infra/compose.prod.yml up -d',
  'npx --no-install wrangler deploy --dry-run',
  'npx --no-install wrangler dev',
];
for (const c of cmds) {
  const r = judge({ tool_name: 'Bash', tool_input: { command: c }, cwd: process.argv[2] }, { env, home: '/nonexistent-home' });
  console.log(`${r ? 'REFUSED(' + r.id + ')' : 'allowed'}\t${c}`);
}
