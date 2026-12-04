Evidence for the fix(api) PR on #44's notes N1, N4, N5 and N8.
red/: each note's new test on d80528b's product code (exit 1); r5b-old.txt and r5b-new.txt: mutant r5b against the old and the new N8 test.
green/: the same files on the fix (exit 0).
mutants/: one wrong change per fix (diff + run, exit 1 each); summary.txt lists them.
clean-clone.txt: the full sequence on a clean clone of 4a6cd39 merged with origin/main d80528b; npm test failed once on rate-limiter.test.ts's 50 ms timing check (55 ms under load) and passed on the re-run that follows it.
Ports, database names and URLs are replaced with placeholders.
