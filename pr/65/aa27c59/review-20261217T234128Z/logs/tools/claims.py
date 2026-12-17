import re, subprocess, sys, os
os.chdir(sys.argv[1])
pat = re.compile(r"(every|each|any|all)\b(\s+(of\s+)?(today.s|the|those|these)?\s*(ten|eleven)?)?\s+module\s+folders?|every\s+folder|all\s+(the\s+)?module\s+folders", re.I)
files = subprocess.run(['git', 'ls-files'], capture_output=True, text=True).stdout.split()
files = [f for f in files if f.endswith(('.md', '.json', '.mjs', '.js', '.yml', '.yaml', '.ts', '.patch', '.sh'))] + [sys.argv[2]]
for f in files:
    try:
        lines = open(f, encoding='utf8').read().split('\n')
    except Exception:
        continue
    for i, line in enumerate(lines, 1):
        for m in pat.finditer(line):
            a, b = max(0, m.start() - 70), min(len(line), m.end() + 60)
            print(f"{f if f != sys.argv[2] else 'PR body'}:{i}: …{line[a:b]}…")
