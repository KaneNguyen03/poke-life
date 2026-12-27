# QA re-review of #105 at a6258c197027c5301714a024f1c8d22bfa1916f6: evidence

Scratch clone of the head (a fast-forward of main d4007533). Scratch paths are written `<scratch>`. URLs of the
form `https://github.com/o/r/tree/<sha>/...` and the item-2 `url:` lines name commits of scratch bare
repositories, not of GitHub.

| File | Item |
| --- | --- |
| 01-10-scope-hygiene.txt | 1 and 10: commits, diff, merge-tree, guards, CI, body, hygiene |
| 02-b1.txt | 2: #99, #102, #104 built by the head into a scratch repository, every run's bytes; live 404 and 410; zip probes |
| 03-s1.txt | 3: the 27 cancelled runs' zips; gh 2.107 source; python3 on the runner |
| 05-cost.txt | 5 |
| 06-readers.txt | 6 |
| 07-sentences.md | 7 |
| 08-mutants.txt, mutants/ | 4 and 8: focused runner, versions, outputs, diffs; X2 and X3 with real saves |
| 09-steady.txt, steady/ | 9: ten whole runs |
| probes/ | harness, stub gh, gh wrapper, probe scripts, item-2 outputs and gh call lists, the 52 cancelled runs |
