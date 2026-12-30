. <scratch>/work/lib.sh
# limit lowered to 2000 bytes in a copy of the head, and a remote that refuses a larger blob, as GitHub's page says it does
world "$S/w7"; echo "load $(load)"; a="$W/api/repos_o_r"
tok="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"
i=0; for b in "log over the limit" "quotes $tok" "fine"; do i=$((i+1)); jq -n --argjson i $i --arg b "Independent QA review $b. Verdict: pass" '{id:(10+$i),user:{login:"o"},body:$b,commit_id:("\($i)"+"234567890abcdef1234567890abcdef12345678"),submitted_at:"2026-12-0\($i)T01:00:00Z",html_url:"https://x/r"}' > "${a}_pulls_9_reviews_1$i"; done
rm "${a}_pulls_9_reviews_7"; jq -s . "${a}"_pulls_9_reviews_1[123] > "${a}_pulls_9_reviews"
sed -i 's#^case "$1 $2" in "run list") .*#case "$1 $2" in "run list") case "$*" in *" 1234567890"*) echo 1 ;; *" 2234567890"*) echo 2 ;; *) echo 3 ;; esac; exit ;; "run view") echo "CI run $3: success"; exit ;; esac#' "$W/bin/gh"
zip_of 1 <(seq 1 1000); zip_of 2 <(echo two); zip_of 3 <(echo three)
cat > "$R/hooks/pre-receive" <<'H'
#!/bin/bash
while read -r o n r; do git rev-list --objects "$n" --not "$o" | cut -d' ' -f1 | git cat-file --batch-check='%(objecttype) %(objectsize)' | awk '$1=="blob" && $2>2000 {b=1} END {exit b}' || { echo "error: GH001: Large files detected." >&2; exit 1; }; done
H
chmod 700 "$R/hooks/pre-receive"
mkdir -p "$W/m" "$W/h" "$W/notee"; cp -r "$S/m/scripts" "$W/m/"; cp -r "$S/h/scripts" "$W/h/"; sed -i 's/^limit=104857600$/limit=2000/' "$W/h/scripts/qa/archive-review.sh"; grep -c '^limit=2000$' "$W/h/scripts/qa/archive-review.sh"
printf '#!/bin/sh\nexit 1\n' > "$W/notee/tee"; chmod 700 "$W/notee/tee"
for v in m h; do fresh; for round in 1 2; do echo "-- $v, merge $round, tee fails"; XPATH="$W/notee" run "$W/$v/scripts/qa/archive-pr.sh" 9 2>&1 | sed -E 's/[0-9a-f]{40}/<c>/g; s#/tmp/[^ ]*#<path>#g' | cut -c1-420; done
 git -C "$R" ls-tree -r -l qa-logs pr | awk '{print "   " $4, $5}'; git -C "$R" show "qa-logs:pr/9/1234567/review-20261201T010000Z/run-1.log" 2>/dev/null | head -2
 git -C "$R" show "qa-logs:pr/9/2234567/review-20261202T010000Z/withheld.txt" 2>/dev/null | sed -E 's#/tmp/[^ ]*#<path>#g'; done
echo "token on the remote: $(git -C "$R" log -p qa-logs | grep -cF "${tok:6:20}")"
