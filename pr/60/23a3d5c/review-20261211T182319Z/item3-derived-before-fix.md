# Item 3: ways a secret could reach the saved tree without the scan reading it

Written before reading the fix (`git diff origin/main...HEAD`). Sources: main's save-log.sh, is-text.sh,
gitleaks-logs.toml, and what I know of gitleaks 8.x `dir` (to be confirmed against v8.30.1 source).

## The scanner passes over a file
D1  first chunk matches an h2non/filetype "application/*" signature (pdf, exe MZ, zip PK, bz2 BZh, gz 1f8b,
    xz, 7z, rar, zstd, lz, cab, rpm, deb, ar, elf, macho, swf, crx, rtf, ps %!, sqlite, wasm \0asm, ole2,
    tar ustar@257, dcm DICM@128, nes, eot, woff/ttf(?), Z, lz4 ...). Only those that are valid UTF-8 with no
    NUL get past is-text.sh.
D2  the binary check runs on every chunk while totalLines == 0: a first line > 100 KB, then a signature
    at the start of a later chunk -> rest of the file skipped (a skip mid-file, not at the start).
D3  archive identification (mholt/archives Identify by NAME or by stream header): with max-archive-depth 0
    an archive is skipped. By name: the scan path (main: $TMPDIR/.../file.txt, so a TMPDIR holding
    ".tar", ".zip", ".gz" ...). By stream: gz, bz2, xz, zstd, lz4, sz, zip, tar, 7z, rar, brotli?
D4  global allowlist paths of the default config (node_modules/, vendor/, lockfiles, image/font
    extensions, gitleaks.toml) matched on the scan path (main: TMPDIR under node_modules).
D5  the config file's own path skipped; symlinks skipped (no --follow-symlinks).
D6  --max-target-megabytes (default 0 = none): only if a flag is added.
D7  .gitleaksignore: read from CWD (--gitleaks-ignore-path ".") and from the source root; fingerprints
    hold the path, so predictable relative paths make a CWD .gitleaksignore usable.
D8  read error / permission / killed / timeout mid-file.

## Content the scanner reads but does not flag (content gaps, not skips)
C1  chunk cut: 100 KB chunks, peek up to 25 KB for a blank line ("\n\n"); a log with no blank line in
    that window is cut mid-line; a token across the cut is missed. Ordinary long logs have few blank lines.
C2  global allowlist regex `(?i)^true|false|null$` (alternation, unanchored middle): a secret that
    STARTS with "true", CONTAINS "false" or ENDS with "null" passes. Also applies to custom rules
    (tailnet host names: "truenas.<tailnet>.ts.net"?).
C3  per-rule stopwords (generic-api-key), entropy thresholds, keywords.
C4  `gitleaks:allow` inline comment: main passes --ignore-gitleaks-allow (keep it).
C5  run-*.log / failed-jobs.log: generic rule off by design.

## Saved but not a file's content
N1  file names and folder names (the list of names); empty folders are not saved by git.
N2  the commit message (3rd argument) - not scanned on main.
N3  not-kept.txt (names of left-out files) - built before the scan on main.
N4  git author/committer identity from config/env - not scanned.

## The saved bytes differ from the scanned bytes
G1  a `.gitattributes` in the log folder: `working-tree-encoding=UTF-7` (pure ASCII, valid UTF-8,
    no NUL) - git decodes it to UTF-8 on `git add`, so the blob holds text the scan never saw.
G2  other attribute/filter effects (filter=<driver> needs config; eol/text conversions harmless).
G3  a file that changes between the scan and the commit (main: one stage copy, scanned and
    committed from the same copy; check the head keeps that).
G4  a `.git` file/dir or `.gitignore` in the folder: less saved, not more.

## What is printed (public Actions logs via archive-ci-run.sh)
P1  gitleaks --verbose "Finding:" prints up to 20 chars before and after the match from the same line,
    redacting only that finding's own secret: a second secret or a tailnet address near a token prints raw.
P2  names printed before the scan: is-text errors (`$rel: $why`), a single-file source "is not text",
    cp/find/stat error messages on unreadable files.
P3  File:/Fingerprint: lines map back to the real name, which may hold a token (main: printed).

## Confirmed in gitleaks v8.30.1 source (gl-src/)
- file.go:192-207: filetype.Match on EVERY chunk while totalLines==0; MIME type "application" -> return nil (rest skipped). (D1, D2 confirmed)
- file.go:53: archives.Identify(ctx, s.Path, nil): by NAME only (stream nil); depth 0 -> skipped. (D3: name only)
- files.go: os.Open error -> skipped silently (Warn on permission); empty file skipped; MaxFileSize; symlinks skipped; shouldSkipPath on dirs and files (global allowlist paths, `gitleaks\.toml` unanchored, `(?:^|/)node_modules(?:/.*)?$`).
- detect.go:296: the config's own path skipped.
- common.go: defaultBufferSize 100,000; maxPeekSize 25,000; cut at "\n\n" if found within 25 KB, else wherever.
- config: global regexes `(?i)^true|false|null$` (start true / contains false / end null), global stopwords "abcdefghijklmnopqrstuvwxyz" and a UUID; applied to the Secret of every rule incl. custom.
- root.go: .gitleaksignore from --gitleaks-ignore-path (default ".", CWD) and from <source>/.gitleaksignore. Exit: err -> 1; findings -> --exit-code (default 1).
