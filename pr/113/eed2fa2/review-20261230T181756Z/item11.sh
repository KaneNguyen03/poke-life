. <scratch>/work/lib.sh
# my own stand-in and tee states; the limit is 2000 bytes in a copy of the head, so "over" is 2001 bytes
rm -rf "$S/w11"; world "$S/w11"; echo "load $(load)"; a="$W/api/repos_o_r_actions_runs"
zip_of 1 <(echo small); zip_of 2 <(head -c 1981 /dev/zero | tr '\0' x; echo); zip_of 3 <(head -c 1982 /dev/zero | tr '\0' x; echo)
echo 'gh: Server Error (HTTP 410)' > "${a}_4_logs.fail"; echo 'gh: Not Found (HTTP 404)' > "${a}_5_logs.fail"; head -c 60 "${a}_1_logs" > "${a}_6_logs"
mkdir "$W/tools"; for f in /usr/bin/*; do n="${f##*/}"; [ "$n" = tee ] || [ "$n" = gh ] || ln -s "$f" "$W/tools/$n"; done; ln -s "$W/bin/gh" "$W/tools/gh"
for v in m h; do standin $v "$W/$v"; python3 -I - "$W/$v/save-log.sh" <<'E'
import sys; p=sys.argv[1]; s=open(p).read(); i=s.index('case "$SAVE"')
open(p,'w').write(s[:i]+'''r="${SAVE%%-*}"; case "$SAVE" in *landed*|0-lines) land "$@" ;; esac
case "$SAVE" in 0-lines) echo "saved: $2"; echo "commit: abc"; echo "url: https://x/$2" ;; 0-nothing-changed) echo "save-log: nothing changed in $2" ;;
 3-lines) printf 'RuleID:      some-rule\\nFile:        review.md\\n\\n'; echo "save-log: gitleaks found a secret; nothing was saved" >&2 ;; *-line) echo "save-log: ends with $r" >&2 ;; 1-landed) echo "save-log: pushed abc, could not ask" >&2 ;; esac
exit "$r"
''')
E
done; sed -i 's/^limit=104857600$/limit=2000/' "$W/h/archive-review.sh"
teeset() { rm -f "$W/tools/tee"; case "$1" in works) ln -s /usr/bin/tee "$W/tools/tee"; return ;; missing) return ;; not-executable) echo x > "$W/tools/tee"; return ;; esac; case "$1" in works | missing | not-executable) ;;
 fails-before) printf '#!/bin/sh\nexit 1\n' ;; fails-after) printf '#!/bin/sh\n/usr/bin/tee "$@"\nexit 1\n' ;; read-only) printf '#!/bin/sh\nexec /usr/bin/tee %s/nowhere/said\n' "$W" ;; size-limit) printf '#!/bin/sh\nulimit -f 0\nexec /usr/bin/tee "$@"\n' ;; esac > "$W/newtee"; mv "$W/newtee" "$W/tools/tee"; chmod 700 "$W/tools/tee"; }
one() { IFS=/ read -r st log tee sv <<<"$1"; case $st in new) c=$BASE ;; there) c=$THERE ;; archived) c=$KEPT ;; esac
 case $log in small) echo 1 ;; exact) echo 2 ;; over) echo 3 ;; two-one-over) printf '1\n3\n' ;; expired) echo 4 ;; not-found) echo 5 ;; read-fails) echo 6 ;; esac > "$W/runs"; teeset "$tee"; fresh "$c"
 (ulimit -v 8388608; cd "$S/clone"; SAVE="$sv" PATH="$W/tools" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r timeout -k 5 600 "$W/$2/archive-review.sh" 9 7 > "$W/o" 2>&1); rc=$?
 sed -i -E 's/[0-9a-f]{40}/<c>/g; s#/tmp\.[A-Za-z0-9]+#/<t>#g; s/line [0-9]+: +[0-9]+/line N/; s/^ +[0-9]+ /N /' "$W/o"; sorted="$(grep . "$W/o" | LC_ALL=C sort | sha256sum | cut -c1-8)"; plain="$(sha256sum < "$W/o" | cut -c1-8)"
 rem="$(git -C "$R" ls-tree -r qa-logs "$DEST" | sha256sum | cut -c1-8)"; }
while read -r kind name want; do [ "$kind" != order ] || continue
 one "$name" m; m="$rc $sorted $rem"; one "$name" h; h="$rc $sorted $rem"; read -r a1 b1 c1 <<<"$m"; read -r a2 b2 c2 <<<"$h"
 echo "$kind | $name | author $want | mine $a1>$a2 | lines $([ $b1 = $b2 ] && echo same || echo differ) | remote $([ $c1 = $c2 ] && echo same || echo differ)"
done < "$S/work/picked.txt"
echo "== the order cases, 10 runs each: the distinct orders main and the head print, with counts"
while read -r kind name want; do [ "$kind" = order ] || continue; for v in m h; do for i in $(seq 10); do one "$name" $v; echo "$rc/$sorted/$plain"; done | sort | uniq -c | awk '{print $1"x "$2}' | paste -sd' ' | sed "s#^#$name | $v | #"; done; done < "$S/work/picked.txt"
