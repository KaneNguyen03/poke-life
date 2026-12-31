import os,shutil,subprocess,sys
root='<checkout>/scripts/qa'
src=open(root+'/archive-review.sh').read()
CALL='''code=0; said="$("$here/save-log.sh" "$out" "$dest" "qa-logs: review $id on #$pr at ${sha:0:7}" 2>&1)" || code=$?
'''
RAW=CALL.split('said="$(')[1].split(' 2>&1)"')[0]
TRAP="trap '' PIPE XFSZ\n"
PR=[l for l in src.split('\n') if l.startswith('[ -z "$said" ]')][0]+'\n'
MSG=PR.split(' || ')[2]
SIZE='''  size="$(stat -c %s "$out/run-$run.log")"\n'''
REC=[l for l in src.split('\n') if l.startswith('  [ "$size" -le')][0]+'\n'
T=TRAP+PR
M={
'n6-trap-before-the-save':[(CALL+TRAP,TRAP+CALL)],
'n6-saved-anywhere':[("$'\\n'$said == *$'\\n'saved:*",'$said == *saved:*')],
'n6-failed-stat-is-0':[(SIZE,SIZE.rstrip('\n')+' || size=0\n')],
'r1-tee-pipefail':[(CALL+T,'code=0; '+RAW+' | tee "$scratch/said" || code=$?\nsaid="$(cat "$scratch/said")"\n')],
'r1-tee-pipestatus':[(CALL+T,'set +e; '+RAW+' | tee "$scratch/said"; code=${PIPESTATUS[0]}; set -e\nsaid="$(cat "$scratch/said" 2>/dev/null)" || true\n')],
'r1-file-then-cat':[(CALL+T,'code=0; '+RAW+' > "$scratch/said" 2>&1 || code=$?\ncat "$scratch/said"\nsaid="$(cat "$scratch/said")"\n')],
'r1-code-of-the-printing':[(PR,'printf \'%s\\n\' "$said" || code=$?\n')],
'r1-printing-unguarded':[(PR,'printf \'%s\\n\' "$said"\n')],
'r1-no-trap':[(TRAP,'')],
'r1-trap-without-PIPE':[(TRAP,"trap '' XFSZ\n")],
'r1-trap-without-XFSZ':[(TRAP,"trap '' PIPE\n")],
'r1-loss-not-said':[(' || '+MSG,'')],
'r1-last-true-dropped':[(MSG+' || true',MSG)],
'r1-code-ignored':[(' 2>&1)" || code=$?',' 2>&1)" || true')],
'r1-saved-by-line-only':[('if [ "$code" = 0 ] && [[ $','if [[ $')],
'r1-output-not-printed':[(PR,'')],
'r1-stdout-only-held':[(' 2>&1)" || code',')" || code')],
'r2-no-limit':[(REC,'')],
'r2-at-least':[('"$size" -le','"$size" -lt')],
'r2-one-more':[('limit=104857600','limit=104857601')],
'r2-one-less':[('limit=104857600','limit=104857599')],
'r2-100-MB':[('limit=104857600','limit=100000000')],
'r2-50-MiB-warning':[('limit=104857600','limit=52428800')],
'r2-size-of-raw-log':[('stat -c %s "$out/run-$run.log"','stat -c %s "$scratch/log"')],
'r2-size-of-zip':[('stat -c %s "$out/run-$run.log"','stat -c %s "$scratch/zip"')],
'r2-record-and-log':[('for one file" > "$out/run-$run.log"','for one file" >> "$out/run-$run.log"')],
'r2-record-beside-log':[('for one file" > "$out/run-$run.log"','for one file" > "$out/run-$run.left-out.txt"')],
'r2-no-record':[(REC,'  [ "$size" -le "$limit" ] || rm "$out/run-$run.log"\n')],
'r2-last-run-only':[(SIZE+REC+'done\n','done\n'+SIZE.strip()+'\n'+REC.strip()+'\n')],
'r2-stops-instead':[(REC,'  [ "$size" -le "$limit" ] || exit 1\n')],
'r2-names-the-log-start':[('for one file" >','for one file: $(head -c 20 "$out/run-$run.log")" >')],
}
os.chdir('<scratch>')
mode=sys.argv[1]
if mode=='build':
    for n,reps in M.items():
        s=src
        for a,b in reps:
            assert s.count(a)==1,(n,a,s.count(a)); s=s.replace(a,b)
        d='mut/%s/scripts/qa'%n
        shutil.rmtree('mut/'+n,ignore_errors=True); shutil.copytree(root,d); open(d+'/archive-review.sh','w').write(s)
        subprocess.check_call(['bash','-n',d+'/archive-review.sh'])
    print(len(M),'mutants')
