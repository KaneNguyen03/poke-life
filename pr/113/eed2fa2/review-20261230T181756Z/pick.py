import collections,sys
rows=collections.OrderedDict()
for l in open(sys.argv[1]):
    c=l.rstrip('\n').split('\t'); rows.setdefault(c[0],{})[c[1]]=c[2:]
kinds=collections.defaultdict(list)
for n,r in rows.items():
    m,h=r['main'],r['head']; log,tee=n.split('/')[1:3]
    rem=m[5]!=h[5]; out=m[0]!=h[0] or m[3]!=h[3] or m[4]!=h[4]
    k='same' if not rem and not out else 'order' if tee=='works' and not rem else '1+2' if rem and out else '2' if rem else '1'
    kinds[k].append(n)
print({k:len(v) for k,v in kinds.items()},'cases',len(rows),file=sys.stderr)
for k in ('1','2','1+2','same'):
    v=kinds[k]
    for i in range(5): n=v[i*(len(v)//5)]; print(k,n,rows[n]['main'][0]+'>'+rows[n]['head'][0])
for n in kinds['order']: print('order',n,rows[n]['main'][0]+'>'+rows[n]['head'][0])
