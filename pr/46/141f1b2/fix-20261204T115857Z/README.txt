#46 fix round for review 6187385988 (S1).
n13-page-outside-snapshot-before.txt: n13 on 426337a, int test/payments test/orders test/authz all pass (93, exit 0).
*-after.txt: n01, n02 and n13 against the new read-race tests on 141f1b2 (exit 1 each); *.diff: each mutant.
green/transitions-1..5.txt: the transitions file five times on the fix, 15 passed, each started at a 1-minute load of 4 or less.
clean-clone.txt: the full sequence on a clean clone of 141f1b2 merged with origin/main e39fa28, all PASS.
Ports, database names and URLs are masked.
