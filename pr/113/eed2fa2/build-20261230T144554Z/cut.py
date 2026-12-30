import re,sys
src,dst,root=sys.argv[1:4]   # root = checkout whose scripts are tested
L=open(src).read().split('\n')
def idx(p,a=0):
    for i in range(a,len(L)):
        if L[i].startswith(p): return i
    raise SystemExit('no '+p)
pre=L[:idx('# M1: a path outside')]
g=idx('# A stub gh:'); ge=idx('# archive-ci-run.sh: run 500')
q=idx('QA="Independent QA review'); qe=idx('{ rev 1 o')
a=idx('mkdir -p "$t/stub2/api"'); r=idx('cat > "$t/racegit"')
z1=idx('mkdir -p "$t/z" &&'); z2=idx('printf \'#!/bin/sh\\necho 301')
e=idx('apr 16 81@'); end=idx('R="$t/rb"; mkdir')
body=pre+L[g:ge]+L[q:qe]+L[a:r]+L[z1:z2+0]+L[e:end]+['echo "cut: $pass/$((pass + fail)) passed"','[ "$fail" -eq 0 ]']
body.insert(len(pre)+ge-g+qe-q+r-a,': > "$t/stub2/run-view"; chmod +x "$t/stub2/run-view"'); t='\n'.join(body).replace('here="$(cd "$(dirname "$0")" && pwd)"','here="${QA_HERE:-%s/scripts/qa}"'%root,1).replace('repo="$(git -C "$here" rev-parse --show-toplevel)"','repo="%s"'%root,1)
open(dst,'w').write(t+'\n')
