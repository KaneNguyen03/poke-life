import os
S='<scratch>'
fx=open(f'{S}/priv/fixture').read()
lines=open(f'{S}/priv/jwt_lines').read()
out=f'{S}/priv/variants2/eq'; os.makedirs(out,exist_ok=True)
def w(name,text): open(f'{out}/{name}.txt','w').write(text)
for n in range(1,8): w(f'eq{n}', lines.replace(fx,'='*n+fx))
w('eq_space', lines.replace(fx,'= '+fx))
w('quote_eq_quote', lines.replace(fx,'"='+fx))
w('env_style', f'JWT_SECRET={fx}\n')
w('env_style_eq2', f'JWT_SECRET=={fx}\n')
w('json_eq', '{"secret": "='+fx+'"}\n')
w('json_plain', '{"secret": "'+fx+'"}\n')
w('eq_then_real', lines.replace(fx,'='+fx+'Xq7Rk2Lm9'))
