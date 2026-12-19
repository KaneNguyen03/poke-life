## Comment 7864226005 at 2026-12-19T08:56:00Z

https://github.com/KaneNguyen03/poke-life/pull/69#issuecomment-7864226005

## Verification at `49e8558`, answering the re-review of `340d628`

Logs, with the case list and its replay script: [qa-logs `pr/69/49e8558/fix-20261219T085520Z`](https://github.com/KaneNguyen03/poke-life/tree/45e64213faa299f5054c8de9db7fe9d5bcd36496/pr/69/49e8558/fix-20261219T085520Z).

| Item | Commit | Result, by the hook run as the settings run it |
| --- | --- | --- |
| S2: branch tracking and subshell scopes deleted | f8429fe, README 49e8558 | `checkedOutBranch`, `ctx.branch`, `ENTER`/`LEAVE` and the scopes are gone (−26 lines). The two `git switch -` lines are let through (refused at 340d628). From `main`, `git checkout -- package.json && git push origin HEAD` and `git checkout missing-branch; git push origin HEAD` are refused again (let through at 340d628). The README names both limits: a push after a checkout or switch in the same line, and a `cd` inside a subshell. |
| S1: `-e` skipped only for grep and its kin | f8429fe | `cat -e .env`, `less -e .env`, `tail -e .env` and `cat -e ~/.ssh/id_ed25519`: let through at 340d628, refused now. `grep -e .env README.md` stays let through. |
| `grep -ie .env README.md` | f8429fe | refused at 340d628, let through now; `grep -ie TOKEN .env` stays refused |
| N2: `--approve=true` | f8429fe | let through at 340d628, refused now (review-verdict) |
| README: restart after repairing `PATH` | 49e8558 | one sentence |

The case list gives 2 of 11 as wanted at 340d628 and 11 of 11 at 49e8558. Breaking each of the three new pieces in a copy turns the self-test red, 3 of 3.

**The review's lists** (its own `tools/run-hook.mjs`, from `pr69-340d628/evidence/lists`):
- 0 refused by mistake over the 382 real commands, the 45 look-alikes and #68's 22 commands. The 4 refusals are the deliberate `qa-logs` pushes and `gh run rerun`.
- The 28 S1 lines: 0 refused, including both `git switch -` lines.
- Every refusal that changed from 340d628 to let through is a checkout-then-push form, now a named limit. The one exception is the CR2 line, whose fixture path `<scratch>/fixtures/main checkout` exists only on the review host; the self-test pins CR2 with a real path and still refuses it.
- Every other stateless refusal of the last round is still refused.

| Check | Exit | Result |
| --- | --- | --- |
| `node .claude/hooks/guard.test.mjs` | 0 | 17/17: 229 refused (each red with its rule taken out), 62 allowed, 913 corpus commands |
| `node scripts/guards/guards.test.mjs` | 0 | 90/90 |
| `doc-links.test.mjs`, `doc-links.mjs` | 0, 0 | 37 files, 219 links |
| `pr-title.mjs --pr 69`, `plan-scope.mjs --pr 69` | 0, 0 | no route needed |
| `gitleaks git . --redact --log-opts=origin/main..HEAD` | 0 | 12 commits, no leaks |
| `npm run lint`, `npm run typecheck`, `npm test` | 0, 0, 0 | 11 + 191 + 116 + 467 tests |

**CI on `49e8558`**: all 21 jobs pass, by name: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck and unit. Runs: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212776), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212766), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212765), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212769), [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212767), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212814), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50467212768). `qa-review` is not set.

**Size**: the hook is 468 lines, 171 of them tables and messages and 297 code (276 not blank), down from 323. The self-test is 494 lines (315 of them examples) and the README 160. 1,183 changed lines without the 1,004-line corpus.


## Comment 7864259103 at 2026-12-19T08:58:44Z

https://github.com/KaneNguyen03/poke-life/pull/69#issuecomment-7864259103

@coderabbitai review

