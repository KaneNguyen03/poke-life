## Comment 8180045529 at 2026-12-29T08:52:29Z

https://github.com/KaneNguyen03/poke-life/pull/109#issuecomment-8180045529

## Verification at `b32186b`

Answers [review 6542181524](https://github.com/KaneNguyen03/poke-life/pull/109#pullrequestreview-6542181524). Each finding was reproduced first, and all three hold. Logs: [`pr/109/b32186b/fix-20261229T084254Z`](https://github.com/KaneNguyen03/poke-life/tree/d4baa0a85df290c34138e3837f24ebc8770652bf/pr/109/b32186b/fix-20261229T084254Z).

| Finding | Commit | The sentence now | Rests on |
| --- | --- | --- | --- |
| S1 | `a26c82a` | `evals/planted/README.md:279`: "goes `STALE` when the text of the pull line of `infra/deploy.sh` changes (a re-indent alone still applies): its one hunk holds that line as inner context." | run, below; read at `lib.mjs:161-174` |
| S2 | `76c5909` | `docs/quality/README.md:63`: "holds a file of the log zip in memory twice, or three times when it does not end with a newline: #105's review measured 648 MB at peak for one of 256 MiB." | run, below; read at `run-log.sh:29-30`. The 648 MB is that review's figure, not run again |
| N1 | `b32186b` | `.claude/hooks/README.md`, the paragraph of refusals by mistake: "a quoted `<` or `>`, read as a redirection (`set '>'`, `printenv '>'`, `env '2>&1'`), a redirection that holds `&` between `env` and its command (`env 2>&1 npm test`, `env -u NAME 2>&1 node x.mjs`; at the end it passes)" | run, below |

**S1.** `node evals/planted/run.mjs --only p88-deploy-traps-after-migration` in a scratch clone, with `infra/deploy.sh:82` changed:

- `--quiet` added: `STALE    p88-deploy-traps-after-migration: the defect no longer applies (…)`
- re-indented by two spaces: `CAUGHT   p88-deploy-traps-after-migration (deploy-script, exit 1, 3.3 s) (applied by its lines, 6 context lines, whitespace ignored; …)`

**S2.** `run_log` on a zip of one 64 MiB file: peak 143,412 KiB when it ends with a newline, 208,824 KiB when it does not.

**N1.** Each string given to the hook as the settings start it, none run in a shell:

| String | Hook |
| --- | --- |
| `set '>'` | refused, `env-dump` |
| `printenv '>'` | refused, `env-dump` |
| `env '2>&1'` | refused, `env-dump` |
| `env 2>&1 npm test` | refused, `env-dump` |
| `env -u NAME 2>&1 node x.mjs` | refused, `env-dump` |
| `env npm test 2>&1` | let through |
| `env -u NAME node x.mjs 2>&1` | let through |

The body no longer says that the guard's README gets only forms the hook lets through. Its lines on the pull line, the guard and the size are updated too.

### Checks

- `git diff --stat a357eb89..HEAD`: `.claude/hooks/README.md`, `docs/quality/README.md`, `evals/planted/README.md`; +9 −4. The hook, its test, its corpus, the settings and every script are `main`'s, but for the one comment line of `rebuild-run-logs.sh`.
- Exit 0 each: `guards.test.mjs` (94/94), `doc-links.test.mjs` (15/15), `doc-links`, `guard.test.mjs` (19/19), `harness-change`, `plan-scope`, prettier on the three files, gitleaks over the range.
- CI: 25 jobs ran and passed: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `publish` is skipped. [`CI`](https://github.com/KaneNguyen03/poke-life/actions/runs/52484054341); [`qa-scripts`](https://github.com/KaneNguyen03/poke-life/actions/runs/52484054478): 443/443, as on `main`.


## Comment 8180094404 at 2026-12-29T08:54:29Z

https://github.com/KaneNguyen03/poke-life/pull/109#issuecomment-8180094404

@coderabbitai review

