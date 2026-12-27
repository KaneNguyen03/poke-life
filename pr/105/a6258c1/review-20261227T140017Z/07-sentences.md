# Item 7: every sentence the two commits add or change

archive-review.sh:11-14
- "A run's log is the text of each file of its log zip (gh api .../actions/runs/<id>/logs), in the zip's order,
  each under a "==> <name> <==" line." True: five saved logs equal a fresh zip run through the same steps
  (02-b1.txt); probes: step files, job files, both, in zip order; directory entries are left out (they hold
  no text); a name is cut at a NUL byte by Python's zipfile and a name stored without the UTF-8 flag is
  decoded as cp437 (02-b1.txt, odd names).
- "When the runs cannot be listed, when there are 1000 or more, or when a run's log zip cannot be read, it
  saves nothing and exits 1": true. 404 (queued, in progress), a cut zip, an empty body, HTML, a corrupt
  member: exit 1, nothing saved.
- "a run whose zip GitHub no longer has (HTTP 410) is saved as "log expired"": true; the live answer is
  `gh: Server Error (HTTP 410)` (gh 2.45); gh 2.107 builds the same line (api.go:564-568, :696).

docs/quality/README.md:38-44
- "A run's log is the text of each file of the run's log zip, in the zip's order." True (as above).
- "When the reviews, the comments, the list of runs, or a run's details or log zip cannot be read, or the commit
  has 1000 runs or more, it saves nothing and ends with exit 1, or with gh's own status when a run's details
  cannot be read; a run whose zip GitHub no longer has (HTTP 410) is saved as `log expired`." True.

.claude/skills/review-pr/SKILL.md:195-196
- "Wait until every workflow run on the reviewed commit has ended (`gh run list --commit <sha>` shows none
  `in_progress` or `queued`): until then `archive-review.sh` saves nothing and exits 1." True: queued and
  in-progress runs answer 404 (live: 4 queued, 4 in progress, on public repositories) and the script exits 1.
  Enough for the archive: the only run a review starts on its own commit is review-verdict
  (pull_request_review); test-logs runs (workflow_run) carry main's commit; no workflow has an environment
  that would leave a run `waiting`. One gap (N-level): the review-verdict run of the review just posted
  appears about 3 s after the post (review 6514116745 at 11:31:19Z, run 51941510856 created 11:31:22Z); a
  look in those seconds shows nothing to wait for.

.claude/skills/review-pr/SKILL.md:204-205
- "`archive-review.sh` keeps the review, the PR comments and the log of every CI run on the reviewed commit,
  each read from the run's log zip, on `qa-logs`." True of the head (item 2: every run of the nine commits).
  Not true of main's archive-review.sh, which a reviewer runs until this merges (B1 of my first review).

qa.test.sh:565-567 (the existing stub comment, edited): "serves $STUB/api/<path with / as _, query dropped,
@<r> added for a ref=<r>> (through --jq when given), or prints that fixture's .fail to stderr and exits 1" -
true of qa.test.sh:575-579.

Body
- "No `gh run view --log` is left, so gh's version and its cache do not change what is saved": true
  (gh api --cache defaults to 0 in 2.45 api.go:241 and 2.107 :311; 2.107 writes a zip unchanged to a
  non-terminal, content.go:83-91).
- "A queued or running run answers 404 for its zip": true (live).
- "`python3` is on this host and on the runner": true (ubuntu-26.04 20261214.36 readme line 25: Python 3.14.4).
- "9 saved, 0 skipped, 92 run logs, 16,943,948 bytes. The 4 empty ones are skipped review-verdict runs": the
  same figures in my run.
- "#98: S1's run 51661854609 is saved, 22,037 bytes": the same bytes from its real zip in my probe.
- "CI: 25 jobs pass, qa-scripts 399/399": true (run 52049675101).
