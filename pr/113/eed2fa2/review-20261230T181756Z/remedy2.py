import sys; S=sys.argv[1]; s=open(S+'/work/cut-small.sh').read()
def r(a,b):
    global s; assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r('''printf '#!/bin/sh\\necho "saved: $2"\\nexit "$ENDS"\\n\'''','''printf '#!/bin/sh -e\\necho "save-log: a note" >&2\\necho "saved: $2"\\nexit "$ENDS"\\n\'''')
r('for c in 0 1 2; do got+=" $(lost "$c")"; done\n','for c in 0 1 2; do got+=" $(lost "$c")"; done\ngot+=" $(cd "$repo" && ulimit -f 1024 && PATH="$t/bin:$PATH" STUB="$t/stub2" GITHUB_REPOSITORY=o/r ENDS=3 "$t/ar/archive-review.sh" 18 91 >&8 2>&8; echo "$?")"\n')
r('0:1 1:1 2:1" "with','0:1 1:1 2:1 3" "with')
open(S+'/work/cut-remedy2.sh','w').write(s)
