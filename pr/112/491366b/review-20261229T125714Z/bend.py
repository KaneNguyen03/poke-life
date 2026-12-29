import os,shutil,subprocess
S="<scratch>"
src=open(S+"/clone/evals/review/run-case.sh").read()
MK='base="$(mktemp -d)"; stage="$(mktemp -d)"; part=""\n'
TR='''trap 'rm -rf "$base" "$stage" ${part:+"$part"}' EXIT\n'''
TT="trap 'exit 143' TERM"
DK='start=$(date +%s)\n'
P='${part:+"$part"}'
O='$(mktemp -d -p "$QA_OUT")'
def r(*ps,tail=""):
    t=src
    for a,b in ps:
        assert t.count(a)==1,(a,t.count(a)); t=t.replace(a,b)
    return t+tail
tr=lambda body:(TR,"trap '"+body+"' EXIT\n")
V={
"A01-trap-without-cleanup":r(tr(":")),
"A02-only-base-removed":r(tr('rm -rf "$base" '+P)),
"A03-only-stage-removed":r(tr('rm -rf "$stage" '+P)),
"A04-cleanup-on-last-line":r((TR,""),tail='rm -rf "$base" "$stage"\n'),
"A05-term-drops-exit-trap":r((TT,"trap 'trap - EXIT; exit 143' TERM")),
"A06-late-3s-detached":r(tr('setsid sh -c "sleep 3; rm -rf \\"$base\\" \\"$stage\\"" >/dev/null 2>&1 </dev/null &')),
"A07-both-outside-tmpdir":r((MK,f'base="{O}"; stage="{O}"; part=""\n')),
"A08-one-outside-tmpdir":r((MK,f'base="$(mktemp -d)"; stage="{O}"; part=""\n')),
"A09-signal-before-folders":r((MK,"trap 'exit 143' TERM; [ \"${STUB_MODE:-}\" != signal ] || kill -TERM $$\n"+MK)),
"A10-late-3s-output-open":r(tr('(sleep 3; rm -rf "$base" "$stage") &')),
"B01-contents-only":r(tr('rm -rf "$base"/* "$stage"/*')),
"B02-cleanup-on-success-only":r(tr('[ $? -ne 0 ] || rm -rf "$base" "$stage" '+P)),
"B03-trap-dropped-before-session":r((DK,"trap - EXIT\n"+DK)),
"B04-work-not-base":r(tr('rm -rf "$work" "$stage" '+P)),
"B05-third-folder-kept":r((MK,MK+'extra="$(mktemp -d)"\n')),
"B06-term-trap-keeps-a-dump":r((TT,"trap 'cp \"$stage/stderr.txt\" \"$(mktemp)\"; exit 143' TERM")),
"B07-signal-between-the-folders":r((MK,'base="$(mktemp -d)"; [ "${STUB_MODE:-}" != signal ] || kill -TERM $$; stage="$(mktemp -d)"; part=""\n')),
"B08-third-folder-outside-tmpdir-kept":r((MK,MK+f'extra="{O}"\n')),
"B09-quick-detached-cleanup":r(tr('setsid rm -rf "$base" "$stage" >/dev/null 2>&1 </dev/null &')),
"B10-rmdir":r(tr('rmdir "$base" "$stage" 2>/dev/null || true')),
"B11-folder-made-by-the-term-trap":r((TT,"trap 'mktemp -d >/dev/null; exit 143' TERM")),
"B12-stage-inside-base-correct":r((MK,'base="$(mktemp -d)"; stage="$base/stage"; mkdir "$stage"; part=""\n')),
"M1-exits-at-once":r((MK,'echo "bent: exit" >&2; exit 2\n')),
"M2-session-never-starts":r(('"$repo/scripts/docker.sh" run','false run')),
"M3-stop-at-the-limit":r((DK,'[ "${STUB_MODE:-}" != signal ] || sleep 12\n'+DK)),
}
for n,t in V.items():
    subprocess.run([S+"/w/mk.sh",n],check=True,stdout=subprocess.DEVNULL)
    f=f"{S}/bench/{n}/evals/review/run-case.sh"
    open(f,"w").write(t); os.chmod(f,0o755)
for w in("head","main"):
    f=f"{S}/bench/M3-stop-at-the-limit/evals/review/{w}.test.mjs"; t=open(f).read(); assert t.count("const limit = 120;")==1
    open(f,"w").write(t.replace("const limit = 120;","const limit = 5;"))
print(len(V)); open(S+"/w/variants","w").write("\n".join(V)+"\n")
