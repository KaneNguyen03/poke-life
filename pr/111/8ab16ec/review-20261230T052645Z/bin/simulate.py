# chance that a correct save at "4000 100 400" makes the 100-reading stand-in clock run out, or makes too few tries (exact convolution over ms; each retry: read (+1), wait uniform 0..window-1, read (+1))
W=lambda k: min(100*2**k,400)
p={1:1.0}; done={}; k=0
while p and k<200:
    q={}
    for t,pr in p.items():
        if t>=4000: done[k]=done.get(k,0)+pr; continue   # look before the wait
        t+=1; w=W(k); left=4000-(t-1)
        for x in range(w):
            q_t=t+min(x,left)
            if q_t>=4000: done[k]=done.get(k,0)+pr/w
            else: q[q_t+1]=q.get(q_t+1,0)+pr/w
    p=q; k+=1
print('retries begun: least',min(done),'most possible',max(done)); 
print('P(more than 49 retries, over 100 readings)=%.2e'%sum(v for a,v in done.items() if 1+2*a+2>100))
print('P(fewer than 6 retries)=%.2e'%sum(v for a,v in done.items() if a<6), 'P(a retry begins at reading exactly deadline is impossible in the correct script)')
