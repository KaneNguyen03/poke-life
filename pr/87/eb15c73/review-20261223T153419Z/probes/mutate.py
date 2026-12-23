import json, subprocess, sys, re, os

CLONE = '<scratch>/clone'
FILE = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
OUT = '<scratch>/logs/20-mutations.jsonl'

NAME = "{localName(ingredient, locale)}"
TIMES = "{portions > 1 ? ` ×${String(portions)}` : ''}"
MAP = "{suggestion.items.map(({ ingredientId, portions }) => {"

MUTANTS = {
    'Q31 row always in English': [(NAME, "{localName(ingredient, 'en')}")],
    'Q32 row in the asked language': [(NAME, "{localName(ingredient, askedIn)}")],
    'Q19 xn dropped': [(TIMES, "{''}")],
    'Q20 every card draws the first card items': [(MAP, "{(cards[0] ?? suggestion).items.map(({ ingredientId, portions }) => {")],
    'Q27 the next card items': [(MAP, "{(cards[(index + 1) % cards.length] ?? suggestion).items.map(({ ingredientId, portions }) => {")],
    'Q28 xn on the next item': [(MAP, "{suggestion.items.map(({ ingredientId }, at, all) => { const portions = all[at + 1]?.portions ?? 1;")],
    'Q29 x1 shown': [("{portions > 1 ?", "{portions >= 1 ?")],
    'Q30 order reversed': [(MAP, "{[...suggestion.items].reverse().map(({ ingredientId, portions }) => {")],
    'R1 (mine) items sorted by ingredient id': [(MAP, "{[...suggestion.items].sort((a, b) => a.ingredientId.localeCompare(b.ingredientId)).map(({ ingredientId, portions }) => {")],
    'R2 (mine) row in English when asked in English, else the page language': [(NAME, "{localName(ingredient, askedIn === 'en' ? 'en' : locale)}")],
    'R3 (mine) xn read from the first card that has the ingredient': [(TIMES, "{(cards.flatMap((c) => c.items).find((i) => i.ingredientId === ingredientId)?.portions ?? portions) > 1 ? ` ×${String(cards.flatMap((c) => c.items).find((i) => i.ingredientId === ingredientId)?.portions ?? portions)}` : ''}")],
    'R4 (mine) the last item of a two-item card dropped': [(MAP, "{suggestion.items.filter((_, at, all) => all.length !== 2 || at === 0).map(({ ingredientId, portions }) => {")],
}

def run(label, edits):
    path = os.path.join(CLONE, FILE)
    src = open(path, encoding='utf8').read()
    for old, new in edits:
        n = src.count(old)
        if n != 1:
            return {'mutant': label, 'error': f'{n} matches for {old[:40]}'}
        src = src.replace(old, new)
    open(path, 'w', encoding='utf8').write(src)
    try:
        p = subprocess.run(['npx', 'vitest', 'run', 'src/features/ai-suggest'], cwd=os.path.join(CLONE, 'apps/web'),
                           capture_output=True, text=True, timeout=600)
        out = re.sub(r'\x1b\[[0-9;]*m', '', p.stdout + p.stderr)
        fails = sorted(set(re.findall(r'^ *(?:FAIL|×) +(src/\S+ > .*?)(?: \d+ms)?$', out, re.M)))
        summary = re.findall(r'^ *Tests +(.*)$', out, re.M)
        return {'mutant': label, 'exit': p.returncode, 'tests': summary[-1] if summary else None, 'failing': fails}
    finally:
        subprocess.run(['git', 'checkout', '--', FILE], cwd=CLONE, check=True)

only = sys.argv[1:]
with open(OUT, 'a', encoding='utf8') as f:
    for label, edits in MUTANTS.items():
        if only and not any(o in label for o in only):
            continue
        r = run(label, edits)
        f.write(json.dumps(r, ensure_ascii=False) + '\n')
        print(json.dumps({k: (v if k != 'failing' else len(v)) for k, v in r.items()}, ensure_ascii=False), flush=True)
