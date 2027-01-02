# Quality: test logs, QA log and datasets

What was tested, on which commit, with what result, kept for the life of the project.

| Document | What it holds |
| --- | --- |
| [QA log](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md) | One row per PR: verdict, reviewed commit, every review, the `qa-review` status, CI runs, kept logs. Generated from GitHub on every merge; this is the only copy |

## Where logs live

Everything that records a test result goes to the `qa-logs` branch, an orphan branch that only
grows. It is **protected** (set by the coordinator on 2026-11-29): no force pushes, no deletions,
enforced for admins, and no required pull request or checks, so the scripts below can push to it.
A link to a folder at a commit stays valid. The branch shares no history with `main`, so `main`
stays clean. Browse it at <https://github.com/KaneNguyen03/poke-life/tree/qa-logs>.

| Folder | What | Written by |
| --- | --- | --- |
| `ci/<YYYY-MM-DD>/<workflow>-<run-id>-<attempt>-<sha7>/` | One attempt of one run of a workflow that runs tests (`CI`, `docs`, `agent-guard`, `pr-guards`, `planted-defects`, `defect-register`, `qa-scripts`): `meta.json` (commit, event, PRs, job conclusions), the reports its jobs uploaded (JUnit XML, `coverage-summary.json`, planted-defect `results.*`), `summary.md`, `failed-jobs.log` when a job failed, and `dropped.txt` recording each uploaded file not kept (name, size, sha256, link to its artifact). A re-run is a new attempt and gets its own folder | `.github/workflows/test-logs.yml` after every run of those workflows, through `scripts/qa/archive-ci-run.sh <run-id> <attempt>` |
| `ci/<YYYY-MM-DD>/<run-id>-<sha7>/` | The same, archived before attempts were kept (the backfill of #12 to #14) | by hand |
| `pr/<n>/<sha7>/review-<UTC>/` | One QA review: `review.md` (ending in its [verdict record](#the-verdict-record) and verdict line, for a review posted after the record was required), the PR comments since the previous review (`comments.md`), `ci-runs.txt` and the full log of every workflow run on the reviewed commit (a log over GitHub's limit for one file is left out, below) | `.github/workflows/qa-log.yml` on every merge to `main` (`scripts/qa/archive-pr.sh`, which keeps every review not kept yet), and the reviewer (`scripts/qa/archive-review.sh <pr> <review-id>`) |
| `pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC>.md` | The record of one rebuild of that review's empty run logs: when, by which commit of the script, from what, and one line per run asked ([Run logs saved empty](#run-logs-saved-empty)) | `scripts/qa/rebuild-run-logs.sh`, in the same commit as the logs it fills |
| `pr/<n>/<sha7>/live-<UTC>/`, `fix-<UTC>/`, `build-<UTC>/` | A live-scenario run, the author's evidence | the builder or reviewer, with `scripts/qa/save-log.sh`. The skills that tell them to are on `main` since #22 |
| `evals/<name>/<UTC>/` | One evaluation run: planted defects, review cases, skill trials, the agent guard's live check. `evals/planted-<tier>/<UTC start>-<run-id>-<attempt>-<sha7>/` holds one scored `results.json` per tier of a planted-defects run ([Scored eval results](#scored-eval-results)). `evals/review/<UTC>/` holds one review-eval run: one folder per case (prompt, transcript, review, cost) and the run's scored `results.json` | `planted-<tier>`: `.github/workflows/test-logs.yml`, through `scripts/qa/archive-ci-run.sh`, after the run's `ci/` folder. Every other eval folder: the evaluation runners, by hand |
| `qa-log.md` | The QA log, regenerated from GitHub on every merge to `main` | `.github/workflows/qa-log.yml` (`scripts/qa/qa-log.mjs`) |
| `evals/review/trend.md` | The review eval's trend page: Blocker recall and false Blockers of each review-eval run, newest first, marked `STALE` when a watched file changed since the newest run ([Scored eval results](#scored-eval-results)) | `node scripts/qa/eval-trend.mjs --save`: the agent right after it saved a review run, and `.github/workflows/qa-log.yml` on every merge to `main`, after the QA log |

`archive-review.sh` writes a `scope=` value after `?`, `&` or `;` as `scope=masked` in every file it
saves: CodeRabbit's links carry one shaped like a token, which the secret scan does not flag. A log
of `gh pr checks` carries the same value in CodeRabbit's check link, so redact it before you save
the log.

Once it has read the review from GitHub, `archive-review.sh` reads `review.md` in the review's
folder at the tip of `qa-logs`. When its first line is `# Review <id> on #<n>` for this review, the
review is archived already: it saves nothing and prints one line, `url: <permanent link> (review
<id> on #<n> is archived already)`, with exit 0. When `review.md` is there with any other first
line, the folder holds another review: it saves nothing and exits 1. When the tip or `review.md`
cannot be read (no such file, an error, a rate limit), it goes on as before and reads the rest from
GitHub. A run's log is the text of each file of the run's log zip, in the zip's order. When the
reviews, the comments, the list of runs, or a run's details or log zip cannot be read, or the commit
has 1000 runs or more, it saves nothing and ends with exit 1, or with gh's own status when a run's
details cannot be read; a run whose zip GitHub no longer has (HTTP 410) is saved as `log expired`.
A log that would be saved as more than 104,857,600 bytes, the 100 MiB above which
[GitHub blocks a file](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github),
is left out: its `run-<id>.log` holds one line instead, with the run, the size and the limit, and the
review is saved as any other. Then it runs `save-log.sh`, whose own exit code decides the outcome:
what `save-log.sh` prints is printed when it ends, all on stdout (a script killed before the save ends
shows none of it), and when that cannot be written, a line on stderr says so and the exit code stays.
When `save-log.sh` ends with exit 1, or with exit 0 and no `saved:` line, `archive-review.sh` reads
`review.md` at the tip again: a folder that now holds this review prints the `url:` line, exit 0;
otherwise it exits 1. `archive-review.sh` reads each run's log through `scripts/qa/run-log.sh`,
which `rebuild-run-logs.sh` uses too.

Limits of the archive:

- Two reviews of one commit submitted in the same second share one folder, and the second is never
  archived: `archive-review.sh` exits 1 for it (the folder holds another review), and
  `archive-pr.sh` counts it `kept already` when the tree of `qa-logs` it read shows the folder, else
  skips it.
- A folder is taken as kept by its path (`archive-pr.sh`) or by the first line of its `review.md`
  (`archive-review.sh`), whatever else it holds. One saved short stays short:
  `pr/69/49e8558/review-20261219T090755Z` holds 20 of its commit's 22 run logs, and
  `rebuild-run-logs.sh` adds no missing file.
- When a run's log cannot be read, the error line quotes the first line of gh's message. By gh's
  source, when the download GitHub redirects to fails, that line can hold the file's short-lived
  signed address (a log of this public repository). Not seen live.
- Only HTTP 410 is saved as `log expired`. If GitHub answers 404 for a log deleted by hand (not
  tried), that review is skipped on every run.
- `run-log.sh` holds a file of the log zip in memory twice, or three times when it does not end with
  a newline: #105's review measured 648 MB at peak for one of 256 MiB.
- Nothing bounds the time one review may take in the `qa-log` job (15 minutes in all), and a review
  that fails for good is read again, up to the run that fails, at every merge.
- Only `archive-review.sh` leaves out a log over GitHub's limit for one file. `save-log.sh` run by
  hand, or by `rebuild-run-logs.sh`, still pushes one, and GitHub refuses the push.
- `save-log.sh` does not bound a fetch or a push that never returns: only the limit of the job it
  runs in ends it, and by hand nothing does.

### Run logs saved empty

Before `f57034a8` (#105, 27 December 2026), `archive-review.sh` read a run's log with
`gh run view --log`. The `gh` 2.45 on codebox, where reviewers archive, prints nothing with exit 0
for a log zip of job files, and the script saved that as an empty `run-<id>.log`. On 28 December
2026, 730 of the 1,673 run logs in review folders were empty, in 124 folders; 719 of them, in 122
folders, were there when the first review of #105 counted them. An empty run log saved since
`f57034a8` is a run whose log zip holds no file (a skipped run), and is right.

`scripts/qa/rebuild-run-logs.sh [--dry-run] (--all | <review folder> ...)` fills them. For each
empty `run-<id>.log` it asks GitHub once, by what GitHub answers:

- **filled**: the log zip holds files. The log is read, made text and masked by `run-log.sh` as
  `archive-review.sh` reads one today, and scanned by `save-log.sh` as any log.
- **expired**: the log zip answers HTTP 410; GitHub keeps a log for 90 days. It stays empty.
- **never had a log**: the zip holds no file. It stays empty, which is right.
- **withheld**: the secret scan flags it. It stays empty.
- **failed**, with why: GitHub lists no such run on the reviewed commit, the run is not completed
  or was re-run after the folder was saved (its log is not the one the folder missed), or its log
  cannot be read. It stays empty, and the next rebuild asks again.

A folder's filled logs and its record, `pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC>.md`, land in one
commit through `save-log.sh` with `QA_LOGS_FILL=pr/<n>/<sha7>`. That mode fills only a run log of 0
bytes, adds only a new record beside a review folder that exists, and checks before the push that
the commit changes nothing else. No other file of a review folder changes, and none is added. A
rebuilt folder is found with
`git ls-tree -r --name-only qa-logs | grep -E '^pr/[0-9]+/[0-9a-f]{7}/review-[0-9TZ]+\.rebuild-'`; its record
says when it was rebuilt, from what, and why each log that is still empty could not be filled. A
run recorded as expired, never had a log or withheld is never asked again; a folder with nothing
left to ask is left as it is. A folder whose runs all failed is not saved, and a run that stops (a
second rate-limit refusal, three failed requests in a row, a kill) leaves the folder it was reading
untouched. Requests go one at a time, at least 1 s apart, and the run pauses until the reset once
2,000 or fewer requests are left of the account's allowance; the header of the script has the rules.

Its limits:

- A run killed outright (SIGKILL) leaves its temporary folder: a bare clone of `qa-logs` (about
  46 MB) and, when killed in a save, that save's checkout (about 440 MB). Remove it by hand.
- A run re-run after its folder was saved stays empty: `pr/76/4153e81`, run 50539844264. Every
  `--all` asks that folder's list again (one request) and exits 1 for it.
- A log that holds the value of a token from the environment makes `save-log.sh` refuse the folder
  without naming the file: the whole folder is not saved, and every run asks it again. Nothing is
  published.
- `--all` also takes a folder saved since #105 whose only empty log is a skipped run's, and commits
  one `never had a log` record for it.
- Two rebuilds at once are not safe: one can add a record that contradicts the other's fill. Run
  one at a time.
- A commit with more than 100 runs fails its folder: the list of runs is read as one page.
- The rebuild reads `qa-logs` and the runs of the repository it names (`GITHUB_REPOSITORY`, else
  `KaneNguyen03/poke-life`), while `save-log.sh` pushes to `GITHUB_REPOSITORY`, else the
  checkout's `origin`: they must be the same repository.

`scripts/qa/save-log.sh <dir> <path>` is the only writer. It keeps the text files of a folder
and leaves out every other file, recording each one in `<path>/not-kept.txt` with its reason,
name, size and sha256 (below). Its exit codes:

| Exit | Meaning | What `archive-pr.sh` does with a review |
| --- | --- | --- |
| 0 | Saved (it prints `not kept: <n>` when files were left out), also when the folder is in `qa-logs` already, byte for byte as scanned; or nothing changed | archived; after `nothing changed`, skipped unless `qa-logs` holds this review |
| 1 | Try again later or fix the call: `QA_LOGS_RACE_MS` is not three whole numbers of at most nine digits without leading zeros, one space apart, gitleaks, `iconv`, `node` or `timeout` is not installed, `not-text-exit` cannot be read, a file cannot be read or copied for the scan, a file cannot be checked for text, gitleaks does not finish in 120 s or ends with an exit other than 0 or 1, the secret scan's report cannot be checked, a scan copy of a file cannot be made, the folder exists already with other content (also when another save landed it, whole or in part, while this one lost a race), the push failed for a reason other than a race, a push lost a race and no retry begun within 240 s landed, the remote could not be asked after the push, or its `qa-logs` does not hold the pushed commit afterwards | skipped, tried again on the next merge, unless `qa-logs` then holds this review (archived) |
| 2 | A path outside the layout (refused before `QA_LOGS_RACE_MS` is judged), a folder given as `evals/review/trend.md`, `QA_LOGS_REPLACE` on anything but `qa-log.md` or `evals/review/trend.md`, each replacing itself, or `QA_LOGS_FILL` on anything but the `pr/<n>/<sha7>` path given, or with a file that is not a run log or a record | skipped |
| 3 | Content that may not be kept: gitleaks finds a secret in a kept file, the file names, or the commit message and its author, or does not report one of them as read to its end; the commit read back before the push is not what the scan read; a file holds the value of a token from the environment; or a single-file source is not text | `withheld.txt`, for good |

A binary left out is not exit 3: the text of the folder is kept and the binary is recorded.
A refusal prints each finding's rule, file and line from the scan's report, and nothing of the
line, so a refused secret never reaches a public Actions log. Only `qa-log.md` and `evals/review/trend.md` are ever
replaced, each by itself (`QA_LOGS_REPLACE=qa-log.md`, `QA_LOGS_REPLACE=evals/review/trend.md`), and a run log of 0 bytes
is filled once (`QA_LOGS_FILL`, above; a fill that is not text is exit 3, and one whose run log is not empty or whose record exists is exit 1). Two saves at once to two paths both land
(it retries on the new tip). Self-test: `bash scripts/qa/qa.test.sh` (workflow `qa-scripts`),
with a stub `gh` for the scripts that read GitHub. In the names of its checks, the labels M1
to M9, and S1, S3 and S4 above the trend step's check, are those of
[review 6103310703](https://github.com/KaneNguyen03/poke-life/pull/18#pullrequestreview-6103310703).

**What its check of a save's deadline does not see.** The racing saves run on a stand-in clock that
moves only when the save reads `date +%s%3N` or calls `sleep`. Real time the save spends outside
those two (a wait after its deadline message, or a longer wait than it prints, made without `sleep`)
is seen by no check. A deadline taken before the secret scan passes too, so the save gives up early
by the scan's time. One taken at the first retry does not: the racing remote's hook needs a reading
of the clock from before the first push.

**What `qa.test.sh` prints when a test fails.** `ran` prints the failing file's output. It masks
the raw forms of tailnet-range addresses, `.ts.net` host names and report-server links that its
checks pin, then runs the log
guard's own rules (`scripts/qa/gitleaks-logs.toml`, with `save-log.sh`'s flags) over the text and
prints `<line held back by the log guard: <rule>>` in place of each line they flag. If gitleaks is
missing, fails or does not finish, it prints one line saying so and none of the output. It holds
back the raw forms and the percent, base64, hex and `\u` encodings that `qa.test.sh` pins, but in
output longer than one of the scanner's chunks (about 125,000 bytes with no blank line) an encoded
form that happens to fall across a cut prints whole, crafted or not. It is not a sanitizer:
gitleaks' verdict on a text moves with what surrounds it, so output built around three of its
mechanisms can print whole:

- it reads a file in chunks of 100,000 bytes, extended to the next blank line or by at most
  25,000 bytes, and does not see a match across a cut;
- it skips a file whose first chunk carries a binary file signature, some of them at fixed offsets;
- it tries a rule only on a chunk that holds one of that rule's keywords.

`save-log.sh` scans the saved log with the same scanner and rules, and refuses a file gitleaks
skips (below), so a log built around a signature no longer reaches `qa-logs`. Text built around a
chunk cut or a keyword can still pass it. So neither the public CI log of `qa-scripts` nor
`qa-logs` is guaranteed to refuse such text. A
tailnet IPv6 address is matched as its prefix and every hex digit and colon after it, so a port
directly after it is refused and masked with it, as one placeholder.

## Scratch folders and throwaway clones

Agents share this host and its `/tmp`, so a review, a build's clean verification, a fix round's
re-run and a live scenario make their folders and clones only with `scripts/qa/scratch.sh`, and
remove them only with it. `scratch.sh new <ref>` makes a folder with `mktemp -d`, marks it as its
own, clones the repository at `<ref>` and merges `origin/main` into the clone, so the checks run on
what would land and `npm run dev:env` and `npm run db:destroy` exist even on a head older than #24.
A head that does not merge cleanly is left to its author: the script removes what it made and says
so. `--no-merge` keeps the bare head for a check about the head alone; `new` without a ref makes an
empty folder (a live scenario's log). It prints the folder and clone paths for later commands.
`scratch.sh clean <folder>` runs `npm run db:destroy` in each clone in the folder that has that
script (only that clone's container and volume; a clone without it started no database of its own
and is named as such), then removes that one folder. It refuses a relative path, a pattern and any
folder without its marker, and keeps the folder when `db:destroy` fails. Self-test:
`scripts/qa/scratch.test.sh`, run by `qa.test.sh`.

## What is kept, and for how long

### Only text is kept forever

`qa-logs` is never rewritten, so a secret committed there stays public for good. Only a file the
scan reads end to end is committed. `scripts/qa/is-text.sh` decides from the content of the
**whole file**, never from its name or a MIME type: a regular file (not a symlink) with no NUL
byte that is valid UTF-8 from its first byte to its last. A MIME list over-refuses honest text
(`file` 5.45 calls Markdown that quotes `import { x } from "y"` `application/javascript`) and
reads only the first MiB; the whole-file check refuses every binary form tried (PNG, JPEG, zip at
any depth, a zip appended to a PNG, a compressed PNG text chunk, a compressed token after the
first MiB, UTF-16, Latin-1).

Every kept file, the list of file names and `not-kept.txt` are scanned by gitleaks, each file
under a neutral name, because gitleaks skips paths it takes for binaries (`*.png`, `*.gif`,
`*.svg`, `package-lock.json`, `node_modules/` and more, in any case): text named `notes.gif` is
scanned like any other. `gitleaks:allow` comments are ignored. A run log (`run-<id>.log`,
`failed-jobs.log`) keeps its name for the first of the two relaxations in
`scripts/qa/gitleaks-logs.toml`. The second, its last `[[allowlists]]` entry, allows the
`JWT_SECRET` fixture of `config.test.ts` by its exact value in any log, also behind the `=` that
gitleaks reads into the assignment (up to five quote, space or `=` characters after it: three `=`
in `KEY: '…'`): a made-up value the repository itself publishes, which #81's first review-eval run
found in two transcripts.
The archive scripts write run logs as text (NUL bytes and invalid UTF-8 removed), so a 5 MB cut
through a character, or a test that printed a binary byte, does not cost the log.

The commit message is scanned too, with the author and committer git will record. Each scan copy
ends with a blank line and a read mark, `save-log-read-mark-` and 16 hex digits drawn for each
save, which a rule of `gitleaks-logs.toml` matches (the rule matches neither its own id nor its
regex text), and the save is refused (exit 3) when the report has no such mark on a copy's last
line; a report that cannot be checked stops it with exit 1, to try again, and so does a copy that
cannot be made, even beside a found secret, or a gitleaks that does not finish in 120 s or ends
with an exit other than 0 or 1. The blank line keeps a chunk cut out of the mark. The refusal names
each such file, or "the list of file names", says that the scan did not report it as read to its
end, also beside a secret found in another file, and prints none of its content. That refuses what
gitleaks skips by content, text whose first bytes carry a binary file signature (`%PDF`, `MZ`,
`PK`, `ustar` at byte 257 and more), and a file it does not read to its end for any other reason.
No file name is printed before the list of file names is read clean: until then a refusal says what
failed without the name, and when the list was not read or holds a finding, the printed findings
name each file by its scan copy (`2/file.txt`). gitleaks runs inside the scan folder, so neither
the path of the temporary folder (a `TMPDIR` under `node_modules/` hid every file) nor a
`.gitleaksignore` in the caller's folder hides a file or a finding.
After `git commit` and before the push, the commit is read back: its tree must be its parent's plus
exactly the files the scan copies were made from, byte for byte (`git hash-object --no-filters`),
its message the scanned message, and its author and committer the scanned identity. It is read by
its id from the commit object itself (`git cat-file`), which a graft does not change, with replace
refs off, and its parent must be the tip of `qa-logs` it was made on. Any difference, whatever made
it (a `.gitattributes` or `.gitignore` in the saved folder), refuses the push (exit 3) and names
what differs, printing none of it. The push names that commit by its id; the script then fetches
`qa-logs`, up to five times, 2, 4, 6 and 8 s apart, and prints `saved:` only when the remote holds
the commit, at its tip or under a save that landed after it. When the remote cannot be asked, or does
not hold the commit, it exits 1 and says which. A folder that is in `qa-logs` already, byte for byte
as scanned, is reported as saved, so a save whose outcome was unknown can be run again; other
content there is refused and never overwritten.

Every git call of the temporary repository starts from an empty environment (`env -i`) and gets
only what the script names: `PATH`; the scanned author and committer (`GIT_AUTHOR_NAME` and
`GIT_AUTHOR_EMAIL`, else the checkout's `user.name` and `user.email`, and `GIT_COMMITTER_NAME` and
`GIT_COMMITTER_EMAIL` when set); no global or system configuration, no system attributes
(`GIT_ATTR_NOSYSTEM`) and no template; replace refs
off; the `file`, `http` and `https` transports only; no terminal prompt; the proxy variables
`http_proxy`, `https_proxy`, `HTTPS_PROXY`, `all_proxy`, `ALL_PROXY`, `no_proxy` and `NO_PROXY` and
git's CA variables `GIT_SSL_CAINFO` and `GIT_SSL_CAPATH` when set; and, outside GitHub Actions, what
`gh auth git-credential` needs to find the login: `GH_CONFIG_DIR` (from `GH_CONFIG_DIR`,
`XDG_CONFIG_HOME` or `HOME`, as gh reads them), and `GH_TOKEN` and `GITHUB_TOKEN` when set. A gh
login kept only in a keyring that needs a session variable to reach, such as a non-default
`DBUS_SESSION_BUS_ADDRESS`, is not found: on such a machine, export `GH_TOKEN` (`gh auth token`
prints it) for the save. Hooks are
also off on each call (`core.hooksPath`, and `--no-verify` on the commit and the push). So git reads
no hook, configuration, helper program (`GIT_EXEC_PATH`, `GIT_SSH_COMMAND`), object store or date of
the caller's environment, and a `core.autocrlf` or an ignore rule in the caller's configuration, in
a file or in `GIT_CONFIG_*`, does not refuse an honest log. A machine that needs a proxy or its own
CA to reach GitHub gives it through those variables: `http.proxy`, `http.sslCAInfo` and every other
setting in git's global or system configuration are not read, and `GIT_SSL_NO_VERIFY` is not
passed, since without verification the bytes could change on the way.

This gate is for a secret that reaches a log by accident. It does not stop an agent that sets out
to publish one, which can push to `qa-logs` without the script. So the save trusts the caller's
process, and with it everything that runs inside the script: the programs `PATH` resolves (git,
gitleaks, node, gh, `env` and the coreutils); the shell's own start-up, `BASH_ENV` and exported
shell functions, which can stand in for `env` or `git`; `NODE_OPTIONS` for the scan check; and the
loader (`LD_PRELOAD`) for every program the script starts.

Two gaps remain that a real token can fall into by accident, and the scan does not promise to
refuse either. The likelier is a chunk cut (above): a 40-character token in a log with no blank
line is split by one about once in 3,200 times. The other is gitleaks' default allowlist,
`(?i)^true|false|null$` and its stop words, which pass a value that starts with `true`, holds
`false` or `abcdefghijklmnopqrstuvwxyz`, or ends with `null`: about once in 280,000 to 1.3 million
times for a random provider token, but every time for a host named `true…`. Nor does it promise to
refuse a value whose rule's keyword falls in another chunk, an entropy match in a run log (the
first relaxation), the `JWT_SECRET` fixture of `config.test.ts` (the second), or anything no rule
describes.

| Record | Kept |
| --- | --- |
| Test results and logs: JUnit XML, coverage summaries (`coverage-summary.json`), planted-defect `results.json` / `results.md`, `meta.json`, `summary.md`, failed-job logs, run logs | Forever, in `qa-logs` |
| Reviews (with the full logs of the runs on the reviewed commit), the text of live-scenario and evaluation runs | Forever, in `qa-logs` |
| The QA log | Forever, in `qa-logs` (each regeneration is a commit) |
| Screenshots, browser traces, videos, any binary | 90 days, as CI artifacts. Their record (name, size, sha256, link to the artifact) is kept forever in the run's `dropped.txt`. A binary in a hand-saved folder is not kept anywhere by these scripts; its record (name, size, sha256) is kept forever in that folder's `not-kept.txt` |
| Full HTML coverage, logs of passing jobs | 90 days, as CI artifacts and GitHub's run logs |

**What an uploaded artifact may put in `qa-logs`.** A pull request controls what its CI run
uploads, and `qa-logs` never shrinks, so `scripts/qa/keep-reports.sh` copies only text files (by
content) named `*.xml` (JUnit), `coverage-summary.json`, `results.json` or `results.md`, each at
most 2 MB, 25 MB in all per attempt of each run (a PR can upload that on every push: bounded per
run, not overall). Every other file (not text, another name, over a limit) is not copied: it is one
line in that run's `dropped.txt` with the reason, its path, size, sha256 and a link to its artifact
(`https://github.com/<repo>/actions/runs/<run>/artifacts/<id>`, or the run's page when the artifact
is not named). Plan PR 11 uploads its JUnit report and the traces and screenshots of failed tests
in an artifact: the report is kept forever, the traces and screenshots for 90 days, and the
checksum proves later that a copy someone kept is the file the run made.

GitHub deletes runs, their logs and artifacts after 90 days in a public repository (see the
[agent pipeline](../process/agent-pipeline.md#what-is-kept-and-for-how-long)).

## Scored eval results

Each eval run gets one `results.json` in its own folder under `evals/` on `qa-logs`, in one
format, `schema: 1`, scored the same way every time. `scripts/qa/eval-results.mjs` scores the
planted-defect runs and holds the format's check; `scripts/qa/eval-results.test.mjs` tests both
(run by `qa.test.sh`, job `qa-scripts`).

**Planted defects.** After `archive-ci-run.sh` has saved a `planted-defects` run's `ci/` folder, it
runs `node scripts/qa/eval-results.mjs <run-dir> <ci-path> <evals-dir>`, which prints each folder it
writes, and saves each with `save-log.sh`. One tier is one suite: the artifact `planted-defects`
gives `planted-pr`, `planted-defects-v1` gives `planted-v1`, `planted-defects-db` gives
`planted-db`. The folder is `evals/planted-<tier>/<UTC start>-<run-id>-<attempt>-<sha7>/`, where
`<UTC start>` is the run's start without `-` and `:` (`20261203T101500Z`). A tier with no file
gives no folder; a run with none, and every other workflow, gives none and exits 0. Any other
`results.json` is ignored. **Never save a `planted-*` folder by hand**: the archive job is their
only writer. The older folders `planted-defects`, `review-eval` and `skill-trials` stay as they are.

**Review cases.** `evals/review/cases/` holds pull requests with known defects, each with the
findings a correct review must report ([Review cases](../../evals/review/README.md)).
`node evals/review/score.mjs <reviews-dir> --store <dir> --model <id> --prompt <file>` reads the
verdict record of each review, scores every case, and writes one `results.json` in `<dir>`: suite
`review`, the server shape (`event` `manual`, the evaluated branch as `ref`), `metrics` with the
Blocker recall and the false Blockers, and `subject` with the model and the blob ids of the review
skill, the prompt, each case file and the runner. `--allure-report` adds `allure_report`. An
`--allure-report` value outside the format, a case with no review, a case whose session left an
`exit.txt`, a session whose `meta.json` names another model, skill, prompt, runner or case file
than the subject, or a probe, or an entry of `<reviews-dir>` that is not a case's review stores
nothing.
`evals/review/run-case.sh <case> <store>` runs one reviewer session on one case, in a container,
and writes `<store>/<case>/`; an agent on the server runs every case, scores the store in place and
saves it as `evals/review/<UTC>/` (how, and what it costs: [Review cases](../../evals/review/README.md)).

**The review trend page.** `node scripts/qa/eval-trend.mjs` reads every
`evals/review/*/results.json` at the tip of `qa-logs` and builds `evals/review/trend.md`: one row per
review run, newest first, with its start, commit, model, cases passed, Blocker recall, false
Blockers and `allure_report`. A file that fails the check of a review run gets no row and is listed
below the table. A run gets **DROP** when its Blocker recall is below, or its count of false
Blockers above, the run before it, and when it has no case. The page says **STALE** when the review
skill, `evals/review/prompt.md`, a file under `evals/review/cases/` or `evals/review/run-case.sh`
(which holds the model id) differs from the blob the newest run recorded, and still shows that run's
figures. It holds no time of its own, so the same runs give the same bytes and nothing is saved.
`--save` saves it with `QA_LOGS_REPLACE=evals/review/trend.md`; with no valid review run, or with
fewer rows than the page on `qa-logs`, it exits 1 and saves nothing. `--check` exits 1 when the page
is `STALE`, the newest run carries **DROP**, or a file fails the check. No job runs `--check`, and
nothing blocks a merge on it. Two callers save the page: the agent right after it saved a review
run, and `qa-log.yml` on every merge to `main`, which is what turns the published page `STALE`
after a merge changes a watched file. A run saved while that workflow rebuilds the page can be left
off it until the next rebuild; its folder is kept.
The row count is checked once, against the tip `--save` read, and `save-log.sh` replaces the page on
every retry without a second check: a retry can put an older page in place of a newer one, until a
later rebuild.

**The format.** Required in every file: `schema` (1), `suite` and every outcome `id` (`[a-z0-9-]+`),
`commit` (40 hex characters: the commit that was tested), `event` (`[a-z_]+`), `ref` (the branch),
`started` (UTC, `YYYY-MM-DDTHH:MM:SSZ`), `cases`, `passed`, `failed`, and `outcomes`, one
`{id, outcome, detail}` per case, where `outcome` is `passed` or `failed`. `cases` is the number of
outcomes, `passed` the number that passed, `failed` the rest. Two shapes:

- **A run GitHub Actions made**: `event` is the GitHub event name, and `run`, `attempt`,
  `pull_requests` and `source` (the `ci/` path of the raw file on `qa-logs`) are present. Every
  planted file has this shape. Its `commit` is the run's head (`meta.json` `sha`), never the merge
  commit the runner wrote; do not read "is this a pull request run" from `pull_requests`, since a
  push to `main` carries a number too.
- **A run on the server**: `event` is `manual`, `ref` is the branch that was evaluated, and `run`,
  `attempt`, `pull_requests` and `source` are absent.

Optional in both: `metrics` and `subject`, each a JSON object whose keys the check does not read,
and `allure_report`, present only when that same run was also uploaded to Allure, with the one
line the upload prints, `<project> report <n>`, matching `[a-z0-9-]+ report [0-9]+` from start to
end: no host, port or link. The planted files never have these three.

**What a writer must keep.** The check refuses a file that breaks any of these, so a run written
on the server meets them too:
- No key outside `schema`, `suite`, `commit`, `event`, `ref`, `started`, `cases`, `passed`,
  `failed`, `outcomes`, `run`, `attempt`, `pull_requests`, `source`, `metrics`, `subject` and
  `allure_report`. An outcome holds only `id`, `outcome` and `detail`. Inside `metrics` and
  `subject`, any key is allowed.
- `started` is exact to the second, `YYYY-MM-DDTHH:MM:SSZ`, with no fraction and with the `Z`:
  `new Date().toISOString().replace(/\.\d+Z$/, 'Z')`.
- `commit` is 40 lower-case hex characters.
- Outcome ids are distinct within a file.
- `detail` is a string.

**Counting.** A case is one distinct `id`, however many rows it has (a `CHANGED` case has two). It
passed when every row of that `id` is `CAUGHT`; `SURVIVED`, `FAILED_OTHERWISE`, `STALE`,
`BASELINE_FAILS`, `MISSING`, `CHANGED` and `NOT_REWRITTEN` fail it. Its `detail` is the distinct
results of its rows in row order joined by `+`, a space, and the first row's evidence or detail,
cut to 400 characters. A raw file with no rows is scored 0 of 0.

**Refusals.** A raw file is content a pull request controls. One with an `id` outside
`[a-z0-9-]+`, a `result` the runner never writes, or a `tier` other than the one its artifact name
fixes is refused: no eval folder for any tier of that run, and the archive exits 1. Its `ci/`
folder is saved before, so the raw file is kept. Evidence and detail text is never a reason to
refuse; it is stored as a JSON string, and whoever prints it escapes it.

**Trend and Allure.** The pass/fail trend of test runs is read in Allure, not on `qa-logs`; no page
here charts the planted suites (the review trend page holds only figures Allure does not hold), and nothing uploads them to Allure today. A scored file is matched with its Allure report by `commit` (an
Allure run name carries its first seven characters), or by `allure_report` when it has one. How a
report is opened: [Private Allure reports from codebox](#private-allure-reports-from-codebox).

## The verdict record

Every QA review carries a machine-readable copy of its verdict: one fenced `json` block after
`Not verified`, with only blank lines between it and the verdict line. The first line and the
last line stay where `qa-log.mjs` and `archive-pr.sh` read them. A `json` block earlier in the
review is evidence; the record is the last one. The review-pr skill shows an example.

**The format** (`scripts/qa/review-verdict.schema.json`). Only these keys, at the top level and in
a finding:
- `verdict`: `pass`, `pass with conditions` or `fail`, the same as the last line.
- `commit`: the full 40-character SHA reviewed, the same as in the first line.
- `findings`: one `{id, severity, title, evidence}` per finding. `severity` is `blocker`,
  `should-fix` or `note`; the id is `B<n>`, `S<n>` or `SF<n>`, or `N<n>` to match. `evidence` is a
  list of `{file, line}`, `{link}` (an `https` link to a log) or `{command, output}`; a blocker and
  a should-fix have at least one, a note may have none.
- `checklist`: `scope`, `tests_added`, `failing_first`, `no_comments`, `no_secrets`,
  `live_scenario` and `regression_case`, each `{result, reason}`, with `result` `pass`, `fail` or
  `n/a` and a reason. `scope`, `no_comments` and `no_secrets` are never `n/a`. A checklist key
  outside these seven is ignored, so a later key can be added while older bases still judge.
  `regression_case` may be missing only from a review of a pull request numbered below 81, those
  opened before the key: such a review may follow the older skill, and a push after the key reached
  `main` moves the pull request's base, so this validator judges it. File mode knows no pull
  request and always asks for the key.

**The rules** a schema cannot state: `pass` has no blocker and no checklist `fail`;
`pass with conditions` has a should-fix and no blocker; `fail` has a blocker. Ids are distinct.
A QA review with no record fails.

**The validator.** `node scripts/qa/review-verdict.mjs <review.md>` applies the schema and the
rules, and exits 0 with one `ok` line, 1 with one line per problem, or 2 when it cannot check.
Text from the review is printed only in code spans (`code()` from `qa-log.mjs`). The reviewer runs
it before posting (review-pr skill, step 6). Its tests: `scripts/qa/review-verdict.test.mjs`, run by
`qa.test.sh` (job `qa-scripts`), which also runs the workflow's own command against a stub `gh`.

**The workflow** `.github/workflows/review-verdict.yml` runs when a review is submitted. Its job
runs only for a review from the repository owner's account (`if:` on the reviewer's login, pinned
by `qa.test.sh`): anyone can review a public repository, and each run is archived by `test-logs`,
which skips a skipped run. It runs
`node scripts/qa/review-verdict.mjs --pr <n> --head <sha> --review <id>`, where `<id>` is the review
that started the run. A QA review that starts the run is judged itself; a run started by any other
review (a reply on a review thread included) judges the newest claimed QA review on the head. Either
way its `commit` is also checked against the review's `commit_id`. A claimed QA review is a review
from the owner's account whose text opens with exactly `Independent QA`, a reply that opens so
included; one that opens with whitespace, a byte-order mark or lower case is not. One that opens with
`Independent QA` but not with `Independent QA review` (such as `Independent QA re-review`) fails,
naming the words it must open with. Every run is kept under `ci/` on `qa-logs`.

The copy of `scripts/qa/` that judges is the base commit's, but the workflow file itself is the
pull request's: `pull_request_review` runs the workflow of the pull request's merge ref. So a pull
request that changes `.github/workflows/review-verdict.yml` can change how its own review is
checked. When the base commit has no validator, the job says so and passes: no review older than
the record is judged. When the base commit is not in the clone, the job fails.

**What a green run means**, once the base holds the validator, and nothing else: either the QA
review that was judged has a valid record (the run prints `review-verdict: review <id>: ok, ...`),
or the head has no QA review at all (the run says there is nothing to judge). A QA review that
starts a run is always judged itself, against its own `commit_id`, even when that commit is no
longer the head: its line then names both, `review <id>, on <sha7>, not head <sha7>: ok, ...`. A run
started by any other review judges the newest QA review on the head. A head with no QA review gets
no failing run, so the check is not required.

**The coordinator** sets `qa-review` on a head only when the newest `review-verdict` run on that
head whose job ran (a review from another account gives a skipped run, which does not count)
succeeded and printed `review <id>: ok` for the review whose verdict it reads. Its check by hand is
always `node scripts/qa/review-verdict.mjs --pr <n> --head <sha>`, where `<sha>` is the head it sets
`qa-review` on. That mode reads the posted review from GitHub and checks its record against its
first line, its `commit_id` and that head. File mode (`<review.md>`) is the reviewer's check of its
own file before posting, never the coordinator's. The coordinator checks by hand, with that
command, in two cases. On a pull request that changes `.github/workflows/review-verdict.yml`, it
uses `main`'s copy. When a pull request's base has no validator, no run prints an `ok` line: it uses
`main`'s copy for a pull request branched before the validator merged, and the pull request's own
copy for the pull request that adds it.

## A fix adds the case for its bug

Two datasets measure the harness, each with its README:

- [Planted defects](../../evals/planted/README.md) (`evals/planted/cases/`): known-bad changes,
  each with the check that must catch it, replayed by CI on every pull request.
- [Review cases](../../evals/review/README.md) (`evals/review/cases/`): pull requests with known
  defects and the findings a correct review reports, scored by a model run of the review skill.

**The rule.** A bug found after merge gets a planted case in the pull request that fixes it. The
case puts the bug back and must fail the fix's new test. `node evals/planted/add-case.mjs --pr
<the fix> --escaped "<where it was found>"`, run on the fixed tree with the bug put back, saves the
case only when it is `CAUGHT`, and `source.escaped` marks it, so escaped bugs can be counted. The
fix names the case's `case.json` and `defect.patch` under `## Scope`: the `fix` route of
`plan-scope` then allows both, and still refuses every other harness file
([CI guards](../../scripts/guards/README.md), "Who adds what"). The reviewer checks that the case
is there and `CAUGHT` in the pull request's own `planted-defects` run (checklist
`regression_case`, review-pr skill step 2); a fix with no case and no reason for none in its body
gets a Blocker. When a QA review let the bug through, a review case follows in a harness pull
request, never in the fix: a change to that dataset changes what a paid run is measured against.

**When the review eval runs again** (Kane, 4 December 2026): after a merge that changes the review
skill, `evals/review/prompt.md`, a review case or `evals/review/run-case.sh` (the model is a literal
in it). The trend page on `qa-logs` then says `STALE` and `node scripts/qa/eval-trend.mjs --check`
exits 1. A stale run blocks no merge. A full run is a paid model run of every case. Kane allowed two
and both are made ([Review cases](../../evals/review/README.md)): a change of those files still marks
the page `STALE`, and a new full run needs Kane's word first.

## The QA log

The [QA log](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md) is `qa-log.md` on the `qa-logs` branch, the only copy:
`.github/workflows/qa-log.yml` regenerates it on every merge to `main` with
`node scripts/qa/qa-log.mjs --from 11`. Each row is built from GitHub, not written by hand: the QA
reviews and their verdicts, the reviewed commit, the `qa-review` commit status on the head with its
description (decision 11: who saw the final commit), the CI runs on the reviewed commit, and the
folders on `qa-logs`.

- **A QA review** is one posted by the repository owner's account (the account the agents use)
  whose text opens with `Independent QA review`. Anyone can review a public repository; no one
  else's review is counted or archived.
- **The verdict** is the review's last line, exactly `Verdict: pass`, `Verdict: pass with
  conditions` or `Verdict: fail` (the review-pr skill). For a review submitted before that line
  reached `main`, decided by the time it was submitted and not by its text, the last `Verdict`
  heading or lead is read and the cell says "older form".
- **Text from GitHub** (titles, run names, review text, status descriptions) is shown in code
  spans that cannot split a cell or render as a link.
- **A review that cannot be kept** does not stop the log: one that `save-log.sh` refuses (a
  possible secret in it, its comments or its run logs) gets a `withheld.txt` in its folder naming
  the rule, values redacted, and the review stays on GitHub; one that fails for another reason is
  reported as skipped and tried again on the next merge. The reviews of every PR from #11 on are
  archived, open, closed or merged.

## Private Allure reports from codebox

`scripts/qa/allure-run.sh [--selftest] [--pr <n>] [--name "<run name>"] [--feature "<feature>" --video /absolute/tab.webm...]...`
runs the Vitest suites on codebox and uploads their results, with optional browser videos, to the
private Allure server, which is reachable only over the tailnet; the owner has its address. Nothing
runs in GitHub Actions; the script refuses to.

- **Project.** Project `poke-life` holds only runs of a clean checkout of `main`, and the script
  enforces it: without `--selftest` it runs `git fetch -q origin main` and refuses, before anything
  runs, unless `HEAD` is on `origin/main` (`git merge-base --is-ancestor HEAD origin/main`) and
  `git status --porcelain` prints nothing; a fetch that fails is a refusal too. Its runs are started
  from `main` after a merge, by the coordinator. `--selftest` sends to the throwaway project
  `poke-life-selftest` from any commit, clean or not: use it for a PR's head, to try the script and
  for planted failures, never for a report someone reads as real.
- **Run name.** `poke-life @<short sha>`, or `poke-life#<n> @<short sha>` with `--pr <n>`; `--name`
  overrides it, and may not hold what the sender refuses: a double quote, a backslash, `*`, `?`, `[`
  or a control character. The upload also carries an `environment.properties` (`commit`; `branch`:
  `main` when `HEAD` is on `origin/main`, else the branch, else `detached at <sha7>`;
  `pull_request`; `dirty`: `yes` when the checkout has uncommitted changes), and the sender gets `ALLURE_EXECUTION_FROM`, the public link of the pull
  request (with `--pr`) or of the commit.

**Run it in a scratch clone.** It resets this checkout's database and removes it at the end, so it
refuses to start while this checkout has any database: an exported `DATABASE_URL`,
`POKE_DB_PROJECT`, `POKE_DB_VOLUME` or `POKE_DB_NAME` (an exported `POKE_DB_PORT` is allowed), or a
container in any state or a volume with this checkout's project label
(`scripts/docker.sh ps -a` and `scripts/docker.sh volume ls`; a listing that fails is a refusal).
It checks before and again after the load wait. Make a clone with
`scripts/qa/scratch.sh new "$(git rev-parse HEAD)"`, run `npm ci` and the script there, and remove
it with `scripts/qa/scratch.sh clean <folder>`. In this checkout instead, `npm run db:destroy`
erases its database: stop `npm run dev` first, and do that only when you do not need the data.

**What is uploaded.** One result per Vitest case of the API unit and integration, web, domain and
contracts suites: name, status, duration, error and stack trace when one fails, and labels. Each
case has a `feature` (the longest matching path prefix in `packages/config/allure/index.js`, for
example Catalog, Orders, Demo sandboxes) and a `story` (its first `describe`, else its file name),
so no test carries Allure code. A PR that adds a test folder for a new feature adds its row to that
map and names `packages/config/allure/index.js` under `## Scope`.
- **A suite whose test command exits non-zero** also gets one `broken` result of its own, feature
  **Test run**, suite **Suite exit status**, named "`<suite>`: the test command exited `<code>`".
  Its details open with the output lines that name the failure (Vitest's `FAIL`, `Error:`,
  `ERROR: Coverage`, "Unhandled", `Test Files` and `Tests` lines, once each, at most 30), then the
  last 60 lines of the output. A failure
  outside a case (a hook that throws, a file that fails to import, an unhandled rejection, a
  coverage threshold) reaches the report as passed, skipped or missing cases otherwise, so the
  report is never greener than the run. Only a suite that exits 0 with no results stops the run
  before the upload (a `--reporter` on its command line replaced the configs' reporters).
- **Recordings.** `--feature` names the feature the `--video` options after it belong to, so one
  run can carry recordings of two features. It must be a value of `FEATURES` in that map, read
  when the script runs; a missing or unknown one is refused before anything runs (a PR whose
  scenario has no feature yet adds its row first). Each feature gets one result, story **Live
  scenario recording**, suite **Live scenario recordings**, named "Recording attached; the scenario
  is not judged here", with no status (Allure shows it as Unknown), its own `historyId`, the run's
  time, and its videos attached. Each `--video` is a named `.webm` or `.mp4` under 100 MiB
  (measured through a symlink), all of them under 140 MiB together, which leaves room for the
  results under the 150 MiB upload cap; all of this is checked, and the videos copied into the run
  folder, before any suite runs.
- An upload over 150 MiB, one with no case or a case without both labels, or a merge that holds
  fewer files than the suites wrote (a name in two suites) is refused. Results that share a
  `historyId` with another (two tests with one title in one file) are uploaded, and one warning line
  counts them and names their files: Allure shows them as retries of one case.

**How it runs.** It stops (exit 1) before anything runs when `~/.config/allure/poke-life.env` or the
executable `~/.config/allure/send-results.sh` is missing. It makes its results folder with
`mktemp -d` outside the checkout: under `ALLURE_RUN_PARENT` when given, else `TMPDIR` (or `/tmp`
when unset); a parent inside the checkout, through a symlink included, is refused. It waits while
the 1-minute load from `uptime` is above 4, then runs `npm run db:reset` and each suite with
`ALLURE_RESULTS_DIR` set to its own absolute subfolder (the configs add the reporter only then, so
`npm test` and CI are unchanged). Each command runs in its own process group with its output in
`<run>/<suite>.log`, also printed. The removal of the database is armed just before
`npm run db:reset`: from then on, a failure, Ctrl-C, `TERM` or `HUP` (to the script alone or to its
group) stops the running suite and then runs `npm run db:destroy`; an interrupt before that point
leaves every container and volume as it was. The API unit suite runs as
`vitest run --project unit`, the Vitest half of its `npm test`: the other half,
`scripts/dev-env.test.mjs`, is a `node:test` suite the Allure reporter cannot label.
Linux with GNU coreutils only (`stat -L -c`, `cp -t`, `setsid`, `tail --pid`).

**The upload.** A subshell turns tracing off (`set +x`), loads the credentials file with its output
discarded, checks that `ALLURE_USER`, `ALLURE_PASS` and every variable the sender script requires
(`${NAME:?}` in it) are set (an error names only the variable), and runs the sender. The credentials are in that subshell's environment, and so in the sender's,
never in the suites'. The sender's stdout and stderr, which hold the report link, go to
`<run>/upload.txt` (mode 600). The script prints that file's path and, after an upload, one line
`poke-life report <n>` (or `poke-life-selftest report <n>`) with the number read from the link.
A report number alone is not internal: a PR, commit or log may cite it; the link, the address and
the ports stay private. So **the script's own output is safe to save, and `upload.txt` is not**. When the sender fails, the script exits 1, names the file and gives the sender's exit code and
the step from its `step=` line; for exit 4 it says the project does not exist on the server.
The last line says whether every suite passed, or names each suite whose command exited non-zero
(exit 1).

**Reading the report.** Open the link in `upload.txt`; the owner has the server's address. Sign
in, open the project, then the report by its number. **Behaviors** groups cases by feature, then story; open a case
for its result and error. In a recording result, expand each video under **Test body** and press
play. The server keeps the latest 20 reports. Remove the run folder by the exact path it printed.

**Nothing from it is posted publicly.** Videos and failures can show account data (sandbox names
and emails). Keep videos, screenshots and `upload.txt` outside the repository, and never put report
content, a report link or the server's address in a GitHub comment, a CI artifact or `qa-logs`
(public). `.gitleaks.toml` (CI's `secret-scan`) and `scripts/qa/gitleaks-logs.toml` (`save-log.sh`)
refuse a tailnet-range IPv4 address, a link holding `/allure-docker-service` and a `.ts.net` host
name. Only `gitleaks-logs.toml` refuses a tailnet-range IPv6 address, so a committed one passes
`secret-scan`.
The script is tested without the server, with stub `npm`, `docker`, `uptime` and sender under a
fake `HOME`, by `scripts/qa/allure.test.mjs`, and the gitleaks rules by `scripts/qa/qa.test.sh`
(job `qa-scripts`); the label map by `packages/config/allure/index.test.js` (`npm test`).
