set -u
S=<scratch>
. $S/sf2/fx.sh
fake_token() { head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36 | sed 's/^/ghp_/'; }
out=$S/logs/sf2-stall-check.txt
echo "SF2 case of qa.test.sh (11 fixtures built by its own fx, a symlink, review.md, notes.zip), saved to a throwaway remote under timeout 120 s" > $out
:
:
for round in 1 2 3 4 5 6 7 8; do
  for which in main head; do
    d=$(mktemp -d -p $S/sf2); mkdir -p $d/bin $d/outside
    for k in png png+zip ztxt jpg zip1 zip4 zip5 tail zlibtail latin1 utf16; do fx "$d/bin/$k.bin" "$k" "$(fake_token)"; done
    mv "$d/bin/png.bin" "$d/bin/shot.png"; mv "$d/bin/zip5.bin" "$d/bin/trace.zip"
    echo harmless > $d/outside/target.txt && ln -s $d/outside/target.txt $d/bin/link.txt
    printf '# Review\n\nimport { x } from "y";\n' > $d/bin/review.md; echo "harmless text" > $d/bin/notes.zip
    s=$(date +%s.%N)
    (cd $S/clone && env -u GH_TOKEN -u GITHUB_TOKEN QA_LOGS_REMOTE=$S/probe/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid timeout 120 bash $S/$which-qa/scripts/qa/save-log.sh $d/bin "pr/997/abcdef0/live-2026121${round}T00000$([ $which = main ] && echo 1 || echo 2)Z" > $d/out 2>&1); code=$?
    echo "round $round $which: exit $code in $(echo "$(date +%s.%N) - $s" | bc | cut -c1-5) s, $(grep -c '' $d/out) lines, $(grep -o 'not kept: [0-9]*' $d/out)" >> $out
    rm -rf -- "$d"
  done
done
