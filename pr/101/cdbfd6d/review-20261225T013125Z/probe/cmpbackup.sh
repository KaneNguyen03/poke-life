#!/usr/bin/env bash
# cmpbackup.sh <label> [VAR=value ...] : same inputs through main's backup.sh and head's job script
S=<S>
label=$1
shift
cd "$S/clone"
git show origin/main:infra/backup.sh >infra/backup.main.sh && chmod +x infra/backup.main.sh
for side in main head; do
  out=$S/probe/cmp/$label-$side
  rm -rf "$out"; mkdir -p "$out"
  if [[ $side == main ]]; then cmd=(infra/backup.main.sh); else cmd=(infra/systemd/poke-life-job.sh backup); fi
  # one pipe for both streams, as the journal gets them; then the streams apart
  env -i PATH="$PATH" HOME="$S/home" USER="$(id -un)" TMPDIR="$S/home/tmp" CURL_CA_BUNDLE="$S/probe/r2.crt" \
    POKE_BACKUP_DIR="$out/backups" "$@" "${cmd[@]}" 2>&1 | awk '{print "  " $0}' >"$out/combined"
  st=${PIPESTATUS[0]}
  rm -rf "$out/backups"
  env -i PATH="$PATH" HOME="$S/home" USER="$(id -un)" TMPDIR="$S/home/tmp" CURL_CA_BUNDLE="$S/probe/r2.crt" \
    POKE_BACKUP_DIR="$out/backups" "$@" "${cmd[@]}" >"$out/stdout" 2>"$out/stderr"
  st2=$?
  echo "$label [$side]: exit=$st (second run $st2); files: $(ls "$out/backups" 2>/dev/null | sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/' | tr '\n' ' ')"
  echo "  journal order (one pipe):"; sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/g; s/\([0-9]+ bytes\)/(<n> bytes)/' "$out/combined"
  echo "  stdout: $(wc -l <"$out/stdout") lines; stderr: $(wc -l <"$out/stderr") lines"
done
rm -f infra/backup.main.sh
