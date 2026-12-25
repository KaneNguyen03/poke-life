#!/usr/bin/env bash
# termdump.sh <label> <main|head> <group|pid> : TERM during the dump; what is left
S=<S>
label=$1 side=$2 target=$3
cd "$S/clone"
git show origin/main:infra/backup.sh >infra/backup.main.sh && chmod +x infra/backup.main.sh
out=$S/probe/cmp/$label
rm -rf "$out"; mkdir -p "$out"
if [[ $side == main ]]; then cmd=(infra/backup.main.sh); else cmd=(infra/systemd/poke-life-job.sh backup); fi
setsid bash -c 'echo $$ >"$0/pid"; exec env -i PATH="$PATH" HOME="$1" USER="$(id -un)" TMPDIR="$1/tmp" CURL_CA_BUNDLE="$2" POKE_R2_CREDENTIALS="$3" POKE_BACKUP_DIR="$0/backups" "${@:4}" >"$0/journal" 2>&1' \
  "$out" "$S/home" "$S/probe/r2.crt" "$S/creds/r2-ok.env" "${cmd[@]}" &
w=$!
for _ in $(seq 100); do [[ -s $out/pid ]] && break; sleep 0.05; done
pid=$(<"$out/pid")
t0=$(date +%s.%N)
for _ in $(seq 600); do
  p=$(ls "$out"/backups/*.partial 2>/dev/null | head -1)
  [[ -n $p && $(stat -c %s "$p" 2>/dev/null || echo 0) -gt 2000000 ]] && break
  sleep 0.05
done
ts=$(date +%s.%N)
if [[ $target == group ]]; then kill -TERM -- "-$pid"; else kill -TERM "$pid"; fi
wait "$w"; st=$?
te=$(date +%s.%N)
sleep 3
printf '%s: TERM to %s %.1fs into the run; exit=%s; TERM-to-end=%.1fs; load=%s\n' "$label" "$target" "$(awk "BEGIN{print $ts-$t0}")" "$st" "$(awk "BEGIN{print $te-$ts}")" "$(cut -d' ' -f1 /proc/loadavg)"
sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/g; s/\([0-9]+ bytes\)/(<n> bytes)/; s/^/  journal| /' "$out/journal"
echo "  files 3 s after the end: $(ls "$out/backups" 2>/dev/null | sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/' | tr '\n' ' ')"
echo "  processes of the session left: $(pgrep -s "$pid" | wc -l); pg_dump sessions still in Postgres: $(scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T db psql -U poke -qtA -d postgres -c "SELECT count(*) FROM pg_stat_activity WHERE application_name = 'pg_dump'")"
rm -f infra/backup.main.sh
