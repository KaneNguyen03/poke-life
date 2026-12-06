P=/tmp/tmp.ClQM6EA6fO/probe
R="bash $P/rv.sh"
echo "## shadowing (run started by an owner reply, id 90)"
$R "older valid, newer pending invalid (no submitted_at)" 90 "10|good" "11|bad|head|o|pending" "90|reply"
$R "older valid, newer DISMISSED invalid" 90 "10|good" "11|bad|head|o|2026-12-05T08:00:20Z|DISMISSED" "90|reply"
$R "older invalid, newer DISMISSED valid" 90 "10|bad" "11|good|head|o|2026-12-05T08:00:20Z|DISMISSED" "90|reply"
$R "id 60 invalid submitted 08:00:01, id 10 valid submitted 08:00:30" 90 "60|bad|head|o|2026-12-05T08:00:01Z" "10|good|head|o|2026-12-05T08:00:30Z" "90|reply"
$R "id 60 valid submitted 08:00:01, id 10 invalid submitted 08:00:30" 90 "60|good|head|o|2026-12-05T08:00:01Z" "10|bad|head|o|2026-12-05T08:00:30Z" "90|reply"
$R "a stranger's newer invalid 'QA review' after an owner valid one" 90 "10|good" "11|bad|head|stranger" "90|reply"
echo "## claimed QA review: what escapes (each starts its own run, head has no other QA review)"
for k in lower blankfirst bom space quote quotestart thanks; do $R "start=$k" 50 "50|$k"; done
echo "## the same escapes while the head holds an invalid QA review"
for k in lower blankfirst bom; do $R "start=$k, head invalid" 50 "10|bad" "50|$k"; done
echo "## commit_id not 40 hex"
$R "starting QA review with a 7-character commit_id" 50 "50|good|short"
$R "starting QA review with a null commit_id" 50 "50|good|none"
echo "## record and first line name another commit, posted on the head"
$R "start=mismatch" 50 "50|mismatch"
echo "## N2"
$R "start=hostile" 50 "50|hostile"
printf '   ESC bytes: %s, C1 bytes: %s, lines starting with ::: %s, U+202E: %s\n' "$(grep -c $'\x1b' $P/out)" "$(grep -cP '[\x{80}-\x{9f}]' $P/out)" "$(grep -c '^::' $P/out)" "$(grep -c $'‮' $P/out)"
cat -v "$P/out" | sed 's/^/   /' | cut -c1-200
ls "$P/PWNED" 2>&1 | sed 's/^/   /'
$R "start=ctor (severity constructor)" 50 "50|ctor"
cat "$P/out" | sed 's/^/   /'
echo "## base cut-off"
BASE=$(cat $P/old.sha) $R "base without the validator" 50 "50|bad"
BASE=0123456789abcdef0123456789abcdef01234567 $R "base commit not in the clone" 50 "50|good"
BASE= $R "empty BASE_SHA" 50 "50|good"
