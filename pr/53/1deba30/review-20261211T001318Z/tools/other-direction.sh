#!/usr/bin/env bash
# other-direction.sh: text that holds the tailnet IPv6 prefix but is not (only) an address, through the rule at three commits and the head's mask
S=<scratch>; w="$(mktemp -d $S/priv/od.XXXXXX)"
for r in 7783fb781bf0b478ce20142d76f543e5f802fb19 24f75b58e6649dd2869ddd1eb91ff54271373cca 1deba30a24b638de2ae9301a1da0b76f77f1a920; do git -C $S/clone show $r:scripts/qa/gitleaks-logs.toml > $w/cfg-${r:0:7}.toml; done
git -C $S/clone show HEAD:scripts/qa/qa.test.sh | sed -n "/^pass=0; fail=0\$/,/^held() {\$/p" | head -n -1 > $w/masked.sh
node -e '
const P = ["fd" + "7a", "115c", "a1e0"].join(":");
const v4 = [50 * 2, 60 + 10, 7 * 3, 2 * 5].join(".");
const rows = [
  ["the prefix, then \": \" and prose", `the tailnet prefix ${P}: every node gets an address from it`],
  ["the range in CIDR notation", `tailnet range ${P}::/48`],
  ["the prefix, then \":\" and a 32-digit hex string", `id ${P}:${"0123456789abcdef".repeat(2)}`],
  ["a path segment after the prefix and \":\"", `dir /srv/${P}:/data`],
  ["a version glued after the prefix", `release-${P}:1.2.3`],
  ["a host-like word after the prefix and \":\"", `node ${P}:node-a joined`],
  ["an IPv4-embedded tail holding a tailnet IPv4 address", `peer ${P}::${v4} up`],
  ["ten colon groups (too many for an address)", `key ${P}:1f2e:3d4c:5b6a:7988:a7b6:c5d4:e3f2 end`],
  ["a /64 example network", `net ${P}:ab12::/64`],
  ["the prefix as a JSON key", `{"${P}:": 1}`],
];
require("fs").writeFileSync(process.argv[1], JSON.stringify(rows));' $w/rows.json
n=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).length)' $w/rows.json)
printf 'input\trefused 7783fb7\trefused 24f75b5\trefused 1deba30\thead mask prints (prefix shown as <PREFIX>)\n'
for i in $(seq 0 $((n - 1))); do
  node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1]))[+process.argv[2]];require("fs").writeFileSync(process.argv[3],r[1]+"\n");process.stdout.write(r[0])' $w/rows.json $i $w/in.txt > $w/name
  res=""; for r in 7783fb7 24f75b5 1deba30; do rm -rf $w/g; mkdir $w/g; cp $w/in.txt $w/g/file.txt; gitleaks dir $w/g --no-banner --redact --log-level error --ignore-gitleaks-allow -c $w/cfg-$r.toml >/dev/null 2>&1; res="$res	$([ $? = 1 ] && echo yes || echo no)"; done
  m="$(source $w/masked.sh; masked "ok   x" 1 $w/in.txt | tail -n +2 | sed 's/^     | //' | sed -E 's/[fF][dD]7[aA]:115[cC]:[aA]1[eE]0/<PREFIX>/g; s/[0-9]{2,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}/<IPv4>/g')"
  printf '%s%s\t%s\n' "$(cat $w/name)" "$res" "$m"
done
rm -rf -- "$w"
