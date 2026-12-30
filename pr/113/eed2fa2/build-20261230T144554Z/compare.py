import csv,collections,sys
rows=collections.OrderedDict()
for l in open(sys.argv[1]):
    c=l.rstrip('\n').split('\t'); rows.setdefault(c[0],{})[c[1]]=c[2:]
same=0; diff=collections.Counter(); ex={}; un=[]
for n,r in rows.items():
    m,h=r['main'],r['head']; st,log,tee,sv=n.split('/')
    # fields: exit saves tees hash last remote
    k=[]
    if m[0]!=h[0]: k.append('exit')
    if m[1]!=h[1]: k.append('save calls')
    if m[3]!=h[3]: k.append('lines')
    if m[4]!=h[4]: k.append('last')
    if m[5]!=h[5]: k.append('remote')
    if not k: same+=1; continue
    rules=set()
    if m[5]!=h[5] and log in('over','two-one-over'): rules.add('2')
    if tee!='works' and (m[0]!=h[0] or m[3]!=h[3] or m[4]!=h[4]): rules.add('1')
    if tee=='works' and k==['last']: rules.add('order of the same lines')
    if not rules or ('remote' in k and '2' not in rules): un.append((n,k,m,h))
    key=('+'.join(sorted(rules)),' '.join(k)); diff[key]+=1; ex.setdefault(key,n)
print('cases',len(rows),'same',same,'differ',sum(diff.values()))
for k,v in sorted(diff.items()): print(v,k,'e.g.',ex[k])
print('unexplained',len(un)); [print(u) for u in un[:10]]
t=collections.OrderedDict()
for n,r in rows.items():
    st,log,tee,sv=n.split('/')
    if st in('new','there') and log not in('not-found','read-fails'): t.setdefault((st,sv,tee),set()).add((r['main'][0],r['head'][0]))
print('\nexit main>head by review, save, tee (a set over the logs)')
for k,v in t.items(): print(*k,' '.join(sorted('%s>%s'%x for x in v)))
