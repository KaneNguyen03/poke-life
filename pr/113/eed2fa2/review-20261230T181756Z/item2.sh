. <scratch>/work/lib.sh
world "$S/w2"; standin m "$W/m"; standin h "$W/h"
echo "load $(load)"; printf 'save | output | main: exit, stdout lines, stderr lines, remote | head: the same\n'
for s in 0-saved 0-unsaid 0-landed-unsaid 0-stderr-saved 1 1-landed 2 3 sig; do
 for w in kept gone full limit noout noerr neither; do
  line="$s | $w"
  for h in m h; do
   fresh; : > "$W/o"; : > "$W/e"; export SAVE="$s"; T="$W/$h/archive-review.sh"
   case $w in
    kept) run "$T" 9 7 > "$W/o" 2> "$W/e" ;;
    gone) exec 8> >(:); wait $!; run "$T" 9 7 >&8 2> "$W/e"; rc=$?; exec 8>&-; (exit $rc) ;;
    full) run "$T" 9 7 > /dev/full 2> "$W/e" ;;
    limit) truncate -s 1M "$W/cap"; (ulimit -f 1024; run "$T" 9 7 >> "$W/cap" 2> "$W/e") ;;
    noout) run "$T" 9 7 >&- 2> "$W/e" ;;
    noerr) run "$T" 9 7 > "$W/o" 2>&- ;;
    neither) run "$T" 9 7 >&- 2>&- ;;
   esac; rc=$?
   line+=" | $rc, out[$(cut -c1-34 "$W/o" | paste -sd'~')], err[$(sed -E 's#^/[^ ]*/##' "$W/e" | cut -c1-60 | paste -sd'~')], holds[$(holds)]"
  done
  echo "$line"
 done
done
ls -A "$W/tmp" | wc -l
