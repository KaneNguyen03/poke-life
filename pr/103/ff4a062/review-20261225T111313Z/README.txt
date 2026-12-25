Independent QA review of #103 at ff4a06276e9f185965c0f79ebde5571b3363dad4 (main 0a62b9f0).
Paths are masked: <scratch> is the review's scratch folder, <tmp> the temp folder, <port> this clone's ports.

loops/                 item 3: each case's own command, 15 quiet + 15 loaded, with and without its patch.
                       runs.tsv has the gate wait, the load at the gate and at the start, exit, seconds,
                       verdict, tests run and the first failure line; runs/ has every run's output;
                       spinners.log and blocks.log the busy loops' pids and times.
loops-overlapped-not-counted/  a first attempt during which two drivers ran at once (README.txt); not counted.
runner-only/           item 3: node evals/planted/run.mjs --only <case>, five times each.
tier-pr/               item 3: the whole tier pr once, --timeout 600 (run.log, results.md/json, the seven's logs).
probes/                item 4: rename, suffix, syntax error, another test failing, a stand-in exiting early,
                       setsid / flock / script / docker missing from PATH, and the timing probes
                       (a pause before the signal in the T5 and S6 tests, the lock test's wait).
item7-mutants/         item 7: seven more mutants of #99's review against the tests that kill them.
patch-robustness.txt   item 2/3: each patch applied (runner's applyDefect) after edits next to its lines.
apply/                 git apply --stat per case at this head.
checks/                guards, plan-scope, pr-title, doc-links, run.test.mjs, prettier, gitleaks, npm ci.
ci/                    extracts of planted-defects on this head and on main 0a62b9f0; job durations.
readme.diff            the README's diff against main.
scripts/               the scripts that ran all of the above (.txt).
