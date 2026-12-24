import sys,re
from html.parser import HTMLParser
plan=open(sys.argv[1],encoding='utf-8').read(); dist=open(sys.argv[2],encoding='utf-8').read()
sec=plan[plan.index('## PR 21d'):plan.index('## PR 22')]
block=sec[sec.index('**The page head.**'):sec.index('**The description**')]
class P(HTMLParser):
    def __init__(s): super().__init__(); s.metas=[]; s.order=[]; s.title=None; s._t=False; s.inhead=False
    def handle_starttag(s,t,a):
        a=dict(a)
        if t=='head': s.inhead=True
        if not s.inhead: return
        if t=='meta' and ('property' in a or a.get('name') in ('description',) or (a.get('name') or '').startswith('twitter')):
            s.metas.append((a.get('name') or a.get('property'), a.get('content'))); s.order.append('meta:'+(a.get('name') or a.get('property')))
        elif t=='link': s.order.append('link:'+a.get('rel',''))
        elif t=='title': s._t=True; s.order.append('title')
    def handle_startendtag(s,t,a): s.handle_starttag(t,a)
    def handle_endtag(s,t):
        if t=='title': s._t=False
        if t=='head': s.inhead=False
    def handle_data(s,d):
        if s._t: s.title=(s.title or '')+d
pp=P(); pp.inhead=True; [pp.feed(m) for m in re.findall(r'`(<meta [^`]+/>)`',block)]
dp=P(); dp.feed(dist)
print('plan tags', len(pp.metas)); print('dist tags', len(dp.metas))
for i,(a,b) in enumerate(zip(pp.metas,dp.metas)):
    print('OK ' if a==b else 'DIFF', i+1, repr(b))
print('lists equal:', pp.metas==dp.metas)
print('title:', repr(dp.title))
o=dp.order; li=max(i for i,x in enumerate(o) if x.startswith('link:icon') or x.startswith('link:apple'))
fm=min(i for i,x in enumerate(o) if x.startswith('meta:') and x!='meta:viewport')
print('order:', o)
print('first new meta after last icon link:', fm>li)
