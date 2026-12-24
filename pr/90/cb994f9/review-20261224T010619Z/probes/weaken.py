import json, os, re, subprocess, sys

CLONE = '<scratch>/clone'
FILE = 'apps/web/src/features/ai-suggest/SuggestPanel.test.tsx'
OUT = '<scratch>/logs/weaken.jsonl'

ROW_CALL = "      expect(rowsOf(panel({ answer: answered('fallback', THREE, asked) }, page))).toEqual(\n        rowsFromCatalog(THREE, page),\n      );"

W = {
    'W1 row content: only the first card compared (removes #85 6478353872 S1 fix: every card asserted)': (
        'p85-suggest-row-first-card-items',
        [(ROW_CALL, "      expect(rowsOf(panel({ answer: answered('fallback', THREE, asked) }, page)).slice(0, 1)).toEqual(\n        rowsFromCatalog(THREE, page).slice(0, 1),\n      );")],
    ),
    'W1b row content: the row test renders cards of one portion each (removes the x2/x3 items the S1 fixes added)': (
        'p85-suggest-row-drops-portions',
        [(ROW_CALL, "      const ones = THREE.map((one) => ({ ...one, items: one.items.map((item) => ({ ...item, portions: 1 })) }));\n      expect(rowsOf(panel({ answer: answered('fallback', ones, asked) }, page))).toEqual(\n        rowsFromCatalog(ones, page),\n      );")],
    ),
    'W2 row language: every pair rendered and expected on an English page (removes #85 6479217517 S1 fix)': (
        'p85-suggest-row-always-english',
        [(ROW_CALL, "      expect(rowsOf(panel({ answer: answered('fallback', THREE, asked) }, 'en'))).toEqual(\n        rowsFromCatalog(THREE, 'en'),\n      );")],
    ),
    'W2b row language: cards always asked in the page language (removes the asked-language pairs #87 added)': (
        'p87-suggest-row-asked-language',
        [(ROW_CALL, "      expect(rowsOf(panel({ answer: answered('fallback', THREE, page) }, page))).toEqual(\n        rowsFromCatalog(THREE, page),\n      );")],
    ),
    'W3 R1: Tuna bowl back in id order (reverts 83f4b3850, the #87 N4 fix)': (
        'p87-suggest-row-sorted-by-id',
        [("    { ingredientId: SALMON.id, portions: 1 },\n    { ingredientId: RICE.id, portions: 2 },\n", "    { ingredientId: RICE.id, portions: 2 },\n    { ingredientId: SALMON.id, portions: 1 },\n")],
    ),
    'W4 closed look M7: the sr-only status assertion removed (from d5861bdb9, the #87 S2 fix)': (
        'p87-suggest-status-look-when-closed',
        [("      expect(closed).toMatch(/<p role=\"status\" data-answer=\"\\w+\" class=\"sr-only\">/);\n", "")],
    ),
    'W4b closed look M10: the contents body assertion removed (from d5861bdb9, the #87 S2 fix)': (
        'p87-suggest-body-layout-when-closed',
        [("      expect(closed).toMatch(/aria-controls=\"([^\"]+)\".*<div id=\"\\1\" class=\"contents\">/s);\n", "")],
    ),
    'W5 form shown while closed M9: the <form hidden=""> assertion removed': (
        'p87-suggest-form-shown-when-closed',
        [("    expect(closed).toMatch(/<form hidden=\"\"/);\n", "")],
    ),
    'P1 en/en pair alone skipped: Q19 should go red (FAILED_OTHERWISE), not SURVIVED': (
        'p85-suggest-row-drops-portions',
        [(ROW_CALL, "      if (page === 'en' && asked === 'en') return;\n" + ROW_CALL)],
    ),
    'P2 vi/en pair alone skipped: which of the 12 notice?': (
        None,
        [(ROW_CALL, "      if (page === 'vi' && asked === 'en') return;\n" + ROW_CALL)],
    ),
}

ALL = open('<scratch>/logs/ids.txt').read().strip()


def run(label, case, edits):
    path = os.path.join(CLONE, FILE)
    src = open(path, encoding='utf8').read()
    for old, new in edits:
        n = src.count(old)
        if n != 1:
            return {'weakening': label, 'error': f'{n} matches for {old[:50]!r}'}
        src = src.replace(old, new)
    open(path, 'w', encoding='utf8').write(src)
    try:
        diff = subprocess.run(['git', 'diff', '--', FILE], cwd=CLONE, capture_output=True, text=True).stdout
        env = {k: v for k, v in os.environ.items() if not k.startswith('ANTHROPIC')}
        p = subprocess.run(['node', 'evals/planted/run.mjs', '--only', case or ALL], cwd=CLONE,
                           capture_output=True, text=True, timeout=1200, env=env)
        out = p.stdout + p.stderr
        rows = re.findall(r'^(CAUGHT|SURVIVED|FAILED_OTHERWISE|STALE|BASELINE_FAILS) +(\S+)', out, re.M)
        base = re.findall(r'^baseline (pass|FAIL)', out, re.M)
        summary = re.findall(r'^planted defects .*$', out, re.M)
        return {'weakening': label, 'case': case or 'all twelve', 'runner_exit': p.returncode, 'baseline': base,
                'results': rows, 'summary': summary[-1] if summary else None, 'diff': diff}
    finally:
        subprocess.run(['git', 'checkout', '--', FILE], cwd=CLONE, check=True)


only = sys.argv[1:]
with open(OUT, 'a', encoding='utf8') as f:
    for label, (case, edits) in W.items():
        if only and not any(label.startswith(o) for o in only):
            continue
        r = run(label, case, edits)
        f.write(json.dumps(r, ensure_ascii=False) + '\n')
        print(json.dumps({k: v for k, v in r.items() if k != 'diff'}, ensure_ascii=False), flush=True)
