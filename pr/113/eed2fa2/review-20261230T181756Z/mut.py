import os,shutil,subprocess,sys
S=sys.argv[1]; root=S+'/h/scripts/qa'; src=open(root+'/archive-review.sh').read()
g={'__name__':'x'}; text=open(S+'/author/mutants.py').read().split("os.chdir(")[0].replace("root='<checkout>/scripts/qa'","root=%r"%root)
exec(text,g); M=g['M']; T,P,S_,R=g['TRAP'],g['PR'],g['SIZE'],g['REC']
names=list(M); pick=[names[i] for i in range(0,25,3)]+[names[26]]
sel={('a-'+n):M[n] for n in pick}
mine={
'm1-lt-for-le':[('"$size" -le','"$size" -lt')],
'm1-limit-one-less':[('limit=104857600','limit=104857599')],
'm1-size-before-keep_log':[(S_,''),('  keep_log < "$scratch/log" > "$out/run-$run.log"\n','  size="$(stat -c %s "$scratch/log")"\n  keep_log < "$scratch/log" > "$out/run-$run.log"\n')],
'm1-record-and-log-kept-beside':[('for one file" > "$out/run-$run.log"','for one file" > "$out/run-$run-left-out.log"')],
'm2-trap-removed':[(T,'')],
'm2-trap-after-the-printing':[(T+P,P+T)],
'm2-trap-before-the-save':[(T,''),('code=0; said=',T+'code=0; said=')],
'm2-saved-anywhere-in-a-line':[("[[ $'\\n'$said == *$'\\n'saved:* ]]",'[[ $said == *saved:* ]]')],
'm2-loss-said-with-code-0':[('it ended with exit $code" >&2','it ended with exit 0" >&2')],
'm2-last-or-true-dropped':[(' >&2 || true\n',' >&2\n')],
'm2-refusal-output-kept-from-the-reader':[('[ -z "$said" ] ||','[ -z "$said" ] || [ "$code" = 3 ] ||')],
'm1-stat-failure-tolerated':[(S_,S_.replace('.log")"','.log")" || size=0'))],
}
sel.update(mine); shutil.rmtree(S+'/mut',ignore_errors=True)
for n,reps in sel.items():
    s=src
    for a,b in reps:
        assert s.count(a)==1,(n,a,s.count(a)); s=s.replace(a,b)
    assert s!=src; d=f'{S}/mut/{n}'; shutil.copytree(root,d); open(d+'/archive-review.sh','w').write(s); subprocess.check_call(['bash','-n',d+'/archive-review.sh'])
open(S+'/work/mutlist','w').write('\n'.join(sel)+'\n'); print(len(sel)); print('\n'.join(sel))
