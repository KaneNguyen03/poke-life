import json, re, subprocess, sys

PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
ASK = "void ask(client, { targetKcal, diet: [...diet], locale }).then(setAnswer);"
MUTANTS = [
    ('Q2 "Use this bowl" loads the first card whatever was pressed', PANEL,
     "onUse(suggestion.items);", "onUse((cards[0] ?? suggestion).items);"),
    ('Q4 the diet chips are not sent', PANEL, ASK, "void ask(client, { targetKcal, diet: [], locale }).then(setAnswer);"),
    ('Q5 the locale is not sent (always en)', PANEL, ASK, "void ask(client, { targetKcal, diet: [...diet], locale: 'en' }).then(setAnswer);"),
    ('Q6 the double-press guard is removed', PANEL, "        if (answer.kind === 'loading') return;\n", ""),
    ('Q7 a language switch asks again by itself', PANEL,
     "  const [answer, setAnswer] = useState<Answer>({ kind: 'none' });\n",
     "  const [answer, setAnswer] = useState<Answer>({ kind: 'none' });\n  const [asked, setAsked] = useState(locale);\n  if (asked !== locale) {\n    setAsked(locale);\n    if (answer.kind === 'answered') void ask(client, { targetKcal, diet: [...diet], locale }).then(setAnswer);\n  }\n"),
    ('Q8 a network failure is retried once', PANEL, ASK,
     "void ask(client, { targetKcal, diet: [...diet], locale }).then((first) => first.kind === 'failed' ? ask(client, { targetKcal, diet: [...diet], locale }) : first).then(setAnswer);"),
]
only = sys.argv[1:]
results = []
for name, path, old, new in MUTANTS:
    if only and name.split()[0] not in only:
        continue
    src = open(path).read()
    if src.count(old) != 1:
        results.append({'mutant': name, 'error': 'pattern not found once'})
        continue
    open(path, 'w').write(src.replace(old, new))
    try:
        build = subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], capture_output=True, text=True)
        run = subprocess.run(['npx', 'playwright', 'test', 'e2e/ai-suggest.spec.ts'], capture_output=True, text=True)
        lines = [l.strip()[:230] for l in run.stdout.splitlines() if re.search(r'✘|passed|failed|Error:|Expected|Received', l)]
        results.append({'mutant': name, 'build': build.returncode, 'exit': run.returncode, 'lines': lines[:10]})
    finally:
        open(path, 'w').write(src)
subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], capture_output=True, text=True)
print(json.dumps(results, indent=1, ensure_ascii=False))
