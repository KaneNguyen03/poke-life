## Comment 8048799715 at 2026-12-24T22:55:43Z

https://github.com/KaneNguyen03/poke-life/pull/99#issuecomment-8048799715

### QA fixes for review 6501665350

New head `4863aa3b`, one commit on `ddee2aab`. `git diff --stat ddee2aab`: `docs/runbook.md` only (+7 −4).

| Finding | Status | Commit |
| --- | --- | --- |
| S1 step 4 says "with no `deploy:` line" | fixed | `4863aa3b` |
| L3 the first rerun after a stopped restore | fixed in words, section 4 | `4863aa3b` |
| L1, L2, L4, L5, L6 | left as named limits | n/a |

- **Step 4** now reads: "the script prints `deploy: <tag> did not become ready; restoring <previous>`, then ends on Compose's `container poke-life-api-1 is unhealthy`, with no `… is restored` line." My `live/14` of #99 shows the same: `deploy: local-good did not become ready; restoring local-good`, then `container poke-life-rehearsal-api-1 is unhealthy`, `exit=1`.
- **Section 4** now reads: "You see `deploy: <previous> is ready`, or, after a restore that was stopped while it replaced the container, `deploy: <previous> did not become ready; <previous> is restored and infra/.current still reads <previous>`; either way `/readyz` answers `200`." It also says what the rehearsal saw. The old sentence ("You see `deploy: <previous> is ready` and `200`. Rehearsed …") was false against my own `live/03`, the run it cited: `deploy: local-good did not become ready; local-good is restored and infra/.current still reads local-good`, then `readyz: 200`.

No other sentence of sections 3 and 4 that says what the script prints or how it ends differs from a run.

Checks: `doc-links` exit 0, `plan-scope --pr 99` exit 0 (`Route: fix between plan PRs. 5 changed.`), `pr-title` exit 0. CI on `4863aa3b`: 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `CodeRabbit`, `publish`.


## Comment 8048824214 at 2026-12-24T22:56:52Z

https://github.com/KaneNguyen03/poke-life/pull/99#issuecomment-8048824214

@coderabbitai review

