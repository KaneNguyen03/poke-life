## Comment 7255931101 at 2026-11-29T12:36:13Z

https://github.com/KaneNguyen03/poke-life/pull/15#issuecomment-7255931101

### QA follow-up for review 6102872986: all six Should-fix items fixed in `b79ca82`

| Finding | Status | Where |
| --- | --- | --- |
| S1 link check misses orphans and `CLAUDE.md` | fixed | `scripts/guards/doc-links.mjs` checks every tracked `*.md` (`git ls-files`) and fails any `docs/**/*.md` the hub does not reach; new self-test `scripts/guards/doc-links.test.mjs` runs first in `docs-links` |
| S2 CI reports kept only 90 days | fixed (plan) | `agent-pipeline.md` "What is kept, and for how long": every CI run's JUnit reports and coverage summary go to `qa-logs` (forever); only HTML coverage, raw logs and traces expire with 90-day artifacts. Landing item 4 says so |
| S3 coordinator's merge, guard edits in bypass mode | fixed | two new rows in "What holds where": the coordinator merges with `gh` from another machine, so no exemption exists; the hook refuses edits to `.claude/settings*.json` and `.claude/hooks/` (shown live in #16), and `harness-change` labels any PR that touches them. A blanket `Edit(./.claude/**)` deny is declined, with the reason |
| S4 gitleaks-action licence | fixed | the real reason: one more third-party action handed the token, versus the same pinned binary as this host and the same command locally and in CI |
| S5 `CLAUDE.md` → `@AGENTS.md` | fixed | named in landing item 7 |
| S6 formats | fixed | new section "Formats (checked against the official docs on 2026-11-29)": skills, hooks, settings, subagents, each with fields, location, a minimal example and its link |
| Notes | N1, N2, N4, N5, N6 (underscores, `~~~`, reference links), N7, N8 done; N3 is tested in #16 (hook and deny rules hold in bypass mode, live) | |

S1, red then green (the three planted problems: `docs/quality/orphan.md` with a broken link, `docs/quality/unreached.md`, a broken link appended to `CLAUDE.md`):
```
# c652428
doc-links: 8 documents, 29 relative links checked, 15 external links not fetched
exit=0
# b79ca82
doc-links: 11 Markdown files, 32 relative links checked, 15 external links not fetched, 8 reachable from the hub
4 problems:
  CLAUDE.md: MISSING.md (no such file)
  docs/quality/orphan.md: nope.md (no such file)
  docs/quality/orphan.md: not reachable from docs/README.md (add it to the hub)
  docs/quality/unreached.md: not reachable from docs/README.md (add it to the hub)
exit=1
# self-test with the reachability check removed
FAIL a broken link in a document the hub does not reach fails twice (link, and unreachable)
FAIL an unreachable document under docs/ fails on its own
doc-links self-test: 6/8 passed
# restored: 8/8 passed; real tree: 9 Markdown files, 30 relative links checked, exit 0
```
CI on `b79ca82`: `docs-links` pass, https://github.com/KaneNguyen03/poke-life/actions/runs/46262918245/job/141346395639 ; CI jobs all pass (run 46262918238).

Not changed: indented code blocks and HTML `<a href>` are still not parsed (N6); none of the docs use either.


