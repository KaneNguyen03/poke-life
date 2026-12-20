import subprocess, sys, json

clone = sys.argv[1]
G = 'scripts/guards/plan-scope.mjs'
V = 'scripts/qa/review-verdict.mjs'
GT = ['node', 'scripts/guards/guards.test.mjs']
VT = ['node', 'scripts/qa/review-verdict.test.mjs']
ST = ['node', 'evals/review/score.test.mjs']
M = [
    ('proof2 named is enough (drop added.includes)', G, '(p) => added.includes(p) && names.includes(p)', '(p) => names.includes(p)', GT),
    ('added is enough (drop names.includes)', G, '(p) => added.includes(p) && names.includes(p)', '(p) => added.includes(p)', GT),
    ('one file of the pair suffices (every -> some)', G, "`${dirname(f)}/defect.patch`].every(", "`${dirname(f)}/defect.patch`].some(", GT),
    ('an added defect.patch is re-anchored again', G, 'const moved = (f) => reanchored(f) && !added.includes(f);', 'const moved = (f) => reanchored(f);', GT),
    ('new case never exempt from HARNESS', G, "matchesAny(f, HARNESS) && !newCase(f)", "matchesAny(f, HARNESS)", GT),
    ('new case files not counted toward 10', G, "const counted = files.filter((f) => f !== 'package-lock.json' && !moved(f));", "const counted = files.filter((f) => f !== 'package-lock.json' && !moved(f) && !newCase(f));", GT),
    ('proof3 any pair under evals/', G, "export const NEW_PLANTED_CASE = ['evals/planted/cases/*/case.json', ...PLANTED_APPLICATION];", "export const NEW_PLANTED_CASE = ['evals/**/case.json', 'evals/**/defect.patch'];", GT),
    ('proof4 allowance widened to evals/**', G, "export const NEW_PLANTED_CASE = ['evals/planted/cases/*/case.json', ...PLANTED_APPLICATION];", "export const NEW_PLANTED_CASE = ['evals/**'];", GT),
    ('nested case folders allowed (cases/**)', G, "export const NEW_PLANTED_CASE = ['evals/planted/cases/*/case.json', ...PLANTED_APPLICATION];", "export const NEW_PLANTED_CASE = ['evals/planted/cases/**/case.json', 'evals/planted/cases/**/defect.patch'];", GT),
    ('CLI does not pass added', G, '    added: addedFiles(ctx.base, ctx.head),\n', '', GT),
    ('addedFiles takes modified files too (A -> AM)', G, "'--diff-filter=A',", "'--diff-filter=AM',", GT),
    ('addedFiles without --no-renames', G, "      '--no-renames',\n      '--diff-filter=A',", "      '--diff-filter=A',", GT),
    ('verdict: cut-off line removed', V, "      if (key === 'regression_case' && pr < REGRESSION_CASE_FROM_PR) continue;\n", '', VT),
    ('verdict: cut-off <= 81', V, 'pr < REGRESSION_CASE_FROM_PR', 'pr <= REGRESSION_CASE_FROM_PR', VT),
    ('verdict: cut-off 82', V, 'export const REGRESSION_CASE_FROM_PR = 81;', 'export const REGRESSION_CASE_FROM_PR = 82;', VT),
    ('verdict: file mode exempt too (!(pr >= 81))', V, 'pr < REGRESSION_CASE_FROM_PR', '!(pr >= REGRESSION_CASE_FROM_PR)', VT),
    ('verdict: regression_case never n/a', V, '  regression_case: ANY_RESULT,', '  regression_case: ALWAYS_RUN,', VT),
    ('verdict: key dropped from CHECKLIST', V, '  regression_case: ANY_RESULT,\n', '', VT),
    ('verdict: --pr mode drops pr (newest path)', V, "validate(newest.body, { commitId: newest.commit_id, pr: Number(pr), schema })", "validate(newest.body, { commitId: newest.commit_id, schema })", VT),
    ('verdict: --review path drops pr', V, "validate(review.body, { commitId: review.commit_id, pr: Number(pr), schema })", "validate(review.body, { commitId: review.commit_id, schema })", VT),
    ('add-case: escaped not stored in source', 'evals/planted/add-case.mjs', "? { pr: Number(flag('pr')), escaped: flag('escaped') }", "? { pr: Number(flag('pr')) }", GT + ['&&'] + VT + ['&&'] + ST + ['&&', 'node', 'evals/planted/run.test.mjs']),
    ('add-case: --escaped still needs --review/--finding', 'evals/planted/add-case.mjs', "...(escaped ? ['escaped'] : ['review', 'finding']),", "...(escaped ? ['escaped', 'review', 'finding'] : ['review', 'finding']),", GT + ['&&'] + VT + ['&&'] + ST + ['&&', 'node', 'evals/planted/run.test.mjs']),
]
only = sys.argv[2:] and set(int(x) for x in sys.argv[2:])
for i, (name, f, old, new, cmd) in enumerate(M, 1):
    if only and i not in only:
        continue
    path = f'{clone}/{f}'
    text = open(path).read()
    if text.count(old) != 1:
        print(f'M{i:02d} | {name} | SKIP: pattern found {text.count(old)} times', flush=True)
        continue
    open(path, 'w').write(text.replace(old, new))
    try:
        sh = ' '.join(c if c == '&&' else json.dumps(c) for c in cmd)
        r = subprocess.run(sh, shell=True, cwd=clone, capture_output=True, text=True, timeout=1200)
        out = (r.stdout + r.stderr).strip().splitlines()
        tail = [l for l in out if 'passed' in l][-1:] or out[-1:]
        fails = [l.strip() for l in out if l.startswith('FAIL') or l.startswith('not ok')][:2]
        verdict = 'killed' if r.returncode != 0 else 'SURVIVED'
        print(f'M{i:02d} | {name} | {f} | exit {r.returncode} | {verdict} | {"; ".join(tail)} | {" / ".join(fails)[:300]}', flush=True)
    finally:
        subprocess.run(['git', 'checkout', '--', f], cwd=clone, check=True)
st = subprocess.run(['git', 'status', '--porcelain'], cwd=clone, capture_output=True, text=True).stdout
print('clean tree after mutants:' , 'yes' if not st.strip() else st)
