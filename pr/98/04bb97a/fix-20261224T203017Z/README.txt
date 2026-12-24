Fix round for the QA review of #98 (review 6500596733 at 0461caf). New head 04bb97a (fix e612551, README 04bb97a).
Replayed with the review's probe scripts (qa-logs pr/98/0461caf/review-20261224T200005Z/probe/). No refused command was run: every form was judged as a string or fed to the hook's stdin.

1-*-at-0461caf.txt        dumps.jsonl (253) and harmless.jsonl (151) judged by 0461caf's rule and main's: the red half of S2
2-mutants-at-0461caf.txt  the review's 17 mutants at 0461caf: M3, M9, M10 survive
3-new-tests-on-0461caf    the new guard.test.mjs against 0461caf's guard.mjs: red on `env 2>&1`; the 101 allowed pass
4-*-new-head-vs-0461caf   both lists judged by the new head and 0461caf, with every changed answer
5-every-example-...       every example of every rule, the allowed list and the corpus, new head vs 0461caf (probe/compare.mjs)
6-mutants-new-head.txt    the 17 mutants (M3, M4 adapted to the new ENVIRON_FILE) and M18-M20 on the redirection helper: all red
7-readme-forms-new-head   every form the README and the body name, judged at the new head (probe/readme-forms.mjs)
8-hook-34-inputs-...      the review's probe/hook.mjs (33 inputs) at the new head and 0461caf
9-hook-redirection-only   the hook on commands made of redirections only
10-11                     guard self-test and guards self-test at the new head
12-keyfile-with-shared    key-file with the redirection helper shared: cat <> .env would pass, so it is not shared
