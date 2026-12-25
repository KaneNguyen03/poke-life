KaneNguyen03 2026-12-25T15:50:06Z
Verification at `d18b570`, the closing round for review 6508790267. It is one commit on `388ed050`, and it changes two files: `scripts/qa/save-log.sh` (one header line) and `docs/quality/README.md` (one sentence). The other two changes are in the body. No code or test changed. `prettier --check --ignore-unknown` on both files and `doc-links.mjs --list` exit 0.

The four sentences as they now read:

**S1**, `scripts/qa/save-log.sh:31-34`:
> qa-log (15 minutes) makes one per review not yet kept, then qa-log.md and the trend page, and goes on after a failed review save: against a remote that refuses every push as a race, three such reviews and qa-log.md take more than 960 s and run into its time limit.

**S1**, body, `Tradeoffs` (twice):
> `test-logs` (10 min) makes up to four, the run's and one per planted tier, and stops at the first that fails: a remote that refuses every push as a race ends it after one save, in about 4 min.

> Against a remote that refuses every push as a race, three such reviews and `qa-log.md` take more than 960 s, and the job runs into its limit; `main`'s saves end in about 2 min.

In the first of these, the phrase is the sentence's subject, so "against" does not fit. Only "as a race" was added there.

**S2**, body, `Tradeoffs`:
> That is not true of `test-logs`: what a failed archive did not save stays out of `qa-logs` (the whole attempt when the run's own save failed, a planted tier's scored results when a later save failed) until its `test-logs` run is re-run or `archive-ci-run.sh` is run by hand.

**S3**, `docs/quality/README.md:36-39`:
> When the tip or `review.md` cannot be read (no such file, an error, a rate limit), it goes on as before: it reads the rest from GitHub, and ends with exit 1, saving nothing, when that read fails too; otherwise `save-log.sh` decides.

**S4**, body, `What changed`:
> `docs/quality/README.md`: the post-push fetch's own waits; an exit-1 row that names every check that ends `save-log.sh` with 1; what `archive-review.sh` answers.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

