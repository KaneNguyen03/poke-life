import shutil,difflib
S='<scratch>'; src=open(S+'/head/scripts/qa/save-log.sh').read()
dl='deadline=$(($(date +%s%3N) + race_limit)) lost=0\n'
first='  if [ "$attempt" -gt 1 ]; then\n    in_time\n'
M={
'T1-109-deadline-at-first-retry':[(dl,'deadline= lost=0\n'),(first,'  if [ "$attempt" -gt 1 ]; then\n    [ -n "$deadline" ] || deadline=$(($(date +%s%3N) + race_limit))\n    in_time\n')],
'T2-109-deadline-before-the-scan':[(dl,'lost=0\n'),('scan_limit=120\n','deadline=$(($(date +%s%3N) + race_limit))\nscan_limit=120\n')],
'T3-109-real-second-more-per-wait':[('    sleep "$pause"\n','    sleep "$pause"; /usr/bin/sleep 1\n')],
'T4-109-real-5s-after-the-message':[('run the same save again" >&2\n  exit 1\n}\ndeadline','run the same save again" >&2\n  /usr/bin/sleep 5\n  exit 1\n}\ndeadline')],
'T5-109-doubled-deadline':[(dl,dl.replace('+ race_limit','+ 2 * race_limit'))],
}
for n,subs in M.items():
    s=src
    for a,b in subs:
        assert s.count(a)==1,(n,s.count(a),a); s=s.replace(a,b)
    d=f'{S}/mut/{n}'; shutil.rmtree(d,ignore_errors=True); shutil.copytree(S+'/head/scripts/qa',d); open(d+'/save-log.sh','w').write(s)
    open(f'{S}/logs/mutants/{n}.diff','w').write(''.join(difflib.unified_diff(src.splitlines(1),s.splitlines(1),'head','wrong',n=1)))
l=open(S+'/bin/mutants.txt').read(); open(S+'/bin/mutants.txt','w').write('\n'.join(M)+'\n'+l)
