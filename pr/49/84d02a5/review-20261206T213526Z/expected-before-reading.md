# What each run must do, written from the coordinator's rules before reading the code at 84d02a5

Rules (brief):
- R-A: a QA review that starts a run is always judged itself, against its own commit_id, head or not;
  when its commit is not the head, the ok line names both commits.
- R-B: a run started by another review judges the newest QA review on the head; it passes without
  judging only when the head has none.
- R-C: a claimed QA review (owner review opening "Independent QA") must have the exact QA line;
  a wrong first line fails.
- R-D: base without validator: no ok line anywhere; the coordinator checks by hand.
- Green means only: the starting QA review is valid on its own commit; or (other review) the newest
  QA review on the head is valid, or the head has none.

| Starting review \ head state | none | valid | invalid | valid then newer invalid | only QA on older commits |
| --- | --- | --- | --- | --- | --- |
| valid QA on head | (n/a: it is on head) 0 ok | 0 ok (itself) | (itself is valid; the other invalid is older) 0 ok | 0 ok if it is the newest; if a re-run and a newer invalid exists: 0 ok (judged itself, R-A) | 0 ok |
| invalid QA on head | 1 | 1 | 1 | 1 | 1 |
| valid QA on older commit | 0 "on <old>, not head <head>: ok" | same | same | same | same |
| invalid QA on older commit | 1 | 1 | 1 | 1 | 1 |
| non-QA review (empty reply) | 0, no ok line, "nothing judged" | 0 ok (names the head review) | 1 | 1 (newest is invalid) | 0, no ok line (head has none) |
| claimed QA, wrong first line ("Independent QA re-review") | 1 | 1 | 1 | 1 | 1 |

Edge cases to try:
- newest on head chosen by submitted_at, not id; pending (no submitted_at) ignored; dismissed?
- claimed: lower-case "independent qa review", leading blank line, leading BOM, leading spaces;
  owner comment that quotes "Independent QA review" mid-text must not be claimed.
- commit_id not 40 hex -> exit 2 -> red step.
- by-hand: --pr <n> --head <sha> (no --review) must never print ok for a review whose record names
  another commit, nor for a review not on that head.
- file mode + "compare commit_id with head": record.commit vs commit_id is NOT compared in file mode.
