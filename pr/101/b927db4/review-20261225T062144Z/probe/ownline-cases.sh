#!/usr/bin/env bash
set -uo pipefail
S=<S>
eval "$(sed -n '/^own_line() {/,/^}/p' "$S/clone/infra/systemd/poke-life-job.sh")"
f=$(mktemp)
case_() {
  local label=$1 line=$2 out
  printf '%s\n' "$line" >"$f"
  out=$(own_line "$f")
  printf '%-34s | in : %s\n%-34s | out: %s\n' "$label" "${line:0:160}" "" "${out:0:160}"
  if [[ -n $out ]]; then
    if printf '{"last_line":"%s"}' "$out" | node -e 'JSON.parse(require("fs").readFileSync(0,"utf8"))' 2>/dev/null; then
      echo "                                   | json: valid, length ${#out}"
    else
      echo "                                   | json: INVALID"
    fi
  fi
}
case_ 'credentials missing (default)' 'backup: wrote /home/someone/.local/state/poke-life/backups/poke-life-2026-12-24T193000Z.dump, but made no off-host copy: /home/someone/.config/poke-life/r2.env is missing'
case_ 'path with a space' 'backup: wrote /srv/my backups/poke-life-x.dump, but made no off-host copy: /home/John Smith/r2.env is missing'
case_ 'relative path' 'backup: wrote x.dump, but made no off-host copy: creds/secret-dir/r2.env is missing'
case_ 'tilde path' 'backup: wrote x.dump, but made no off-host copy: ~/my-creds/r2.env is missing'
case_ 'path in quotes' "backup: wrote x.dump, but made no off-host copy: '/home/someone/r2.env' is missing"
case_ 'path in double quotes' 'backup: wrote x.dump, but made no off-host copy: "/home/someone/r2.env" is missing'
case_ 'path after colon, no space' 'backup: file:/home/someone/r2.env is missing'
case_ 'path after =' 'backup: POKE_R2_CREDENTIALS=/home/someone/r2.env is missing'
case_ 'two paths' 'backup: /home/someone/poke-life-prod/infra is inside the checkout; set POKE_BACKUP_DIR to /home/someone/elsewhere'
case_ 'URL' 'backup: copy to https://acct123.r2.cloudflarestorage.com/bucket-x/poke-life/x.dump failed'
case_ 'deadline from credentials file' 'backup: wrote /home/someone/.local/state/poke-life/backups/poke-life-x.dump, but the off-host copy failed or passed its deadline of 1234 s'
case_ 'quote and backslash' 'backup: a "quoted" thing with a back\slash and \" mix'
case_ 'control bytes' $'backup: bell\a tab\t esc\e[31m red cr\r'
case_ 'non-ASCII' 'backup: dữ liệu đã sao lưu ✓ 日本'
case_ 'trailing backslash' 'backup: ends with a backslash \'
case_ 'other program, own prefix' 'backup: is the name compose gave a service, not ours'
case_ 'pg_dump line' 'pg_dump: error: connection to server at "db" (10.88.0.2), port <port> failed: FATAL:  password authentication failed for user "poke"'
case_ 'curl line' 'curl: (6) Could not resolve host: acct123.r2.cloudflarestorage.com'
long="backup: $(head -c 10000 /dev/zero | tr '\0' 'a')"
case_ '10000 chars' "$long"
rm -f "$f"
