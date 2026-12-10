# #55 after merging main at ad4f252 (#54)

Head 24a359a: the merge c2289bd (no conflict; git merged docs/README.md and docs/decisions.md on
its own) and the commit that brings ADR 0010, the ADR index, the decisions log's section, the
architecture page and one CodeRabbit filter in line with #54 as merged.

- `lint.log`, `typecheck.log`, `unit.log`: `npm run lint`, `npm run typecheck`, `npm test`, each exit 0.
- `guards-selftest.log` (75/75), `doc-links-test.log`, `doc-links.log` (186 links), `module-table-test.log` (6/6), `module-table.log`: each exit 0.
- `validate.log`: `.coderabbit.yaml` against CodeRabbit's `schema.v2.json`: VALID.

Paths of the host are shortened to `~`.
