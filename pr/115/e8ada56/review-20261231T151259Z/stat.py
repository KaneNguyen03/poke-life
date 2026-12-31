import json,sys,re,statistics as st
L=sys.argv[1]
def q(x): x=sorted(x); return f"min {x[0]:.0f} median {st.median(x):.0f} max {x[-1]:.0f}"
for v in ('main','phase','head'):
    rows=[r.split('\t') for r in open(f'{L}/alone-{v}.tsv')]
    ms=[int(r[6-0].split('=')[1]) if r[6].startswith('ms') else int(r[5].split('=')[1]) for r in rows]
    ld=[float(r[2].split('=')[1]) for r in rows]
    bad=[(m,l) for r,m,l in zip(rows,ms,ld) if 'failed' in r]
    print(v,len(rows),'failed',bad,'|',q(ms),'| load',min(ld),max(ld),'median',st.median(ld),'| over 5000:',sum(m>=5000 for m in ms))
    print('   ',', '.join(f'{m} at {l}' for m,l in zip(ms,ld)))
M=[json.loads(l) for l in open(f'{L}/marks-alone-phase.jsonl')]
names=['boot','request','warning','pause','closing']
d=[[b['t']-a['t'] for a,b in zip(m,m[1:])] for m in M]
print('marks',len(M))
for i,n in enumerate(names): print(n,q([x[i] for x in d]))
u=[x[0]+x[1]+x[4] for x in d]; print('boot+request+closing',q(u)); print('boot+request',q([x[0]+x[1] for x in d])); print('whole',q([sum(x) for x in d]))
print('slowest rows',[[round(y) for y in x] for x in sorted(d,key=sum)[-4:]])
t=[m[-1]['t']-m[0]['t'] for m in M]; c=[m[-1]['cpu']-m[0]['cpu'] for m in M]; w=[m[-1]['delay']-m[0]['delay'] for m in M]; f=[m[-1]['flt']-m[0]['flt'] for m in M]
print('main thread: on cpu',q(c),'| runnable, waiting for a cpu',q(w),'| major faults',q(f))
print('over the 5 slowest: wall, cpu, waiting',[(round(a),round(b),round(x)) for a,b,x in sorted(zip(t,c,w))[-5:]])
