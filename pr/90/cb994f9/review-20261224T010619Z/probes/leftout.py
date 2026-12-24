import json, os, re, subprocess, sys

CLONE = '<scratch>/clone'
FILE = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
OUT = '<scratch>/logs/leftout.jsonl'

M = {
    'R2 English when asked in English, else the page language (left out by the cap)': [
        ("{localName(ingredient, locale)}", "{localName(ingredient, askedIn === 'en' ? 'en' : locale)}")],
    'M8 cards drawn while closed (left out by the cap; #87 reviewer probe mutate2.py)': [
        ("const cards = open && answer.kind === 'answered'", "const cards = answer.kind === 'answered'")],
    'M6 refetchOnMount false dropped (browser only; mutate2.py)': [
        ("useQuery({ ...ingredientsQuery(client), refetchOnMount: false })", "useQuery(ingredientsQuery(client))")],
    'M13 guard released before the re-read (browser only; mutate2.py)': [
        ("          asking.current = false;\n          setAnswer(next);", "          setAnswer(next);"),
        ("        void ask(client, { targetKcal, diet, locale }).then(async (next) => {",
         "        void ask(client, { targetKcal, diet, locale }).then(async (next) => {\n          asking.current = false;")],
    'X1 re-read removed (browser only; mutate2.py M3)': [
        ("            await catalog.refetch();\n", "")],
    'X2 re-read skipped while the page has no list (browser only; #87 review 6485577025)': [
        ("if (next.kind === 'answered' && !next.suggestions.every(madeOf(ingredients))) {",
         "if (catalog.data !== undefined && next.kind === 'answered' && !next.suggestions.every(madeOf(ingredients))) {")],
    'MO madeOf counts an empty list as knowing every ingredient (#89 review 6487801473 S1)': [
        ("    items.every(({ ingredientId }) => ingredients.some(({ id }) => id === ingredientId));",
         "    ingredients.length === 0 ||\n    items.every(({ ingredientId }) => ingredients.some(({ id }) => id === ingredientId));")],
}


def run(label, edits):
    path = os.path.join(CLONE, FILE)
    src = open(path, encoding='utf8').read()
    for old, new in edits:
        n = src.count(old)
        if n != 1:
            return {'mutant': label, 'error': f'{n} matches for {old[:50]!r}'}
        src = src.replace(old, new)
    open(path, 'w', encoding='utf8').write(src)
    try:
        env = {k: v for k, v in os.environ.items() if not k.startswith('ANTHROPIC')}
        p = subprocess.run(['npm', 'test', '-w', '@poke-life/web'], cwd=CLONE, capture_output=True, text=True,
                           timeout=900, env=env)
        out = re.sub(r'\x1b\[[0-9;]*m', '', p.stdout + p.stderr)
        fails = sorted(set(re.findall(r'^ *FAIL +(src/\S+ > .*?)(?: \d+ms)?$', out, re.M)))
        summary = re.findall(r'^ *Tests +(.*)$', out, re.M)
        return {'mutant': label, 'command': 'npm test -w @poke-life/web', 'exit': p.returncode,
                'tests': summary[-1] if summary else None, 'failing': fails}
    finally:
        subprocess.run(['git', 'checkout', '--', FILE], cwd=CLONE, check=True)


only = sys.argv[1:]
with open(OUT, 'a', encoding='utf8') as f:
    for label, edits in M.items():
        if only and not any(label.startswith(o) for o in only):
            continue
        r = run(label, edits)
        f.write(json.dumps(r, ensure_ascii=False) + '\n')
        print(json.dumps(r, ensure_ascii=False)[:600], flush=True)
