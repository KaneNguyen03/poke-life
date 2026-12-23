# Review 6488111421 on #88

- Reviewed commit: `ec6d649299241dcd728328533af2e9c4f5a3528a`
- Submitted: 2026-12-23T22:51:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6488111421

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit ec6d649299241dcd728328533af2e9c4f5a3528a, run in a scratch clone on codebox. `ec6d6492` is one commit on `bcefd761`, not behind `main` `7385f185`, with no new merge commit.

**Verdict: pass.** S5 is fixed. Run through the real compose, no piece of a secret reaches the output any more, and the new test catches a leak in part or on stdout. S6 is a limit that the body states as I saw it, and it is recorded for plan PR 21b. Nothing else moved, and CI is green.

Logs: [review-20261223T224946Z](https://github.com/KaneNguyen03/poke-life/tree/88bf3a7ba7642baf4d5712e4d19a8bc24ccac908/pr/88/ec6d649/review-20261223T224946Z). Below, `logs/x` means a file there. Every command ran with every `ANTHROPIC_*` variable removed and no `CLOUDFLARE_*`/`CF_*` set. No rehearsal stack was started.

## The items of the brief

**1. S5, with the real compose** (`logs/02-s5-real-compose.txt`). The probe ran `infra/deploy.sh` with compose itself answering `config --environment`, and a stand-in that records and fails every later Docker call. The whole output was searched for every 8-character piece of the published value.

| `infra/.env` line | `ec6d649` | `bcefd761` |
| --- | --- | --- |
| `JWT_SECRET="<v>` (unterminated) | exit 1, **0 pieces**, `deploy: compose cannot resolve the values of infra/.env, so nothing is deployed`, no later Docker call | 31 pieces (`unterminated quoted value "<v>`) |
| `JWT_SECRET=${QA_MISSING:?<v>}` | the same | 31 pieces |
| `JWT_SECRET=${<v>` | the same | 31 pieces |
| `JWT_SECRET <v>` / `JWT SECRET=<v>` | the same line, 0 pieces | 0 pieces, plus compose's `line 4: key cannot contain a space` |
| well-formed, random value | goes on to `up … db`, as before | the same |
| well-formed, published value | `deploy: JWT_SECRET is a value published …`, nothing started | the same |

**2. What `2>/dev/null` hides** (same log). Nothing deploys and nothing untrue is said, but some lines get poorer (N20).
- **A malformed `infra/.env`:** the script's line names the file and says nothing is deployed. Compose's own line (`line 4: key cannot contain a space`) is gone.
- **No `infra/.env` at all:** `compose config` succeeds with blank values, so the script goes on to `up -d --pull never --wait db`. That is unchanged from `bcefd761`. Compose's "variable is not set" warnings now first show at that next command instead of at the check.
- **No access to Docker:** the stand-in printed `docker.sh`'s `docker: ubuntu is not in the docker group`, and a missing `docker` binary was also tried. The output is now only `deploy: compose cannot resolve the values of infra/.env, so nothing is deployed`, with exit 1 and nothing started. That is true, since compose did not run, but it points at the file, not at Docker.
- **Docker daemon down (`DOCKER_HOST` to nothing):** `compose config` does not need the daemon, so the check passes. The next call, `up … db`, fails with Docker's own error, unchanged.

**3. The new test** (`logs/03-new-test-mutants.txt`). It reads every 8-character piece of the value against stdout plus stderr, and its stand-in branch reads its input (`cat >/dev/null`) before it fails.

| `deploy.sh` line 30 | Result |
| --- | --- |
| head | pass |
| `bcefd761` (compose's stderr shown) | **fail**, `output holds "<8 chars of the value>"` |
| only the last 12 characters of compose's error to stderr | **fail** |
| compose's error printed on stdout | **fail** |
| only the first 6 characters of the error (no value), as a control | pass |

`deploy-script` runs it in CI on `ec6d649` (`✔ keeps the error of compose, which can quote a value, off the output`, 38/38).

`deploy.test.mjs` 200 runs in a row: **0 failed** (`logs/07-loop-200.txt`). `node --test infra/test/`: 38/38.

**4. The body on S6.** Its two sentences say what I saw in round 2 with INT twice and TERM twice. The unready tag keeps running, `/readyz` answers 503, and `.current` still names the previous tag. They also say a second hang-up is survived, which I saw too. They name the cause (bash ignores the signal; the restore's `compose` takes it) and that plan PR 21b closes it. The one thing they leave out is a softer case: a second signal that lands after compose has already replaced the container lets the previous tag come up, but the script still ends with only `restoring …`. It changes nothing for Kane, so it is a Note.

The body has 37 lines of the author's own text before the attribution. Its figures match mine:
- 696 changed lines without the lockfile against `main`, 432 of them in `infra/test`;
- 38/38;
- 200 runs with no failure.

**5. Nothing else moved.** `git diff --stat bcefd761 ec6d6492` lists `infra/deploy.sh` (+1 −1) and `infra/test/deploy.test.mjs` (+21) only. With `2>/dev/null` taken out, the head's `deploy.sh` is byte for byte `bcefd761`'s (`logs/01-diff.txt`). gitleaks on the commit finds no leaks. It adds no comment and no copy of the published value. `plan-scope` prints `Route: plan PR 21a`, 13 changed, 2 outside, both explained.

**6. CI on `ec6d649`** (`logs/05-pr-checks.txt`, `logs/06-ci-release-extracts.txt`). All 24 jobs pass:

agent-guard, api, audit, build, defect-register, deploy-script (38/38 on `ubuntu-26.04`), docs-links, e2e, guards-selftest, harness-change, image (built on `ubuntu-24.04-arm`), lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit.

`publish` skipped; CodeRabbit pass. CodeRabbit reviewed this head (review 6487865305), classed in N21.

## Blockers

None.

## Should fix

None.

## Notes

My round-2 Notes N12 to N18 are left out here. They stand as written in review 6487336208 and are recorded for plan PR 21b or a harness pull request.

**N19. S6, a named limit recorded for plan PR 21b.** A second interrupt or termination during the restore stops it (`infra/deploy.sh:47`). The body's `Tradeoffs` states it in full, as above, and Kane accepts it until 21b. One addition: when the second signal lands late in the restore, the previous tag still comes up, but the script ends without its last line either way.

**N20. Poorer messages, still honest** (`infra/deploy.sh:30`). Without compose's stderr, a malformed `infra/.env` and a missing Docker both print `compose cannot resolve the values of infra/.env, so nothing is deployed`. The line could add "run `scripts/docker.sh compose -f infra/compose.prod.yml config --quiet` to see why", which shows the cause without the interpolated values.

**N21. CodeRabbit on `ec6d649`:**
- **`ANTHROPIC_API_KEY` is trimmed by the API but searched untrimmed: valid.** With the real compose, `ANTHROPIC_API_KEY="  <v>  "` passes the refusal. Compose keeps the spaces, and the API's schema (`config.schema.ts:45`, `.trim()`) then uses the published key (`logs/09-coderabbit-trim.txt`). It has been there since `8c5699a7`, which I reviewed in round 2 without trying padding on this name. It is narrow: a key padded inside quotes, on the one name the API trims. Searching the trimmed value too would close it. A Note beside N15, for 21b.
- **Pre-merge "Technical Debt Is Declared":** it wants each deferred QA finding named in the body. Those findings are recorded for 21b by the coordinator. Note.

## Not verified

- A real Docker daemon outage beyond `DOCKER_HOST` to nothing, and a user really outside the `docker` group. I used a stand-in that prints `docker.sh`'s message.
- Lint locally: this clone has no `npm ci`. CI's `lint` passed on `ec6d649`.

```json
{
  "verdict": "pass",
  "commit": "ec6d649299241dcd728328533af2e9c4f5a3528a",
  "findings": [
    {
      "id": "N19",
      "severity": "note",
      "title": "S6, a second interrupt or termination during the restore stops it: stated in full in Tradeoffs, recorded for plan PR 21b",
      "evidence": [{ "file": "infra/deploy.sh", "line": 47 }]
    },
    {
      "id": "N20",
      "severity": "note",
      "title": "with compose's stderr gone, a malformed infra/.env and no Docker access print the same, honest but poorer line",
      "evidence": [{ "file": "infra/deploy.sh", "line": 30 }]
    },
    {
      "id": "N21",
      "severity": "note",
      "title": "CodeRabbit: a quoted ANTHROPIC_API_KEY padded with spaces passes the refusal, and the API trims it to the published key (since 8c5699a7); debt check wants deferred findings in the body",
      "evidence": [{ "file": "apps/api/src/modules/config/config.schema.ts", "line": 45 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "bcefd761..ec6d6492 changes infra/deploy.sh and infra/test/deploy.test.mjs only; plan-scope: Route plan PR 21a, 13 changed, 2 outside, both explained"
    },
    "tests_added": {
      "result": "pass",
      "reason": "one test keeps compose's error off the output; it fails on bcefd761's script, on a 12-character partial leak and on a leak to stdout"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the new test is red on bcefd761's deploy.sh (output holds 8 chars of the value) and green at the head"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the commit adds no comment line"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on bcefd761..ec6d6492: no leaks; the diff holds no copy of the published value"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "the four live steps passed at bcefd761 (review 6487336208); this commit changes only the refusal's stderr, run here with the real compose, and no rehearsal was needed"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "a plan pull request, not a fix: plan-scope prints Route: plan PR 21a"
    }
  }
}
```

Verdict: pass

