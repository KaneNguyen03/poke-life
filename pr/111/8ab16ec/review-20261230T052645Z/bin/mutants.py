import shutil,os,difflib
S='<scratch>'; src=open(S+'/head/scripts/qa/save-log.sh').read()
look='    sleep "$pause"\n    in_time\n'
first='  if [ "$attempt" -gt 1 ]; then\n    in_time\n'
bad=[l for l in src.split('\n') if l.startswith('[[ "$race" =~')][0]+'\nread -r race_limit window window_max <<<"$race"\n'
test='[ "$replace" != "$dest" ] && tgit cat-file -e "$parent:$dest" 2>/dev/null'
fetch='  parent="$(tgit rev-parse -q --verify HEAD || true)"\n'
lay='if [ -n "$replace" ] && { [ "$replace" != "$dest" ]'
dirt='if [ "$dest" = evals/review/trend.md ] && [ -d "$src" ]; then'
one='one space apart); nothing was saved" >&2; exit 1'
M={
'A01-R1a-look-removed':[(look,'    sleep "$pause"\n')],
'A02-R1b-look-before-wait':[(look,'    in_time\n    sleep "$pause"\n')],
'A03-R1c-look-after-fetch':[(look,'    sleep "$pause"\n'),(fetch,fetch+'  [ "$attempt" = 1 ] || in_time\n')],
'A04-R1d-look-only-after-lost-push':[(look,'    sleep "$pause"\n    [ "$((attempt - 1))" != "$lost" ] || in_time\n')],
'A05-R1e-look-warns-only':[(look,'    sleep "$pause"\n    (in_time) || true\n')],
'A06-R2a-order-put-back':[(bad,''),(lay,bad+lay)],
'A07-R2b-before-trend-folder':[(bad,''),(dirt,bad+dirt)],
'A08-R2c-old-message':[('of at most nine digits (milliseconds, no leading zeros, one space apart)','of milliseconds')],
'A09-R2d-exit-2':[(one,one[:-1]+'2')],
'A10-R3a-worktree-test':[(test,'[ "$replace" != "$dest" ] && [ -e "$tmp/$dest" ]')],
'A11-R3b-reflog-tip':[(test,test.replace('$parent:','qa-logs@{1}:'))],
'A12-R3c-first-try-only':[(test,'[ "$attempt" = 1 ] && '+test)],
'A13-R3d-also-replace-on-retry':[(test,'{ [ "$replace" != "$dest" ] || [ "$attempt" -gt 1 ]; } && tgit cat-file -e "$parent:$dest" 2>/dev/null')],
'A14-R3e-also-fill-on-retry':[('  if [ -n "$fill" ]; then\n    while','  if [ -n "$fill" ] && [ "$attempt" = 1 ]; then\n    while')],
'A15-R3f-test-removed':[(test,'false')],
'A16-R3g-own-lost-commit':[(test,test.replace('$parent:','${sha:-$parent}:'))],
'A17-R3h-first-tip':[(fetch,fetch+'  first="${first:-$parent}"\n'),(test,test.replace('$parent:','$first:'))],
'M01-try-allowed-at-exactly-deadline':[('[ "$left" -le 0 ] || return 0','[ "$left" -lt 0 ] || return 0')],
'M02-clock-after-wait-not-before':[(first,'  if [ "$attempt" -gt 1 ]; then\n    left=$((deadline - $(date +%s%3N))); [ "$left" -ge 0 ] || left=0\n')],
'M03-test-skipped-for-a-file':[(test,'[ -d "$src" ] && '+test)],
'M04-test-skipped-on-first-try':[(test,'[ "$attempt" -gt 1 ] && '+test)],
'M05-gives-up-half-a-second-early':[('[ "$left" -le 0 ] || return 0','[ "$left" -le 500 ] || return 0')],
'M06-gives-up-when-wait-exceeds-time-left':[('[ "$pause" -le "$left" ] || pause=$left','[ "$pause" -le "$left" ] || { race_over=1; deadline=0; in_time; }')],
'M07-part-counts-as-saved':[(test+'; then\n',test+'; then\n    if [ "$attempt" -gt 1 ] && [ -z "$(LC_ALL=C comm -z -23 <(tree_of "$parent" | { grep -zE "^[0-9a-f]+ $dest_re(/|$)" || true; }) <(scanned_blobs) | tr -d "\\0")" ]; then saved "$parent"; fi\n')],
'M08-same-bytes-refused-on-retry':[('    if cmp -s <(tree_of "$parent" |','    if [ "$attempt" = 1 ] && cmp -s <(tree_of "$parent" |')],
'M09-ten-digits-taken':[('{0,8})( (0|[1-9][0-9]{0,8})){2}$','{0,9})( (0|[1-9][0-9]{0,9})){2}$')],
'M10-variable-judged-after-the-scan':[(bad,''),('repo="$(git rev-parse --show-toplevel)"\n',bad+'repo="$(git rev-parse --show-toplevel)"\n')],
'M11-looks-at-parent-folder-only-files':[(test,test.replace('$parent:$dest"','$parent:$dest/$(ls "$stage" | tail -n 1)"'))],
}
open(S+'/bin/mutants.txt','w').write('\n'.join(M)+'\n')
os.makedirs(S+'/logs/mutants',exist_ok=True)
for n,subs in M.items():
    s=src
    for a,b in subs:
        assert s.count(a)==1,(n,s.count(a),a); s=s.replace(a,b)
    d=f'{S}/mut/{n}'; shutil.rmtree(d,ignore_errors=True); shutil.copytree(S+'/head/scripts/qa',d); open(d+'/save-log.sh','w').write(s)
    open(f'{S}/logs/mutants/{n}.diff','w').write(''.join(difflib.unified_diff(src.splitlines(1),s.splitlines(1),'head','wrong',n=1)))
