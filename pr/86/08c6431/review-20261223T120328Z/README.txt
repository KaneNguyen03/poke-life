PR #86 at 08c643102cbc43601727e9e0dd88bc204a12bcf8 (main 942efe8): evidence of the independent QA review.
The JWT_SECRET fixture of config.test.ts is never written here: 38 characters, named "the fixture".
Paths of the reviewer's scratch folder read <scratch>; temporary folders read <tmp>.

logs/qa-test-head.log         bash scripts/qa/qa.test.sh at the head: 365/365, exit 0
logs/qa-test-main-guard.log   the same with main's scripts/qa/gitleaks-logs.toml: 364/365, exit 1
logs/*.log                    lint, doc links, module table, guards self-test, trend check, plan-scope,
                              pr-title, harness-change, gitleaks git over 942efe8..08c6431, npm ci
logs/pr-checks.txt            gh pr checks 86 at the head (CodeRabbit link removed)
variants-summary.txt          1,564 variants of the fixture in the two lines the tests use, through
                              save-log.sh under main's and the head's guard
gitleaks-direct.txt           leading '=', transcript forms, two values on one line: what secret
                              gitleaks 8.30.1 reads (exact / contains+N), per guard
targetRules-probe.txt         a probe rule whose secret is the fixture: reported at the head, dropped
                              once targetRules is removed
two-values.txt                the fixture and a second value on one line, both orders
stopword-demo.txt             a random value holding a generic-api-key stop word passes both guards
stopwords-alternative.txt     the variant groups under the fixture as a stop word instead
stored-run.txt                evals/review/20261223T072950Z with the fixture put back in its 8 places
mutants-summary.txt           17 mutants of the new entry against the four new checks (mutants/)
fixture-breaks-summary.txt    the fixture's source changed or removed, then the four checks
scripts/                      the generators and runners; set S to a scratch folder holding
                              priv/fixture (line 8 of config.test.ts, value only) and priv/jwt_lines
                              (grep -hF of it in config.test.ts and .gitleaks.toml) to replay
