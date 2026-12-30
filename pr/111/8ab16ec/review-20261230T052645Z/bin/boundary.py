# exact chance, for one save at "4000 100 400" on the stand-in clock (a reading returns t and moves the clock to t+1),
# that the look after a wait reads 3999 (a correct try, logged 4000 by the hook) or 4000 (no try; wrongly allowed, it is logged 4001)
N=4000; W=lambda k: min(100*2**k,400); p=[0.0]*(N+2); p[1]=1.0; a=b=0.0
for k in range(200):
    diff=[0.0]*(N+500); w=W(k)
    for t in range(1,N):
        pr=p[t]
        if not pr: continue
        c=t+1; left=N-t; m=pr/w            # wait x in 0..w-1, cut to left
        full=min(w-1,left-1)               # x<left: look reads c+x
        diff[c]+=m; diff[c+full+1]-=m
        if w-1>=left: a+=0; diff[c+left]+=m*(w-left); diff[c+left+1]-=m*(w-left)
    q=[0.0]*(N+2); s=0.0
    for r in range(N+401):
        s+=diff[r]
        if r==N-1: a+=s
        if r==N: b+=s
        if r<N: q[r+1]=s
    p=q
    if sum(p)<1e-15: break
print('look reads 3999, so a correct try is logged 4000: %.4f per save'%a); print('look reads exactly 4000: %.4f per save'%b)
print('three saves of the check: a ">= 4000" test would fail a correct script in %.2f %% of runs; "-lt 0" is seen in about %.2f %% of runs'%(100*(1-(1-a)**3),100*(1-(1-b)**3)))
