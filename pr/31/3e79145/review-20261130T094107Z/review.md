# Review 6109819415 on #31

- Reviewed commit: `3e79145782d41edf6e71fee90300eb75b181ed64`
- Submitted: 2026-11-30T09:41:07Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/31#pullrequestreview-6109819415

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit: `3e79145782d41edf6e71fee90300eb75b181ed64`, GitHub's merge of `main` (`850884f`) into `9976852`. The head did not move while I worked.

I tested the scripts in a fresh clone of `3e79145`, pushing only to a local bare repository (`QA_LOGS_REMOTE`). Every token I planted was fake. I read `qa-logs` and CI runs read-only.

## Summary

SF-A is closed in substance: every form I reported, and 15 new edge cases, are refused or scanned, with the finding redacted. Every check on the head is green, `qa.test.sh` passes 92/92, and `qa-logs` scans clean. CI runs lose nothing: every JUnit report and the coverage summary are kept, and the `dropped.txt` record is exact.

The content rule over-refuses honest text, though. `file` calls some Markdown `application/javascript`, which is not in the MIME list. Two of the 45 real review folders on `qa-logs` would now be refused whole and turned into `withheld.txt`, so their run logs expire after 90 days. That is the Blocker.

## Blocker

**B1. Honest reviews are withheld, and their run logs lost, because `file` calls some Markdown `application/javascript`.** `is-text.sh:20-23` accepts only `text/*`, `application/json`, `application/xml` and `application/x-ndjson`. I ran `is-text.sh` over every file on `qa-logs` at `cd7fe91` (1 683 files). 104 fail:
- 96 are real PNGs (coverage `favicon.png` and `sort-arrow-sprite.png`); dropping those is correct.
- 8 are honest Markdown or TypeScript that `file` 5.45 (Ubuntu 24.04, the same `file` as `ubuntu-latest`) labels `application/javascript`:
  - `pr/32/5936a90/review-20261130T074946Z/review.md`
  - `pr/12/e7593b7/review-20261129T111507Z/comments.md`
  - 4 `pr-comment.md`, a `script.ts` and a `scenario.ts` under `evals/skill-trials/`

Copies of those two real review folders, saved again with this head:
```
save-log: review.md is application/javascript, not text; only text is kept on qa-logs (binaries stay CI artifacts); nothing was saved   exit=3
save-log: comments.md is application/javascript, not text; only text is kept on qa-logs (binaries stay CI artifacts); nothing was saved   exit=3
```
`archive-pr.sh` turns exit 3 into a permanent `withheld.txt` and never retries it. So for about 1 review in 22 (2 of 45 folders), the review text survives only on GitHub, and its `run-*.log` files are lost once GitHub's 90 days pass (6 run logs in the #32 folder). Hand saves of evaluation runs (`evals/skill-trials`) are refused the same way.

The MIME list adds no safety. The NUL check and the whole-file UTF-8 check already refuse every binary I tried: PNG with a zip appended, `zTXt` PNG, nested zip, UTF-16, Latin-1, and a NUL-free zlib tail after 1 MiB.

Fix: accept any `file` type when the NUL and UTF-8 checks pass, or at least `application/javascript` and the other `file` labels for text such as `application/x-sh` and `image/svg+xml`. Add a real misdetected review to the self-test.

## Should fix

**SF1. Five mutants still pass the self-test (92/92):**

| # | Mutation | Why it matters |
| --- | --- | --- |
| Q3 | the whole-file UTF-8 check removed (`is-text.sh:25`) | A 1.1 MiB log whose tail is a NUL-free zlib blob of `authorization: token ghp_…`: `file` says `text/plain`, and gitleaks finds nothing (exit 0). The real script refuses it ("not valid UTF-8"); the mutant passes it, so a compressed token lands unscanned. |
| Q9 | `tr -d '\000'` removed from the `failed-jobs.log` clean-up (`archive-ci-run.sh:61`) | A job log with NUL bytes then fails `is-text.sh`, and `save-log.sh` refuses the whole CI archive, the case the clean-up exists for. |
| Q4 | the symlink test removed (`is-text.sh:17`) | `save-log.sh` has no symlink case in the self-test. |
| Q11 | `find ! -type d` → `-type f` in `save-log.sh:77` | Symlinks then skip the text check and `cp -R` commits them. |
| Q14 | `application/octet-stream` added to the MIME list | Close to equivalent, since NUL and UTF-8 still guard, but untested. |

Caught: P4 (`--redact` removed), P9 (whole log in `withheld.txt`), P10 (120-character cap), and Q1, Q2, Q5, Q6, Q7, Q8, Q10, Q12 and Q13:
- Q1: `image/*` accepted
- Q2: NUL check removed
- Q5: scanning under the real name
- Q6: `gitleaks:allow` honoured
- Q7: md5 instead of sha256
- Q8: the link never names the artifact
- Q10: `iconv` removed
- Q12: the `is-text.sh` result ignored in `save-log.sh`
- Q13: `keep-reports.sh` skipping the text check

P2 and P3 no longer apply, because the code they changed is gone.

**SF2. A non-text file in a hand save refuses the whole folder, with no record.** `save-log.sh:69-72` exits 3 on the first non-text file. `keep-reports.sh` instead records each one with its size, sha256 and link. A builder's live scenario or an evaluation that holds one screenshot is therefore refused outright. The docs now say "a screenshot is described in text, or left as a CI artifact" (`docs/process/agent-pipeline.md`, "What is kept"), but a local run has no CI artifact. So under Kane's "logs of every test are kept", the screenshot leaves no name, size or sha256 anywhere. Recording it the way `dropped.txt` does in CI, and saving the text, would keep the folder.

**SF3. Added comments outside the keep list** (Kane's `no-comments` rule). Script usage headers, meaning the synopsis, arguments and exit contract, count as public API doc comments: `is-text.sh:2-5`, `keep-reports.sh:2`, `save-log.sh:18-21` and `archive-ci-run.sh:12-15`. Every other added comment does not:
- `scripts/qa/save-log.sh:60`, and `:62-65`: a gitleaks behaviour rule with no link.
- `scripts/qa/archive-ci-run.sh:59-60`
- `scripts/qa/archive-review.sh:37`
- `scripts/qa/is-text.sh:6-13`: rationale and a `file` behaviour rule with no link.
- `scripts/qa/keep-reports.sh:6-12` (prose beyond the contract)
- `scripts/qa/qa.test.sh:5-6, 19, 79-81, 105, 153-154, 203-204, 276-277`
- `.github/workflows/qa-scripts.yml:15`: the one the PR body names, a rewritten line of the job's prose description, not on the list either.

The PR body counts one comment; there are about 30 added comment lines.

## Notes

- **SF-A forms and new edges.** Each held a fresh fake `ghp_` token, and the output was searched for a 12-character piece of it: 0 hits in every case.

  | Case | Result |
  | --- | --- |
  | text named `notes.gif`, `diagram.svg`, `shot.PNG`, `README` (no extension), `my report.txt`, `evil⏎name.txt` | scanned, `github-pat`, exit 3 |
  | `node_modules/x/log.txt`, `package-lock.json` | scanned, `github-pat`, exit 3 |
  | `results.json` with the token plain, base64 in an attachment body, or as `ghp_…` | scanned, `github-pat`, exit 3 |
  | a `# gitleaks:allow` line | scanned, `github-pat`, exit 3 |
  | 1.5 MiB of text with the token after the first MiB | scanned, exit 3 |
  | PNG with a zip appended, `zTXt` PNG, zip 5 deep | "not text", exit 3 |
  | UTF-16 text, NUL tail after 1 MiB | "with NUL bytes", exit 3 |
  | Latin-1 text, invalid UTF-8 tail after 1 MiB | "not valid UTF-8", exit 1 from `is-text.sh` |
  | a symlink | "not a regular file", exit 3 |
  | honest JUnit with non-ASCII names; an empty file | saved |

- **Removed `strings` and `--max-archive-depth`.** Nothing reaches them now. `is-text.sh` runs on every file before the scan, and any refusal exits 3, so no image or archive is ever scanned or committed. Text-borne encodings are still found: gitleaks decoded the base64 and `g` cases above.
- **CI runs keep everything textual; the record is exact.**
  - I archived `main`'s CI run 46390912095 and this PR's CI run 46387338626 into the bare remote. Both exit 0, and each kept 5 JUnit reports plus `coverage-summary.json`, the same set as before. No honest text report was dropped.
  - `dropped.txt` lists the 17 coverage HTML/JS/CSS/font/PNG files.
  - Following one record from the `main` run, `favicon.png (445 bytes, sha256 5b0cfd52…2a89) …/actions/runs/46390912095/artifacts/15363016583`: the artifact API shows `test-reports`, not expired, expiring 2027-02-28. I downloaded that artifact: the file's sha256 is `5b0cfd52dc0bfbe544f4e1a9c77aa46b8629b0e0aad6c54f95eef457b86c2a89` and its size 445 bytes, both matching. The link answers 307 (GitHub's sign-in or download redirect).
- **Review path.** `archive-review.sh 28 6103993172` saved the folder (exit 0). On this host the four `run-*.log` files were 0 bytes: `gh` 2.45 `run view --log` exits 0 with no output. The same folder archived on GitHub's runner holds 30 to 390 KB per log. This is not from this PR, but an empty log is recorded as if kept; `"log expired"` is written only when `gh` fails.
- **`file` labels.** It calls the coverage `*.ts.html` pages `application/javascript` and `image/svg+xml` text "not text". Both are harmless in CI, where only the four report names are kept.
- **Everything else.**
  - `qa.test.sh` passes 92/92 (64 s here) and `qa-log.test.mjs` 7/7.
  - All checks on `3e79145` are green, `unit` and `qa-scripts` included.
  - `ci.yml` is not changed.
  - `gitleaks git` over all 309 commits of `qa-logs` at `cd7fe91`, with the logs config, finds nothing.
  - Scope is harness and docs only.

## What I could not verify

- `test-logs` and `qa-log` running this code on GitHub: they run from `main` after the merge.
- How the artifact link behaves after the 2027-02-28 expiry.

Verdict: fail

