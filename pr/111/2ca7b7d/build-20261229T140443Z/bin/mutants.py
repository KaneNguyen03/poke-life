import sys,shutil,os
L=sys.argv[1]; src=open(L+'/head/scripts/qa/save-log.sh').read()
look='    sleep "$pause"\n    in_time\n'
bad=[l for l in src.split('\n') if l.startswith('[[ "$race" =~')][0]+'\nread -r race_limit window window_max <<<"$race"\n'
test='''[ "$replace" != "$dest" ] && tgit cat-file -e "$parent:$dest" 2>/dev/null'''
fetch='''  parent="$(tgit rev-parse -q --verify HEAD || true)"\n'''
lay='if [ -n "$replace" ] && { [ "$replace" != "$dest" ]'
dirt='if [ "$dest" = evals/review/trend.md ] && [ -d "$src" ]; then'
M={
'R1a-look-removed':[(look,'    sleep "$pause"\n')],
'R1b-look-before-wait':[(look,'    in_time\n    sleep "$pause"\n')],
'R1c-look-after-fetch':[(look,'    sleep "$pause"\n'),(fetch,fetch+'  [ "$attempt" = 1 ] || in_time\n')],
'R1d-look-only-after-lost-push':[(look,'    sleep "$pause"\n    [ "$((attempt - 1))" != "$lost" ] || in_time\n')],
'R1e-look-warns-only':[(look,'    sleep "$pause"\n    (in_time) || true\n')],
'R2a-order-put-back':[(bad,''),(lay,bad+lay)],
'R2b-before-trend-folder':[(bad,''),(dirt,bad+dirt)],
'R2c-old-message':[('of at most nine digits (milliseconds, no leading zeros, one space apart)','of milliseconds')],
'R2d-exit-2':[('one space apart); nothing was saved" >&2; exit 1','one space apart); nothing was saved" >&2; exit 2')],
'R3a-worktree-test':[(test,'[ "$replace" != "$dest" ] && [ -e "$tmp/$dest" ]')],
'R3b-wrong-ref':[(test,test.replace('$parent:','qa-logs@{1}:'))],
'R3c-first-try-only':[(test,'[ "$attempt" = 1 ] && '+test)],
'R3d-also-replace':[(test,'{ [ "$replace" != "$dest" ] || [ "$attempt" -gt 1 ]; } && tgit cat-file -e "$parent:$dest" 2>/dev/null')],
'R3e-also-fill-on-retry':[('  if [ -n "$fill" ]; then\n    while','  if [ -n "$fill" ] && [ "$attempt" = 1 ]; then\n    while')],
'R3f-test-removed':[(test,'false')],
}
for n,subs in M.items():
    s=src
    for a,b in subs:
        assert s.count(a)==1,(n,s.count(a)); s=s.replace(a,b)
    d=f'{L}/mut/{n}'; shutil.copytree(L+'/head/scripts/qa',d+'/scripts/qa'); open(d+'/scripts/qa/save-log.sh','w').write(s)
print('\n'.join(M))
