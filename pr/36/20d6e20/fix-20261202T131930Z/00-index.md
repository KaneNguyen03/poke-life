# PR 36 fix round: CodeRabbit's inline finding on routes.test.tsx

Finding: visit() ignored router.state.errors, so a loader that throws could pass the
"keeps an admin-slot ADMIN on /admin" case while the page shows the error screen.

- 01-loader-throws.diff: a break that makes adminGuard throw for a signed-in admin.
- 01-before-fix.txt: the test as on 495ca92 with that break. The ADMIN case passes (the gap).
- 02-after-fix-with-break.txt: the fixed test (43924b1) with the same break. The ADMIN case fails, exit=1.
- 03-after-fix-clean.txt: the fixed test without the break, exit=0.
- 04-web-unit-at-head.txt: every web test at 20d6e20 (43924b1 merged with main 8d4f069; apps/ and
  packages/ are identical to 43924b1).
- breaks/: the brief's 11 breaks re-run at 43924b1 with the fixed test; every one exit=1, and the
  contracts test passes again with auth.ts as on main.
