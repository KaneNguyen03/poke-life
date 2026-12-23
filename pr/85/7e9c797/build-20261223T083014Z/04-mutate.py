import json, re, subprocess, sys

PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
DRAFT = 'apps/web/src/features/bowl-builder/draft.ts'
MUTANTS = [
    ('M1 card kcal from the target', PANEL, 'formatKcal(suggestion.kcal, locale)', 'formatKcal(targetKcal, locale)'),
    ('M2 "Use this bowl" adds to the bowl being built', DRAFT,
     "return action.selection.map(({ ingredientId, portions }) => ({ ingredientId, portions }));",
     "return [...draft, ...action.selection.map(({ ingredientId, portions }) => ({ ingredientId, portions }))];"),
    ('M3 badge on a model answer too', PANEL, "const fallback = answer.kind === 'answered' && answer.source === 'fallback';",
     "const fallback = answer.kind === 'answered';"),
    ('M4 empty answer says nothing', PANEL, "{ text: t('ai.empty', { kcal: formatKcal(answer.targetKcal, locale) }), look: QUIET_LINE }",
     "{ text: '', look: QUIET_LINE }"),
    ('M5 429 shown as a generic error', PANEL, "error.code === 'RATE_LIMITED' ? 'limited' : 'failed'", "error.code === 'RATE_LIMITED' ? 'failed' : 'failed'"),
    ('M6 429 retried once', PANEL, "  } catch (error) {\n",
     "  } catch (error) {\n    if (error instanceof ApiError && error.code === 'RATE_LIMITED')\n      await client.request('/ai/bowl-suggestions', bowlSuggestionsSchema, { method: 'POST', body: JSON.stringify(request) }).catch(() => undefined);\n"),
    ('M7 slider in steps of 10', PANEL, 'const KCAL_STEP = 25;', 'const KCAL_STEP = 10;'),
    ('M8 "Show suggestions" solid', PANEL, "aria-disabled={answer.kind === 'loading' || undefined}\n              className={`${buttonClass('quiet')} self-start`}",
     "aria-disabled={answer.kind === 'loading' || undefined}\n              className={`${buttonClass()} self-start`}"),
    ('M9 "Use this bowl" solid', PANEL, "className={`${buttonClass('quiet')} mt-auto`}", "className={`${buttonClass()} mt-auto`}"),
    ('M10 rate-limit message as a second status region', PANEL, "  return (\n    <p role=\"status\" data-answer={answer.kind} className={said.look}>\n      {said.text}\n    </p>\n  );",
     "  return (\n    <>\n      <p role=\"status\" data-answer={answer.kind} className={said.look}>\n        {said.text}\n      </p>\n      <p role=\"status\">{said.text}</p>\n    </>\n  );"),
    ('M11 status region unmounted while closed', PANEL, '<Status answer={answer} />', '{open ? <Status answer={answer} /> : null}'),
    ('M12 no note about replacing the bowl', PANEL, "{cards.length > 0 && building ? (", "{cards.length > 0 && building && false ? ("),
    ('M13 signed-out "Try the demo" solid', PANEL, "<Link to=\"/\" className={buttonClass('quiet')}>", "<Link to=\"/\" className={buttonClass()}>"),
    ('M14 generic error shown as the rate limit', PANEL, "failed: { text: t('errors.generic'), look: ERROR_LINE },", "failed: { text: t('ai.limited'), look: ERROR_LINE },"),
]

results = []
for name, path, old, new in MUTANTS:
    src = open(path).read()
    if src.count(old) != 1:
        results.append({'mutant': name, 'error': 'pattern not found once'})
        continue
    open(path, 'w').write(src.replace(old, new))
    try:
        run = subprocess.run(['npx', 'vitest', 'run', 'src/features/ai-suggest'], cwd='apps/web', capture_output=True, text=True)
        failed = sorted(set(re.findall(r'×\s+(.+?)\s+\d+ms', run.stdout)))
        results.append({'mutant': name, 'exit': run.returncode, 'red': failed})
    finally:
        open(path, 'w').write(src)
print(json.dumps(results, indent=1, ensure_ascii=False))
