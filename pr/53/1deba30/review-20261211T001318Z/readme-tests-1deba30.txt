R-kelvin: a Kelvin-fold report link through ran, saved alone
  held back 1: held back by the log guard: allure-report-url ; save-log.sh alone: exit 0
R-save: save-log.sh on a file with a signature at a fixed offset and an encoded report link (the file itself, not ran's output)
  save-log.sh to a scratch remote: exit 0; gitleaks alone on it: exit 0
  through ran: held back 0 of 2 lines; save-log.sh alone on what ran printed: exit 0
R-configs: .gitleaks.toml (CI secret-scan) and gitleaks-logs.toml on each raw form
  v4    .gitleaks.toml exit 1, gitleaks-logs.toml exit 1
  v6    .gitleaks.toml exit 0, gitleaks-logs.toml exit 1
  host  .gitleaks.toml exit 1, gitleaks-logs.toml exit 1
  link  .gitleaks.toml exit 1, gitleaks-logs.toml exit 1
R-fail: gitleaks missing, exits 2, exits 1 with no report, exits 0 with a report that is not JSON, flags a new line each round, does not finish (limit 3 s)
  ran 0, missing   0.1s | FAIL <held back: gitleaks is not installed, so the log guard cannot clear this output> | _: line 1: mkdir: command not found
counts pass=0 fail=1
  ran 0, exit2     0.2s | FAIL <held back: the log guard could not clear this output (gitleaks exit 2, round 1)> | counts pass=0 fail=1
  ran 0, exit1     0.4s | FAIL <held back: the log guard could not clear this output (gitleaks exit 1, round 1)> | counts pass=0 fail=1
  ran 0, garbage   0.6s | FAIL <held back: the log guard could not clear this output (still flagged after round 1)> | counts pass=0 fail=1
  ran 0, rounds    0.6s | FAIL <held back: the log guard could not clear this output (gitleaks exit 1, round 2)> | counts pass=0 fail=1
  ran 0, hang      3.2s | FAIL <held back: the log guard could not clear this output (gitleaks did not finish in 3 s)> | counts pass=0 fail=1 hung gitleaks pid 103376: gone
  ran 1, missing   0.0s | FAIL <held back: gitleaks is not installed, so the log guard cannot clear this output> | _: line 1: mkdir: command not found
counts pass=0 fail=1
  ran 1, exit2     0.2s | FAIL <held back: the log guard could not clear this output (gitleaks exit 2, round 1)> | counts pass=0 fail=1
  ran 1, exit1     0.3s | FAIL <held back: the log guard could not clear this output (gitleaks exit 1, round 1)> | counts pass=0 fail=1
  ran 1, garbage   0.3s | FAIL <held back: the log guard could not clear this output (still flagged after round 1)> | counts pass=0 fail=1
  ran 1, rounds    0.8s | FAIL <held back: the log guard could not clear this output (still flagged after round 4)> | counts pass=0 fail=1
  ran 1, hang      3.2s | FAIL <held back: the log guard could not clear this output (gitleaks did not finish in 3 s)> | counts pass=0 fail=1 hung gitleaks pid 104001: gone
