## Comment 8080679270 at 2026-12-26T00:56:08Z

https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8080679270

### Verification of `7d41e9f0` (answer to review 6511234232)

One commit on `ad8f6fd4`. `git diff --stat ad8f6fd4`: `evals/planted/README.md | 34 +++++++++++++++++++---------------` only; `git diff ad8f6fd4 -- evals/planted/cases` is empty. Outside the paragraph at `:103`-`:131` the file is byte for byte `ad8f6fd4`'s; inside it, a word diff shows the five changes below and nothing else, and the paragraph's code spans are `ad8f6fd4`'s plus the five new ones (prettier's Markdown parser).

**The five passages, as they now read:**

1. S1 (`:114`-`:117`): "Their tests need bash, and among them git, `setsid`, `flock`, `curl`, `openssl`, `ps` (`infra/test/backup.test.mjs:133`) and the Docker CLI with Compose (`compose config`), as the runners of `planted-defects` and `deploy-script` have; only the deploy file's hang-up test, which no case runs, also needs `script`."
2. S2 (`:124`-`:127`, after "… and the case reads `BASELINE_FAILS`." and before "#103's review ran"): "The check of `p91-sentry-follows-redirect` boots the API and must see the warning within Vitest's 5,000 ms per-test timeout, which the API's `unit` project does not raise, and within the test's 3,000 ms wait (`apps/api/src/modules/ops/ops.test.ts:91`); a machine slow enough to miss them fails its clean run, and the case reads `BASELINE_FAILS`."
3. N2 (`:122`-`:123`): "a signal later than that, once the script has ended, fails the clean run with `kill ESRCH`"
4. N3 (`:108`): "(the titles of the 21 cases of #103 and #104 have none;"
5. N4 (`:129`): "420 runs of #103's seven cases"

**The two lines the new words point at, at this head:**
- `infra/test/backup.test.mjs:133`: `commandLines: execFileSync('ps', ['-eo', 'args='], { encoding: 'utf8' }),` — the `ps` call of the backup file's TLS stand-in.
- `apps/api/src/modules/ops/ops.test.ts:91`: `async function until(check: () => boolean, ms = 3_000) {` — the 3,000 ms wait.

**A correction to my first comment:** it said `ps` is needed by "one job test, run by no case". That is wrong: the backup file's TLS stand-in calls `ps` on every upload it takes (`backup.test.mjs:133`), so `p91-backup-impossible-date`'s test needs it, as the review showed.

**Checks:** `prettier --check evals/planted/README.md` and `node scripts/guards/doc-links.mjs --list`: exit 0. No test run: the words rest on the review's runs.

**CI on `7d41e9f0`:** 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `CodeRabbit`, `publish`. `planted-defects` ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51872894246/job/160374032430)): `planted defects (pr): 97/97 caught, 0 problems, 491 s`.

**The body (N5):** over the last 20 runs of `planted-defects` (51712803549 to 51863936018, `main`'s push at `76b0c9a0` and its schedule run included), the runner took 423 to 679 s and the job 443 to 709 s, with or without this pull request's own run. The body now says so. `main` is still `76b0c9a0`.


## Comment 8080722320 at 2026-12-26T00:58:30Z

https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8080722320

@coderabbitai review

