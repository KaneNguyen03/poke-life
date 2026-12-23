import json, re, subprocess, sys
PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
MUTANTS = [
    ('Q20 every card draws the first card\'s ingredients', "{suggestion.items.map(({ ingredientId, portions }) => {", "{(cards[0] ?? suggestion).items.map(({ ingredientId, portions }) => {"),
    ('Q19 a card drops ×n', "{portions > 1 ? ` ×${String(portions)}` : ''}", "{''}"),
]
mode = sys.argv[1]
out = []
for name, old, new in MUTANTS:
    src = open(PANEL).read()
    assert src.count(old) == 1, name
    open(PANEL, 'w').write(src.replace(old, new))
    try:
        if mode == 'unit':
            r = subprocess.run(['npx', 'vitest', 'run', 'src/features/ai-suggest'], cwd='apps/web', capture_output=True, text=True)
            red = sorted(set(re.findall(r'×\s+(.+?)\s+\d+ms', r.stdout)))
        else:
            subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], capture_output=True, text=True)
            r = subprocess.run(['npx', 'playwright', 'test', 'e2e/ai-suggest.spec.ts', '-g', 'second card'], capture_output=True, text=True)
            red = [l.strip()[:200] for l in r.stdout.splitlines() if re.search(r'✘|Error:|^\s+[-+] ', l)][:8]
        out.append({'mutant': name, 'exit': r.returncode, 'red': red})
    finally:
        open(PANEL, 'w').write(src)
if mode != 'unit':
    subprocess.run(['npm', 'run', 'build', '-w', '@poke-life/web'], capture_output=True, text=True)
print(json.dumps(out, indent=1, ensure_ascii=False))
