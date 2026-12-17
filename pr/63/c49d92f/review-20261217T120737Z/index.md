# Independent QA re-review of #63 at c49d92f: logs

Every save in these logs went to a throwaway bare remote or a loopback HTTP(S) server in a scratch folder.
Every token is a fake made at run time. Fake tokens, scratch paths, home paths and loopback ports are masked.

| File | What |
| --- | --- |
| `00-npm-ci.txt` | the lockfile's install in the scratch clone |
| `01-s1-rule.txt` | S1: K4 on 376191e and the head; the identical-folder rule attacked; two identical saves at once; N3 |
| `02-probes.txt` | C1 to C4 again, main and head |
| `02-strace-n1.txt` | N1: /etc/gitattributes lookups with and without GIT_ATTR_NOSYSTEM |
| `03-credential-helper.txt` | S3 on codebox: credential fill through the head's own lines (yes/no only) |
| `05-https-live.txt` | live scenario over HTTPS (honest, refused, L3 to L7 on 376191e and the head) and the 30-file timings |
| `07-mutants/` | three baseline runs and every mutant: diff and whole suite output; `summary.jsonl` |
| `08-scope-hygiene.txt`, `08-hygiene.json` | scope, merge, body, comments; private-data scan |
| `09-pr-checks.txt` | CI checks on the head (names, states, times) |
| `11-adversarial-check.txt` | what the pre-post verifiers found and what changed |
| `r3-live.txt` | R3 is live and fails closed |
| `gates/` | lint, typecheck, unit, guards, doc links, plan-scope, pr-title, harness-change, gitleaks, merge tree |
| `tools/` | the scripts and review parts that produced these logs |
| `review.md`, `verdict.json` | the review as built before posting (without its log link) and its verdict as data |
