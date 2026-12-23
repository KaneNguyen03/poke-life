import tomllib, math, collections, os
S='<scratch>'
fx=open(f'{S}/priv/fixture').read()
cfg=tomllib.load(open(f'{S}/gl-docs/gitleaks.toml','rb'))
rule=[r for r in cfg['rules'] if r['id']=='generic-api-key'][0]
sw=[w.lower() for a in rule.get('allowlists',[]) for w in a.get('stopwords',[])]
gsw=[w.lower() for a in cfg.get('allowlists',[]) for w in a.get('stopwords',[])]
print('generic-api-key stopwords', len(sw), 'global stopwords', len(gsw))
def ent(s):
    c=collections.Counter(s); n=len(s); return -sum(v/n*math.log2(v/n) for v in c.values())
print('fixture entropy %.3f, holds a stopword: %s' % (ent(fx), any(w in fx for w in sw+gsw)))
def var(name):
    g,n=name
    if g=='sub':
        p=int(n[1:3]); r=n[4:]; r={'US':'_','HY':'-'}.get(r,r); return fx[:p]+r+fx[p+1:]
    if g=='del':
        p=int(n[1:3]); return fx[:p]+fx[p+1:]
    if g=='longer':
        return {'prefix_token':'token-'+fx,'suffix_extra':fx+'-extra'}[n]
for g,n in [('sub',x) for x in 'p02_b p02_n p02_r p04_x p10_g p10_n p10_s p10_y p12_d p14_c p14_w p15_c p16_o p17_s p23_p p24_r'.split()]+[('del','p24'),('longer','prefix_token'),('longer','suffix_extra')]:
    v=var((g,n))
    hit=[w for w in sw+gsw if w in v.lower()]
    newhit=[w for w in hit if w not in fx]
    print(f'{g:6} {n:13} entropy {ent(v):.3f} stopword_hits {len(newhit)} (lengths {sorted(len(w) for w in newhit)})')
