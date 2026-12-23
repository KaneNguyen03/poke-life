import os, secrets, string, tomllib
S='<scratch>'
fx=open(f'{S}/priv/fixture').read()
cfg=tomllib.load(open(f'{S}/gl-docs/gitleaks.toml','rb'))
sw=[w.lower() for r in cfg['rules'] if r['id']=='generic-api-key' for a in r.get('allowlists',[]) for w in a.get('stopwords',[])]
def rand(n,alpha=string.ascii_letters+string.digits):
    while True:
        v=''.join(secrets.choice(alpha) for _ in range(n))
        if not any(w in v.lower() for w in sw): return v
r=rand(32); g='ghp_'+rand(36)
out=f'{S}/priv/twovals'; os.makedirs(out,exist_ok=True)
L={
 'yaml_fx_then_key': f"  JWT_SECRET: '{fx}', API_KEY: '{r}',",
 'yaml_key_then_fx': f"  API_KEY: '{r}', JWT_SECRET: '{fx}',",
 'sh_fx_then_ghp': f"JWT_SECRET='{fx}' GH='{g}'",
 'sh_ghp_then_fx': f"GH='{g}' JWT_SECRET='{fx}'",
 'env_fx_then_token': f"JWT_SECRET={fx} API_TOKEN={r}",
 'env_token_then_fx': f"API_TOKEN={r} JWT_SECRET={fx}",
}
for k,v in L.items(): open(f'{out}/{k}.txt','w').write(v+'\n')
open(f'{S}/priv/twovals.values','w').write(r+'\n'+g+'\n')
