# PR 36 fix round for QA review 6152593894 (head 6404d76)

Commits since 20d6e20: 0cfb046 (S1, S3 menu), 9b94087 (S3 layout), 6f66ef3 (S2), 7a1bee6 (S4),
944df57 (S5), e768953 (N3), e814db7 and 6404d76 (merges of main, harness files only; apps/ and
packages/ at 6404d76 are identical to e814db7).

- S1-red.txt / S1-green.txt: the new MenuPage render test with the menu shown only while
  `isSuccess` (as on 20d6e20): "keeps the loaded menu when a background refetch fails" fails,
  exit=1; with the fix (`products.data`), 5/5, exit=0.
- before/: the reviewer's 11 surviving mutants (M05, M08-M12, M25, M28, M29, M33, M34) applied to
  20d6e20 one at a time with its tests: every one survived (exit=0). before_spec.py lists them.
- after/: the same mutants adapted to the moved code, plus M09b (the null from window.open not
  reported), M13 (localStorage, vacuous before) and S1 (the old rendering), at e768953: all 14
  killed, exit=1; each file names the failing test (M33: the new lint rule).
- N3-red.txt / N3-green.txt: an unknown /admin path skipped the guard; with the admin `*` child it
  goes to /admin/login when signed out.
- clean/: scripts/qa/scratch.sh clone of e814db7 merged with main 54ed73e: npm ci, lint,
  typecheck, unit (web 60, contracts 11, domain 191, api 58), build (AdminLayout-*.js its own
  chunk), lint after build, db:reset, test:int (151), npm audit: every one exit=0.
- mutants.py applies each mutant, runs its commands, restores the file and checks the tree is clean.
