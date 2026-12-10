#!/usr/bin/env bash
S=/tmp/tmp.1HiEPmFnYu; clone="$S/clone"; forms="$S/priv/v6forms2.json"
w="$(mktemp -d "$S/priv/v6b.XXXXXX")"
git -C $clone show 7783fb781bf0b478ce20142d76f543e5f802fb19:scripts/qa/qa.test.sh | sed -n "/^pass=0; fail=0\$/,/^held() {\$/p" | head -n -1 > "$w/masked.sh"
git -C $clone show 7783fb781bf0b478ce20142d76f543e5f802fb19:scripts/qa/gitleaks-logs.toml > "$w/cfg.toml"
n=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).length)' "$forms")
printf 'set\tform\tguard_raw\tmask_changed\tguard_after_mask\tport_visible\tprinted (address shapes replaced)\n'
for i in $(seq 0 $((n - 1))); do
  node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1]))[+process.argv[2]];require("fs").writeFileSync(process.argv[3],f[2]+"\n");require("fs").writeFileSync(process.argv[4],f[0]+"\t"+f[1]+"\t"+f[3])' "$forms" "$i" "$w/in.txt" "$w/meta"
  IFS=$'\t' read -r set kind port < "$w/meta"
  rm -rf "$w/g"; mkdir "$w/g"; cp "$w/in.txt" "$w/g/file.txt"
  gitleaks dir "$w/g" --no-banner --redact --log-level error --ignore-gitleaks-allow -c "$w/cfg.toml" >/dev/null 2>&1; gr=$?
  (source "$w/masked.sh"; masked "ok   x" 1 "$w/in.txt") | tail -n +2 | sed 's/^     | //' > "$w/m.txt"
  changed=no; cmp -s "$w/m.txt" "$w/in.txt" || changed=yes
  rm -rf "$w/g"; mkdir "$w/g"; cp "$w/m.txt" "$w/g/file.txt"
  gitleaks dir "$w/g" --no-banner --redact --log-level error --ignore-gitleaks-allow -c "$w/cfg.toml" >/dev/null 2>&1; ga=$?
  pv=-; [ -n "$port" ] && { grep -qE "<tailnet address [0-9]+>\]?:$port([^0-9]|$)" "$w/m.txt" && pv=yes || pv=no; }
  shown="$(sed -E 's/[fF][dD]7[aA]:115[cC]:[aA]1[eE]0[0-9a-fA-F:]*/<RAW ADDRESS LEFT>/g' "$w/m.txt")"
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$set" "$kind" "$gr" "$changed" "$ga" "$pv" "$shown"
done
rm -rf -- "$w"
