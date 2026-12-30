. <scratch>/work/lib.sh
world "$S/w6"; standin h "$W/h"; echo "load $(load)"; export SAVE=0-saved
mkdir -p "$W/st"; for mode in fails silent words vanishes; do fresh
 case $mode in fails) printf '#!/bin/sh\necho "stat: broken" >&2\nexit 1\n' ;; silent) printf '#!/bin/sh\nexit 0\n' ;; words) printf '#!/bin/sh\necho "File: x"\n' ;; vanishes) printf '#!/bin/sh\n/usr/bin/stat "$@"\nfor a; do :; done; rm -f "$a"\n' ;; esac > "$W/st/stat"; chmod 700 "$W/st/stat"
 XPATH="$W/st" run "$W/h/archive-review.sh" 9 7 > "$W/o" 2>&1; rc=$?
 echo "stat $mode | exit $rc | holds [$(holds)] | run-1.log: $(git -C "$R" show "qa-logs:$DEST/run-1.log" 2>/dev/null | paste -sd'~') | $(sed -E 's#^/[^ ]*/##' "$W/o" | head -3 | paste -sd'~' | cut -c1-200)"; done
