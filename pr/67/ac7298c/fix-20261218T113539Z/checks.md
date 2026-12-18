# Checks for PR 67 at ac7298c (base b6d8541)

$ node scripts/guards/doc-links.test.mjs
ok   N4: git clone in prose passes, and git clone in skill code fails
ok   N1: every recursive rm spelling with a glob, and find -delete or -exec rm, fails; exact paths pass
doc-links self-test: 15/15 passed
exit 0

$ node scripts/guards/doc-links.mjs
doc-links: 36 Markdown files, 213 relative links checked, 149 external links not fetched, 31 reachable from the hub
exit 0

$ node scripts/guards/module-table.test.mjs
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 301.444115
exit 0

$ node scripts/guards/module-table.mjs
OK docs/architecture.md "### API module edges" matches packages/config/eslint/module-boundaries.js (15 rows)
exit 0

$ node scripts/guards/guards.test.mjs
ok   M1: every test file in this repository passes
ok   M1: the script scans apps/, packages/ and e2e/, exits 1 and names the file
guards self-test: 90/90 passed
exit 0

$ node scripts/guards/harness-change.mjs
This PR changes the harness (1 files). The reviewer re-runs each changed check:
- `docs/process/plan-scope.json`
exit 0

$ grep -n "wrangler dev" docs/v2-plan.md docs/v2-design.md docs/process/agent-pipeline.md (each mention, 160 characters around it)
ugrep: error: error at position 89
\x80-\xbf][\x80-\xbf]*){0,50}
exceeds complexity limits___/


docs/v2-plan.md:666: ...Cloudflare; only Kane's real deploy checks those. The agent guard lets only this command through and refuses `wrangler dev` in every form (`docs/process/agent-pipeline.md`, harness i...
docs/v2-plan.md:666: ...h and refuses `wrangler dev` in every form (`docs/process/agent-pipeline.md`, harness item 2): no agent runs `wrangler dev`. `apps/web/public/_headers` holds the `/*` rule with exact...
docs/process/agent-pipeline.md:217: ...dentials ([Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)); `wrangler dev` in every form, `--tunnel` included, which puts a local ser...
docs/process/agent-pipeline.md:217: ...tunnel` included, which puts a local server on a public address; and the `cloudflared` binary. No agent runs `wrangler dev` ([#67 re-review S1](https://github.com/KaneNguyen03/poke-l...

$ node scripts/guards/pr-title.mjs --title "<this title>"
PR title ok: docs(plan): what the reviews of the design track leave for 14 to 21a
exit 0

$ node scripts/guards/plan-scope.mjs --title "<this title>" --body-file <this body>
Route: none needed (no product path changed).
exit 0
