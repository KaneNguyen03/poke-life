### QA fixes for review 6487336208

Verification of `ec6d649`. That is one commit on `bcefd76`, the merge of `main` that GitHub made. Log: [pr/88/ec6d649/fix-20261223T222009Z](https://github.com/KaneNguyen03/poke-life/tree/84e0951a3c8a898018890f62148f68d79a04de2a/pr/88/ec6d649/fix-20261223T222009Z). Every command ran with every `ANTHROPIC_*`, `CLOUDFLARE_*` and `CF_*` variable unset. No stack was started this round: `compose config` starts nothing.

| Finding | Status | Commit |
| --- | --- | --- |
| S5 compose's error prints the secret | fixed | `ec6d649` |
| S6 a second interrupt or termination stops the restore | body corrected; the code fix goes to plan PR 21b | n/a |
| N12, N13, N14, N15, N16, N17, N18 | left, as the coordinator records them for 21b or a harness PR | n/a |

### S5: compose's error stays off the output

The change, `infra/deploy.sh:30`:
```diff
-  environment=$(compose config --environment) ||
+  environment=$(compose config --environment 2>/dev/null) ||
```
The script's own line, `deploy: compose cannot resolve the values of infra/.env, so nothing is deployed`, still says what went wrong. It still ends the script before any other `compose` call.

The test is `keeps the error of compose, which can quote a value, off the output` in `infra/test/deploy.test.mjs`. Its stand-in `compose config --environment` reads its input first. It then writes compose's own message for an unterminated quote, `failed to read <checkout>/infra/.env: line 5: unterminated quoted value "<published value>`, to stderr, and fails. The test checks that no 8-character part of the value is in the script's output, and that no call follows `config`.

Red, before the fix (`node --test infra/test/deploy.test.mjs`, 1 of 28 failing):
```
✖ keeps the error of compose, which can quote a value, off the output
  AssertionError [ERR_ASSERTION]: output holds "<8 characters of the value>"
```
After the fix: `node --test infra/test/` passes 38/38.

With the real compose, `s5-real-compose.mjs` runs the script on each of the review's three forms, with the published value. A stand-in `docker` sends `config` to the real compose and records every call. The output is printed only once it holds no 8-character part of the value.
```
== unterminated double quote: exit 1, part of the value in the output: no
deploy: compose cannot resolve the values of infra/.env, so nothing is deployed
docker calls (1):
  - compose -p poke-life-rehearsal -f <checkout>/infra/compose.prod.yml config --environment
== required variable with the value as its message: exit 1, part of the value in the output: no
deploy: compose cannot resolve the values of infra/.env, so nothing is deployed
docker calls (1):
  - compose -p poke-life-rehearsal -f <checkout>/infra/compose.prod.yml config --environment
== invalid template: exit 1, part of the value in the output: no
deploy: compose cannot resolve the values of infra/.env, so nothing is deployed
docker calls (1):
  - compose -p poke-life-rehearsal -f <checkout>/infra/compose.prod.yml config --environment
```
The forms were `JWT_SECRET="<v>`, `JWT_SECRET=${QA_MISSING:?<v>}` and `JWT_SECRET=${<v>`. On the script before the fix, the same run gives `part of the value in the output: YES` for all three; that output is not printed.

`deploy.test.mjs` (28 tests) ran 200 times in a row on `ec6d649`: 200 passed, 0 failed, from 21:52:08 to 22:19:52 at load 5-6.

### S6: the body says what holds

`What changed`, in the `infra/deploy.sh` line:
> A failed readiness, or one hang-up, interrupt or termination, restores the tag in `infra/.current`, which only a ready deploy rewrites; a second interrupt or termination during that restore stops it (`Tradeoffs`).

`Tradeoffs`:
> A second interrupt or termination while the restore runs stops it ([QA S6](https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6487336208)): bash ignores the signal, but the restore's `compose` takes it. The unready tag then keeps running, `/readyz` answers 503, and `infra/.current` still names the previous tag. A second hang-up is survived. Plan PR 21b closes this limit.

Also updated: the size line (696 changed lines without the lockfile, `infra/test` 432 of them) and the test count (38/38, with S5 among the tests that were red before their fix). The SIGHUP probe sentence moved into the rollback bullet, to keep the body at 39 lines.

### CI on ec6d649

All 24 jobs succeed: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. `publish` (tag only) and CodeRabbit were skipped. `secret-scan` shows `completed` and `success`. `pr-guards` passed again after the body edit (22:20:10).

