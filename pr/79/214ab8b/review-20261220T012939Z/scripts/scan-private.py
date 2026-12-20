import re
import subprocess
import sys

REF = sys.argv[1]
MODE = sys.argv[2]

PATTERNS = {
    "loopback-or-localhost-with-port": re.compile(r"(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\]):\d{2,5}"),
    "private-ipv4": re.compile(r"\b(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b"),
    "home-path": re.compile(r"/home/[a-z]"),
    "tmp-path": re.compile(r"/tmp/tmp\.[A-Za-z0-9]+|/tmp/claude"),
    "datasource-line": re.compile(r"Datasource \""),
    "postgres-url-with-password": re.compile(r"postgres(ql)?://[^:\s]+:[^@\s]+@"),
    "coderabbit-scope-link": re.compile(r"app\.coderabbit\.ai[^\s)]*scope="),
    "token-like": re.compile(r"\b(gh[pousr]_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,})"),
    "port-env": re.compile(r"\b(PORT|POKE_DB_PORT|POKE_WEB_PORT)=\d+"),
}


def scan(name, text):
    hits = []
    for lineno, line in enumerate(text.splitlines(), 1):
        for kind, rx in PATTERNS.items():
            if rx.search(line):
                hits.append((name, lineno, kind))
    return hits


all_hits = []
if MODE == "tree":
    files = subprocess.run(["git", "ls-tree", "-r", "--name-only", REF, "--", sys.argv[3]],
                           capture_output=True, text=True, check=True).stdout.split()
    for f in files:
        blob = subprocess.run(["git", "show", f"{REF}:{f}"], capture_output=True).stdout
        try:
            text = blob.decode("utf-8")
        except UnicodeDecodeError:
            continue
        all_hits += scan(f, text)
else:
    commits = subprocess.run(["git", "rev-list", REF], capture_output=True, text=True,
                             check=True).stdout.split()
    for c in commits:
        msg = subprocess.run(["git", "log", "-1", "--format=%B", c], capture_output=True,
                             text=True).stdout
        all_hits += [(f"{c[:7]} message", n, k) for (_, n, k) in scan("m", msg)]
        diff = subprocess.run(["git", "show", "--format=", "-U0", "--first-parent", c],
                              capture_output=True, text=True).stdout
        current = None
        newline = 0
        for line in diff.splitlines():
            if line.startswith("+++ "):
                current = line[6:]
                continue
            m = re.match(r"@@ -\S+ \+(\d+)", line)
            if m:
                newline = int(m.group(1))
                continue
            if line.startswith("+"):
                for kind, rx in PATTERNS.items():
                    if rx.search(line):
                        all_hits.append((f"{c[:7]} {current}", newline, kind))
                newline += 1

for name, lineno, kind in all_hits:
    print(f"{name}:{lineno} {kind}")
print(f"matches: {len(all_hits)}")
