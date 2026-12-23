PR #86 at bcaf7ce (main 942efe8): evidence of the author.
qa-red.txt     bash scripts/qa/qa.test.sh with the 4 new checks and main's gitleaks-logs.toml: 364/365, exit 1
qa-green.txt   the same at bcaf7ce: 365/365, exit 0
mutants.txt    the 4 new checks against wider allowances (mutants.sh <repo> <scratch> <name> <name>)
stored-run.txt evals/review/20261223T072950Z's two transcripts from qa-logs, fixture put back (restore.py <config.test.ts> <copy>),
               scanned by head's and main's guard, then with one more value added (stored-run.sh), and saved by save-log.sh to bare remotes
checks.txt     title, scope, doc links, guards self-test, trend page, lint, secret scan, harness listing, each with its exit code
Paths of the scratch folder read <scratch>.
