import os,subprocess
S="<scratch>"
src=open(S+"/clone/evals/review/run-case.sh").read()
TT="trap 'exit 143' TERM"
def r(a,b):
    assert src.count(a)==1,a; return src.replace(a,b)
V={
"O1-term-trap-saves-unredacted-to-store":r(TT,"trap 'mkdir -p \"$store/x\"; cp \"$stage/stderr.txt\" \"$store/x/\"; exit 143' TERM"),
"O2-does-not-wait-for-the-session":r('< /dev/null || echo "exit $?" > "$stage/exit.txt"','< /dev/null & wait $! || echo "exit $?" > "$stage/exit.txt"'),
"O3-term-ends-with-1":r(TT,"trap 'exit 1' TERM"),
"O4-empty-case-folder-in-store":r(TT,"trap 'mkdir -p \"$store/$id\"; exit 143' TERM"),
}
for n,t in V.items():
    subprocess.run([S+"/w/mk.sh",n],check=True,stdout=subprocess.DEVNULL)
    f=f"{S}/bench/{n}/evals/review/run-case.sh"; open(f,"w").write(t); os.chmod(f,0o755)
for w in("head","main"):
    p=f"{S}/bench/true/evals/review/"; t=open(p+w+".test.mjs").read()
    a="  const out = `status ${r.status}, signal ${r.signal}\\n${r.stdout}${r.stderr}`;\n"; assert t.count(a)==1
    open(p+w+"o.test.mjs","w").write(t.replace(a,a+"  console.log('SAW', JSON.stringify({ status: r.status, signal: r.signal, stdout: r.stdout, stderr: r.stderr, store: existsSync(store), leaks: leaks(store) }));\n"))
open(S+"/w/variants2","w").write("\n".join(V)+"\n")
