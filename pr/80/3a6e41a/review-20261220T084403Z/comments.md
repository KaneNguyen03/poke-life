## Comment 7882464909 at 2026-12-20T07:15:33Z

https://github.com/KaneNguyen03/poke-life/pull/80#issuecomment-7882464909

QA fixes at `3a6e41abf4811e7177aa5a9d0c642d5881775090`, for review 6428276763 at `61163db`. One commit on top, no merge commit; `main` is still `f36253d`.

- **S1** (`.claude/skills/review-pr/SKILL.md`, "Record what CI caught"): a caught break becomes a case once this PR has merged, because before that the code it breaks is not on `main`. It is recorded in one small harness PR from that day's `main`, with the full command: `--id --pr --review --finding --defect --job --check --catches`, plus `--tier db` when the check needs the database. `evals/planted/README.md`, "Adding a case", says the same. The CodeRabbit thread is answered.
- **S2** (body, `## Scope`): the job is `review-scorer-selftest`. `## Scope` also names the second test outside the section, `evals/planted/run.test.mjs` (N1).
- **N6** (skill step 2): the reviewer reads the new case's `case.json` (`check.command` runs what its CI job runs, `catches` names the fix's new test). The case is `CAUGHT` in the job of its tier: `planted-defects`, `planted-defects-db` (`db`) or `planted-defects-v1` (`v1`).
- **N3** (`evals/planted/README.md`, "Adding a case"): the case's two files count toward the fix route's 10, so a fix of 9 or 10 other files splits, or gives the reason for no case in its body. No new rule.
- **N1** (`evals/planted/run.test.mjs`): `add-case --escaped needs no --review or --finding and stores source {pr, escaped}` runs `add-case.mjs` in a toy repository on a caught break.

| Run | `node evals/planted/run.test.mjs` |
| --- | --- |
| M21, `escaped` not stored (`{ pr: Number(flag('pr')) }`) | exit 1, 30/31: `Expected values to be strictly deep-equal` |
| M22, `--escaped` still requires `--review --finding` | exit 1, 30/31: `missing: --review --finding` |
| head | exit 0, 31/31 |

Each mutant was undone with `git checkout -- evals/planted/add-case.mjs`. The skill, README and body changes add no behaviour.

Local, exit 0: guards self-test 94/94, validator tests 57/57, scorer 65/65, planted self-test 31/31, `npm run lint`, `doc-links.mjs`, `doc-links.test.mjs`, `plan-scope.mjs` (route none), `pr-title.mjs`, gitleaks.

CI on this head: all 23 jobs pass.
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619608): lint, typecheck, unit, api, build, e2e, audit, migrate-diff.
- [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619611): guards-selftest 94/94, plan-scope, pr-title, secret-scan, harness-change.
- [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619666): pr 59/59 caught, db, v1, planted-runner-selftest 31/31, review-scorer-selftest 65/65.
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619617), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619661), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619782), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50594619600).
- [review-verdict](https://github.com/KaneNguyen03/poke-life/actions/runs/50594623516): no QA review on this head yet, so nothing to judge.
- CodeRabbit is skipping.

N2, N4, N5 and N7 are unchanged, as asked.


## Comment 7883036321 at 2026-12-20T08:02:22Z

https://github.com/KaneNguyen03/poke-life/pull/80#issuecomment-7883036321

@coderabbitai review

