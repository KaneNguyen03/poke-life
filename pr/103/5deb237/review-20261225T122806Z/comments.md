## Comment 8065913795 at 2026-12-25T12:20:52Z

https://github.com/KaneNguyen03/poke-life/pull/103#issuecomment-8065913795

### Verification of `5deb2376` (answer to review 6507267305)

One commit on `23b38265`. `git diff --stat 23b38265`: `evals/planted/README.md | 16 ++++++++++------` only; `git diff 23b38265 -- evals/planted/cases` is empty.

**The three sentences, as they now read:**

a. `evals/planted/README.md:116`-`:117`:
> #103's review ran each 60 times (30 with its break, 30 without; 420 runs of the seven cases), at loads up to 12.5 on two cores, and never came near it.

b. `:193`, from job 159777046349 on `cdbfd6da` (156 s), whose summary line is `planted defects (e2e): 5/5 caught, 0 problems, 96 s`:
> (the runner took 96 to 151 s, the job 156 to 744 s, on the heads of #100 and #101)

c. `:103`-`:110`:
> A case whose check is a test of the deploy script is of tier `pr`, job `deploy-script`, and runs `node --test --test-reporter=spec --test-name-pattern="<title>" infra/test/deploy.test.mjs`, with `catches` `^\s*✖ <title> \(`: the pattern holds the test's title as it is, and `catches` holds it with its regular-expression characters escaped. Node reads the pattern as a regular expression and matches it anywhere in a title, so a title that begins another test's title, as those at `infra/test/deploy.test.mjs:408` and `:444` begin their twins' (each without its "also when…" ending), would run both tests; a case for such a test anchors its pattern, `^<title>$`. Each of the seven cases here runs one test.

"Runs that one test" is gone from the recipe, where it was not true of every title; it stands only for the seven. The clause on `catches` describes the case files as they are: each `catches` equals `^\s*✖ ` + its pattern with `.` and the other regular-expression characters escaped + ` \(` (checked for all seven; five titles have none).

**The nine runs** at `23b38265`'s files (unchanged since), one at a time, `nice -n 10`, `CI=1 NO_COLOR=1`, each started at a 1-minute load of 7 or less:

| Run | Load | Exit | Tests run |
| --- | --- | --- | --- |
| `p88-compose-no-ip-range`, its `case.json` command | 6.34 | 0 | `ℹ tests 1` |
| `p88-deploy-no-lock` | 6.34 | 0 | `ℹ tests 1` |
| `p88-deploy-padded-key` | 6.34 | 0 | `ℹ tests 1` |
| `p88-deploy-restore-second-signal` | 6.88 | 0 | `ℹ tests 1` |
| `p88-deploy-signal-after-ready` | 6.88 | 0 | `ℹ tests 1` |
| `p88-deploy-signal-status` | 6.57 | 0 | `ℹ tests 1` |
| `p88-deploy-traps-after-migration` | 6.57 | 0 | `ℹ tests 1` |
| `--test-name-pattern="says a single SIGINT interrupted it when compose answers the signal itself and exits 130"` (`:408`, no ending) | 6.57 | 0 | `ℹ tests 2`: that test and its "also when it started with SIGINT ignored, …" twin |
| the same, anchored `"^…exits 130$"` | 6.57 | 0 | `ℹ tests 1`: that test alone |

**CI on `5deb2376`:** 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `CodeRabbit`, `publish`. `planted-defects` ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51782832993/job/160086029914)): 82/82, 543 s, the seven `CAUGHT`.

**The seven's baselines and checks on CI, every head's run:** `f97af919` 8.7 s (runner 519 s), `ff4a0627` 11.2 s (469 s), `23b38265` 8.3 s (438 s), `5deb2376` 9.1 s (543 s).

`doc-links.mjs --list` and `prettier --check evals/planted/README.md`: exit 0. `main` is still `0a62b9f0`.


## Comment 8065962498 at 2026-12-25T12:22:45Z

https://github.com/KaneNguyen03/poke-life/pull/103#issuecomment-8065962498

@coderabbitai review

