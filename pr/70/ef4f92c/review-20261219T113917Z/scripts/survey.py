import json, re, sys, glob, os

# For each QA review after the skill's step-4 text (2026-11-29T14:38Z), list findings whose own
# paragraph speaks of a surviving mutation / unpinned rule, with the severity section it sits in.
CUTOFF = '2026-11-29T14:38:24Z'
SURV = re.compile(r'surviv|no test (fails|pins)|not pinned|pinned by no test|unpinned|have no test|has no test', re.I)
rows = []
for path in sorted(glob.glob(os.path.join(sys.argv[1], 'pr*.jsonl')), key=lambda p: int(re.findall(r'\d+', os.path.basename(p))[0])):
    n = int(re.findall(r'\d+', os.path.basename(path))[0])
    for line in open(path):
        line = line.strip()
        if not line:
            continue
        r = json.loads(line)
        if r['at'] < CUTOFF:
            continue
        section = None
        for para in re.split(r'\n\s*\n', r['body']):
            h = re.match(r'^#{2,3}\s*(Blockers?|Should[ -]fix|Notes?)\b', para.strip(), re.I)
            if h:
                section = h.group(1).lower()
            m = re.match(r'^\s*(?:#{3,4}\s*|\*\*|- \*\*|\d+\. \*\*)?((B|S|SF|N)\d+)[.:)]', para.strip())
            if m and SURV.search(para):
                title = para.strip().split('\n')[0][:150]
                rows.append((n, r['id'], r['commit'], r['at'][:10], m.group(1), section, title))
for row in rows:
    print('#%d %s %s %s %s [%s] %s' % row)
