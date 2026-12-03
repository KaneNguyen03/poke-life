# PR 36: CodeRabbit's inline finding on apps/web/eslint.config.js (head ef9a9ac)

The lazy-chunk lint rule matched only specifiers naming `features/admin`, so a sibling feature's
`../admin/layout/AdminLayout.js` passed.

- s5b-before/: at 6404d76, M33b (sibling-relative import) survives lint (exit=0); M33c
  (`../../features/admin/...`) is caught (exit=1).
- s5b-after/: at ef9a9ac (`(^|/)admin(/|$)`), M33b, M33c and the reviewer's M33 all fail lint,
  exit=1, with `@typescript-eslint/no-restricted-imports`.
