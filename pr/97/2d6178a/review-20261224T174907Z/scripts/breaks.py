import os
import shutil
import subprocess
import sys
import time

REPO, OUT, ONLY = sys.argv[1], sys.argv[2], (sys.argv[3].split(",") if len(sys.argv) > 3 else None)
GREP = "head names the share image"
INDEX = f"{REPO}/apps/web/index.html"
SHARE = f"{REPO}/apps/web/public/share.png"
MAIN = f"{REPO}/apps/web/src/main.tsx"


def run(cmd, timeout):
    return subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=timeout)


def edit(path, old, new):
    text = open(path, encoding="utf-8").read()
    assert text.count(old) == 1, (path, old)
    open(path, "w", encoding="utf-8").write(text.replace(old, new))


def reencode():
    js = (
        "const {PNG}=require(process.argv[1]+'/node_modules/playwright-core/lib/utilsBundle');"
        "const fs=require('fs');const a=PNG.sync.read(fs.readFileSync(process.argv[2]));"
        "const out=PNG.sync.write(a,{colorType:2,deflateLevel:6});const b=PNG.sync.read(out);"
        "if(!a.data.equals(b.data))throw new Error('pixels differ');fs.writeFileSync(process.argv[2],out);"
        "console.log('re-encoded, same pixels, bytes',out.length)"
    )
    r = subprocess.run(["node", "-e", js, REPO, SHARE], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return r.stdout.strip()


ICONS = '    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />\n'
OG_BLOCK_START = '    <meta name="description" content="Build your own poke bowl. Dish photos are AI-generated." />\n'

BREAKS = [
    ("X1", "section: the note dropped from og:description", [INDEX],
     lambda: edit(INDEX, 'property="og:description"\n      content="Build your own poke bowl. Dish photos are AI-generated."',
                  'property="og:description"\n      content="Build your own poke bowl."')),
    ("X2", "section: another file put in place of share.png (docs/design/logo/lockup.png)", [SHARE],
     lambda: shutil.copyfile(f"{REPO}/docs/design/logo/lockup.png", SHARE)),
    ("X3", "og:image pointed at another PNG that exists (/favicon-48.png)", [INDEX],
     lambda: edit(INDEX, 'content="https://poke.kanenguyen.com/share.png"', 'content="https://poke.kanenguyen.com/favicon-48.png"')),
    ("X4", "og:image:alt changed (its second half dropped)", [INDEX],
     lambda: edit(INDEX, 'content="Salmon poke bowl, from above, with the Poke Life mark and name"', 'content="Salmon poke bowl, from above"')),
    ("X5", "twitter:card removed", [INDEX],
     lambda: edit(INDEX, '    <meta name="twitter:card" content="summary_large_image" />\n', '')),
    ("X6", "a second <meta name=description> added after <title>", [INDEX],
     lambda: edit(INDEX, '    <title>Poke Life v2</title>\n', '    <title>Poke Life v2</title>\n    <meta name="description" content="Order poke online." />\n')),
    ("X7", "share.png re-encoded with the same pixels", [SHARE], reencode),
    ("X8", "<title> changed to 'Poke Life'", [INDEX],
     lambda: edit(INDEX, '<title>Poke Life v2</title>', '<title>Poke Life</title>')),
    ("X9", "share.png deleted from public/ (the SPA fallback answers instead)", [SHARE],
     lambda: os.remove(SHARE)),
    ("X10", "og:image:height 630 -> 631", [INDEX],
     lambda: edit(INDEX, 'property="og:image:height" content="630"', 'property="og:image:height" content="631"')),
    ("X11", "the ten tags moved above the icon links", [INDEX],
     lambda: (lambda t: open(INDEX, "w", encoding="utf-8").write(
         t[: t.index(ICONS)] + t[t.index(OG_BLOCK_START): t.index("    <title>")] + t[t.index(ICONS): t.index(OG_BLOCK_START)] + t[t.index("    <title>"):]))(
         open(INDEX, encoding="utf-8").read())),
    ("X12", "the app writes a second og:title into the head at run time (React 19 hoisted <meta> in main.tsx)", [MAIN],
     lambda: edit(MAIN, "    <App />\n", '    <meta property="og:title" content="Poke Life v2 menu" />\n    <App />\n')),
]

log = open(OUT, "a", encoding="utf-8")
for key, name, paths, make in BREAKS:
    if ONLY and key not in ONLY:
        continue
    note = make()
    note = note if isinstance(note, str) else ''
    try:
        build = run(["npm", "run", "build", "-w", "@poke-life/web"], 600)
        assert build.returncode == 0, build.stdout[-2000:] + build.stderr[-2000:]
        t0 = time.time()
        test = run(["npx", "--no-install", "playwright", "test", "e2e/header.spec.ts", "-g", GREP], 900)
        text = test.stdout + test.stderr
        diff = run(["git", "diff", "--stat", "--", *[os.path.relpath(p, REPO) for p in paths]], 30).stdout.strip()
        print(f"== {key} {name}{' (' + note + ')' if note else ''}", file=log)
        print(f"   change: {diff or 'binary/removed'}", file=log)
        print(f"   command: npx --no-install playwright test e2e/header.spec.ts -g '{GREP}' -> exit {test.returncode} ({time.time() - t0:.0f} s)", file=log)
        keep = [line.rstrip() for line in text.splitlines()
                if any(k in line for k in ("✘", "✓", " passed", " failed", "Error:", "-   ", "+   ", "Expected", "Received", "header.spec.ts:2"))]
        for line in keep[:24]:
            print("   " + line, file=log)
        log.flush()
        print(key, "exit", test.returncode, flush=True)
    finally:
        rel = [os.path.relpath(p, REPO) for p in paths]
        subprocess.run(["git", "checkout", "--", *rel], cwd=REPO, check=True)
print("rebuilt clean web:", run(["npm", "run", "build", "-w", "@poke-life/web"], 600).returncode)
log.close()
print("tree clean:", repr(run(["git", "status", "--porcelain"], 30).stdout))
