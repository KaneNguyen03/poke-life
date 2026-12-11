#!/usr/bin/env bash
# v1-redact.sh: what save-log.sh's gitleaks call prints (--verbose --redact) for a full tailnet IPv6 address, with the head's rule and with V1 (the run stops at the first colon)
S=<scratch>; w="$(mktemp -d $S/priv/v1.XXXXXX)"
git -C $S/clone show HEAD:scripts/qa/gitleaks-logs.toml > $w/head.toml
node -e 'const fs=require("fs");const t=fs.readFileSync(process.argv[1],"utf8");const a="(?::[0-9a-f:]*))";if(!t.includes(a))process.exit(1);fs.writeFileSync(process.argv[2],t.replace(a,"(?::[0-9a-f]*))"))' $w/head.toml $w/v1.toml || { echo "V1 not applied"; exit 1; }
node -e 'const P=["fd"+"7a","115c","a1e0"].join(":");require("fs").mkdirSync(process.argv[1]+"/s",{recursive:true});require("fs").writeFileSync(process.argv[1]+"/s/file.txt",`connect to ${P}:ab12:4843:cd96:6200:a: timed out\n`)' $w
for cfg in head v1; do
  gitleaks dir $w/s --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow -c $w/$cfg.toml > $w/out-$cfg.txt 2>&1; code=$?
  fields="$(grep -oE '^[A-Za-z]+:' $w/out-$cfg.txt | sort -u | tr '\n' ' ')"
  tail_left=$(grep -c 'cd96:6200' $w/out-$cfg.txt); prefix_left=$(grep -ciE 'fd7a:115c:a1e0' $w/out-$cfg.txt); first_group=$(grep -c 'ab12' $w/out-$cfg.txt)
  echo "$cfg: gitleaks exit $code; fields printed: $fields; lines holding the prefix: $prefix_left, the first group: $first_group, the last groups: $tail_left"
done
rm -rf -- "$w"
