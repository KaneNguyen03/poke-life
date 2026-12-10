# #55: answer to QA review 6284644280

- `config/`: S1, S2, S3, N2 and N3. `red-config.log` (before) and `green-config.log` (after) come from `repro-config.mjs`, which matches every tracked file against the filters and path globs with the repository's `minimatch`. `validate-final.log` is `.coderabbit.yaml` against CodeRabbit's `schema.v2.json`; `validate-broken.log` is a broken copy, refused.
- `red-s4-vercel.log`: S4, every file that names Vercel outside the v1 inventory.
- `s6/`: S6. The mutants G10, G12, G6 and G2 survive the self-test before (`red-s6-mutants.log`) and are killed after (`green-s6-mutants.log`, by `mutants.mjs`). Also the self-test at 9/9, the guard on the page (exit 0), and an edge in `EDGES` only (exit 1).
- `s5/`: S5. `s5.patch` holds the reproductions made on `ad4f252` in a scratch clone, not pushed. With them in place, lint, typecheck, unit, build, `db:reset`, `test:int`, the fix-route guards and gitleaks each exit 0 (`s5-checks.sh`). `s5-controls.log` shows the plain `.ts` and string-path forms refused.
- `final/`: the full verification of the head. `w-*` ran in the worktree; `c-*` ran in a clean copy of the head with `main` included (`full-checks.sh`).

Host paths are shortened to `~`, `<scratch>` and `<scratch-notes>`, and local ports to `<port>`.
