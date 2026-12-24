import shutil
import subprocess
import sys

REPO = sys.argv[1]
OUT = sys.argv[2]
GREP = "head names the share image"


def run(cmd, timeout):
    return subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=timeout)


def drop_note():
    path = f"{REPO}/apps/web/index.html"
    text = open(path).read()
    old = 'content="Build your own poke bowl. Dish photos are AI-generated."\n    />'
    assert text.count(old) == 1
    open(path, "w").write(text.replace(old, 'content="Build your own poke bowl."\n    />'))


def swap_picture():
    shutil.copyfile(f"{REPO}/apps/web/public/favicon-48.png", f"{REPO}/apps/web/public/share.png")


BREAKS = [
    ("the note dropped from og:description", drop_note, "apps/web/index.html"),
    ("another file put in place of share.png (favicon-48.png)", swap_picture, "apps/web/public/share.png"),
]

log = open(OUT, "w")
for name, make, path in BREAKS:
    make()
    try:
        build = run(["npm", "run", "build", "-w", "@poke-life/web"], 600)
        assert build.returncode == 0, build.stdout + build.stderr
        test = run(["npx", "--no-install", "playwright", "test", "e2e/header.spec.ts", "-g", GREP], 900)
        text = test.stdout + test.stderr
        print(f"== {name}: {path} -> playwright test e2e/header.spec.ts -g '{GREP}': exit {test.returncode}", file=log)
        keep = [line.rstrip() for line in text.splitlines()
                if any(k in line for k in ("✘", "passed", "failed", "Error:", "-   ", "+   ", "Expected", "Received"))]
        for line in keep[:30]:
            print("   " + line, file=log)
    finally:
        subprocess.run(["git", "checkout", "--", path], cwd=REPO, check=True)
    print(name, "exit", test.returncode)
print("rebuilt clean web:", run(["npm", "run", "build", "-w", "@poke-life/web"], 600).returncode)
log.close()
print("tree clean:", run(["git", "status", "--porcelain"], 30).stdout == "")
