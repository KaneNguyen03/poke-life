#!/usr/bin/env bash
S=<S>
cd "$S/probe"
names=()
for d in $(seq 1 45 | awk '{ if ($1 % 3 == 0 || $1 < 9) print $1 }'); do
  names+=("poke-life-$(date -u -d "2026-12-25 - $d days" +%Y-%m-%d)T193000Z.dump")
done
for side in main head; do
  for impossible in no yes; do
    [[ $side == main && $impossible == yes ]] || [[ $impossible == no || $side == head ]] || continue
    r=$S/probe/runs/rotate-$side-$impossible
    rm -rf "$r"; mkdir -p "$r/b"
    bash mkcheckout.sh "$r/co" "$side"
    for n in "${names[@]}"; do : >"$r/b/$n"; done
    [[ $impossible == no ]] || : >"$r/b/poke-life-2026-02-30T193000Z.dump"
    env -i PATH="$PATH" HOME="$r" TMPDIR="$r" PROBE_ENVFILE=/dev/null PROBE_CALLS=/dev/null POKE_BACKUP_DIR="$r/b" \
      bash "$r/co/infra/backup.sh" >"$r/out" 2>&1
    st=$?
    ls "$r/b" | grep -v "$(date -u +%Y-%m-%d)T" | sort >"$r/kept"
    echo "$side, impossible date file: $impossible -> exit=$st, kept $(wc -l <"$r/kept") of $(( ${#names[@]} + $([[ $impossible == yes ]] && echo 1 || echo 0) )) old files; last line: $(tail -1 "$r/out" | sed "s#$r#<run>#g")"
  done
done
r=$S/probe/runs
echo "main (no impossible file) vs head (with it), kept sets differ only by the impossible file:"
diff "$r/rotate-main-no/kept" "$r/rotate-head-yes/kept"
echo "head with vs without the impossible file:"
diff "$r/rotate-head-no/kept" "$r/rotate-head-yes/kept"
echo "main with the impossible file:"
rr=$r/rotate-main-yes; rm -rf "$rr"; mkdir -p "$rr/b"; bash mkcheckout.sh "$rr/co" main
for n in "${names[@]}"; do : >"$rr/b/$n"; done; : >"$rr/b/poke-life-2026-02-30T193000Z.dump"
env -i PATH="$PATH" HOME="$rr" TMPDIR="$rr" PROBE_ENVFILE=/dev/null PROBE_CALLS=/dev/null POKE_BACKUP_DIR="$rr/b" bash "$rr/co/infra/backup.sh" >"$rr/out" 2>&1
echo "  exit=$?; last line: $(tail -1 "$rr/out" | sed "s#$rr#<run>#g")"
