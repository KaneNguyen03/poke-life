#!/usr/bin/env bash
S=/tmp/tmp.1HiEPmFnYu; w="$(mktemp -d "$S/priv/num.XXXXXX")"
node -e 'const svc=["allure","docker","service"].join("-");const n=+process.argv[1];process.stdout.write(Array.from({length:n},(_,i)=>`check ${i}: http://h${i}.example:4050/${svc}/projects/x`).concat(["again: http://h7.example:4050/"+svc+"/projects/x"]).join("\n")+"\n")' 10000 > "$w/in.txt"
for rev in 7783fb7 e4af794; do
  git -C $S/clone show $rev:scripts/qa/qa.test.sh | sed -n "/^pass=0; fail=0\$/,/^held() {\$/p" | head -n -1 > "$w/m-$rev.sh"
  s0=$(date +%s.%N)
  (source "$w/m-$rev.sh"; timeout 120 bash -c "source $w/m-$rev.sh; masked 'FAIL x (got 1, want 0)' 1 $w/in.txt" > "$w/out-$rev.txt"); code=$?
  secs=$(echo "$(date +%s.%N) - $s0" | bc)
  printf '%s: exit %s, %.1f s, %s lines, distinct numbers %s, max %s, line 8 and the repeat: %s\n' "$rev" "$code" "$secs" "$(wc -l < "$w/out-$rev.txt")" \
    "$(grep -oE '<report server [0-9]+>' "$w/out-$rev.txt" | sort -u | wc -l)" "$(grep -oE '<report server [0-9]+>' "$w/out-$rev.txt" | grep -oE '[0-9]+' | sort -n | tail -1)" \
    "$(sed -n '9p;$p' "$w/out-$rev.txt" | grep -oE '<report server [0-9]+>' | tr '\n' ' ')"
done
rm -rf -- "$w"
