#!/usr/bin/env bash
# readme-tests.sh: test the README's new sentences at 24f75b5 on a git-archive copy (never the clone's working tree)
S=/tmp/tmp.1HiEPmFnYu; w="$(mktemp -d $S/priv/rd.XXXXXX)"; rev=24f75b58e6649dd2869ddd1eb91ff54271373cca
git -C $S/clone archive $rev scripts/qa .gitleaks.toml | tar -x -C $w; q=$w/scripts/qa
sed -n '/^pass=0; fail=0$/,/^ran() {$/p' $q/qa.test.sh > $w/fns.sh; sed -n '/^ran() {$/,/^}$/p' $q/qa.test.sh | tail -n +2 >> $w/fns.sh
git init -q --bare $w/remote.git; echo 0 > $w/n
save() { local n=$(( $(cat $w/n) + 1 )); echo $n > $w/n; (cd $S/clone && unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY && QA_LOGS_REMOTE=$w/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $q/save-log.sh "$1" "pr/1/abcdef0/review-1T${n}Z" >/dev/null 2>&1); echo $?; }
runran() { (cd $S/clone && here=$q t=$w/t PATH="${4:-$PATH}" guard_limit="${5:-120}" bash -c 'mkdir -p "$t"; source "$1"; [ -n "$5" ] && guard_limit=$5; ran "$4" "$2" "$3"; echo "counts pass=$pass fail=$fail" >&2' _ $w/fns.sh "$1" "$2" "${3:-1}" "${5:-}") 2>$w/counts; }
node -e '
const fs = require("fs"); const d = process.argv[1];
const svc = ["allure", "docker", "service"].join("-");
const link = `http://box.example:${4000 + 7013}/${svc}/projects/x/reports/5/index.html`;
const b64 = Buffer.from(link).toString("base64");
fs.writeFileSync(d + "/kelvin.txt", "expected " + link.replace("docker", "docKer") + "\n");
const head = Buffer.byteLength("FAIL stub sig (got 1, want 0)\n     | ");
fs.writeFileSync(d + "/sig.txt", "a".repeat(128 - head) + "DICM then " + b64 + "\n");
fs.writeFileSync(d + "/sig-file.txt", "a".repeat(128) + "DICM then " + b64 + "\n");
const v4 = [50 * 2, 60 + 10, 7 * 3, 2 * 5].join(".");
const v6 = ["fd" + "7a", "115c", "a1e0", "ab12", "4843", "cd96", "6200", "a"].join(":");
const host = ["box", "tail" + 1234, "ts", "net"].join(".");
fs.writeFileSync(d + "/v4.txt", `peer ${v4} up\n`); fs.writeFileSync(d + "/v6.txt", `peer ${v6} up\n`);
fs.writeFileSync(d + "/host.txt", `peer ${host} up\n`); fs.writeFileSync(d + "/link.txt", `see ${link}\n`);
' $w
echo "R-kelvin: a Kelvin-fold report link through ran, saved alone"
mkdir -p $w/k; runran "stub kelvin" $w/kelvin.txt > $w/k/out.txt; echo "  held back $(grep -c 'held back' $w/k/out.txt): $(grep -o 'held back by the log guard: [a-z-]*' $w/k/out.txt | sort -u | tr '\n' ' '); save-log.sh alone: exit $(save $w/k)"
echo "R-save: save-log.sh on a file with a signature at a fixed offset and an encoded report link (the file itself, not ran's output)"
mkdir -p $w/s; cp $w/sig-file.txt $w/s/file.txt; echo "  save-log.sh to a scratch remote: exit $(save $w/s); gitleaks alone on it: $(gitleaks dir $w/s --no-banner --redact --log-level error -c $q/gitleaks-logs.toml >/dev/null 2>&1; echo exit $?)"
mkdir -p $w/s2; runran "stub sig" $w/sig.txt > $w/s2/out.txt; echo "  through ran: held back $(grep -c 'held back' $w/s2/out.txt) of $(wc -l < $w/s2/out.txt) lines; save-log.sh alone on what ran printed: exit $(save $w/s2)"
echo "R-configs: .gitleaks.toml (CI secret-scan) and gitleaks-logs.toml on each raw form"
for f in v4 v6 host link; do mkdir -p $w/c-$f; cp $w/$f.txt $w/c-$f/file.txt; printf '  %-5s .gitleaks.toml exit %s, gitleaks-logs.toml exit %s\n' $f "$(gitleaks dir $w/c-$f --no-banner --redact --log-level error -c $w/.gitleaks.toml >/dev/null 2>&1; echo $?)" "$(gitleaks dir $w/c-$f --no-banner --redact --log-level error -c $q/gitleaks-logs.toml >/dev/null 2>&1; echo $?)"; done
echo "R-fail: gitleaks missing, exits 2, exits 1 with no report, exits 0 with a report that is not JSON, flags a new line each round, does not finish (limit 3 s)"
printf 'line one of a failing run\nline two\nline three\nline four\nline five\n' > $w/run.txt
mk() { mkdir -p "$w/$1"; printf '#!/bin/sh\n%s\n' "$2" > "$w/$1/gitleaks"; chmod 700 "$w/$1/gitleaks"; }
mk exit2 'exit 2'; mk exit1 'exit 1'
mk garbage 'for a; do case "$p" in --report-path) echo "not json" > "$a";; esac; p="$a"; done; exit 0'
echo 0 > $w/round; mk rounds "r=\$(( \$(cat $w/round) + 1 )); echo \$r > $w/round; for a; do case \"\$p\" in --report-path) echo \"[{\\\"RuleID\\\":\\\"stub-rule\\\",\\\"StartLine\\\":\$r,\\\"EndLine\\\":\$r}]\" > \"\$a\";; esac; p=\"\$a\"; done; exit 1"
mk hang "echo \$\$ > $w/hang.pid; exec sleep 600"
mkdir -p $w/nogl; for tool in node mktemp cat rm timeout bash; do ln -s "$(command -v $tool)" $w/nogl/$tool; done
for rc in 0 1; do
  for s in missing exit2 exit1 garbage rounds hang; do
    path="$w/$s:$PATH"; [ $s = missing ] && path=$w/nogl; lim=""; [ $s = hang ] && lim=3; echo 0 > $w/round
    s0=$(date +%s.%N); out="$(runran "stub label" $w/run.txt $rc "$path" "$lim")"; secs=$(echo "$(date +%s.%N) - $s0" | bc)
    extra=""; [ $s = hang ] && { hp=$(cat $w/hang.pid); sleep 0.5; extra=" hung gitleaks pid $hp: $([ -d /proc/$hp ] && echo STILL RUNNING || echo gone)"; }
    printf '  ran %s, %-8s %4.1fs | %s | %s%s\n' $rc $s $secs "$(printf '%s' "$out" | tr '\n' '/')" "$(cat $w/counts)" "$extra"
  done
done
rm -rf -- "$w"
