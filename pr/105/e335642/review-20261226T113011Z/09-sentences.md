# Item 9: every sentence the diff adds or changes, against the scripts and my runs

archive-pr.sh:14-16 "any other failure, an exit 0 without a `saved:` or `url:` line included, is reported as
skipped and tried again on the next run. Exit 0 unless the list of reviews itself cannot be read."
- True. 02c-exit-statuses.txt: exit 0 with `nothing changed` and no folder -> `skipped (exit 1)` (archive-review
  turns it into 1); a stand-in archive-review exiting 0 without a line is qa.test.sh:747 (2 skipped, exit 0).

archive-review.sh:11-12 "When the runs cannot be listed, when there are 1000 or more, or when a run's log cannot be
read, it saves nothing and exits 1; a log GitHub no longer has (HTTP 410) is saved as "log expired"."
- Runs not listed, 1000 runs, a log read that gh fails: true (03b, 21 probes).
- "a run's log cannot be read": NOT true on gh 2.45 (the agents' host): gh prints nothing with exit 0 for a run whose
  zip GitHub serves job by job, and the script saves the log empty (04-compare.txt: 91 of 91; 03-gh-logs.md).
  True words: "when `gh run view --log` fails, it saves nothing and exits 1; a log that gh prints as empty is saved
  empty (gh 2.45 prints nothing for a run whose zip GitHub serves job by job)".
- 410: true on gh 2.45 (live, cli/cli run 30862477539) and by source on gh 2.107.

archive-review.sh:13-14 "When save-log.sh ends with exit 1, or with exit 0 and no `saved:` line, it asks qa-logs
again as above: a folder that now holds this review prints the `url:` line (exit 0); otherwise exit 1."
- True (02-races.txt: 15 `nothing changed` and 40 `other content` losers -> url:, exit 0; 02c: no folder, read
  failing, another review -> exit 1). "holds this review" means review.md's first line, as in the first look (N1).

docs/quality/README.md:38-40 "When the reviews, the comments, the list of runs, or a run's details or log cannot be
read, or the commit has 1000 runs or more, it ends with exit 1 and saves nothing; a log GitHub no longer has
(HTTP 410) is saved as `log expired`."
- "or log": not true on gh 2.45 (as above).
- "a run's details ... ends with exit 1": it ends with gh's own status (set -e, pipefail); 1 in my stub run.
  True words: "it ends with exit 1, or with gh's own status when a run's details cannot be read".

docs/quality/README.md:40-42 "Then it runs `save-log.sh`. When that ends with exit 1, or with exit 0 and no `saved:`
line, `archive-review.sh` reads `review.md` at the tip again: a folder that now holds this review prints the `url:`
line, exit 0; otherwise it exits 1."
- True (as for archive-review.sh:13-14).

docs/quality/README.md:50, exit 0, third column "archived; after `nothing changed`, skipped unless `qa-logs` holds
this review" - true (02-races.txt, 02c).
docs/quality/README.md:51, exit 1, third column "skipped, tried again on the next merge, unless `qa-logs` then holds
this review (archived)" - true (02-races.txt other bytes: 40 of 40 counted saved; 02c: exit 1 with no folder -> skipped).

Body:
- "`78c379bf` has 73 and `0a62b9f0` has 78": true (73 and 78 with --limit 1000; 20 and 20 by default).
- "Every archive now holds every run of its commit (up to 999), not the latest 20": a run-<id>.log per run, yes;
  on gh 2.45 those logs are empty for runs GitHub serves job by job (B1).
- "7 saved, each with every run of its commit (9 to 12), none expired": counts files (their
  real/run-log-counts.txt), not bytes.
- "Red on `main`'s two scripts: 9 of the 10 new checks fail": true (main 2/11 in 07-mutants.txt).
- "Each new check undone alone (8 versions): each fails its own test": true (07-mutants.txt).
- "CI: 25 jobs pass, `qa-scripts` 394/394": true (10-hygiene.txt).
