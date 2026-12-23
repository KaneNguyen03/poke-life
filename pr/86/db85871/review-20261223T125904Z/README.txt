PR #86 at db8587161a55cbf0e1447b383854f1b2e2e65691 (a301750 merged with main a898fbb): evidence of the
independent QA re-review of e60db67, 920717c and a301750. The JWT_SECRET fixture of config.test.ts
(38 characters, "the fixture") is never written here. Scratch paths read <scratch>, temp paths <tmp>.

logs/qa-test-head.log    bash scripts/qa/qa.test.sh at the head: 367/367, exit 0
logs/eval-trend.log      node scripts/qa/eval-trend.mjs --check: exit 0, current, 1 run(s)
logs/pr-checks.txt       gh pr checks 86 (names, states, times); logs/check-runs.tsv the check runs of db85871
mutants-summary.txt      the six fixture checks of qa.test.sh, verbatim (scripts/mini.sh), against the
                         head's guard, main's, and mutants of the entry (mutants/, scripts/mutants.py)
eq-boundary.txt          '=' before the fixture in several forms: the secret gitleaks 8.30.1 reads
                         (exact = the fixture; fixture+N = the fixture and N more characters), main and head
forms.txt                the fixture followed by '.' or '=' after a keyword, and the stored run's forms
stored-run.txt           evals/review/20261223T072950Z with the fixture put back in its 8 places, saved with
                         main's and the head's guard to a bare remote of the reviewer's
scripts/                 to replay: set S to a scratch folder holding priv/fixture (line 8 of
                         config.test.ts, value only) and priv/jwt_lines (its 2 repository lines)
