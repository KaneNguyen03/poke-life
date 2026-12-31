import sys
d=sys.argv[1]; src=open(f'{d}/head.ts').read()
i=src.index("  it('sends nothing to the address a redirect names"); j=src.index("  }, 10_000);",i)
pre,t,post=src[:i],src[i:j],src[j:]
def rep(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
p=t
p=rep(p,"    const elsewhere = standIn('ok');","    const mk = () => { const [cpu, delay] = readFileSync('/proc/self/schedstat', 'utf8').split(' ').map(Number); return { t: performance.now(), cpu: (cpu ?? 0) / 1e6, delay: (delay ?? 0) / 1e6, flt: process.resourceUsage().majorPageFault }; };\n    const marks = [mk()];\n    const elsewhere = standIn('ok');")
p=rep(p,"    const warn = vi","    marks.push(mk());\n    const warn = vi")
p=rep(p,"toBe(500);\n","toBe(500);\n      marks.push(mk());\n")
p=rep(p,"      await sleep(300);","      marks.push(mk());\n      await sleep(300);\n      marks.push(mk());")
p=rep(p,"      elsewhere.close();","      elsewhere.close();\n      marks.push(mk());\n      appendFileSync(process.env.QA_MARKS ?? '/dev/null', JSON.stringify(marks) + '\\n');")
open(f'{d}/phase.ts','w').write("import { appendFileSync, readFileSync } from 'node:fs';\n"+pre+p+post.replace("10_000","60_000",1))
for ms in (9500,10300):
    q=rep(t,"    const elsewhere = standIn('ok');","    const began = performance.now();\n    const elsewhere = standIn('ok');")
    q=rep(q,"      await sleep(300);",f"      await sleep(300);\n      await sleep({ms} - (performance.now() - began));")
    open(f'{d}/delay{ms}.ts','w').write(pre+q+post)
q=rep(t,"    const { app, baseUrl }","    await new Promise(() => setInterval(() => undefined, 1_000));\n    const { app, baseUrl }")
open(f'{d}/hang.ts','w').write(pre+q+post)
