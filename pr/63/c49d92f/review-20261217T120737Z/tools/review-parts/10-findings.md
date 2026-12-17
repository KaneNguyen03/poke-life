## Blockers

None.

## Should fix

None.

## Notes

- **N1. About 46 s of the suite is the real back-off, slept through three times.** K4 (`scripts/qa/qa.test.sh:348`, about 20 s), L7 "every time" (`:384`, about 20 s) and L7 "twice" (`:383`, 6 s) each wait out `sleep $((try * 2))` (`scripts/qa/save-log.sh:242`). That accounts for most of the step from 3 m 7 s to 4 m 20 s in CI, and here a run now takes 6 to 7 minutes under load. `PATH` is trusted and the suite already puts stand-ins for `git`, `gh` and `gitleaks` there, so a stand-in `sleep` that returns at once in those three checks would keep what they pin and drop the wait. Ten minutes is still enough.
- **N2. Two of this round's lines survive their mutants.** R4 drops `GIT_ATTR_NOSYSTEM` (`scripts/qa/save-log.sh:99`). No check reads that variable, so here `strace` is its only evidence (`02-strace-n1.txt`). Pinning it needs no root: the S3 proxy check's stand-in `git` already writes the environment git gets at `init` to a file (`scripts/qa/qa.test.sh:398`), and one more `-e GIT_ATTR_NOSYSTEM=1` in that check's `grep` (`:401`) would turn R4 red. R3 makes the identical-folder rule (`:212`) hash the caller's folder instead of the copy the scan read. It survives because the suite's re-save (`scripts/qa/qa.test.sh:115`) uses a text-only folder, where the two are the same. It is live, and it fails closed: with a PNG in the folder, the head reports `saved:` on a re-run and R3 exits 1 with "other content" (`r3-live.txt`). Re-saving a folder with a binary in it, in that check, would pin "what the scan read". Neither line can publish anything.
- **N3. Last round's N2 stands, by the coordinator's decision.** The layers under `env -i` (`core.hooksPath`, `--no-verify`, replace refs off, the push by id, the protocol list) still have no check of their own. This round changes none of them.
