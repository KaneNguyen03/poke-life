import math, re, sys
def lin(c):
    c=c/255
    return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
def L(h):
    h=h.lstrip('#'); r,g,b=(int(h[i:i+2],16) for i in (0,2,4))
    return 0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b)
def cr(a,b):
    la,lb=L(a),L(b); hi,lo=max(la,lb),min(la,lb)
    return (hi+0.05)/(lo+0.05)
def t(x): return math.floor(x*100)/100
src=open(sys.argv[1]).read()
light=dict(re.findall(r'--color-([\w-]+):\s*(#[0-9a-f]{6})', src.split('@media (prefers-color-scheme: dark)')[0]))
dark=dict(light); dark.update(re.findall(r'--color-([\w-]+):\s*(#[0-9a-f]{6})', src.split('@media (prefers-color-scheme: dark)')[1]))
def row(name, fg, bg, lfg=None):
    print(f"{name:55s} light {t(cr(light[fg],light[bg])):6.2f} ({cr(light[fg],light[bg]):.4f})  dark {t(cr(dark[fg],dark[bg])):6.2f} ({cr(dark[fg],dark[bg]):.4f})")
print("tokens: light brand",light['brand'],"dark brand",dark['brand'],"dark canvas",dark['canvas'],"dark surface",dark['surface'])
print("-- changed rows")
row("brand on canvas","brand","canvas"); row("brand on surface","brand","surface")
print("-- new rows")
for bg in ("canvas","surface"):
    x=cr(light['brand'],dark[bg]); print(f"light brand on dark {bg:8s} {t(x):.2f} ({x:.4f}) margin over 3: {x-3:.4f}")
for fg in ("food-outline","food-salmon","food-greens-light"):
    for bg in ("canvas","surface"): row(f"{fg} on {bg}",fg,bg)
print("-- in-sentence figures")
print("salmon on light canvas", t(cr(light['food-salmon'],light['canvas'])))
print("greens-light on light canvas", t(cr(light['food-greens-light'],light['canvas'])))
print("outline on dark canvas", t(cr(light['food-outline'],dark['canvas'])), "outline on dark surface", t(cr(light['food-outline'],dark['surface'])))
print("outline on salmon", t(cr(light['food-outline'],light['food-salmon'])))
print("outline on greens-light", t(cr(light['food-outline'],light['food-greens-light'])))
print("salmon-fat on salmon", t(cr(light['food-salmon-fat'],light['food-salmon'])))
print("salmon on dark brand", t(cr(light['food-salmon'],dark['brand'])), "salmon on light brand", t(cr(light['food-salmon'],light['brand'])))
print("-- mutants")
m='#a93e1b'
print("a93e1b on dark canvas", t(cr(m,dark['canvas'])), "on dark surface", t(cr(m,dark['surface'])))
for bg in ("canvas","surface","brand-soft","surface-muted","highlight"):
    print(f"  a93e1b on light {bg}", t(cr(m,light[bg])))
for k in ("on-brand",):
    print("  on-brand on a93e1b", t(cr(light[k],m)))
print("b39a88 on light canvas", t(cr('#b39a88',light['canvas'])), "on light surface", t(cr('#b39a88',light['surface'])))
