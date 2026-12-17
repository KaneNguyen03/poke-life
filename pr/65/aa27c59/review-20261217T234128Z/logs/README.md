# QA re-review logs: PR 65 at aa27c591724850be29b60b23fb346a5bca624fe9

Machine paths are replaced with `<scratch>`. No comment of another account is copied here; `07-ci-checks.txt`
has CodeRabbit's check line with any `scope=` value redacted.

| File | What |
| --- | --- |
| `01-commit.txt`, `02-word-diff.txt` | the one commit on 97d6a95: parent, files, line counts, each changed phrase |
| `03-every-folder-claims.txt` | every sentence in the tracked docs, scripts, cases and the PR body that claims every or each module folder |
| `04-body-figures.txt` | the body's line count, headings and figures |
| `05-doc-links-selftest.log`, `06-doc-links-list.log` | `doc-links.test.mjs`, `doc-links.mjs --list` |
| `07-ci-checks.txt` | `gh pr checks 65` on aa27c59 |
| `08-gitleaks.log` | gitleaks over 97d6a95..aa27c59 with `main`'s config |
| `09-hygiene.txt` | pattern scan of the commit, the body, the author's comment and the author's logs for this head (file:line and pattern only) |
| `tools/` | the two scripts used for 03 and 09 |
