#!/usr/bin/env bash
# Run a failing stand-in job whose report goes to the hanging listener; sample every process of the run.
S=<S>
cd "$S/probe"
key=<marker>
run=$S/probe/runs/pssample
rm -rf "$run"; mkdir -p "$run"
bash mkcheckout.sh "$run/co" head
printf "%s\n" "$key" >"$run/keyfile"
printf 'ADMIN_EMAIL=a@example.com\nSENTRY_DSN=http://%s@127.0.0.1:%s/42\n' "$key" "$(awk '$1=="hang"{print $2}' ports.txt)" >"$run/envfile"
env -i PATH="$PATH" HOME="$run" TMPDIR="$run" PROBE_ENVFILE="$run/envfile" PROBE_CALLS="$run/calls" PROBE_RUN_STATUS=1 \
  bash "$run/co/infra/systemd/poke-life-job.sh" cleanup >"$run/stdout" 2>"$run/stderr" &
job=$!
: >"$run/samples"
for _ in $(seq 160); do
  for p in $(pgrep -s "$(ps -o sid= -p $$ | tr -d ' ')" 2>/dev/null); do
    [[ -r /proc/$p/cmdline ]] || continue
    args=$(tr '\0' ' ' </proc/$p/cmdline 2>/dev/null)
    [[ $args == *"$run"* || $args == curl* || $args == sed* || $args == tail* || $args == openssl* ]] || continue
    c=$(tr "\0" "\n" </proc/$p/cmdline | grep -c -F -f "$run/keyfile" 2>/dev/null)
    e=$(tr '\0' '\n' </proc/$p/environ 2>/dev/null | grep -c -F -f "$run/keyfile")
    printf '%s|%s|cmdline_has_key=%s|environ_has_key=%s\n' "${args%% *}" "$(echo "$args" | sed "s#$run#<run>#g" | cut -c1-90)" "$c" "$e" >>"$run/samples"
  done
  ps -eo args >>"$run/ps-all"
  sleep 0.04
done
wait $job
echo "job exit=$?"
sort -u "$run/samples"
echo "ps -eo args lines holding the key: $(grep -c -F -f "$run/keyfile" "$run/ps-all")"
echo "temp files in TMPDIR after the run: $(find "$run" -maxdepth 1 -name 'tmp.*' | wc -l)"
echo "journal (stderr) lines holding the key: $(grep -c -F -f "$run/keyfile" "$run/stderr")"
