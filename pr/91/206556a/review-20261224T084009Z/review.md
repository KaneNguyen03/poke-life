# Review 6493546855 on #91

- Reviewed commit: `206556a961717f03d71e17c5bd1c066eff2e84b6`
- Submitted: 2026-12-24T08:40:09Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/91#pullrequestreview-6493546855

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 206556a961717f03d71e17c5bd1c066eff2e84b6, run in a scratch clone (head merged with `main` `ff162132`, same tree) and a local 21a rehearsal on the project's host.

**Verdict: pass.** SF1, SF2 and SF3 are closed, and so are the Notes taken. I ran the new live-restore steps as written in my own rehearsal, and each did what it says. Only `docs/runbook.md` moved since `4f37dc38`, so everything I ran there outside the runbook stands. The four Notes below are limits I record; I ask for no change in this round.

Logs: https://github.com/KaneNguyen03/poke-life/tree/cca69bafc51e17c677c91eb7d388aef5cfb7148b/pr/91/206556a/review-20261224T083851Z (each `NN` below is a file there).

Every command ran with no `ANTHROPIC_*`, `CLOUDFLARE_*`, `AWS_*`, `R2_*` or `SENTRY_*` variable in its environment. Nothing was deployed or tagged, no unit was installed, the clock was not touched and no disk was filled. The load stayed above 6 for over 8 minutes, so I started the image build at 7.5.

## What I ran

**1. Only the runbook moved.** `git diff 4f37dc38..206556a9 --stat` lists `docs/runbook.md | 112` and nothing else (`01`). The merge tree equals the tested tree. `gitleaks` over `4f37dc38..206556a9` finds no leaks, and `plan-scope` reports `Route: plan PR 21b, 30 changed, 12 outside` (`08`).

**2. SF1, as Kane would follow it** (`10`, `11`). Rehearsal stack `local-qa91c` built from this tree, with a throwaway `.env`. `HOME` was a scratch folder, and the R2 stand-in on `127.0.0.1` had the rehearsal's credentials.
- `infra/backup.sh` with defaults wrote the dump to restore, `…T083612Z.dump`, into the usual folder.
- Step 2, as written (`POKE_BACKUP_DIR=~/.local/state/poke-life/before-restore infra/backup.sh`), wrote `…/poke-life/before-restore/…T083632Z.dump` (folder `700`, file `600`). After it, the usual folder still held `…T083612Z.dump`, and step 5 restored it: `now holds …T083612Z.dump`.
- **Rotated by a later nightly?** No. The nightly writes and rotates only the usual folder. `before-restore` is rotated only by the next step 2, keeping the newest dump of each UTC day; otherwise its files stay.
- **Read by a default search?** No. `restore.sh` takes the path it is given, and step 5 names the dump.
- **Uploaded under a key like a nightly's?** Yes. Step 2's dump went to `/<bucket>/poke-life-rehearsal/poke-life-rehearsal-…T083632Z.dump`; in production that is `poke-life/poke-life-<time>.dump`. That is the prefix and name pattern of a nightly dump; only the time differs from the nightly's 19:30Z (N1).

**3. SF2** (`10`, `12`).
- Section 6's step, as it now reads, with the address typed as `QA.Admin@Example.TEST`: `UPDATE 1`, `DELETE 1`; old password 401, new one 200. So `lower()` matches the address the seed stored in lower case.
- Then the restore of the earlier dump (step 5), step 6, and step 7 as written with the API stopped: `UPDATE 1`, `DELETE 0`. Step 8: `deploy: local-qa91c is ready`, `/readyz` 200; old password 401, new one 200.

**4. SF3** (`03`, `11`).
- Step 4's first command printed `9638 kB`.
- The second printed `/dev/sda1 … Avail 8.4G`. `DockerRootDir` is `/var/lib/docker`, mode `drwx--x--- root:root`, and `df` still works on it as Kane's user (`03`). It is the root disk the volume lives on.
- With a `psql` named `qa_blocker` left open on purpose, the third printed `302|qa_blocker|active`. The `pg_terminate_backend` command returned `t`, and the third command then listed nothing.
- With a `poke_incoming` left on purpose, step 5's listing showed `poke`, `poke_before_<stamp>` and `poke_incoming|7670 kB`. Its command dropped it (exit 0).
- **Step 5's reading rule**, "a `poke_before_<UTC time>` of this run means `poke` holds the dump; none means `poke` is as it was", is true in every case I saw last round:
  - a file that is not a dump, a truncated dump, a dump with no tables, an interrupt during the load: no new `poke_before`, `poke` unchanged;
  - an interrupt during the swap: the swap aborted, no new `poke_before`;
  - an interrupt just after the swap, which printed no last line: a new `poke_before`, and `poke` held the dump;
  - a Postgres restart with a session on `poke`, and a full disk: no new `poke_before`, `poke_incoming` left, `poke` unchanged.
  - The listing also reads true in the ~0.1 s race where the script could print `unchanged` after a commit, since it reads the databases, not the message.

**5. Notes taken:**
- N2 (the hashing container's environment): closed.
- N3 (list the databases when there is no last line): closed, in step 5.
- N5:
  - 2.5 and 3's checkout is now chained to the deploy: closed.
  - The copy deadline against the service's 35 minutes: closed.
  - `lower()` and what `UPDATE 0` means: closed, and verified above.
- N6 (the 20 MB figure and 183): closed.
- N1 (body): closed, see 7.
- N7: closed. The verification comment's five quotations all appear word for word on the page it cites: "Bucket locks prevent the deletion and overwriting…", "Each rule specifies which objects it covers (via prefix)…", "Bucket lock rules take precedence over lifecycle rules", "Switch to the **Settings** tab, then scroll down to the **Bucket lock rules** card", "Select **Add rule** and enter the rule name, prefix, and retention period" (`09`: one GET of the public docs page, no account).

**6. The renumbering.** Every step reference in the live restore points at the right step:
- step 5 restores, and step 10 drops the kept copy;
- "go on with step 8" (the deploy) after `unchanged`;
- step 7 runs before step 8 starts the API;
- "Step 6 and that step";
- "Steps 1 and 9" are the timers.

No other part of the runbook cites these numbers. The section's account of what was rehearsed matches the author's log in the reply: the same-day dump kept, the session listed and ended, the leftover dropped, the password 401/200, steps 1 and 9 not rehearsed, and the Postgres restart when step 4 is skipped.

**7. The body.** It has 37 lines with the attribution, and the fixed headings in order. Its figures are 2,573 changed lines (= +2,568 −5) and 183. Its `Tradeoffs` line for N1 says what I found and no more: "a line of an error's message shaped like a frame that names a real file of the image still leaves as a frame; no route was found by which a visitor's text reaches such a message."

**8. CI on `206556a9`.** 24 success: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `publish`, and `CodeRabbit` ("Review skipped: manual review required for this OSS repository"), after the owner's request at 08:26. There is no CodeRabbit finding on this head to class (`04`).

Teardown: the rehearsal's containers, network and volume, the image `…:local-qa91c` and my stand-in are removed. Nothing is left on port 3000 or `10.88.0.0/24` (`13`).

## Blockers

None.

## Should fix

None.

## Notes

These are limits I record; I ask for no change in this round.

- **N1.** Step 2's dump is copied to R2 under the same prefix and name pattern as a nightly dump (`docs/runbook.md:478`); only its time differs from 19:30Z. "A dump from R2" says to download "the object". After a restore, the newest object may be the state just before it. The runbook could name this later.
- **N2.** Step 4 is the first use of `$P` in the live restore (`docs/runbook.md:491`); where it comes from is said only at step 6. In a new shell without "Check a backup" run first, step 4 fails at once with a shell error, which is harmless.
- **N3.** On a disk already full, dropping a leftover `poke_incoming` crashed Postgres last round, and its recovery could not write (review 6493003148, log `49`). Step 4's check is what prevents it, and step 4 says the site's writes fail "until space is freed". It does not say to free space before step 5's drop.
- **N4.** The script items the coordinator recorded for the `fix(deploy)` pull request stand as named, and none got worse.

## Not verified

- Anything real on Cloudflare, R2, Sentry, Actions or the domain.
- The timers (steps 1 and 9).
- `git checkout <tag>`, since no tag exists.
- Prettier on the runbook in my clone (no `npm ci` there); CI's `lint`, which runs `prettier --check .`, is green.

```json
{
  "verdict": "pass",
  "commit": "206556a961717f03d71e17c5bd1c066eff2e84b6",
  "findings": [
    { "id": "N1", "severity": "note", "title": "Step 2's dump is copied to R2 under the nightly prefix and name pattern", "evidence": [{ "file": "docs/runbook.md", "line": 478 }] },
    { "id": "N2", "severity": "note", "title": "Step 4 first uses $P; its origin is said at step 6", "evidence": [{ "file": "docs/runbook.md", "line": 491 }] },
    { "id": "N3", "severity": "note", "title": "On a full disk, dropping a leftover poke_incoming crashed Postgres; step 4's check prevents it", "evidence": [{ "file": "docs/runbook.md", "line": 515 }] },
    { "id": "N4", "severity": "note", "title": "Script items recorded for the fix(deploy) pull request stand, none worse", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "only docs/runbook.md changed since 4f37dc38; plan-scope on the head: Route plan PR 21b, 30 changed, 12 outside, each explained" },
    "tests_added": { "result": "pass", "reason": "no code changed since 4f37dc38, where restore 12, backup 8, job 5 and ops 15 tests covered the fixes; that run stands" },
    "failing_first": { "result": "pass", "reason": "stands from 4f37dc38: M7, M23, M24 red; 19 of 25 mutants killed; nothing under test moved" },
    "no_comments": { "result": "pass", "reason": "the commit changes the runbook only; no code comment; the 4f37dc38 check stands for the rest" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over 4f37dc38..206556a9: no leaks; the runbook names no real token, bucket or DSN" },
    "live_scenario": { "result": "pass", "reason": "the plan's two conditions from 4f37dc38 stand (no script changed); the new live restore steps 2 to 8 and 10 ran as written in a rehearsal of this head, then torn down" },
    "regression_case": { "result": "n/a", "reason": "route plan PR 21b, not a fix pull request" }
  }
}
```

Verdict: pass

