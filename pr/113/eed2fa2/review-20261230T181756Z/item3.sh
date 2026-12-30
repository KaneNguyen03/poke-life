. <scratch>/work/lib.sh
world "$S/w3"; standin m "$W/m"; standin h "$W/h"; echo "load $(load)"
# record the ignored-signal mask each gh sees
sed -i '2i printf "%s ign=%s\\n" "$*" "$(sed -n "s/^SigIgn:.//p" /proc/$$/status)" >> "$W/mask"' "$W/bin/gh"
for state in there-this there-other there-no-review absent; do for v in m h; do fresh; : > "$W/mask"
 # state is set by the stand-in, so that the first question sees no folder and the second sees it
 case $state in there-this) c=$KEPT ;; there-other) c=$OTHER ;; there-no-review) c=$THERE ;; absent) c=$BASE ;; esac
 printf '#!/bin/sh\necho "save-log: ended" >&2\ngit -C "%s" update-ref refs/heads/qa-logs %s\nexit 1\n' "$R" "$c" > "$W/$v/save-log.sh"
 run "$W/$v/archive-review.sh" 9 7 > "$W/o" 2>&1; rc=$?
 echo "$state | $v | exit $rc | $(sed -E 's/[0-9a-f]{40}/<c>/g' "$W/o" | paste -sd'~') | gh calls $(wc -l < "$W/mask") | masks $(sed 's/.*ign=//' "$W/mask" | uniq -c | paste -sd' ')"
done; done
