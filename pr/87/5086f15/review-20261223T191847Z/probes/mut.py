import json, os, re, subprocess, sys, time

CLONE = '<scratch>/clone'
FILE = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
LOGS = '<scratch>/logs'
MAP = "{suggestion.items.map(({ ingredientId, portions }) => {"

MUTANTS = {
    'M6 refetchOnMount false dropped': [("useQuery({ ...ingredientsQuery(client), refetchOnMount: false })", "useQuery(ingredientsQuery(client))")],
    'M7 status keeps its look when closed': [("className={open ? said.look : 'sr-only'}", "className={said.look}")],
    'M10 closed body keeps flex gap': [("className={open ? 'flex flex-col gap-5' : 'contents'}", "className=\"flex flex-col gap-5\"")],
    'M13 guard released before the re-read': [("          asking.current = false;\n          setAnswer(next);", "          setAnswer(next);"), ("        void ask(client, { targetKcal, diet, locale }).then(async (next) => {", "        void ask(client, { targetKcal, diet, locale }).then(async (next) => {\n          asking.current = false;")],
    'R1 items sorted by id': [(MAP, "{[...suggestion.items].sort((a, b) => a.ingredientId.localeCompare(b.ingredientId)).map(({ ingredientId, portions }) => {")],
    'X1 re-read removed': [("            await catalog.refetch();\n", "")],
    'X2 re-read skipped while the page has no list': [("if (next.kind === 'answered' && !next.suggestions.every(madeOf(ingredients))) {", "if (next.kind === 'answered' && catalog.data !== undefined && !next.suggestions.every(madeOf(ingredients))) {")],
    'B1 retry false dropped': [("queryClient.query({ ...query, retry: false })", "queryClient.query({ ...query })")],
    'B2 limit 30 s': [("const REREAD_LIMIT_MS = 3_000;", "const REREAD_LIMIT_MS = 30_000;")],
    'B3 limit 1 s': [("const REREAD_LIMIT_MS = 3_000;", "const REREAD_LIMIT_MS = 1_000;")],
    'B4 no cancel': [("  await queryClient.cancelQueries({ queryKey: query.queryKey });\n", "")],
    'B5 no clearTimeout': [("  clearTimeout(timer);\n", "")],
    'B6 no catch on the race': [("await Promise.race([queryClient.query({ ...query, retry: false }), limit.promise]).catch(\n    () => undefined,\n  );", "await Promise.race([queryClient.query({ ...query, retry: false }), limit.promise]);")],
    'B7 cancel without revert': [("await queryClient.cancelQueries({ queryKey: query.queryKey });", "await queryClient.cancelQueries({ queryKey: query.queryKey }, { revert: false });")],
    'B8 no limit (race removed)': [("await Promise.race([queryClient.query({ ...query, retry: false }), limit.promise]).catch(", "await Promise.race([queryClient.query({ ...query, retry: false })]).catch(")],
}

def strip(s):
    return re.sub(r'\x1b\[[0-9;]*m', '', s)

def wait_load():
    for _ in range(48):
        if float(open('/proc/loadavg').read().split()[0]) <= 6:
            return
        time.sleep(10)

def apply(edits):
    path = os.path.join(CLONE, FILE)
    src = open(path, encoding='utf8').read()
    for old, new in edits:
        if src.count(old) != 1:
            return f'{src.count(old)} matches for {old[:50]!r}'
        src = src.replace(old, new)
    open(path, 'w', encoding='utf8').write(src)
    return None

def run(label, edits, mode):
    err = apply(edits)
    if err:
        subprocess.run(['git', 'checkout', '--', FILE], cwd=CLONE, check=True)
        return {'mutant': label, 'mode': mode, 'error': err}
    try:
        tag = label.split()[0]
        if mode == 'unit':
            p = subprocess.run(['npx', 'vitest', 'run', 'src/features/ai-suggest'], cwd=os.path.join(CLONE, 'apps/web'), capture_output=True, text=True, timeout=600)
            out = strip(p.stdout + p.stderr)
            open(f'{LOGS}/30-unit-{tag}.log', 'w').write(out)
            fails = sorted(set(re.findall(r'^ *FAIL +(src/\S+ > .*?)(?: \d+ms)?$', out, re.M)))
            tests = re.findall(r'^ *Tests +(.*)$', out, re.M)
            return {'mutant': label, 'mode': mode, 'exit': p.returncode, 'tests': tests[-1] if tests else None, 'failing': fails}
        wait_load()
        b = subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], cwd=CLONE, capture_output=True, text=True, timeout=900)
        if b.returncode != 0:
            return {'mutant': label, 'mode': mode, 'error': 'build failed', 'out': strip(b.stdout + b.stderr)[-600:]}
        p = subprocess.run(['npx', 'playwright', 'test', 'e2e/ai-suggest.spec.ts'], cwd=CLONE, capture_output=True, text=True, timeout=1800)
        out = strip(p.stdout + p.stderr)
        open(f'{LOGS}/31-e2e-{tag}.log', 'w').write(out)
        fails = sorted(set(re.findall(r'^\s+\d+\) \[chromium\] › (e2e/\S+:\d+:\d+) › ', out, re.M)))
        at = sorted(set(re.findall(r'^\s+> (\d+) \|', out, re.M)))
        summary = re.findall(r'^\s+(\d+ (?:passed|failed|flaky).*)$', out, re.M)
        return {'mutant': label, 'mode': mode, 'exit': p.returncode, 'tests': summary, 'failing': fails, 'lines': at}
    finally:
        subprocess.run(['git', 'checkout', '--', FILE], cwd=CLONE, check=True)

mode = sys.argv[1]
only = sys.argv[2:]
with open(f'{LOGS}/30-mutations-{mode}.jsonl', 'a', encoding='utf8') as f:
    for label, edits in MUTANTS.items():
        if only and label.split()[0] not in only:
            continue
        r = run(label, edits, mode)
        f.write(json.dumps(r, ensure_ascii=False) + '\n')
        f.flush()
        print(json.dumps(r, ensure_ascii=False)[:600], flush=True)
