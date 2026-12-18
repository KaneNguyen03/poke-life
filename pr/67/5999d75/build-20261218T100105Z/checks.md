# Checks for PR 67 at 5999d75 (base b6d8541)

$ node scripts/guards/doc-links.test.mjs
ok   N1: a skill that deletes by glob, clones or brings compose down itself fails; the ten lines of review 6108895653 on #22
ok   N4: git clone in prose passes, and git clone in skill code fails
ok   N1: every recursive rm spelling with a glob, and find -delete or -exec rm, fails; exact paths pass
doc-links self-test: 15/15 passed
exit 0

$ node scripts/guards/doc-links.mjs
doc-links: 36 Markdown files, 213 relative links checked, 139 external links not fetched, 31 reachable from the hub
exit 0

$ node scripts/guards/module-table.test.mjs
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 508.321866
exit 0

$ node scripts/guards/module-table.mjs
OK docs/architecture.md "### API module edges" matches packages/config/eslint/module-boundaries.js (15 rows)
exit 0

$ node scripts/guards/guards.test.mjs
ok   M1: honest files pass, the review of #37 included
ok   M1: every test file in this repository passes
ok   M1: the script scans apps/, packages/ and e2e/, exits 1 and names the file
guards self-test: 90/90 passed
exit 0

$ node scripts/guards/harness-change.mjs
This PR changes the harness (1 files). The reviewer re-runs each changed check:
- `docs/process/plan-scope.json`
exit 0

$ node scripts/guards/pr-title.mjs --title "docs(plan): what the reviews of the design track leave for 14 to 21a"
PR title ok: docs(plan): what the reviews of the design track leave for 14 to 21a
exit 0

$ node scripts/guards/plan-scope.mjs --title "<the title>" --body-file <the PR body>
Route: none needed (no product path changed).
exit 0
