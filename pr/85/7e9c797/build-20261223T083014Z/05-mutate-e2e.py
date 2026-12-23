import json, re, subprocess

PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
PAGE = 'apps/web/src/features/bowl-builder/BowlBuilderPage.tsx'
MUTANTS = [
    ('E1 the entry point loads only the first item', PAGE,
     "dispatch({ type: 'load', selection: items });", "dispatch({ type: 'load', selection: items.slice(0, 1) });", 'by keyboard alone'),
    ('E2 the panel retries a 429 by itself', PANEL,
     "void ask(client, { targetKcal, diet: [...diet], locale }).then(setAnswer);",
     "void ask(client, { targetKcal, diet: [...diet], locale }).then((next) => { setAnswer(next); if (next.kind === 'limited') setTimeout(() => void ask(client, { targetKcal, diet: [...diet], locale }), 500); });",
     'the 4th request'),
    ('E3 a signed-out visitor sees nothing', PANEL,
     "if (session.status === 'signed-out') return <SignedOutPanel />;", "if (session.status === 'signed-out') return null;", 'an empty answer'),
    ('E4 the status region is remounted for each answer', PANEL,
     '<Status answer={answer} />', '<Status key={answer.kind} answer={answer} />', 'an empty answer'),
]

results = []
for name, path, old, new, grep in MUTANTS:
    src = open(path).read()
    if src.count(old) != 1:
        results.append({'mutant': name, 'error': 'pattern not found once'})
        continue
    open(path, 'w').write(src.replace(old, new))
    try:
        build = subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], capture_output=True, text=True)
        run = subprocess.run(['npx', 'playwright', 'test', 'e2e/ai-suggest.spec.ts', '-g', grep], capture_output=True, text=True)
        lines = [l.strip() for l in run.stdout.splitlines() if re.search(r'✘|passed|failed|Error:|Expected|Received', l)]
        results.append({'mutant': name, 'build': build.returncode, 'exit': run.returncode, 'lines': lines[:8]})
    finally:
        open(path, 'w').write(src)
subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], capture_output=True, text=True)
print(json.dumps(results, indent=1, ensure_ascii=False))
