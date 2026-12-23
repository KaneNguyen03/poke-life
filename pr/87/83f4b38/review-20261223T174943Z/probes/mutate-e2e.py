import json, subprocess, sys, re, os

CLONE = '<scratch>/clone'
FILE = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
OUT = '<scratch>/logs/22-mutations-e2e.jsonl'

NAME = "{localName(ingredient, locale)}"
TIMES = "{portions > 1 ? ` ×${String(portions)}` : ''}"
MAP = "{suggestion.items.map(({ ingredientId, portions }) => {"

MUTANTS = {
    'R1 (mine) items sorted by ingredient id': [(MAP, "{[...suggestion.items].sort((a, b) => a.ingredientId.localeCompare(b.ingredientId)).map(({ ingredientId, portions }) => {")],
    'M1 madeOf some instead of every': [("items.every(({ ingredientId }) => ingredients.some", "items.some(({ ingredientId }) => ingredients.some")],
    'M2 view does not filter unknown cards (planted N2)': [("        : { ...latest, suggestions: latest.suggestions.filter(madeOf(ingredients)) };", "        : latest;")],
    'M3 re-read removed': [("            await catalog.refetch();\n", "")],
    'M4 re-read on every answer': [("if (next.kind === 'answered' && !next.suggestions.every(madeOf(ingredients))) {", "if (next.kind === 'answered') {")],
    'M5 re-read not awaited': [("            await catalog.refetch();", "            void catalog.refetch();")],
    'M6 refetchOnMount false dropped': [("useQuery({ ...ingredientsQuery(client), refetchOnMount: false })", "useQuery(ingredientsQuery(client))")],
    'M7 status keeps its look when closed (not sr-only)': [("className={open ? said.look : 'sr-only'}", "className={said.look}")],
    'M8 cards drawn while closed': [("const cards = open && answer.kind === 'answered'", "const cards = answer.kind === 'answered'")],
    'M9 form shown while closed': [("            hidden={!open}\n", "")],
    'M10 closed body keeps flex gap (not contents)': [("className={open ? 'flex flex-col gap-5' : 'contents'}", "className=\"flex flex-col gap-5\"")],
    'M11 body hidden when closed (planted N9)': [("<div id={bodyId} className={open ? 'flex flex-col gap-5' : 'contents'}>", "<div id={bodyId} hidden={!open} className=\"flex flex-col gap-5\">")],
    'M12 status region dropped while closed': [("          <Status answer={answer} open={open} />", "          {open ? <Status answer={answer} open={open} /> : null}")],
    'M13 guard released before the re-read': [("          asking.current = false;\n          setAnswer(next);", "          setAnswer(next);"), ("        void ask(client, { targetKcal, diet, locale }).then(async (next) => {", "        void ask(client, { targetKcal, diet, locale }).then(async (next) => {\n          asking.current = false;")],
}

def wait_load():
    import time
    for _ in range(48):
        if float(open('/proc/loadavg').read().split()[0]) <= 6: return
        time.sleep(10)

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
        wait_load()
        b = subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], cwd=CLONE, capture_output=True, text=True, timeout=900)
        if b.returncode != 0:
            return {'mutant': label, 'error': 'build failed', 'out': (b.stdout + b.stderr)[-800:]}
        p = subprocess.run(['npx', 'playwright', 'test', 'e2e/ai-suggest.spec.ts'], cwd=CLONE,
                           capture_output=True, text=True, timeout=1500)
        out = re.sub(r'\x1b\[[0-9;]*m', '', p.stdout + p.stderr)
        open('<scratch>/logs/22-e2e-' + label.split()[0] + '.log', 'w').write(out)
        fails = sorted(set(re.findall(r'^\s+\d+\) \[chromium\] › (.*)$', out, re.M)))
        summary = re.findall(r'^\s+(\d+ (?:passed|failed|flaky).*)$', out, re.M)
        return {'mutant': label, 'exit': p.returncode, 'tests': summary, 'failing': fails}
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
