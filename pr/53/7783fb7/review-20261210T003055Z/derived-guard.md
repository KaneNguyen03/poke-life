# What save-log.sh refuses, derived from save-log.sh and gitleaks-logs.toml before reading ran (7783fb7)

Exact gitleaks call (save-log.sh:89-90):
  gitleaks dir "$scan" --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow -c "$here/gitleaks-logs.toml"
  - no --max-decode-depth (8.30.1 default applies), no --max-target-megabytes (default: no limit), no --report-* flags
  - "$scan" holds one subfolder per kept file; each file is copied as file.txt, except run-<n>.log and
    failed-jobs.log keep their names (they get the generic-api-key allowlist); "$scan/0/file.txt" holds
    every kept file's relative path (so a file NAME is scanned too)
  - any exit other than 0 => exit 3 "gitleaks found a secret" (exit 1 = findings; anything else, e.g. a crash,
    is also refused with exit 3)

Refused (exit 3):
  1. a file holding the value (> 8 chars) of ANTHROPIC_AUTH_TOKEN, ANTHROPIC_API_KEY, GH_TOKEN or GITHUB_TOKEN (save-log.sh:44-50)
  2. a single-file source that is not text (NUL byte, invalid UTF-8, symlink, not a regular file) (:69)
  3. any gitleaks finding over the kept files or their names, with:
     - gitleaks' default rules (useDefault = true), generic-api-key relaxed only in run-*.log / failed-jobs.log
     - tailnet-address (IPv4, first number 100, second 64 to 127, leading zeros allowed)
     - tailnet-address-v6 (new in this PR)
     - allure-report-url
     - tailnet-host-name (*.ts.net)
     - all case-insensitive in Go's sense (Unicode simple folds: U+017F long s -> s, U+212A Kelvin -> k)
     - also on decoded text: gitleaks 8.30.1 decodes percent, base64, hex and \u segments, recursively, up to its default max-decode-depth
     - --ignore-gitleaks-allow: a "gitleaks:allow" marker does not exempt a line
Not refused, but changed: in a folder source, a non-text file is left out and listed in not-kept.txt (exit 0).
Exit 1 (not refused, just not saved): gitleaks/iconv/node missing; is-text.sh cannot check; push failure.

So whatever ran prints must, saved as one file in a folder (named file.txt in the scan, or kept as the output name),
give gitleaks exit 0 under exactly that call, and hold no token value. If ran's output has a NUL or invalid UTF-8,
save-log.sh (folder source) drops the file to not-kept.txt: not refused, but the log is lost.
