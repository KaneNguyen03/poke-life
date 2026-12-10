# Build evidence for #55

- `local/`: the checks run on this branch before the pull request was opened (lint, typecheck, unit, guards self-test, doc-links, module-table).
- `gaps/`: the three rounds of rule-breaking changes made on `fb72dab` in a scratch clone and never pushed (`round*.patch`), with the log of each check; `r2-` and `r3-` prefixes are rounds 2 and 3, no prefix is round 1. `table-*.log` show the module-table check failing on a one-sided edge.
- `coderabbit-schema/`: the schema validation of `.coderabbit.yaml` against CodeRabbit's `schema.v2.json`, and the script that ran it.
- `evidence-comment.md`: the comment posted on the pull request.

Paths of the host are shortened to `~` and `<scratch>`, and local ports to `<port>`.
