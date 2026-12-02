## Comment 7345758838 at 2026-12-02T12:42:47Z

https://github.com/KaneNguyen03/poke-life/pull/31#issuecomment-7345758838

### QA fix for review 6144925116

| Finding | Status | Commit |
| --- | --- | --- |
| Any validator exit 1 (including Node failing to load `valid-utf8.mjs`) read as "not text" | fixed: `scripts/qa/not-text-exit` holds the one code (10) that means "not valid UTF-8, holds a NUL, or not a regular file". `valid-utf8.mjs` and `is-text.sh` both read it. `is-text.sh`, `save-log.sh` and `keep-reports.sh` stop on anything other than 0 or that code | `6e2b8f7` |

**Red then green** (`save-log.sh` on a folder holding one text file, to a local bare remote; the scripts copied with `valid-utf8.mjs` removed, or replaced by a stub that exits 1):
```
057380e nomodule: exit 0; not kept: 1 (see pr/1/abcdef0/review-20261202T000050Z/not-kept.txt); remote: [pr/1/abcdef0/review-20261202T000050Z/not-kept.txt]
057380e exit1:    exit 0; not kept: 1 (see .../not-kept.txt); remote: [pr/1/abcdef0/review-20261202T000050Z/not-kept.txt]
6e2b8f7 nomodule: exit 1; save-log: ok.txt: cannot check: the UTF-8 validator exited 1; nothing was saved; remote: []
6e2b8f7 exit1:    exit 1; save-log: ok.txt: cannot check: the UTF-8 validator exited 1; nothing was saved; remote: []
```

**Tests** (`qa.test.sh` 140/140):
- With `valid-utf8.mjs` missing, and with a validator that exits 1: `is-text.sh` exits 2; `save-log.sh` exits 1 and saves nothing, not even `not-kept.txt`; `keep-reports.sh` exits 1 and keeps no report.
- With a real invalid file, the run exits 0: `save-log.sh` records it in `not-kept.txt` and keeps the text beside it, and `keep-reports.sh` records it in `dropped.txt`.

**Mutants**, each failing the self-test:
- `is-text.sh` reading 1 as not text;
- `save-log.sh` reading 2 as not text;
- `keep-reports.sh` reading 2 as not text;
- the validator using 1 for invalid.

`qa-log.test.mjs` 7/7. Files changed since `057380e`: `scripts/qa/{not-text-exit,valid-utf8.mjs,is-text.sh,save-log.sh,keep-reports.sh,qa.test.sh}`.


