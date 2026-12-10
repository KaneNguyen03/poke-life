#!/usr/bin/env bash
S=/tmp/tmp.1HiEPmFnYu; w="$(mktemp -d $S/priv/s3.XXXXXX)"; rev=24f75b58e6649dd2869ddd1eb91ff54271373cca
git -C $S/clone archive $rev scripts/qa | tar -x -C $w; q=$w/scripts/qa
{ echo 'pass=0; fail=0'; sed -n '/^ok() {/p' $q/qa.test.sh; sed -n '/^guard_flags=/p' $q/qa.test.sh; node $S/tools/extract-fn.cjs $q/qa.test.sh flags_of; grep -F 'ran scans with the same gitleaks flags as save-log.sh' $q/qa.test.sh; } > $w/check.sh
cp $q/save-log.sh $w/save-log.orig
try() { local name="$1" from="$2" to="$3"
  cp $w/save-log.orig $q/save-log.sh
  if [ -n "$from" ]; then node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const t=fs.readFileSync(f,"utf8");if(!t.includes(a)){console.error("NOT FOUND");process.exit(1)}fs.writeFileSync(f,t.split(a).join(b))' $q/save-log.sh "$from" "$to" || { echo "$name: edit not applied"; return; }; fi
  r="$(cd $w && here=$q bash -c 'source "$1"' _ $w/check.sh 2>&1)"
  printf '%-58s %s\n' "$name" "$(printf '%s' "$r" | head -1 | cut -c1-200)"
}
try "unchanged" "" ""
try "save-log.sh drops --ignore-gitleaks-allow" " --ignore-gitleaks-allow" ""
try "save-log.sh drops --redact" " --redact --verbose" " --verbose"
try "save-log.sh adds --max-decode-depth 8" "--ignore-gitleaks-allow \\" "--ignore-gitleaks-allow --max-decode-depth 8 \\"
try "save-log.sh adds --max-target-megabytes 5 after -c" '-c "$here/gitleaks-logs.toml" >' '-c "$here/gitleaks-logs.toml" --max-target-megabytes 5 >'
try "save-log.sh reorders --no-banner and --redact" "--no-banner --redact" "--redact --no-banner"
try "save-log.sh writes --log-level=error" "--log-level error" "--log-level=error"
try "save-log.sh renames \$scan to \$scandir" '"$scan"' '"$scandir"'
try "save-log.sh points -c at another file" '"$here/gitleaks-logs.toml"' '"$here/other-rules.toml"'
try "save-log.sh wraps the call in timeout 300" 'gitleaks dir "$scan"' 'timeout 300 gitleaks dir "$scan"'
try "save-log.sh moves --verbose to the end" "--redact --verbose --log-level error" "--redact --log-level error"
rm -rf -- "$w"
