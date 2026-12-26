# Item 5: what the change adds to the qa-log job on main

- qa-log.yml: one step runs `archive-pr.sh $(gh pr list ... select(. >= 11))`, then `qa-log.mjs`, then the
  save of qa-log.md; `timeout-minutes: 15` for the job; concurrency group `qa-log`, no cancel.
- Last run on main (51876428735, d4007533): archive step 01:18:05-01:20:56 (171 s), `archive-pr: 0 saved,
  209 kept already, 0 withheld, 0 skipped`. Kept reviews cost one review-list call per PR; nothing new there.
- Per review that is built: gh invocations counted by a wrapper in item 4: #104 54 for 2 reviews (21 runs),
  #99 75 for 3 (29 runs), #102 106 for 4 (42 runs): 5 fixed calls per review plus 2 per run
  (`run view --json`, `run view --log`). From gh's source, `--json ... jobs` is 2 requests and `--log` 3
  (run, jobs, the zip by redirect), so about 5 + 5 x runs requests: 55-65 for the 9-12 runs a reviewed commit has.
- What this pull request adds:
  - 2 requests (`commits/qa-logs`, `contents/.../review.md`) when save-log.sh does not print `saved:`.
  - Runs past 20: none of the 17 reviewed commits of #95-#104 has more than 12; one archived review commit
    ever had more than 20 (49e8558: 22, of them 14 review-verdict runs). So the extra list length costs
    nothing measurable for reviews; main's own commits (78c379bf 73, 0a62b9f0 78) are not reviewed commits.
  - Reviews that used to be saved short (a failed list, a failed log read) now fail and are retried at every
    merge. One that fails for good (a cancelled pr-guards run with a job that never started, on gh 2.107;
    a log deleted by hand that GitHub answers with 404) costs, at every merge: 5 calls, the run list, and
    for each run before the bad one `--json` and `--log` (a full zip download each), then the bad one.
    On 0461caf the cancelled run 51661854609 is first in the list (newest first), so about 12 requests and
    an 8 KB zip; on a commit where it comes last, about 55-65 requests and every zip.
  - It prints, at every merge, `::warning::archive-pr: review <id> on #<n> skipped (exit 1), tried again on
    the next run: archive-review: the log of run 51661854609 could not be read (log not found:
    159692814938); nothing was saved`. Nothing in the README or the job says what a person does then.
- Rate limit: GITHUB_TOKEN allows 1,000 requests an hour per repository. A merge costs ~95 review lists +
  the tree + qa-log.mjs + eval-trend; each forever-skipped review adds 12-65. Not near the limit with a
  few such reviews and a few merges an hour; each one adds for good.
- Time: built reviews took 107, 82 and 79 s each on codebox at load 12-19 (item 4, gitleaks included).
  Several new reviews at one merge can still reach the 15-minute limit (as on main); a forever-skipped
  review adds seconds per merge.

# Item 6: the new error lines

- archive-review.sh:64 prints `archive-review: the log of run <id> could not be read (<first line of gh's
  stderr>); nothing was saved`. On main that stderr went to /dev/null. Where it ends up:
  - by hand: the reviewer's terminal (and any log they save of it);
  - in the qa-log job: archive-pr.sh captures it in its temp log and, on a skip, prints
    `::warning::... $(tail -n 3 "$log" | tr '\n' ' ' | cut -c1-300)`: the public job log and an annotation.
    withheld.txt (exit 3 only) keeps only `RuleID|File|Line|Fingerprint|save-log:` lines, so never this one.
- What gh's first line can hold (gh 2.107 and go-gh v2.17.1 source):
  `failed to get run log: HTTP <code>: <message> (<request URL>)`, where the request URL is the last one after
  redirects (go-gh `HandleHTTPError`: `RequestURL: resp.Request.URL`). The logs endpoint answers with a
  redirect to storage, so an error status from storage (anything but 404) or a network error during the
  download (`Get "<url>": ...`) prints that signed URL, query included. Not tried live: the redirect needs
  a token (anonymous `GET .../actions/runs/51884568879/logs`: 403), and no storage error happened.
  - It is a read link to a log of this public repository, short-lived; no token (gh never prints its token;
    the job's token is also masked by Actions), nothing of a private repository (the scripts read only
    GITHUB_REPOSITORY, here the public one).
  - In the job the 300-character cut falls inside the URL: the message before the URL is about 90-220
    characters, so the query is usually cut off; not guaranteed.
- archive-review.sh:74 and :57-58 print no text of gh's or save-log.sh's own. A failing run list's own stderr
  reaches the log as before (main did not redirect it either).
- A failing `tee` (CodeRabbit's inline comment): stand-in tee exiting 1 with save-log.sh exiting 3:
  archive-review.sh exit 1, archive-pr.sh `skipped (exit 1)`, not withheld (02d-tee-fails.txt).
